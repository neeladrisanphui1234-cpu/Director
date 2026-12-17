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
  applyCameraRig,
  applyVisualFilterPass,
  drawCelShadedShape,
  drawContactShadow,
  drawForegroundSilhouette,
  spawnMaterialDebris,
} from './smart2d';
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

export const SCENE_W = 1080;
export const SCENE_H = 1920;
const INK = '#090d16';
const CX = 540;
const CY = 860;

export type Themes = Record<Faction, FactionTheme>;
export type LightPreset = 'day' | 'dawn' | 'dusk' | 'night' | 'thermal' | 'storm' | 'deep';

export type ArchetypeKind =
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
}

/**
 * Smooth, damped sine-decay impact impulse triggered only by explosions or cannon blasts.
 * Decays cleanly to exact 0 within 0.25s with zero per-frame random jitter.
 */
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
  const w = 856; // stays <= 920px so right-side Like/Comment/Share buttons stay clear
  const h = hasSub ? 140 : 104;
  const isBottom = s.captionPos === 'bottom';
  const y = isBottom ? (hasSub ? 1280 : 1300) : Math.round(SCENE_H * 0.15);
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
    c.fillStyle = '#090d16';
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

function tank(s: S, rawTh: FactionTheme, x: number, y: number, k: number, flip = false, gun = 0, flag = true, recoil = 0) {
  const { c, t, stylePreset, era } = s;
  const th = styleTheme(s, rawTh);
  const hw = resolveCountryHardware(rawTh);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const vibe = isNeon ? Math.sin(t * 2.2 + x * 0.04) * 1.8 : Math.sin(t * 2.4 + x * 0.04) * 1.0;
  const wheelAng = t * 8.5;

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
    const cleOff = (t * 16) % 18;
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
    const ww2WheelAng = t * 5.8;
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
      c.fillStyle = '#090d16';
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
  tankRatioH: 1.45, // Tank ≈ 1.45x soldier height, 4.0x length
  ifvRatioH: 1.85,  // IFV / 8x8 SAM launcher ≈ 1.85x soldier height, 4.8x length
  doorRatioH: 2.6,  // Breach door / checkpoint booth ≈ 2.6x soldier height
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
      clouds(s, 540, 4, 0.14);
      clouds(s, 1140, 5, 0.22);
      const bob = Math.sin(t * 2.1) * 7;
      const dx = CX - 8;
      const dy = CY + 42 + bob - 86;

      // Volumetric sweeping radar beam behind foreground aircraft
      const ang = -0.35 + Math.sin(t * 1.8) * 0.52;
      c.save();
      c.translate(dx, dy);
      c.rotate(ang);
      const beamG = c.createLinearGradient(0, 0, 620, 0);
      beamG.addColorStop(0, withAlpha(b.tracer, 0.58));
      beamG.addColorStop(0.55, withAlpha(b.tracer, 0.18));
      beamG.addColorStop(1, withAlpha(b.tracer, 0));
      c.fillStyle = beamG;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(620, -86);
      c.lineTo(620, 86);
      c.closePath();
      c.fill();
      c.strokeStyle = withAlpha(b.tracer, 0.75);
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(620, 0);
      c.stroke();
      c.restore();

      // Detailed AWACS E-3 airframe with contrails, turbofans, panel seams & rim lighting
      c.save();
      c.translate(CX, CY + 42 + bob);
      c.scale(2.2, 2.2);
      // Twin engine contrails
      for (const ey of [22, 36]) {
        const ct = c.createLinearGradient(-56, ey, -220, ey);
        ct.addColorStop(0, 'rgba(235,245,255,0.52)');
        ct.addColorStop(1, 'rgba(235,245,255,0)');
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
      c.fillStyle = b.primary;
      c.fillRect(-102, -2, 198, 4.5);
      poly(c, [[94, -12], [116, -6], [112, -1], [94, -2]], '#bfe4ff', 1.8);
      // Dorsal rim highlight
      c.strokeStyle = 'rgba(255,255,255,0.75)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-98, -14.5);
      c.lineTo(90, -12.5);
      c.stroke();
      // Rotodome struts
      rrect(c, -18, -36, 10, 22, 2, '#2a3140', 2);
      rrect(c, 4, -36, 10, 22, 2, '#2a3140', 2);
      c.restore();

      // Spinning striped radome disc + radar beacon glow
      glowAt(c, dx, dy, 120, b.tracer, 0.25);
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

      // Tracked enemy interceptors with datalink vectors & pulsing brackets
      for (let i = 0; i < 3; i++) {
        const bx = 740 + i * 74;
        const by = 410 + i * 94 + Math.sin(t * 1.5 + i) * 14;
        c.strokeStyle = withAlpha(r.tracer, 0.32);
        c.setLineDash([8, 8]);
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(dx, dy);
        c.lineTo(bx, by);
        c.stroke();
        c.setLineDash([]);
        jet(s, r, bx, by, 0.56, true, 0.7);
        brackets(c, bx, by, 48 + Math.sin(t * 6 + i) * 4, r.tracer, 3.2);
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
      c.fillStyle = '#090d16';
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
        tank(s, r, tx, ty, 0.5, false, gunAng, i === 0, rec);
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
        soldier(s, b, sx, sy, 0.84, i * 1.1, i === 1 ? 'flag' : 'rifle', true, { stance: 'fire' });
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
      skyline(s, 1480, 0.42 - u * 0.32, '#0f182a');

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
      const jy = 1230;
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
    default: {
      backdrop(s, 0.6);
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
    default:
      backdrop(s, 0.6);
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
      c.restore();
    } else if (isBeatOne) {
      const pushK = clamp01(t / 1.8);
      const zoom = 1.028 + ease(pushK) * 0.062 + kZoom;
      c.save();
      c.translate(CX + hhFloatX + kDx, CY + hhFloatY + kDy);
      c.rotate(hhFloatRot + kRot);
      c.scale(zoom, zoom);
      c.translate(-CX, -CY);
      renderSceneBody();
      c.restore();
    } else {
      const zoom = 1.028 + kZoom;
      c.save();
      c.translate(CX + hhFloatX + kDx, CY + hhFloatY + kDy);
      c.rotate(hhFloatRot + kRot);
      c.scale(zoom, zoom);
      c.translate(-CX, -CY);
      renderSceneBody();
      c.restore();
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
    c.restore();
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
) {
  const { c, t, stylePreset } = s;
  const th = styleTheme(s, rawTh);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const vibe = Math.sin(t * 2.4 + x * 0.04) * 1.0;
  const wheelA = t * 9.5;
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

function ifv(s: S, th: FactionTheme, x: number, y: number, k: number, flip = false, flag = true, gun = 0, recoil = 0) {
  const { c, t, stylePreset, era } = s;
  const themed = styleTheme(s, th);
  const vibe = Math.sin(t * 2.6 + x * 0.05) * 1.0;
  const wheelA = t * 10;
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

const PASS3: Record<string, (s: S) => void> = {
  // ─── 43–52 marches ───
  MECH_IFV_CONVOY(s) {
    const { c, t, u, b } = s;
    c.save();
    marchBase(s, 1000);
    // Distant ridge escort silhouettes
    for (let i = 0; i < 2; i++) {
      ifv(s, b, 240 + i * 380 + ((u * 120) % 240), 1038, 0.36);
    }
    for (let i = 0; i < 3; i++) {
      const k = 0.88 + i * 0.34;
      const x = ((u * 420 + 140 + i * 330) % 1340) - 130;
      const y = 1140 + i * 110;
      dust(c, x - 125 * k, y + 36 * k, k * 1.15, 7);
      ifv(s, b, x, y, k);
    }
    drawMountedFlag(c, b, 92, 1085, 56, t, { mount: 'pole', staffHeight: 230, side: 'blue' });
    c.restore();
  },
  ARTILLERY_BATTERY_MARCH(s) {
    renderArtilleryOrBarrageScene(s, false);
  },
  HOWITZER_FIRING_BATTERY(s) {
    renderArtilleryOrBarrageScene(s, false);
  },
  MORTAR_BARRAGE_GRID(s) {
    renderArtilleryOrBarrageScene(s, true);
  },
  MOUNTAIN_TROOP_COLUMN(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    clouds(s, 360, 5, 0.16);
    // Layered alpine peaks with snow caps & atmospheric mist
    mountains(s, 1060, '#4f6078', 520, 1.9, true);
    mountains(s, 1250, '#6a7c94', 560, 3.1, true);
    // Cast ridge shadow under switchback snow trail
    poly(c, [[0, 1525], [400, 1175], [980, 825], [1080, 865], [535, 1285], [140, 1650]], 'rgba(15,24,40,0.34)', 0);
    // Snow-packed switchback ridge trail with cel-shaded edge rim
    const trailG = c.createLinearGradient(0, 800, 1080, 1600);
    trailG.addColorStop(0, '#eef4fb');
    trailG.addColorStop(0.55, '#d5e0ee');
    trailG.addColorStop(1, '#aebcd0');
    c.beginPath();
    c.moveTo(0, 1500);
    c.lineTo(400, 1150);
    c.lineTo(980, 800);
    c.lineTo(1080, 840);
    c.lineTo(520, 1260);
    c.lineTo(120, 1620);
    c.closePath();
    c.fillStyle = trailG;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3.5;
    c.stroke();
    // Bright sunlit snow rim along upper trail edge
    c.strokeStyle = 'rgba(255,255,255,0.75)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 1502);
    c.lineTo(400, 1152);
    c.lineTo(980, 802);
    c.stroke();
    // Synchronized ascending alpine battalion column with grounded contact shadows (zero gunfire)
    const marchFreq = s.era === 'WWI' ? 4.4 : s.era === 'WWII' ? 6.0 : 7.2;
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 6; i++) {
        const q = (i / 6 + u * 0.14) % 1;
        const sx = 132 + q * 770 + (row - 1) * 26;
        const sy = 1558 - q * 700 + (row - 1) * 18;
        const sk = (0.48 + (1 - q) * 0.44) * (0.9 + row * 0.06);
        soldier(s, b, sx, sy, sk, 0, row === 1 && i === 3 ? 'flag' : 'port_arms', false, {
          noFire: true,
          syncCadencePhase: t * marchFreq + row * 0.15,
          depthTintAlpha: (2 - row) * 0.18 + q * 0.25,
        });
      }
    }
    // Wind-blown alpine snow flurries
    for (let i = 0; i < 28; i++) {
      const sx = ((t * (140 + (i % 4) * 35) + i * 97) % (SCENE_W + 40)) - 20;
      const sy = ((t * (55 + (i % 3) * 18) + i * 163) % 1400) + 220;
      c.fillStyle = `rgba(240,248,255,${0.25 + (i % 4) * 0.12})`;
      c.beginPath();
      c.arc(sx, sy, 1.8 + (i % 3) * 1.1, 0, Math.PI * 2);
      c.fill();
    }
  },
  PARATROOPER_PARADE_LOAD(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.64);
    clouds(s, 360, 4, 0.16);
    mountains(s, 1160, shadeHex(LIGHTS[s.p.light].ground, -0.22), 180, 4.1);
    // Reinforced airbase concrete tarmac apron
    ground(s, 1160, 0.02);
    const apron = c.createLinearGradient(0, 1175, 0, SCENE_H);
    apron.addColorStop(0, '#3a4250');
    apron.addColorStop(1, '#232833');
    c.fillStyle = apron;
    c.fillRect(0, 1175, SCENE_W, SCENE_H - 1175);
    // Yellow taxiway guideline & concrete expansion joints
    c.strokeStyle = 'rgba(242,196,74,0.65)';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(0, 1295);
    c.lineTo(SCENE_W, 1295);
    c.stroke();

    // Heavy strategic military airlifter (C-17 / Il-76 class) parked on tarmac, facing LEFT with open rear ramp on RIGHT
    const ax = 365;
    const ay = 1090;
    // Huge grounded underside aircraft shadow
    contactShadow(c, ax - 15, 1265, 360, 42, 0.55);

    c.save();
    c.translate(ax, ay);
    // Far-side swept wing & outer turbofan pod (depth layer)
    poly(c, [[-110, -76], [-290, -145], [-215, -145], [-10, -78]], shadeHex(b.armor, -0.32), 3.5);
    rrect(c, -210, -118, 66, 26, 9, '#2e3644', 3);

    // Towering T-tail vertical stabilizer & horizontal tailplane
    poly(c, [[95, -56], [190, -246], [268, -246], [220, -48]], shadeHex(b.armor, -0.08), 4.5);
    // National faction chevron stripe on tail fin
    poly(c, [[156, -182], [238, -182], [228, -152], [142, -152]], b.primary, 2.5);
    // T-tail horizontal stabilizer cap
    poly(c, [[165, -252], [312, -252], [298, -234], [174, -234]], b.armorHighlight, 4);

    // Main pressurized cylindrical transport fuselage
    const fuseG = c.createLinearGradient(0, -108, 0, 82);
    fuseG.addColorStop(0, b.armorHighlight);
    fuseG.addColorStop(0.55, b.armor);
    fuseG.addColorStop(1, shadeHex(b.armor, -0.34));
    c.beginPath();
    c.moveTo(-345, 22);
    c.quadraticCurveTo(-340, -56, -245, -84);
    c.lineTo(140, -84);
    c.lineTo(255, -48);
    c.lineTo(255, 22);
    c.lineTo(165, 76);
    c.lineTo(-275, 76);
    c.quadraticCurveTo(-340, 72, -345, 22);
    c.closePath();
    c.fillStyle = fuseG;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 4.5;
    c.stroke();

    // Specular dorsal fuselage rim highlight
    c.strokeStyle = 'rgba(225,240,255,0.52)';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(-240, -78);
    c.lineTo(138, -78);
    c.stroke();

    // Panel seam lines & fuselage windows
    c.strokeStyle = 'rgba(0,0,0,0.32)';
    c.lineWidth = 2;
    for (const sx of [-195, -90, 20, 120]) {
      c.beginPath();
      c.moveTo(sx, -82);
      c.lineTo(sx, 74);
      c.stroke();
    }
    // Cockpit multi-pane windscreen
    poly(c, [[-314, -26], [-264, -56], [-238, -46], [-256, -16]], '#9ad0ff', 3);
    // Landing gear bogies & wheel sponsons
    rrect(c, -90, 48, 165, 36, 12, shadeHex(b.armor, -0.22), 3.5);
    for (const wx of [-265, -50, -10, 32]) {
      c.fillStyle = '#181c24';
      c.beginPath();
      c.arc(wx, 152, wx === -265 ? 18 : 22, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.stroke();
      c.strokeStyle = '#6c7688';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(wx, 74);
      c.lineTo(wx, 144);
      c.stroke();
    }

    // Near-side high-mounted swept wing & twin turbofan engines
    poly(c, [[-98, -72], [58, -72], [-185, 10], [-258, 6]], b.armorHighlight, 4);
    for (const [ex, ey] of [[-128, -22], [-212, 4]] as const) {
      rrect(c, ex - 44, ey - 16, 88, 34, 11, '#3b4556', 3.5);
      // Engine intake ring & faint warm turbine glint
      c.fillStyle = '#161b24';
      c.beginPath();
      c.ellipse(ex - 40, ey + 1, 7, 14, 0, 0, Math.PI * 2);
      c.fill();
      glowAt(c, ex + 48, ey + 2, 26, '#ffae42', 0.22);
    }

    // Open rear cargo hold illuminated with warm amber cabin light
    poly(c, [[156, -34], [262, -26], [262, 54], [156, 74]], '#1a1510', 3.5);
    glowAt(c, 212, 18, 110, '#ffb84d', 0.45);
    // Open hydraulic loading ramp lowered down to the concrete tarmac
    poly(c, [[165, 72], [254, 54], [380, 178], [292, 178]], '#525c6c', 4);
    // Ramp non-slip tread ribs
    c.strokeStyle = 'rgba(0,0,0,0.45)';
    c.lineWidth = 3;
    for (let r = 1; r <= 5; r++) {
      const f = r / 6;
      c.beginPath();
      c.moveTo(165 + f * 127, 72 + f * 106);
      c.lineTo(254 + f * 126, 54 + f * 124);
      c.stroke();
    }
    // Top hydraulic ramp actuator strut
    c.strokeStyle = '#d4dae4';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(254, -22);
    c.lineTo(318, 118);
    c.stroke();
    c.restore();

    // Synchronized 50-soldier paratrooper column (5 staggered ranks x 10) marching left & boarding rear cargo ramp (ZERO gunfire)
    const rampBottomX = ax + 345; // 710
    const rampTopX = ax + 215; // 580
    const marchFreq = s.era === 'WWI' ? 4.4 : s.era === 'WWII' ? 6.0 : 7.2;
    for (let rank = 0; rank < 5; rank++) {
      const syncCadencePhase = t * marchFreq + rank * 0.15;
      const depthTintAlpha = (4 - rank) * 0.11;
      const baseScale = 0.72 + rank * 0.075;
      const laneY = 1230 + rank * 22;
      for (let i = 0; i < 10; i++) {
        const progress = (u * 0.36 + i / 10 + rank * 0.025) % 1;
        const sx = 1015 - progress * 475;
        let sy = laneY;
        let sc = baseScale;
        if (sx < rampBottomX) {
          const climb = clamp01((rampBottomX - sx) / (rampBottomX - rampTopX));
          sy = laneY - climb * 116;
          sc = baseScale * (1 - climb * 0.22);
        }
        if (sx > rampTopX - 24) {
          soldier(s, b, sx, sy, sc, 0, rank === 2 && i === 4 ? 'flag' : 'port_arms', true, {
            noFire: true,
            syncCadencePhase,
            depthTintAlpha,
          });
        }
      }
    }

    drawMountedFlag(c, b, 935, 1285, 66, t, { mount: 'pole', staffHeight: 285, side: 'blue' });
  },
  FLEET_SORTIE_LINE(s) {
    const { c, t, b } = s;
    backdrop(s, 0.52);
    clouds(s, 360, 5, 0.16);
    // Sunlit maritime horizon bloom
    glowAt(c, CX, 900, 520, '#ffd498', 0.2);
    sea(s, 900, '#27779e', '#072235', 8);
    // Escort patrol helicopter hovering over task force
    heli(s, b, 240 + ((t * 55) % 680), 690 + Math.sin(t * 2.6) * 8, 0.52, false);
    // Echelon surface strike group
    for (let i = 0; i < 3; i++) {
      ship(s, b, 320 + i * 215 + Math.sin(t * 1.4 + i) * 5, 995 + i * 145, 0.68 + i * 0.22, false);
    }
  },
  SUB_SURFACE_TRANSIT(s) {
    const { c, t, b } = s;
    backdrop(s, 0.56);
    clouds(s, 360, 4, 0.15);
    const horizonY = 955;
    sea(s, horizonY, '#26759c', '#051d2e', 7);

    // Distant escort frigate positioned cleanly BELOW the sea horizon line (never floating in sky!)
    ship(s, b, 835, horizonY + 58, 0.38, false);

    // Surfacing submarine hull clipped at dynamic waterline
    const waveY = 1095 + Math.sin(t * 2.2) * 5;
    c.save();
    c.beginPath();
    c.rect(0, 0, SCENE_W, waveY);
    c.clip();
    sub(s, b, CX - 20, 1170, 1.45, false);
    c.restore();

    // Mast flag cleanly attached directly to the submarine's conning tower sail roof
    // sub(CX-20, 1170, 1.45): sail roof sits at x = (CX-20) + 14*1.45, y = 1170 + bob - 68*1.45
    const subBob = Math.sin(t * 1.8 + (CX - 20) * 0.01) * 4;
    const sailMastX = CX - 20 + 14 * 1.45;
    const sailMastY = 1170 + subBob - 68 * 1.45;
    drawMastFlag(c, b, sailMastX, sailMastY, 0.92, t, false, 'blue');

    // Churning whitewater bow wave & long foaming stern wake along the waterline
    for (let i = 0; i < 12; i++) {
      const k = (t * 0.85 + i / 12) % 1;
      const wx = CX - 220 - k * 420;
      c.fillStyle = `rgba(225,244,255,${0.68 * (1 - k)})`;
      c.beginPath();
      c.ellipse(wx, waveY + (i % 3) * 7, 26 + k * 42, 7 + k * 8, 0, 0, Math.PI * 2);
      c.fill();
    }
    // Bow crest splash
    for (let i = 0; i < 6; i++) {
      const sp = (t * 2.2 + i / 6) % 1;
      c.fillStyle = `rgba(240,250,255,${0.75 * (1 - sp)})`;
      c.beginPath();
      c.arc(CX + 235 - sp * 45, waveY - 6 - Math.sin(sp * Math.PI) * 28, 7 + sp * 10, 0, Math.PI * 2);
      c.fill();
    }
  },
  FIGHTER_WING_FLYPAST(s) {
    const { c, t, b } = s;
    const darkSky: S =
      s.p.light === 'day' || s.p.light === 'dawn'
        ? { ...s, p: { ...s.p, light: 'dusk' } }
        : s;
    backdrop(darkSky, 0.72);
    // Deep dusk/night cloud deck below & rich amber horizon rim glow
    clouds(darkSky, 1180, 6, 0.16);
    glowAt(c, 860, 1280, 520, '#f97316', 0.24);
    glowAt(c, 840, 340, 360, '#fb923c', 0.18);

    // 5-ship friendly tactical wedge — ALL 5 fighters belong to faction `b` (never enemy `r` leading!)
    const offsets = [0, -1, 1, -2, 2];
    for (let i = 0; i < offsets.length; i++) {
      const o = offsets[i];
      const bob = Math.sin(t * 1.6 + i * 1.1) * 7;
      const x = 620 - Math.abs(o) * 145 + Math.cos(t * 1.1 + i) * 5;
      const y = 845 + o * 126 + bob;

      // Twin wingtip condensation trails & afterburner exhaust vapor ribbons
      const trailG = c.createLinearGradient(x - 65, y, x - 560, y);
      trailG.addColorStop(0, 'rgba(226,240,255,0.62)');
      trailG.addColorStop(1, 'rgba(226,240,255,0)');
      c.strokeStyle = trailG;
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(x - 74, y - 24);
      c.lineTo(x - 540, y - 24);
      c.moveTo(x - 74, y + 26);
      c.lineTo(x - 540, y + 26);
      c.stroke();

      // Twin afterburner exhaust bloom popping cleanly against dark dusk atmosphere
      glowAt(c, x - 92, y + 4, 68, '#ff9f43', 0.72);
      glowAt(c, x - 86, y + 4, 34, '#38bdf8', 0.85);

      jet(darkSky, b, x, y, 0.96 - Math.abs(o) * 0.04, false, 0.95);
    }
  },
  HELO_ASSAULT_WAVE(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.7);
    clouds(s, 360, 4, 0.16);
    mountains(s, 1140, '#3a4554', 320, 2.2, true);
    mountains(s, 1290, '#4c5868', 240, 5.1);
    ground(s, 1290, 0.05);
    // Low-level rotor-wash dust haze sweeping across valley floor
    for (let i = 0; i < 6; i++) {
      dust(c, 120 + i * 180 + ((t * 45) % 90), 1298, 0.85, 4);
    }
    for (let i = 0; i < 3; i++) {
      const x = ((u * 500 + i * 380) % 1440) - 170;
      const y = 735 + i * 165 + Math.sin(t * 3.1 + i) * 9;
      heli(s, b, x, y, 0.95 + i * 0.22);
    }
  },
  RAIL_ARMOR_DEPLOYMENT(s) {
    const { c, t, u, b } = s;
    c.save();
    backdrop(s, 0.62);
    clouds(s, 340, 4, 0.16);
    mountains(s, 1050, '#505c6c', 220, 7.1, true);
    ground(s, 1050, 0.03);

    // Crushed gravel railway ballast bed
    poly(c, [[0, 1215], [SCENE_W, 1215], [SCENE_W, 1290], [0, 1290]], '#484542', 3);
    // Wooden/concrete rail sleepers scrolling left relative to rightward train camera
    const tieOff = (t * 180) % 54;
    for (let x = -54 - tieOff; x < SCENE_W + 54; x += 54) {
      rrect(c, x, 1222, 26, 28, 3, '#2d2620', 2);
    }
    // Glinting twin steel rails
    c.fillStyle = '#202630';
    c.fillRect(0, 1214, SCENE_W, 14);
    c.fillStyle = '#adb7c6';
    c.fillRect(0, 1214, SCENE_W, 4);

    // Rolling armored flatbed railcars carrying Blue main battle tanks
    for (let i = 0; i < 3; i++) {
      const x = ((u * 320 + 130 + i * 430) % 1560) - 220;
      contactShadow(c, x, 1234, 192, 16, 0.48);
      // Coupling bar between cars
      rrect(c, x + 178, 1172, 66, 14, 3, '#1e232c', 2.5);
      // Heavy steel flatbed deck with yellow hazard trim
      rrect(c, x - 186, 1152, 372, 48, 6, '#39424f', 4);
      c.fillStyle = 'rgba(255,255,255,0.2)';
      c.fillRect(x - 178, 1156, 356, 6);
      c.fillStyle = '#eab838';
      c.fillRect(x - 174, 1184, 36, 8);
      c.fillRect(x + 138, 1184, 36, 8);
      // Bogie frames & spoked spinning steel rail wheels
      for (const bx of [-102, 102]) {
        rrect(c, x + bx - 44, 1196, 88, 22, 4, '#242a34', 3);
        for (const wx of [-24, 24]) {
          const cx = x + bx + wx;
          c.beginPath();
          c.arc(cx, 1215, 16, 0, Math.PI * 2);
          fs(c, '#1d222c', 3);
          c.strokeStyle = '#9aa6b8';
          c.lineWidth = 2;
          const a = t * 10;
          c.beginPath();
          c.moveTo(cx - Math.cos(a) * 10, 1215 - Math.sin(a) * 10);
          c.lineTo(cx + Math.cos(a) * 10, 1215 + Math.sin(a) * 10);
          c.stroke();
        }
      }
      tank(s, b, x, 1146, 1.12, false, 0.04, true);
    }
    c.restore();
  },
  LOGISTICS_FUEL_CONVOY(s) {
    const { c, t, u, b } = s;
    c.save();
    marchBase(s, 1000);
    for (let i = 0; i < 3; i++) {
      const k = 0.85 + i * 0.28;
      const x = ((u * 400 + 110 + i * 360) % 1340) - 130;
      const y = 1150 + i * 102;
      dust(c, x - 135 * k, y + 36 * k, k * 1.05, 6);
      truck(s, b, x, y, k, false, i === 1 ? 'troops' : 'fuel');
    }
    drawMountedFlag(c, b, 92, 1085, 56, t, { mount: 'pole', staffHeight: 230, side: 'blue' });
    c.restore();
  },
  // ─── 53–64 border & mobilization ───
  BORDER_GATE_STANDOFF(s) {
    const { c, t, u, b, r } = s;
    borderBase(s);
    // Concrete checkpoint guardhouse & amber strobe (scaled >= 2.6x guard height)
    rrect(c, 422, 1004, 88, 236, 6, '#3b4352', 4);
    rrect(c, 434, 1028, 64, 58, 4, '#8db9dc', 3);
    const strobe = 0.5 + 0.5 * Math.sin(t * 8);
    c.fillStyle = strobe > 0.5 ? '#ffb830' : '#704a10';
    c.beginPath();
    c.arc(466, 995, 9, 0, Math.PI * 2);
    c.fill();
    glowAt(c, 466, 995, 95, '#ffbe40', 0.28 + strobe * 0.28);

    // Counterweighted red/white steel boom barrier
    const lift = Math.sin(u * 3) * 0.08;
    rrect(c, 488, 1090, 26, 155, 4, '#d8dde6', 3.5);
    c.save();
    c.translate(501, 1106);
    c.rotate(-0.02 + lift);
    for (let i = 0; i < 6; i++) {
      rrect(c, i * 48 - 4, -10, 48, 20, 2, i % 2 ? '#edf1f7' : '#d63a30', 2.5);
    }
    c.restore();

    // Distant heavy armor backing both checkpoint lines + Global Scale Lock standoff squads (low-ready, zero gunfire)
    tank(s, b, 175, 1172, 0.72, false, 0, false);
    tank(s, r, 905, 1172, 0.72, true, 0, false);
    const guardK = Math.min(0.76, lockedSoldierScale('door', 236));
    for (let i = 0; i < 3; i++) {
      soldier(s, b, 345 - i * 68, 1252, guardK, i, 'rifle', false, { stance: 'low_ready', noFire: true });
    }
    for (let i = 0; i < 3; i++) {
      soldier(s, r, 735 + i * 68, 1252, guardK, i, 'rifle', true, { stance: 'low_ready', noFire: true });
    }
  },
  FLAG_RAISE_OUTPOST(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    clouds(s, 340, 4, 0.16);
    glowAt(c, 740, 740, 380, '#ffd48c', 0.26);
    mountains(s, 1185, '#525c6b', 310, 2.2, true);
    ground(s, 1185, 0.05);

    // Fortified hillside concrete & sandbag outpost bunker
    contactShadow(c, 300, 1252, 190, 24, 0.46);
    rrect(c, 130, 1065, 340, 185, 8, '#665b4c', 4.5);
    rrect(c, 165, 1110, 150, 30, 4, '#151922', 3);
    poly(c, [[108, 1068], [300, 965], [492, 1068]], '#463e32', 4.5);
    // Stacked sandbags along base
    for (let i = 0; i < 7; i++) {
      rrect(c, 128 + i * 48, 1226, 52, 24, 9, '#9f8f72', 2.5);
    }

    // Tall brushed steel flagpole & halyard pulley rope
    const h = 95 + ease(clamp01(u * 1.32)) * 315;
    c.strokeStyle = INK;
    c.lineWidth = 14;
    c.beginPath();
    c.moveTo(700, 1255);
    c.lineTo(700, 775);
    c.stroke();
    c.strokeStyle = '#dbe2ec';
    c.lineWidth = 6.5;
    c.stroke();
    // Brass finial orb at pole top
    c.beginPath();
    c.arc(700, 770, 11, 0, Math.PI * 2);
    fs(c, '#f0c452', 3);
    // Halyard rope running from soldier's hands to pulley
    const pullY = 1152 - Math.sin(t * 7) * 14 * (1 - clamp01(u * 1.1));
    c.strokeStyle = '#d4ccb8';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(692, 780);
    c.lineTo(656, pullY);
    c.lineTo(692, 1245);
    c.stroke();

    drawWavingFlag(c, b, 706, 1250 - h - 20, 206, 128, t, { wind: 1.25, side: 'blue' });
    soldier(s, b, 592, 1262, 1.48, 0, 'none');
    // Articulated hoisting arm gripping the halyard rope
    c.strokeStyle = INK;
    c.lineWidth = 13;
    c.beginPath();
    c.moveTo(612, 1168);
    c.lineTo(664, pullY);
    c.stroke();
    c.strokeStyle = b.armor;
    c.lineWidth = 7;
    c.stroke();
  },
  BORDER_PATROL_CLASH(s) {
    const { c, t, b, r } = s;
    c.save();
    borderBase(s);

    // Blue & Red patrol squads with exact tracked muzzle positions
    const bluePos: Array<[number, number]> = [];
    const redPos: Array<[number, number]> = [];
    for (let i = 0; i < 4; i++) {
      const bx = 210 + i * 64 + Math.sin(t * 3.2 + i) * 5;
      const by = 1260 - (i % 2) * 14;
      const rx = 870 - i * 64 - Math.sin(t * 3.2 + i) * 5;
      const ry = 1260 - (i % 2) * 14;
      bluePos.push([bx, by]);
      redPos.push([rx, ry]);
      soldier(s, b, bx, by, 1.12, i, 'rifle', false, { stance: 'fire' });
      soldier(s, r, rx, ry, 1.12, i, 'rifle', true, { stance: 'fire' });
    }

    // Muzzle flashes, brass shell casings, and tracer streaks firing DIRECTLY from the soldiers' rifle muzzles!
    // In soldier(x, y, k=1.12): rifle muzzle is at (x ± 54*k, y - 64*k) => (x ± 60, y - 72)
    for (let i = 0; i < 4; i++) {
      const bFire = Math.sin(t * 22 + i * 1.7) > 0.45;
      const rFire = Math.sin(t * 21 + i * 2.3 + 1.1) > 0.45;
      const [bx, by] = bluePos[i];
      const [rx, ry] = redPos[i];
      const bMx = bx + 60;
      const bMy = by - 72;
      const rMx = rx - 60;
      const rMy = ry - 72;

      if (bFire) {
        muzzleFlash(c, bMx, bMy, 0, 0.85, t + i, b.tracer);
        // Ejecting spinning brass casing arcing up and back
        const ek = (t * 6 + i * 0.37) % 1;
        c.fillStyle = '#f2c85b';
        c.fillRect(bx + 18 - ek * 34, bMy - 10 - Math.sin(ek * Math.PI) * 28, 7, 3);
      }
      if (rFire) {
        muzzleFlash(c, rMx, rMy, Math.PI, 0.85, t + i + 0.5, r.tracer);
        const ek = (t * 6.2 + i * 0.41) % 1;
        c.fillStyle = '#f2c85b';
        c.fillRect(rx - 18 + ek * 34, rMy - 10 - Math.sin(ek * Math.PI) * 28, 7, 3);
      }

      // Continuous high-velocity tracer rounds streaking from each rifle muzzle across no-man's land
      for (let shot = 0; shot < 2; shot++) {
        const bk = (t * 2.4 + i * 0.23 + shot * 0.5) % 1;
        const txB = bMx + bk * (rMx - bMx);
        const tyB = bMy + bk * (rMy - bMy) + Math.sin(i * 3) * 14 * bk;
        c.strokeStyle = withAlpha(b.tracer, 0.95 * (1 - bk * 0.4));
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(txB - 38, tyB);
        c.lineTo(txB, tyB);
        c.stroke();

        const rk = (t * 2.5 + i * 0.29 + shot * 0.5 + 0.25) % 1;
        const txR = rMx - rk * (rMx - bMx);
        const tyR = rMy + rk * (bMy - rMy) - Math.sin(i * 2.5) * 14 * rk;
        c.strokeStyle = withAlpha(r.tracer, 0.95 * (1 - rk * 0.4));
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(txR + 38, tyR);
        c.lineTo(txR, tyR);
        c.stroke();
      }
    }

    // Center ricochet sparks & impact dust puffs
    sparks(c, CX, 1185, t, 14, '#ffe08a', 95);
    c.restore();
  },
  RESERVIST_MOBILIZATION(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    clouds(s, 360, 4, 0.16);
    mountains(s, 1150, shadeHex(LIGHTS[s.p.light].ground, -0.22), 190, 3.6);
    ground(s, 1150, 0.04);
    roadBand(s, 1165, 130);
    // Staging depot canopy & warm floodlight glow
    rrect(c, 105, 965, 290, 195, 6, '#434d5b', 4);
    poly(c, [[90, 965], [250, 915], [410, 965]], '#2d3542', 4);
    glowAt(c, 250, 985, 180, '#ffd890', 0.26);
    // Grounded reservists & newly kitted troops marching toward waiting troop truck (scaled to truck height)
    const mobK = lockedSoldierScale('truck', 1.18);
    for (let i = 0; i < 6; i++) {
      const x = 140 + i * 76 + ((u * 140 + i * 20) % 44);
      if (i > 3) {
        soldier(s, b, x, 1222, mobK, i, 'none', false, { stance: 'march', noFire: true });
      } else {
        civilian(s, x, 1222, mobK, i, 'pack', false, i);
      }
    }
    truck(s, b, 815, 1215, 1.18, true, 'troops');
    drawMountedFlag(c, b, 92, 1160, 60, t, { mount: 'pole', staffHeight: 260, side: 'blue' });
  },
  AIRSPACE_INTERCEPT_ESCORT(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.72);
    clouds(s, 1160, 6, 0.22);
    // High-altitude contrail ribbons streaming from all 3 aircraft
    const drawTrail = (x: number, y: number, w: number) => {
      const g = c.createLinearGradient(x - 60, y, x - 560, y);
      g.addColorStop(0, 'rgba(232,244,255,0.52)');
      g.addColorStop(1, 'rgba(232,244,255,0)');
      c.strokeStyle = g;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x - 75, y + 6);
      c.lineTo(x - 560, y + 6);
      c.stroke();
    };
    const ry = 895 + Math.sin(t * 1.2) * 12;
    const bx1 = 405 + Math.sin(t * 0.9) * 18;
    const bx2 = 465 + Math.sin(t * 0.9 + 0.6) * 18;
    drawTrail(570, ry, 7);
    drawTrail(bx1, 715, 4);
    drawTrail(bx2, 1110, 4);

    jet(s, r, 570, ry, 1.85, false, 0.55);
    jet(s, b, bx1, 715, 0.95, false, 0.92);
    jet(s, b, bx2, 1110, 0.95, false, 0.92);
    ring(c, 570, ry, 155 + Math.sin(t * 5) * 8, '#ffd24a', 0.35, 2.5);
  },
  MARITIME_WATER_CANNON(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.56);
    clouds(s, 360, 4, 0.16);
    sea(s, 995, '#27779c', '#072235', 9);
    const bobB = Math.sin(t * 2.4 + 240 * 0.01) * 3;
    const bobR = Math.sin(t * 2.4 + 835 * 0.01) * 3;
    ship(s, b, 240, 1105, 0.85, false);
    ship(s, r, 835, 1130, 0.66, true);
    // Bow water-monitor cannon turret mounted cleanly on Blue ship deck
    const nozX = 368;
    const nozY = 1076 + bobB;
    rrect(c, nozX - 10, nozY - 8, 22, 16, 4, '#d8e4f0', 2.5);
    c.strokeStyle = INK;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(nozX + 8, nozY - 2);
    c.lineTo(nozX + 24, nozY - 22);
    c.stroke();
    const startX = nozX + 24;
    const startY = nozY - 22;
    const endX = 765;
    const endY = 1076 + bobR;
    // High-pressure arching water-cannon stream from Blue bow monitor onto Red deck
    c.strokeStyle = 'rgba(220,244,255,0.85)';
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(startX, startY);
    c.quadraticCurveTo((startX + endX) * 0.5, 815, endX, endY);
    c.stroke();
    for (let i = 0; i < 28; i++) {
      const k = (t * 1.35 + i / 28) % 1;
      const x = startX + k * (endX - startX);
      const y = lerp(startY, endY, k) - Math.sin(k * Math.PI) * 215;
      c.fillStyle = `rgba(225,246,255,${0.86 - k * 0.45})`;
      c.beginPath();
      c.arc(x, y, 6 + k * 9, 0, Math.PI * 2);
      c.fill();
    }
    // Bursting white spray cloud on Red ship's deck
    for (let i = 0; i < 8; i++) {
      const sk = (t * 1.8 + i / 8) % 1;
      c.fillStyle = `rgba(235,248,255,${0.62 * (1 - sk)})`;
      c.beginPath();
      c.arc(endX + Math.sin(i * 2.4) * 44 * sk, endY - sk * 72, 14 + sk * 28, 0, Math.PI * 2);
      c.fill();
    }
  },
  MISSILE_PARADE_ERECT(s) {
    const { c, t, u, b } = s;
    const e = ease(clamp01(u / 0.52));
    const launchP = clamp01((u - 0.54) / 0.46);
    const launchAge = (u - 0.54) * s.duration;
    const launchX = dampedImpactOffset(launchAge, 5.5, 'x');
    const launchY = dampedImpactOffset(launchAge, 4.5, 'y');

    c.save();
    c.translate(launchX, launchY);
    backdrop(s, 0.62);
    clouds(s, 340, 4, 0.16);
    skyline(s, 1135, 0.36, '#232c40');
    for (const sx of [260, 820]) {
      const beam = c.createLinearGradient(sx, 1140, sx, 460);
      beam.addColorStop(0, 'rgba(220,238,255,0.22)');
      beam.addColorStop(1, 'rgba(220,238,255,0)');
      c.fillStyle = beam;
      poly(c, [[sx - 24, 1140], [sx - 120, 460], [sx + 120, 460], [sx + 24, 1140]], 'rgba(0,0,0,0)', 0);
      c.fill();
    }
    ground(s, 1135, 0.04);
    roadBand(s, 1165, 130);

    // Lead MLRS/TEL remains erected while rear launcher fires salvo/rocket skyward at u >= 0.54
    const useMlrsRig =
      s.era === 'MODERN' &&
      s.stylePreset !== 'BLOOD_DRAGON_NEON' &&
      s.stylePreset !== 'FLIR_RECON' &&
      Boolean(getMlrsLauncherImages());
    if (useMlrsRig) {
      const podAng = -(0.12 + e * 0.74);
      drawMlrsRig(s, b, 330, 1205, 1.16, podAng, false, e > 0.85, true);
      drawMlrsRig(s, b, 770, 1205, 1.16, podAng, false, launchP > 0, true);
      if (launchP > 0) {
        const mlrsGeom = getMlrsLaunchGeometry(770, 1205, 1.16, podAng, false, s.stylePreset, s.era);
        const exX = mlrsGeom.exhaustX;
        const exY = mlrsGeom.exhaustY;
        const rx = mlrsGeom.muzzleX + Math.cos(podAng) * Math.pow(launchP, 1.15) * 980;
        const ry = mlrsGeom.muzzleY + Math.sin(podAng) * Math.pow(launchP, 1.15) * 980;
        explosionLightSpill25D(c, exX, exY, 220, 1235, '#ff8b2c', 0.92 * (1 - launchP * 0.35));
        for (let sk = 0; sk < 10; sk++) {
          const sf = (launchP * 1.6 + sk * 0.1) % 1;
          c.fillStyle = `rgba(235,242,250,${0.56 * (1 - sf)})`;
          c.beginPath();
          c.arc(exX - Math.cos(podAng) * sf * 95 + Math.sin(sk * 2.1) * 32, exY + 25 - sf * 35, 22 + sf * 48, 0, Math.PI * 2);
          c.fill();
        }
        c.strokeStyle = 'rgba(244,248,255,0.58)';
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(mlrsGeom.muzzleX, mlrsGeom.muzzleY);
        c.lineTo(rx, ry);
        c.stroke();
        drawMlrsRocket(s, b, rx, ry, podAng, 1.18, 0);
      }
    } else {
      truck(s, b, 330, 1205, 1.24, false, 'missile', 0.15 + e * 1.18);
      if (launchP === 0) {
        truck(s, b, 770, 1205, 1.24, false, 'missile', 0.15 + e * 1.18);
      } else {
        truck(s, b, 770, 1205, 1.24, false, 'fuel', 0);
        const lx = 688;
        const ly = lerp(1080, 140, Math.pow(launchP, 1.18));
        explosionLightSpill25D(c, lx, 1160, 260, 1225, '#ff8b2c', 0.92 * (1 - launchP * 0.35));
        for (let sk = 0; sk < 10; sk++) {
          const sf = (launchP * 1.6 + sk * 0.1) % 1;
          c.fillStyle = `rgba(235,242,250,${0.56 * (1 - sf)})`;
          c.beginPath();
          c.arc(lx + Math.sin(sk * 2.1) * (42 + sf * 130), 1168 - sf * 75, 28 + sf * 56, 0, Math.PI * 2);
          c.fill();
        }
        drawMlrsRocket(s, b, lx, ly, -Math.PI / 2, 1.5, 0);
      }
    }
    drawMountedFlag(c, b, 92, 1140, 62, t, { mount: 'pole', staffHeight: 255, side: 'blue' });
    drawMountedFlag(c, b, 988, 1140, 62, t, { mount: 'pole', staffHeight: 255, flip: true, side: 'blue' });
    c.restore();
  },
  BRIDGE_PONTOON_CROSSING(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.58);
    clouds(s, 340, 4, 0.16);
    mountains(s, 1055, shadeHex(LIGHTS[s.p.light].ground, -0.25), 240, 2.9, true);
    // Water channel drawn first so dirt never buries river or pontoons
    sea(s, 1125, '#266987', '#061d2e', 6);
    // Left and right riverbanks with stone riprap edges
    const bankCol = shadeHex(LIGHTS[s.p.light].ground, 0.08);
    poly(c, [[0, 1055], [148, 1075], [122, SCENE_H], [0, SCENE_H]], bankCol, 4);
    poly(c, [[932, 1075], [SCENE_W, 1055], [SCENE_W, SCENE_H], [958, SCENE_H]], bankCol, 4);
    // Floating steel pontoon bridge sections with water wakes & deck treads
    const len = 240 + ease(clamp01(u * 1.4)) * 660;
    for (let x = 100; x < 100 + len; x += 100) {
      // Water foam beneath each pontoon float
      c.fillStyle = 'rgba(215,242,255,0.42)';
      c.fillRect(x - 4, 1150, 104, 7);
      rrect(c, x, 1114, 96, 38, 6, '#586647', 3.5);
      // Deck tread plate rim highlight
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.fillRect(x + 6, 1118, 84, 6);
    }
    const tankX = Math.min(100 + len - 60, 180 + u * 540);
    const dip = Math.sin(t * 6) * 2;
    tank(s, b, tankX, 1096 + dip, 0.62, false, 0, true);
    tank(s, r, 985, 1058, 0.42, true, 0, true);
    drawMastFlag(c, b, 68, 1058, 0.85, t, false, 'blue');
  },
  RADAR_BORDER_WALL(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.62);
    clouds(s, 360, 4, 0.15);
    mountains(s, 1245, '#36404f', 320, 4.6, true);
    ground(s, 1245, 0.02);
    for (let i = 0; i < 4; i++) {
      const x = 170 + i * 246;
      const y = 980 + (i % 2) * 38;
      const col = i < 2 ? b : r;
      // Reinforced radar pylon tower with cross-bracing
      rrect(c, x - 22, y, 44, 240, 5, '#343c4a', 3.5);
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.fillRect(x - 16, y + 6, 8, 228);
      // Rotating radar dish assembly
      c.save();
      c.translate(x, y - 10);
      c.rotate(Math.sin(t * 2.2 + i) * 0.72);
      c.beginPath();
      c.ellipse(0, -30, 16, 62, 0, 0, Math.PI * 2);
      fs(c, col.armorHighlight, 3.5);
      // Feed horn spike
      c.strokeStyle = INK;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(0, -30);
      c.lineTo(28, -30);
      c.stroke();
      c.restore();
      // Pulsing radar acquisition rings & glow
      glowAt(c, x, y - 40, 58, col.tracer, 0.25);
      ring(c, x, y - 40, 48 + ((t * 85 + i * 42) % 170), col.tracer, 0.58, 3);
    }
    drawMountedFlag(c, b, 92, 1255, 52, t, { mount: 'pole', staffHeight: 205, side: 'blue' });
    drawMountedFlag(c, r, 988, 1255, 52, t, { mount: 'pole', staffHeight: 205, flip: true, side: 'red' });
  },
  DIPLOMATIC_EMBASSY_EVAC(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    clouds(s, 360, 4, 0.16);
    ground(s, 1220, 0.04);
    // Neoclassical embassy compound with pediment, marble columns & glowing windows
    contactShadow(c, 380, 1226, 285, 22, 0.45);
    rrect(c, 118, 820, 524, 400, 6, '#d8d0c0', 4.5);
    poly(c, [[94, 820], [380, 712], [666, 820]], '#988c76', 4.5);
    // Vertical stone pilasters & warm-lit arched windows
    for (let i = 0; i < 4; i++) {
      const wx = 162 + i * 116;
      rrect(c, wx, 882, 72, 110, 6, '#2d4560', 3.5);
      c.fillStyle = 'rgba(255,216,138,0.45)';
      c.fillRect(wx + 8, 892, 56, 90);
      rrect(c, wx - 22, 832, 16, 386, 2, '#ece5d6', 2.5);
    }
    // Rooftop burn-bag smoke rising from embassy parapet
    for (let i = 0; i < 5; i++) {
      const sk = (t * 0.55 + i / 5) % 1;
      c.fillStyle = `rgba(62,64,72,${0.38 * (1 - sk)})`;
      c.beginPath();
      c.arc(240 + Math.sin(t + i) * 18, 760 - sk * 180, 22 + sk * 36, 0, Math.PI * 2);
      c.fill();
    }
    drawMountedFlag(c, b, 380, 712, 98, t, { mount: 'pole', staffHeight: 150, side: 'blue' });
    // Extraction chopper searchlight cone & anti-collision strobe illuminating evacuees
    const hx = 800 + u * 60;
    const hy = 585 - u * 110 + Math.sin(t * 3) * 6;
    c.save();
    const extBeam = c.createLinearGradient(hx, hy + 24, hx - 90, 1240);
    extBeam.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
    extBeam.addColorStop(1, 'rgba(254, 249, 195, 0)');
    c.fillStyle = extBeam;
    c.beginPath();
    c.moveTo(hx - 14, hy + 24);
    c.lineTo(hx - 195, 1245);
    c.lineTo(hx + 75, 1245);
    c.lineTo(hx + 18, hy + 24);
    c.closePath();
    c.fill();
    c.restore();

    // Evacuating diplomatic personnel hurrying with animated stride bob toward extraction zone
    for (let i = 0; i < 5; i++) {
      const bob = Math.abs(Math.sin(t * 5.2 + i * 1.1)) * 4.5;
      civilian(s, 665 - i * 58 + u * 75, 1245 - bob, 0.9, t * 2.4 + i, 'suit', false, i);
    }
    // Rotor-wash dust & ambient smoke motes
    dust(c, hx, 1235, 1.15, 6);
    drawAmbientMotes(c, t, 14, '226,232,240', 620, 1230, 18, -14, 0.22);
    heli(s, b, hx, hy, 1.5, false);
    if ((t % 0.9) < 0.14) {
      glowAt(c, hx - 48, hy - 8, 36, '#ef4444', 0.92);
    }
  },
  NIGHT_CURFEW_BLACKOUT(s) {
    const { c, t, u, b, r } = s;
    const comb = resolveAttackerDefender(b, r, s.attackerSide ?? 'B', s.coalitionA, s.coalitionB);
    const patrolTh = comb.defenderTheme;
    backdrop(s, 0.74);
    skyline(s, 1215, Math.max(0, 0.52 - u * 0.52), '#0b1220');
    roadBand(s, 1180, 145);
    for (let i = 0; i < 2; i++) {
      const x = 315 + i * 350;
      // Sweeping volumetric tactical weapon-light beam (zero gunfire during curfew patrol)
      const dir = i ? -1 : 1;
      const g = c.createLinearGradient(x + dir * 40, 1140, x + dir * 350, 1140);
      g.addColorStop(0, 'rgba(255,248,205,0.62)');
      g.addColorStop(0.6, 'rgba(220,240,255,0.18)');
      g.addColorStop(1, 'rgba(220,240,255,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x + dir * 46, 1138);
      c.lineTo(x + dir * 360, 1068 + Math.sin(t * 1.4 + i) * 42);
      c.lineTo(x + dir * 360, 1212 + Math.sin(t * 1.4 + i) * 28);
      c.closePath();
      c.fill();
      glowAt(c, x + dir * 48, 1138, 34, '#fff8cc', 0.85);
      soldier(s, patrolTh, x, 1212, 1.12, i, 'port_arms', !!i, { stance: 'patrol', noFire: true });
    }
    drawAmbientMotes(c, t, 18, '254,243,199', 880, 1240, 16, -6, 0.22);
  },
  DUAL_FLAG_SHOWDOWN(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.64);
    clouds(s, 420, 5, 0.16);
    glowAt(c, CX, 860, 540, '#ffae42', 0.36);
    ground(s, 1260, 0.05);
    for (const [th, x, flip, side] of [[b, 130, false, 'blue'], [r, 950, true, 'red']] as const) {
      contactShadow(c, x, 1266, 36, 10, 0.48);
      // Heavy brushed steel flagpole with top gold finial
      c.strokeStyle = INK;
      c.lineWidth = 18;
      c.beginPath();
      c.moveTo(x, 1264);
      c.lineTo(x, 476);
      c.stroke();
      c.strokeStyle = '#dce2ec';
      c.lineWidth = 8;
      c.stroke();
      c.beginPath();
      c.arc(x, 472, 13, 0, Math.PI * 2);
      fs(c, '#f0c452', 3);
      drawWavingFlag(c, th, x + (flip ? 0 : 4), 495, 340, 212, t, { wind: 1.65, flip, side });
    }
    sparks(c, CX, 940, t, 22, '#ffd070', 260);
  },
  // ─── 65–68 war rooms & palaces ───
  WAR_ROOM_TABLE_SLAM(s) {
    const { c, t, b } = s;
    const cycle = (t * 0.85) % 1;
    // Raise arm (0..0.38), rapid slam down (0.38..0.48), hold impact (0.48..0.78), recover
    const armLift =
      cycle < 0.36
        ? ease(cycle / 0.36)
        : cycle < 0.46
          ? 1 - ease((cycle - 0.36) / 0.1)
          : cycle < 0.78
            ? 0.04
            : ease((cycle - 0.78) / 0.22) * 0.45;
    const hit = cycle >= 0.45 && cycle < 0.68 ? Math.pow(1 - (cycle - 0.45) / 0.23, 1.8) : 0;

    c.save();
    warBase(s);

    // Rear internal faction-b commanders debating across the war room
    officer(s, b, 370, 1045, 1.02, 0.52 + Math.sin(t * 3.2) * 0.12, false, {
      lean: 0.06,
      rimColor: '#76f5c2',
    });
    officer(s, b, 710, 1045, 1.02, 0.45 + Math.cos(t * 2.8) * 0.12, true, {
      lean: 0.06,
      rimColor: '#76f5c2',
    });

    // Heavy cast shadow beneath the command table
    c.fillStyle = 'rgba(0,0,0,0.62)';
    c.beginPath();
    c.ellipse(CX, 1305, 490, 58, 0, 0, Math.PI * 2);
    c.fill();

    // Beveled war-room table slab & dark steel pedestal
    poly(c, [[150, 1085], [930, 1085], [1025, 1270], [55, 1270]], '#1a2422', 5);
    // Table front thickness lip
    poly(c, [[55, 1270], [1025, 1270], [1015, 1296], [65, 1296]], '#0e1415', 4);
    // Recessed glowing holographic table well
    poly(c, [[190, 1102], [890, 1102], [964, 1248], [116, 1248]], '#0b2220', 3.5);

    // Glowing emerald/cyan tactical hologram grid & projected terrain contours
    c.save();
    c.beginPath();
    c.moveTo(190, 1102);
    c.lineTo(890, 1102);
    c.lineTo(964, 1248);
    c.lineTo(116, 1248);
    c.closePath();
    c.clip();

    const holoGlow = c.createRadialGradient(CX, 1175, 20, CX, 1175, 410);
    holoGlow.addColorStop(0, withAlpha('#52f2b8', 0.34 + hit * 0.3));
    holoGlow.addColorStop(0.6, withAlpha('#1c8a72', 0.16));
    holoGlow.addColorStop(1, 'rgba(8,24,22,0)');
    c.fillStyle = holoGlow;
    c.fillRect(100, 1090, 880, 175);

    c.strokeStyle = withAlpha('#6ef5c4', 0.42 + hit * 0.35);
    c.lineWidth = 2;
    for (let i = 0; i <= 10; i++) {
      const f = i / 10;
      c.beginPath();
      c.moveTo(190 + f * 700, 1102);
      c.lineTo(116 + f * 848, 1248);
      c.stroke();
    }
    for (let j = 1; j <= 4; j++) {
      const yy = 1102 + (j / 5) * 146;
      c.beginPath();
      c.moveTo(110, yy);
      c.lineTo(970, yy);
      c.stroke();
    }
    // Projected tactical front & target rings on table glass
    c.strokeStyle = withAlpha('#9bffd8', 0.72);
    c.lineWidth = 2.5;
    c.beginPath();
    c.ellipse(CX, 1175, 190, 42, 0, 0, Math.PI * 2);
    c.ellipse(CX, 1175, 105, 23, 0, 0, Math.PI * 2);
    c.stroke();
    // Tactical chevron markers
    for (let m = 0; m < 4; m++) {
      const mx = 340 + m * 130 + Math.sin(t * 2 + m) * 10;
      const my = 1150 + (m % 2) * 38;
      poly(c, [[mx - 12, my + 8], [mx, my - 9], [mx + 12, my + 8]], '#7bffcc', 1.5);
    }
    c.restore();

    // Upward volumetric hologram projection cone
    const cone = c.createLinearGradient(0, 1170, 0, 910);
    cone.addColorStop(0, withAlpha('#6ef5c4', 0.22 + hit * 0.2));
    cone.addColorStop(1, 'rgba(110,245,196,0)');
    c.fillStyle = cone;
    c.beginPath();
    c.moveTo(220, 1165);
    c.lineTo(860, 1165);
    c.lineTo(740, 920);
    c.lineTo(340, 920);
    c.closePath();
    c.fill();

    // Floating holographic ridge wireframes above table
    c.strokeStyle = withAlpha('#8cffd8', 0.45 + hit * 0.3);
    c.lineWidth = 2;
    for (let l = 0; l < 3; l++) {
      const ly = 1095 - l * 26 - Math.sin(t * 3 + l) * 4;
      c.beginPath();
      c.ellipse(CX, ly, 160 - l * 36, 26 - l * 5, 0, 0, Math.PI * 2);
      c.stroke();
    }

    // Scattered briefing sheets jolting slightly on slam impact
    const jolt = hit * 18;
    c.save();
    c.translate(310, 1195 - jolt * 0.7);
    c.rotate(-0.14 - hit * 0.08);
    rrect(c, -42, -26, 84, 52, 3, '#e8e2d2', 2.5);
    c.restore();
    c.save();
    c.translate(770, 1190 - jolt);
    c.rotate(0.18 + hit * 0.09);
    rrect(c, -44, -26, 88, 52, 3, '#e8e2d2', 2.5);
    c.restore();

    // Foreground senior faction-b commanders leaning aggressively into the table slam
    const leanIn = 0.05 + (1 - armLift) * 0.16;
    officer(s, b, 200, 1165, 1.32, armLift, false, {
      lean: leanIn,
      rimColor: '#8effd6',
      pose: 'slam',
    });
    officer(s, b, 880, 1165, 1.32, 0.55 + Math.sin(t * 2.4) * 0.18, true, {
      lean: 0.09,
      rimColor: '#8effd6',
      pose: 'idle',
    });

    // Slam impact shockwave ring + upward glow flare at left general's fist point
    const impactX = 355;
    const impactY = 1175;
    glowAt(c, impactX, impactY, 210 + hit * 150, '#72f8c8', 0.18 + hit * 0.55);
    if (hit > 0.02) {
      ring(c, impactX, impactY, 28 + (1 - hit) * 290, '#a8ffe0', hit * 0.9, 5);
      ring(c, impactX, impactY, 16 + (1 - hit) * 180, '#ffffff', hit * 0.65, 3);
      sparks(c, impactX, impactY, t * 2, 10, '#a8ffe0', 95);
    }
    c.restore();
  },
  EMERGENCY_CABINET_HUDDLE(s) {
    const { c, t, b } = s;
    warBase(s);

    // Sweeping red-hand wall clock with tick marks, metallic bezel & glass glint
    const clkX = CX;
    const clkY = 505;
    const clkR = 78;
    // Wall drop shadow
    c.fillStyle = 'rgba(0,0,0,0.52)';
    c.beginPath();
    c.arc(clkX + 8, clkY + 12, clkR + 6, 0, Math.PI * 2);
    c.fill();
    // Brushed steel/brass outer case
    const bezelG = c.createLinearGradient(clkX - clkR, clkY - clkR, clkX + clkR, clkY + clkR);
    bezelG.addColorStop(0, '#c8d0dc');
    bezelG.addColorStop(0.5, '#596475');
    bezelG.addColorStop(1, '#202630');
    c.beginPath();
    c.arc(clkX, clkY, clkR + 7, 0, Math.PI * 2);
    c.fillStyle = bezelG;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.stroke();
    // Clock dial
    c.beginPath();
    c.arc(clkX, clkY, clkR - 2, 0, Math.PI * 2);
    fs(c, '#f2efe6', 3);
    // 60 minute ticks & 12 bold hour ticks
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const major = i % 5 === 0;
      c.strokeStyle = major ? '#181e28' : 'rgba(30,36,48,0.45)';
      c.lineWidth = major ? 3.5 : 1.5;
      c.beginPath();
      c.moveTo(clkX + Math.cos(a) * (clkR - (major ? 16 : 9)), clkY + Math.sin(a) * (clkR - (major ? 16 : 9)));
      c.lineTo(clkX + Math.cos(a) * (clkR - 5), clkY + Math.sin(a) * (clkR - 5));
      c.stroke();
    }
    // Hour & minute hands (near midnight crisis tension)
    c.strokeStyle = '#121720';
    c.lineCap = 'round';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(clkX, clkY);
    c.lineTo(clkX + Math.cos(-Math.PI / 2 - 0.14) * 40, clkY + Math.sin(-Math.PI / 2 - 0.14) * 40);
    c.stroke();
    c.lineWidth = 4.2;
    c.beginPath();
    c.moveTo(clkX, clkY);
    c.lineTo(clkX + Math.cos(-Math.PI / 2 - 0.28 + t * 0.05) * 56, clkY + Math.sin(-Math.PI / 2 - 0.28 + t * 0.05) * 56);
    c.stroke();
    // Sweeping red second hand + counterbalance
    const secA = t * 1.9 - Math.PI / 2;
    c.strokeStyle = '#d93228';
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(clkX - Math.cos(secA) * 16, clkY - Math.sin(secA) * 16);
    c.lineTo(clkX + Math.cos(secA) * 62, clkY + Math.sin(secA) * 62);
    c.stroke();
    c.fillStyle = '#d93228';
    c.beginPath();
    c.arc(clkX, clkY, 5.5, 0, Math.PI * 2);
    c.fill();
    // Curved glass glint highlight across clock crystal
    c.save();
    c.beginPath();
    c.arc(clkX, clkY, clkR - 3, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = 'rgba(255,255,255,0.28)';
    c.beginPath();
    c.moveTo(clkX - clkR, clkY - 12);
    c.lineTo(clkX + 10, clkY - clkR);
    c.lineTo(clkX + 46, clkY - clkR);
    c.lineTo(clkX - clkR, clkY + 26);
    c.closePath();
    c.fill();
    c.restore();

    // Rear 3 cabinet commanders/officials (ALL faction b) leaning over the oval table
    officer(s, b, 265, 1085, 1.0, 0.55 + Math.sin(t * 2.2) * 0.12, false, { lean: 0.1, rimColor: '#ffd996' });
    officer(s, b, CX, 1055, 1.04, 0.45 + Math.cos(t * 1.9) * 0.1, false, { lean: 0.04, rimColor: '#ffd996', pose: 'diplomat' });
    officer(s, b, 815, 1085, 1.0, 0.58 + Math.sin(t * 2.5 + 1) * 0.12, true, { lean: 0.1, rimColor: '#ffd996' });

    // Cast shadow beneath oval cabinet table
    c.fillStyle = 'rgba(0,0,0,0.6)';
    c.beginPath();
    c.ellipse(CX, 1280, 445, 76, 0, 0, Math.PI * 2);
    c.fill();

    // Oval mahogany cabinet table with bevel highlight
    const tblG = c.createRadialGradient(CX, 1140, 40, CX, 1185, 430);
    tblG.addColorStop(0, '#5a402c');
    tblG.addColorStop(0.65, '#3b281b');
    tblG.addColorStop(1, '#231710');
    c.beginPath();
    c.ellipse(CX, 1185, 420, 126, 0, 0, Math.PI * 2);
    c.fillStyle = tblG;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 5;
    c.stroke();
    // Overhead rim light along top bevel of table
    c.strokeStyle = 'rgba(255,222,168,0.38)';
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(CX, 1185, 412, 118, 0, Math.PI * 1.08, Math.PI * 1.92);
    c.stroke();

    // Central tactical grid mat on the table
    c.save();
    c.beginPath();
    c.ellipse(CX, 1175, 165, 52, 0, 0, Math.PI * 2);
    fs(c, '#152c2b', 3);
    c.clip();
    c.strokeStyle = withAlpha('#68e8b8', 0.35);
    c.lineWidth = 1.5;
    for (let x = CX - 160; x <= CX + 160; x += 28) {
      c.beginPath();
      c.moveTo(x, 1120);
      c.lineTo(x, 1230);
      c.stroke();
    }
    for (let y = 1130; y <= 1220; y += 22) {
      c.beginPath();
      c.moveTo(CX - 170, y);
      c.lineTo(CX + 170, y);
      c.stroke();
    }
    c.restore();

    // Open classified dossiers with cast table shadows & TOP SECRET stamps
    const drawDossier = (dx: number, dy: number, rot: number) => {
      c.save();
      c.translate(dx, dy);
      c.rotate(rot);
      c.fillStyle = 'rgba(0,0,0,0.42)';
      c.fillRect(-62, -26, 130, 62);
      // Manila folder halves
      rrect(c, -64, -32, 62, 58, 3, '#c8a66e', 2.5);
      rrect(c, 0, -32, 64, 58, 3, '#d7b77e', 2.5);
      // White briefing page inside right half
      rrect(c, 6, -26, 50, 46, 2, '#f2ede0', 1.8);
      c.fillStyle = '#c42b23';
      c.fillRect(12, -21, 36, 6);
      c.fillStyle = 'rgba(30,36,48,0.5)';
      c.fillRect(12, -10, 38, 3.5);
      c.fillRect(12, -2, 32, 3.5);
      c.fillRect(12, 6, 36, 3.5);
      c.restore();
    };
    drawDossier(350, 1170, -0.18);
    drawDossier(725, 1168, 0.2);
    drawDossier(540, 1218, -0.04);

    // Coffee cups with saucers, dark coffee, specular glints & rising steam wisps
    const drawCoffeeCup = (cx: number, cy: number, phase: number) => {
      c.save();
      c.translate(cx, cy);
      // Cast shadow on wood
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.beginPath();
      c.ellipse(5, 8, 22, 9, 0, 0, Math.PI * 2);
      c.fill();
      // Saucer
      c.beginPath();
      c.ellipse(0, 5, 20, 8, 0, 0, Math.PI * 2);
      fs(c, '#d7dde6', 2);
      // Cup body & handle
      c.strokeStyle = '#e8edf4';
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(12, -4, 6, -Math.PI / 2, Math.PI / 2);
      c.stroke();
      rrect(c, -12, -13, 24, 17, 5, '#e8edf4', 2);
      // Dark coffee inside
      c.beginPath();
      c.ellipse(0, -12, 10, 4, 0, 0, Math.PI * 2);
      c.fillStyle = '#2b190f';
      c.fill();
      // Rising steam wisp
      c.strokeStyle = 'rgba(255,255,255,0.28)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-2, -18);
      c.quadraticCurveTo(Math.sin(t * 2.5 + phase) * 8, -32, Math.cos(t * 2 + phase) * 6, -46);
      c.stroke();
      c.restore();
    };
    drawCoffeeCup(265, 1196, 0.3);
    drawCoffeeCup(640, 1138, 1.7);
    drawCoffeeCup(805, 1202, 3.1);

    // Foreground left & right faction-b officials framing the huddle
    officer(s, b, 155, 1185, 1.18, 0.35, false, { lean: 0.14, rimColor: '#ffd996' });
    officer(s, b, 925, 1185, 1.18, 0.38, true, { lean: 0.14, rimColor: '#ffd996' });
  },
  RED_PHONE_HOTLINE(s) {
    const { c, t, u, b } = s;
    warBase(s);

    const ringing = u < 0.7;
    const pickup = ease(clamp01((u - 0.7) / 0.22));
    const ringPulse = ringing ? 0.5 + 0.5 * Math.sin(t * 14) : 0.2;

    // Dramatic red rim light wash synced with phone ring waves
    glowAt(c, CX, 1090, 440, '#ff2626', 0.16 + ringPulse * 0.28);

    // Commander (faction b ONLY — no enemy flag) standing on left side leaning in
    officer(s, b, 195, 1135, 1.25, 0.2, false, {
      lean: 0.08 + pickup * 0.05,
      rimColor: ringing ? '#ff5c5c' : '#ffd2a0',
      hideArm: true,
    });

    // Executive desk surface with cast shadow & wood bevel highlight
    c.fillStyle = 'rgba(0,0,0,0.58)';
    c.fillRect(100, 1175, 880, 165);
    const deskG = c.createLinearGradient(0, 1140, 0, 1320);
    deskG.addColorStop(0, '#5a3d28');
    deskG.addColorStop(0.25, '#3f291b');
    deskG.addColorStop(1, '#21150e');
    rrect(c, 110, 1148, 860, 175, 12, '#3f291b', 5);
    c.save();
    c.beginPath();
    c.roundRect(110, 1148, 860, 175, 12);
    c.clip();
    c.fillStyle = deskG;
    c.fillRect(110, 1148, 860, 175);
    // Leather desk blotter pad
    rrect(c, 270, 1168, 540, 120, 8, '#171c22', 2.5);
    // Pulsing red rim reflection across desk top
    c.fillStyle = withAlpha('#ff3b3b', 0.12 + ringPulse * 0.18);
    c.fillRect(110, 1148, 860, 14);
    c.restore();

    const sh = ringing ? Math.sin(t * 46) * (3 + ringPulse * 3.5) : 0;
    const baseX = CX;
    const baseY = 1138;

    // Cast shadow under phone base & coiled cord
    c.fillStyle = 'rgba(0,0,0,0.58)';
    c.beginPath();
    c.ellipse(baseX + 8, baseY + 54, 152, 24, 0, 0, Math.PI * 2);
    c.fill();

    // Handset position (vibrating on cradle before 0.7, lifted up cleanly after 0.7)
    const handLiftY = -pickup * 105;
    const handLiftX = -pickup * 58;
    const handRot = -pickup * 0.24 + (ringing ? Math.sin(t * 46) * 0.03 : 0);
    const cordStartX = baseX - 118 + handLiftX;
    const cordStartY = baseY - 22 + handLiftY;
    const cordEndX = baseX - 126;
    const cordEndY = baseY + 34;

    // Coiled phone cord with cast shadow and glossy red loops
    c.save();
    const coils = 9;
    const drawCord = (ox: number, oy: number, col: string, lw: number) => {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.lineCap = 'round';
      c.beginPath();
      for (let i = 0; i <= coils * 12; i++) {
        const f = i / (coils * 12);
        const sag = Math.sin(f * Math.PI) * (58 - pickup * 22);
        const cx = cordStartX + (cordEndX - cordStartX) * f - Math.sin(f * Math.PI) * 52;
        const cy = cordStartY + (cordEndY - cordStartY) * f + sag;
        const spiralX = Math.cos(f * coils * Math.PI * 2) * 9;
        const spiralY = Math.sin(f * coils * Math.PI * 2) * 9;
        if (i === 0) c.moveTo(cx + spiralX + ox, cy + spiralY + oy);
        else c.lineTo(cx + spiralX + ox, cy + spiralY + oy);
      }
      c.stroke();
    };
    drawCord(6, 12, 'rgba(0,0,0,0.45)', 7);
    drawCord(0, 0, INK, 8.5);
    drawCord(0, 0, '#b52626', 5);
    drawCord(-1, -1.5, '#ff7878', 1.8);
    c.restore();

    // Sculpted hotline telephone base (Era-switched: WWI Brass Telegraph vs WWII Rotary Phone vs Modern Hotline)
    if (s.era === 'WWI') {
      c.save();
      c.translate(baseX + sh * 0.25, baseY);
      // Mahogany WWI field telegraph box + brass crank magneto handle
      rrect(c, -158, -14, 316, 68, 8, '#5a321a', 4.5);
      rrect(c, -142, -4, 284, 48, 5, '#3b2010', 2.8);
      // Brass crank handle on right side
      c.strokeStyle = '#d4a64a';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(158, 18);
      c.lineTo(192, 18);
      c.lineTo(192, 18 + Math.sin(t * 9) * 20);
      c.stroke();
      // Paper ticker-tape register & scrolling strip
      c.beginPath();
      c.arc(-72, -32, 34, 0, Math.PI * 2);
      fs(c, '#c9973b', 3.5);
      rrect(c, -40, -44, 150, 14, 2, '#f1e5c8', 2.2);
      // Brass Morse tapping key with spark pulse when active
      c.save();
      const tapY = ringing ? Math.max(0, Math.sin(t * 22)) * 6 : 4;
      rrect(c, 32, -22 + tapY, 82, 10, 3, '#e5b94c', 2.8);
      c.beginPath();
      c.arc(108, -17 + tapY, 13, 0, Math.PI * 2);
      fs(c, '#1e293b', 2.6);
      if (ringing && tapY > 3) {
        glowAt(c, 42, -10, 32, '#fde047', 0.85);
      }
      c.restore();
      c.restore();
    } else if (s.era === 'WWII') {
      // 1940s Bakelite Rotary Desk Phone (rotary wheel + zero modern LEDs)
      c.save();
      c.translate(baseX + sh * 0.35, baseY);
      poly(c, [[-136, 48], [-112, -16], [112, -16], [136, 48]], '#1e1b22', 4.5);
      rrect(c, -86, -30, 20, 18, 4, '#334155', 3);
      rrect(c, 66, -30, 20, 18, 4, '#334155', 3);
      // Classic circular rotary finger dial wheel on tilted front
      c.beginPath();
      c.arc(0, 16, 42, 0, Math.PI * 2);
      fs(c, '#cbd5e1', 3.2);
      c.beginPath();
      c.arc(0, 16, 16, 0, Math.PI * 2);
      fs(c, '#1e1b22', 2);
      for (let d = 0; d < 10; d++) {
        const a = -0.35 + d * 0.5;
        c.fillStyle = '#0f172a';
        c.beginPath();
        c.arc(Math.cos(a) * 29, 16 + Math.sin(a) * 29, 4.6, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();

      // Heavy 1940s Bakelite cradle handset
      c.save();
      c.translate(baseX + sh + handLiftX, baseY - 30 + handLiftY);
      c.rotate(handRot);
      rrect(c, -158, -18, 316, 28, 14, '#242029', 4.5);
      rrect(c, -164, -6, 60, 30, 12, '#141118', 4);
      rrect(c, 104, -6, 60, 30, 12, '#141118', 4);
      c.restore();
    } else {
      c.save();
      c.translate(baseX + sh * 0.35, baseY);
      poly(c, [[-136, 48], [-116, -8], [116, -8], [136, 48]], '#a62020', 4.5);
      // Glossy red top rim highlight
      c.strokeStyle = withAlpha('#ff9a9a', 0.65 + ringPulse * 0.3);
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-110, -5);
      c.lineTo(110, -5);
      c.stroke();
      // Cradle prongs
      rrect(c, -88, -22, 22, 18, 4, '#242934', 3);
      rrect(c, 66, -22, 22, 18, 4, '#242934', 3);
      // Dark recessed front keypad/status panel
      rrect(c, -94, 8, 188, 32, 6, '#141922', 3);
      // Glowing indicator LEDs on phone base
      const leds: Array<{ x: number; col: string; on: boolean }> = [
        { x: -66, col: '#ff3030', on: ringing ? Math.sin(t * 14) > -0.2 : true },
        { x: -34, col: '#ff3030', on: ringing ? Math.sin(t * 14 + 1.2) > -0.2 : true },
        { x: -2, col: '#ffae2b', on: true },
        { x: 30, col: '#34e89e', on: !ringing },
      ];
      for (const led of leds) {
        if (led.on) glowAt(c, led.x, 24, 24, led.col, 0.72);
        c.beginPath();
        c.arc(led.x, 24, 6, 0, Math.PI * 2);
        fs(c, led.on ? led.col : '#2a2f38', 2);
      }
      // Silver "DIRECT" engraved plate
      rrect(c, 48, 16, 36, 16, 3, '#c8d0dc', 1.8);
      c.restore();

      // Sculpted red receiver handset
      c.save();
      c.translate(baseX + sh + handLiftX, baseY - 26 + handLiftY);
      c.rotate(handRot);
      // Handset bar + ear/mouth cups
      rrect(c, -158, -18, 316, 30, 15, '#c92a2a', 4.5);
      rrect(c, -162, -6, 62, 28, 12, '#9e1d1d', 4);
      rrect(c, 100, -6, 62, 28, 12, '#9e1d1d', 4);
      // Pulsing crimson specular rim along handset top
      c.strokeStyle = withAlpha('#ffb4b4', 0.65 + ringPulse * 0.35);
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(-136, -13);
      c.lineTo(136, -13);
      c.stroke();
      c.restore();
    }

    // Expanding red ring waves while ringing
    if (ringing) {
      for (let i = 0; i < 4; i++) {
        const k = (t * 1.35 + i / 4) % 1;
        c.strokeStyle = withAlpha('#ff4242', 0.85 * (1 - k));
        c.lineWidth = 4.5;
        c.beginPath();
        c.arc(baseX, baseY - 46, 54 + k * 230, -2.45, -0.68);
        c.stroke();
      }
    }

    // Commander's uniformed forearm & tense hand hovering over the receiver, picking up at u > 0.7
    const hoverBob = ringing ? Math.sin(t * 7) * 6 : 0;
    const hoverDrift = ringing ? Math.cos(t * 3.5) * 2.0 : 0;
    const handX = baseX - 10 + handLiftX * 0.95 + hoverDrift;
    const handY = ringing ? baseY - 96 + hoverBob : baseY - 34 + handLiftY;

    // Soft cast shadow of hovering hand onto the red phone
    c.fillStyle = `rgba(0,0,0,${0.25 + pickup * 0.25})`;
    c.beginPath();
    c.ellipse(handX + 8, baseY - 12, 48, 12, 0, 0, Math.PI * 2);
    c.fill();

    // Articulated forearm extending from left commander into frame
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const shoulderX = 250;
    const shoulderY = 1040;
    const elbowX = 365;
    const elbowY = handY + 26;

    // Sleeve outline + base
    c.strokeStyle = INK;
    c.lineWidth = 46;
    c.beginPath();
    c.moveTo(shoulderX, shoulderY);
    c.quadraticCurveTo(elbowX, elbowY, handX - 44, handY);
    c.stroke();
    c.strokeStyle = b.armor;
    c.lineWidth = 36;
    c.stroke();
    // Red pulsing rim light along underside/top of sleeve
    c.strokeStyle = withAlpha('#ff5c5c', 0.45 + ringPulse * 0.45);
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(shoulderX + 18, shoulderY + 14);
    c.quadraticCurveTo(elbowX, elbowY + 14, handX - 46, handY + 13);
    c.stroke();

    // Crisp shirt cuff & gold rank braid at wrist
    c.save();
    c.translate(handX - 42, handY);
    c.rotate(-0.12 - pickup * 0.12);
    rrect(c, -22, -17, 14, 34, 3, '#e5b84b', 2);
    rrect(c, -8, -15, 14, 30, 3, '#eef2f7', 2);
    // Detailed hand: hovering open/tense before 0.7, gripping handset after 0.7
    rrect(c, 6, -15, 34, 28, 10, '#dbb997', 3);
    const curl = pickup;
    for (let f = 0; f < 4; f++) {
      const fx = 34 + f * 6;
      const fy = -11 + f * 7;
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(34, fy);
      c.quadraticCurveTo(fx + 14, fy + (ringing ? 4 : 12), fx + 12 - curl * 8, fy + 16 + curl * 10);
      c.stroke();
      c.strokeStyle = '#dbb997';
      c.lineWidth = 5.5;
      c.stroke();
    }
    // Red glow bounce on fingertips
    glowAt(c, 42, 6, 42, '#ff4040', 0.25 + ringPulse * 0.35);
    c.restore();
    c.restore();
  },
  GENERAL_MAP_PIN_STRIKE(s) {
    const { c, t, u, b, r } = s;
    const d = ease(clamp01(u * 1.45));
    const impact = d > 0.92 ? clamp01((d - 0.92) / 0.08) : 0;

    c.save();
    warBase(s);

    // General behind the upper-right of the map table (arm drawn separately reaching over table)
    officer(s, b, 865, 970, 1.25, 0.2, true, {
      lean: 0.16,
      rimColor: '#ffd898',
      hideArm: true,
    });

    // Cast shadow beneath map table
    c.fillStyle = 'rgba(0,0,0,0.62)';
    c.beginPath();
    c.ellipse(CX, 1300, 495, 60, 0, 0, Math.PI * 2);
    c.fill();

    // Heavy wooden map table frame
    poly(c, [[110, 945], [970, 945], [1040, 1295], [40, 1295]], '#3a291c', 5.5);
    // Brass corner brackets on frame
    c.fillStyle = '#d4a644';
    for (const [bx, by] of [[116, 950], [948, 950], [50, 1274], [1014, 1274]]) {
      c.fillRect(bx, by, 18, 12);
    }

    // Detailed vector theater map clipped inside table surface
    c.save();
    c.beginPath();
    c.moveTo(136, 968);
    c.lineTo(944, 968);
    c.lineTo(1002, 1272);
    c.lineTo(78, 1272);
    c.closePath();
    c.clip();

    // Deep cartographic sea water
    const seaG = c.createLinearGradient(0, 968, 0, 1272);
    seaG.addColorStop(0, '#142c40');
    seaG.addColorStop(1, '#0e1f30');
    c.fillStyle = seaG;
    c.fillRect(70, 960, 940, 320);

    // Western Blue (b) landmass with irregular coastline
    c.beginPath();
    c.moveTo(70, 960);
    c.lineTo(475, 960);
    c.lineTo(498, 1005);
    c.lineTo(462, 1048);
    c.lineTo(518, 1098);
    c.lineTo(486, 1145);
    c.lineTo(524, 1198);
    c.lineTo(470, 1242);
    c.lineTo(492, 1280);
    c.lineTo(70, 1280);
    c.closePath();
    c.fillStyle = '#243c3c';
    c.fill();
    c.fillStyle = withAlpha(b.primary, 0.28);
    c.fill();
    c.strokeStyle = '#7db0c8';
    c.lineWidth = 3;
    c.stroke();

    // Eastern Red (r) landmass / peninsula with irregular coastline
    c.beginPath();
    c.moveTo(1010, 960);
    c.lineTo(585, 960);
    c.lineTo(564, 1012);
    c.lineTo(604, 1054);
    c.lineTo(558, 1106);
    c.lineTo(596, 1152);
    c.lineTo(548, 1205);
    c.lineTo(615, 1248);
    c.lineTo(592, 1280);
    c.lineTo(1010, 1280);
    c.closePath();
    c.fillStyle = '#3c2a2c';
    c.fill();
    c.fillStyle = withAlpha(r.primary, 0.3);
    c.fill();
    c.strokeStyle = '#c88c8c';
    c.lineWidth = 3;
    c.stroke();

    // Coastal island in strait
    poly(c, [[522, 1030], [546, 1022], [552, 1048], [528, 1056]], '#2f4542', 2);

    // Vector mountain ridges (shaded chevrons on both theaters)
    const ridges: Array<[number, number, number]> = [
      [255, 1050, 34], [295, 1082, 40], [335, 1044, 30], [215, 1155, 38], [268, 1185, 32],
      [755, 1045, 36], [805, 1078, 42], [848, 1038, 30], [790, 1170, 38], [845, 1200, 34],
    ];
    for (const [mx, my, ms] of ridges) {
      poly(c, [[mx - ms, my + ms * 0.45], [mx, my - ms * 0.45], [mx, my + ms * 0.45]], 'rgba(220,235,245,0.22)', 1.5);
      poly(c, [[mx, my - ms * 0.45], [mx + ms, my + ms * 0.45], [mx, my + ms * 0.45]], 'rgba(8,14,22,0.38)', 1.5);
    }

    // Sector grid lines & alphanumeric tactical coordinates
    c.strokeStyle = 'rgba(200,230,255,0.16)';
    c.lineWidth = 1.5;
    for (let i = 1; i < 8; i++) {
      const f = i / 8;
      c.beginPath();
      c.moveTo(136 + f * 808, 968);
      c.lineTo(78 + f * 924, 1272);
      c.stroke();
    }
    for (let j = 1; j < 4; j++) {
      const yy = 968 + (j / 4) * 304;
      c.beginPath();
      c.moveTo(78, yy);
      c.lineTo(1002, yy);
      c.stroke();
    }
    c.fillStyle = 'rgba(220,240,255,0.38)';
    c.font = '600 18px "JetBrains Mono", monospace';
    c.fillText('SEC-A2', 160, 1002);
    c.fillText('SEC-C4', 655, 1002);
    c.fillText('SEC-D7', 845, 1248);

    // Blue (b) vs Red (r) contested frontlines
    c.lineWidth = 5;
    c.setLineDash([14, 9]);
    c.strokeStyle = withAlpha(b.highlight, 0.92);
    c.beginPath();
    c.moveTo(452, 978);
    c.quadraticCurveTo(492, 1095, 456, 1262);
    c.stroke();

    c.strokeStyle = withAlpha(r.highlight, 0.92);
    c.beginPath();
    c.moveTo(598, 978);
    c.quadraticCurveTo(564, 1105, 608, 1262);
    c.stroke();
    c.setLineDash([]);

    // Strategic strike vector arrow from Blue to Red target sector
    const tx = 682;
    const ty = 1126;
    c.strokeStyle = withAlpha('#ffd24a', 0.65);
    c.lineWidth = 3.5;
    c.setLineDash([10, 8]);
    c.lineDashOffset = -t * 36;
    c.beginPath();
    c.moveTo(410, 1110);
    c.quadraticCurveTo(540, 1055, tx, ty);
    c.stroke();
    c.setLineDash([]);

    // Spotlight glow on target sector intensifying upon pin strike
    glowAt(c, tx, ty, 190 + impact * 130, '#ff4242', 0.14 + impact * 0.42);
    glowAt(c, tx, ty, 110 + impact * 70, '#ffd480', 0.1 + impact * 0.28);

    // Expanding target rings once pin is driven in
    if (impact > 0.1) {
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.85 + i / 3) % 1;
        c.strokeStyle = withAlpha('#ff3d3d', 0.9 * (1 - k) * impact);
        c.lineWidth = 4;
        c.beginPath();
        c.ellipse(tx, ty, 18 + k * 195, 9 + k * 78, 0, 0, Math.PI * 2);
        c.stroke();
      }
    }

    // Cast shadow of the reaching forearm & pin on the map surface
    const pinLift = (1 - d) * 190;
    c.fillStyle = `rgba(0,0,0,${0.18 + d * 0.34})`;
    c.beginPath();
    c.ellipse(tx + 12 + pinLift * 0.22, ty + 8 + pinLift * 0.12, 24 + (1 - d) * 18, 9 + (1 - d) * 6, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.28)';
    c.lineWidth = 44;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(1010, 1090);
    c.lineTo(tx + 55 + pinLift * 0.2, ty + 18 + pinLift * 0.14);
    c.stroke();
    c.restore();

    // Glowing red target pin driven into (tx, ty)
    const pinTipY = ty - pinLift;
    c.save();
    c.translate(tx, pinTipY);
    // Steel needle
    c.strokeStyle = '#dfe6f0';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -48);
    c.stroke();
    // Glowing crimson pin head
    glowAt(c, 0, -68, 64, '#ff3030', 0.45 + impact * 0.45);
    c.beginPath();
    c.arc(0, -68, 22, 0, Math.PI * 2);
    fs(c, '#e63232', 4);
    // Specular glint on pin dome
    c.fillStyle = 'rgba(255,220,220,0.8)';
    c.beginPath();
    c.arc(-7, -75, 6, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // General's uniformed forearm & gloved hand reaching over the table to drive the pin
    const handX = tx + 10;
    const handY = pinTipY - 78;
    const armRootX = 1030;
    const armRootY = 890 - pinLift * 0.25;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // Sleeve outer stroke & base fill
    c.strokeStyle = INK;
    c.lineWidth = 64;
    c.beginPath();
    c.moveTo(armRootX, armRootY);
    c.quadraticCurveTo(860, handY - 12, handX + 54, handY + 4);
    c.stroke();
    c.strokeStyle = b.armor;
    c.lineWidth = 52;
    c.stroke();
    // Crisp top spotlight rim light along general's sleeve
    c.strokeStyle = 'rgba(255,226,174,0.68)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(armRootX - 10, armRootY - 22);
    c.quadraticCurveTo(860, handY - 35, handX + 52, handY - 19);
    c.stroke();
    // Gold general cuff braid & shirt cuff
    c.save();
    c.translate(handX + 46, handY + 2);
    c.rotate(-0.14);
    rrect(c, 8, -25, 16, 50, 3, '#e5b84b', 2.5);
    rrect(c, -5, -22, 14, 44, 3, '#eef2f7', 2);
    // Dark tactical/dress leather gloved hand pinching the pin head
    rrect(c, -48, -22, 46, 42, 14, '#1f2530', 3.5);
    // Gloved thumb & index finger gripping pin dome
    rrect(c, -62, -16, 26, 15, 7, '#2a3240', 3);
    rrect(c, -56, 2, 24, 15, 7, '#181d26', 3);
    // Rim highlight across gloved knuckles
    c.strokeStyle = 'rgba(255,220,180,0.55)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-42, -18);
    c.lineTo(-8, -18);
    c.stroke();
    c.restore();
    c.restore();

    c.restore();
  },
  MAP_PIN_STRIKE(s) {
    const comb = resolveAttackerDefender(s.b, s.r, s.attackerSide ?? 'B', s.coalitionA, s.coalitionB);
    drawTacticalBallisticMap2D(s.c, SCENE_W, SCENE_H, {
      u: s.u,
      t: s.t,
      attackerTheme: comb.attackerTheme,
      defenderTheme: comb.defenderTheme,
      attackerIso: comb.attackerCodes[0],
      defenderIso: comb.defenderCodes[0],
      narration: s.narration,
      outcomeVariant: s.outcomeVariant,
      stylePreset: s.stylePreset,
    });
  },
  // ─── 69–71 industry & scramble ───
  SHELL_FACTORY_LINE(s) {
    const { c, t, b } = s;
    // Industrial munitions plant interior (faction `b` ONLY — zero enemy `r` flags!)
    const wallG = c.createLinearGradient(0, 0, 0, SCENE_H);
    wallG.addColorStop(0, '#161b24');
    wallG.addColorStop(0.55, '#222834');
    wallG.addColorStop(1, '#12161e');
    c.fillStyle = wallG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Overhead steel roof trusses & hanging warm industrial sodium lamps
    for (let x = 0; x < SCENE_W; x += 180) {
      c.strokeStyle = '#11161f';
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(x, 310);
      c.lineTo(x + 90, 420);
      c.lineTo(x + 180, 310);
      c.stroke();
    }
    for (const lx of [240, CX, 840]) {
      poly(c, [[lx - 34, 415], [lx + 34, 415], [lx + 48, 438], [lx - 48, 438]], '#323a48', 3);
      glowAt(c, lx, 465, 220, '#ffcb72', 0.24);
    }

    // Background steel factory columns & heavy gantry rail beam
    for (const px of [110, 970]) {
      rrect(c, px - 46, 360, 92, 920, 4, '#1b212c', 4);
      c.fillStyle = 'rgba(255,255,255,0.08)';
      c.fillRect(px - 36, 368, 12, 904);
    }
    rrect(c, 60, 490, 960, 46, 6, '#394252', 4.5);
    // Hazard stripes on overhead gantry rail
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i % 2 === 0 ? '#e6b234' : '#1b2029';
      c.fillRect(100 + i * 74, 524, 74, 12);
    }

    // Steel roller conveyor track & shadowed base
    rrect(c, 0, 1178, SCENE_W, 52, 4, '#2d3442', 4);
    c.fillStyle = '#485266';
    c.fillRect(0, 1178, SCENE_W, 12);
    for (let rx = ((t * 140) % 44); rx < SCENE_W; rx += 44) {
      c.beginPath();
      c.arc(rx, 1198, 9, 0, Math.PI * 2);
      fs(c, '#6c778c', 2.5);
    }

    // Moving line of 155mm brass artillery shells with faction `b` band & rim speculars
    const shellXs: number[] = [];
    for (let i = 0; i < 6; i++) {
      const x = ((t * 130 + i * 196) % 1176) - 60;
      shellXs.push(x + 20);
      contactShadow(c, x + 20, 1178, 24, 6, 0.45);
      // Machined brass shell body with cel-shaded metallic sheen
      rrect(c, x, 1086, 40, 92, 8, '#c89b3c', 3.5);
      c.fillStyle = 'rgba(255,242,190,0.42)';
      c.fillRect(x + 6, 1090, 8, 84);
      c.fillStyle = 'rgba(0,0,0,0.24)';
      c.fillRect(x + 28, 1090, 10, 84);
      // Steel ogive nosecone & fuze tip
      poly(c, [[x, 1088], [x + 20, 1034], [x + 40, 1088]], '#cfd7e4', 3.5);
      poly(c, [[x + 15, 1046], [x + 20, 1030], [x + 25, 1046]], '#e6b234', 2);
      // Faction `b` identification ring
      c.fillStyle = b.primary;
      c.fillRect(x + 2, 1122, 36, 12);
    }

    // Articulated yellow robotic gantry welding arm lowering right onto the active brass shell!
    const nearestX = shellXs.reduce((best, sx) => (Math.abs(sx - CX) < Math.abs(best - CX) ? sx : best), CX);
    const trackX = CX + (nearestX - CX) * 0.55;
    const weldCycle = 0.5 + 0.5 * Math.sin(t * 5.2);
    const tipY = 1005 + weldCycle * 62; // lowers directly onto shell shoulder/ogive at y=1067
    const isWelding = weldCycle > 0.65;

    // Overhead carriage trolley
    rrect(c, trackX - 54, 482, 108, 66, 8, '#e3a72f', 4);
    // Hydraulic upper & lower articulated arm links
    const elbowX = trackX + 58;
    const elbowY = 760 + weldCycle * 22;
    c.lineCap = 'round';
    c.strokeStyle = INK;
    c.lineWidth = 24;
    c.beginPath();
    c.moveTo(trackX, 544);
    c.lineTo(elbowX, elbowY);
    c.lineTo(trackX, tipY - 26);
    c.stroke();
    c.strokeStyle = '#e6ad34';
    c.lineWidth = 14;
    c.stroke();
    // Elbow & wrist rotary servo joints
    for (const [jx, jy] of [[elbowX, elbowY], [trackX, tipY - 26]] as const) {
      c.beginPath();
      c.arc(jx, jy, 18, 0, Math.PI * 2);
      fs(c, '#2d3442', 3.5);
    }
    // Welding torch nozzle
    poly(c, [[trackX - 10, tipY - 24], [trackX + 10, tipY - 24], [trackX + 4, tipY], [trackX - 4, tipY]], '#8f9db2', 3);

    // Blinding welding arc & flying orange-gold slag sparks on contact!
    if (isWelding) {
      glowAt(c, trackX, tipY + 6, 200, '#ff9830', 0.48);
      glowAt(c, trackX, tipY + 6, 84, '#d8f4ff', 0.92);
      sparks(c, trackX, tipY + 6, t, 18, '#ffd468', 110);
    }

    // Single-nation faction `b` banner & mounted flag ONLY
    drawMountedFlag(c, b, 138, 1265, 64, t, { mount: 'pole', staffHeight: 275, side: 'blue' });
  },
  JET_HANGAR_SCRAMBLE(s) {
    const { c, t, u, b } = s;
    c.save();
    backdrop(s, 0.62);
    clouds(s, 360, 4, 0.16);
    parallaxMidground25D(s, 1240, { samSilhouettes: true, smokePlumes: 2, shiftDir: -1 });
    ground(s, 1240, 0.03);
    const apron = c.createLinearGradient(0, 1240, 0, SCENE_H);
    apron.addColorStop(0, '#323946');
    apron.addColorStop(1, '#1b2029');
    c.fillStyle = apron;
    c.fillRect(0, 1240, SCENE_W, SCENE_H - 1240);

    // Hardened arched concrete aircraft shelter (HAS) with angled 2.5D shadow
    angledShadow25D(c, CX, 1254, 495, 30, 32, 0.54);
    poly(c, [[52, 1245], [52, 760], [180, 610], [900, 610], [1028, 760], [1028, 1245]], '#4a5363', 5);
    c.fillStyle = 'rgba(255,255,255,0.14)';
    c.fillRect(180, 614, 720, 12);
    rrect(c, 146, 756, 788, 488, 6, '#131822', 5);
    for (const lx of [320, CX, 760]) {
      rrect(c, lx - 44, 770, 88, 14, 3, '#fff0c2', 2);
      glowAt(c, lx, 830, 220, '#ffcf7a', 0.24);
    }

    // Spinning crimson scramble klaxon beacon above shelter door
    const pulse = 0.5 + 0.5 * Math.sin(t * 10);
    rrect(c, CX - 22, 668, 44, 34, 8, pulse > 0.5 ? '#ff3c3c' : '#6c1e1e', 3);
    glowAt(c, CX, 685, 200, '#ff3030', 0.34 + 0.46 * pulse);

    // Afterburning Blue fighter scrambling rapidly with radial tarmac exhaust spill
    const jx = 290 + ease(u) * 510;
    if (u > 0.32) {
      explosionLightSpill25D(c, jx - 175, 1185, 210, 1265, '#ff9830', 0.72);
      sparks(c, jx - 165, 1205, t, 14, '#ffbe55', 110);
    }
    angledShadow25D(c, jx, 1248, 192, 24, 28, 0.56);
    jet(s, b, jx, 1180, 1.65, false, u > 0.35 ? 1.15 : 0.25);

    angledShadow25D(c, 192, 1292, 22, 6, 12, 0.45);
    angledShadow25D(c, 888, 1292, 22, 6, 12, 0.45);
    soldier(s, b, 192, 1272, 0.78, 0, 'rifle', false, { stance: 'low_ready', noFire: true });
    soldier(s, b, 888, 1272, 0.78, 2, 'rifle', true, { stance: 'low_ready', noFire: true });
    c.restore();
  },
  PORT_BLOCKADE_YARD(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.56);
    clouds(s, 360, 4, 0.16);
    // Open harbor channel water
    sea(s, 960, '#24739a', '#062032', 6);

    // Distant commercial/naval ships framed cleanly in the open harbor channel
    ship(s, r, 465 + u * 55, 1085, 0.72, false);
    ship(s, b, 895, 1110, 0.62, true);

    // Glowing maritime blockade perimeter line across the harbor channel
    c.strokeStyle = '#ffd24a';
    c.setLineDash([20, 14]);
    c.lineWidth = 4.5;
    c.lineDashOffset = -t * 42;
    c.beginPath();
    c.moveTo(695, 965);
    c.lineTo(695, 1215);
    c.stroke();
    c.setLineDash([]);

    // Solid reinforced concrete quay pier / dock wall cleanly UNDER the container yard & crane legs (nothing floats!)
    // Timber/concrete pilings descending into harbor water
    for (let px = 34; px <= 830; px += 76) {
      rrect(c, px, 1245, 24, 85, 3, '#2d333d', 3);
      c.fillStyle = 'rgba(210,238,255,0.35)';
      c.fillRect(px - 6, 1296, 36, 5);
    }
    // Main concrete pier apron slab extending across foreground
    poly(c, [[0, 1215], [855, 1215], [880, 1265], [0, 1265]], '#68717f', 4);
    rrect(c, 0, 1256, SCENE_W, SCENE_H - 1256, 0, '#454d5a', 0);
    // Bright concrete dock curb & yellow safety stripe
    c.fillStyle = '#e6b83a';
    c.fillRect(0, 1217, 852, 8);

    // Grounded stacked intermodal shipping containers resting squarely on the concrete pier
    const colors = [b.primary, '#c79a3c', '#3c6382', '#9e3b33', '#4b6858'];
    for (let i = 0; i < 6; i++) {
      const cx = 36 + i * 86;
      const tiers = (i % 2) + 1;
      contactShadow(c, cx + 40, 1236, 44, 7, 0.42);
      for (let tier = 0; tier < tiers; tier++) {
        const cy = 1188 - tier * 46;
        const col = colors[(i + tier * 2) % colors.length];
        rrect(c, cx, cy, 80, 46, 3, col, 3.5);
        // Corrugated steel vertical ribs & top rim light
        c.strokeStyle = 'rgba(0,0,0,0.26)';
        c.lineWidth = 2;
        for (let rib = 12; rib < 72; rib += 12) {
          c.beginPath();
          c.moveTo(cx + rib, cy + 4);
          c.lineTo(cx + rib, cy + 42);
          c.stroke();
        }
        c.fillStyle = 'rgba(255,255,255,0.22)';
        c.fillRect(cx + 3, cy + 3, 74, 5);
      }
    }

    // Giant port gantry crane anchored squarely onto the concrete pier rails (x = 590..790, y = 1235)
    c.save();
    // Crane shadow on concrete deck
    contactShadow(c, 690, 1238, 125, 14, 0.48);
    // Steel A-frame gantry legs & cross-braces
    c.strokeStyle = INK;
    c.lineWidth = 16;
    c.beginPath();
    c.moveTo(598, 1234);
    c.lineTo(626, 748);
    c.lineTo(768, 748);
    c.lineTo(796, 1234);
    // Cantilevered harbor boom extending out over the channel
    c.moveTo(520, 748);
    c.lineTo(955, 748);
    // Support cable stays to crane apex
    c.moveTo(697, 650);
    c.lineTo(540, 748);
    c.moveTo(697, 650);
    c.lineTo(935, 748);
    c.moveTo(626, 748);
    c.lineTo(697, 650);
    c.lineTo(768, 748);
    c.stroke();
    c.strokeStyle = '#dca92e';
    c.lineWidth = 8;
    c.stroke();
    // Operator cab & suspended container spreader
    rrect(c, 744, 756, 46, 34, 4, '#242b36', 3);
    const trolleyX = 835 + Math.sin(t * 1.1) * 32;
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(trolleyX - 18, 754);
    c.lineTo(trolleyX - 18, 868);
    c.moveTo(trolleyX + 18, 754);
    c.lineTo(trolleyX + 18, 868);
    c.stroke();
    rrect(c, trolleyX - 30, 868, 60, 14, 3, '#dca92e', 3);
    c.restore();

    drawMountedFlag(c, b, 92, 1245, 58, t, { mount: 'pole', staffHeight: 240, side: 'blue' });
  },
  // ─── 72–74 media & cyber ───
  BREAKING_NEWS_BROADCAST(s) {
    const { c, t, b, r } = s;
    // Deep broadcast studio room shell
    const bgG = c.createLinearGradient(0, 0, 0, SCENE_H);
    bgG.addColorStop(0, '#070d18');
    bgG.addColorStop(0.5, '#0e192d');
    bgG.addColorStop(1, '#060a12');
    c.fillStyle = bgG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Main broadcast frame screen
    rrect(c, 74, 415, 932, 855, 18, '#0c1526', 6);

    c.save();
    c.beginPath();
    c.roundRect(78, 419, 924, 847, 15);
    c.clip();

    // Glowing studio backdrop panels & architectural light columns
    const studioG = c.createRadialGradient(CX, 720, 40, CX, 760, 560);
    studioG.addColorStop(0, '#1d375c');
    studioG.addColorStop(0.55, '#0f1d35');
    studioG.addColorStop(1, '#08101e');
    c.fillStyle = studioG;
    c.fillRect(78, 419, 924, 847);

    // Studio vertical accent pillars & subtle world grid lines
    for (const px of [140, 260, 820, 940]) {
      c.fillStyle = 'rgba(80,155,255,0.08)';
      c.fillRect(px, 419, 14, 720);
      c.fillStyle = 'rgba(130,195,255,0.22)';
      c.fillRect(px + 5, 419, 3, 720);
    }
    c.strokeStyle = 'rgba(120,185,255,0.1)';
    c.lineWidth = 1.5;
    for (let y = 470; y < 1050; y += 56) {
      c.beginPath();
      c.moveTo(80, y);
      c.lineTo(1000, y);
      c.stroke();
    }

    // Glowing studio glass monitor behind anchor's right shoulder: "CONFLICT ALERT" tactical map
    const monX = 562;
    const monY = 478;
    const monW = 398;
    const monH = 324;
    // Monitor drop shadow
    c.fillStyle = 'rgba(0,0,0,0.48)';
    c.fillRect(monX + 10, monY + 12, monW, monH);
    rrect(c, monX, monY, monW, monH, 10, '#0a1829', 4);
    // Red CONFLICT ALERT header bar
    c.fillStyle = '#c92323';
    c.fillRect(monX + 4, monY + 4, monW - 8, 42);
    c.fillStyle = '#ffffff';
    c.font = '800 26px "Barlow Condensed", sans-serif';
    c.fillText('CONFLICT ALERT // THEATER LIVE', monX + 18, monY + 34);
    // Tactical map inside monitor
    c.save();
    c.beginPath();
    c.rect(monX + 8, monY + 50, monW - 16, monH - 58);
    c.clip();
    c.fillStyle = '#0d2238';
    c.fillRect(monX + 8, monY + 50, monW - 16, monH - 58);
    // Blue vs Red landmasses inside tactical map monitor
    poly(c, [[monX, monY + 50], [monX + 195, monY + 50], [monX + 215, monY + 145], [monX + 182, monY + 230], [monX + 205, monY + 330], [monX, monY + 330]], withAlpha(b.primary, 0.45), 2);
    poly(c, [[monX + 400, monY + 50], [monX + 235, monY + 50], [monX + 225, monY + 150], [monX + 252, monY + 240], [monX + 228, monY + 330], [monX + 400, monY + 330]], withAlpha(r.primary, 0.48), 2);
    // Tactical grid + pulsing conflict blips
    c.strokeStyle = 'rgba(130,210,255,0.18)';
    c.lineWidth = 1;
    for (let gx = monX + 40; gx < monX + monW; gx += 44) {
      c.beginPath();
      c.moveTo(gx, monY + 50);
      c.lineTo(gx, monY + monH);
      c.stroke();
    }
    const blipPulse = (t * 1.4) % 1;
    ring(c, monX + 226, monY + 165, 10 + blipPulse * 56, '#ff4242', 0.9 * (1 - blipPulse), 3);
    ring(c, monX + 250, monY + 225, 8 + ((blipPulse + 0.5) % 1) * 44, '#ffae3b', 0.85 * (1 - ((blipPulse + 0.5) % 1)), 2.5);
    c.fillStyle = '#ff4242';
    c.beginPath();
    c.arc(monX + 226, monY + 165, 6, 0, Math.PI * 2);
    c.arc(monX + 250, monY + 225, 5, 0, Math.PI * 2);
    c.fill();
    // Sweep line
    const sweepX = monX + 12 + ((t * 95) % (monW - 24));
    c.strokeStyle = 'rgba(110,220,255,0.35)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(sweepX, monY + 50);
    c.lineTo(sweepX, monY + monH);
    c.stroke();
    c.restore();

    // Pulsing red "LIVE" badge in upper-left of broadcast feed
    const livePulse = 0.5 + 0.5 * Math.sin(t * 7);
    rrect(c, 114, 464, 152, 48, 6, '#cc2020', 3);
    glowAt(c, 140, 488, 22, '#ff6060', 0.4 + livePulse * 0.45);
    c.fillStyle = withAlpha('#ffffff', 0.55 + livePulse * 0.45);
    c.beginPath();
    c.arc(140, 488, 8, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = '800 32px "Barlow Condensed", sans-serif';
    c.fillText('LIVE', 162, 499);

    // Sharp news presenter silhouette (hair, eyes/brow, suit lapels, shirt collar, tie, rim light)
    const anchorX = 408;
    const anchorY = 1045;
    // Studio halo behind presenter shoulders
    glowAt(c, anchorX, 820, 290, '#4fa3ff', 0.24);

    // Suit torso & structured shoulders
    const suitG = c.createLinearGradient(anchorX - 160, 880, anchorX + 160, 1080);
    suitG.addColorStop(0, '#1f2b42');
    suitG.addColorStop(0.55, '#151e30');
    suitG.addColorStop(1, '#0c121f');
    c.beginPath();
    c.moveTo(anchorX - 170, anchorY + 20);
    c.quadraticCurveTo(anchorX - 158, 905, anchorX - 64, 882);
    c.lineTo(anchorX + 64, 882);
    c.quadraticCurveTo(anchorX + 158, 905, anchorX + 170, anchorY + 20);
    c.closePath();
    c.fillStyle = suitG;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 4.5;
    c.stroke();

    // Crisp white dress shirt V & collar + knotted red broadcast tie
    poly(c, [[anchorX - 42, 882], [anchorX + 42, 882], [anchorX + 16, 1018], [anchorX - 16, 1018]], '#eef3fa', 2.5);
    // Shirt collar wings
    poly(c, [[anchorX - 42, 880], [anchorX - 10, 888], [anchorX - 24, 916]], '#ffffff', 2);
    poly(c, [[anchorX + 42, 880], [anchorX + 10, 888], [anchorX + 24, 916]], '#ffffff', 2);
    // Tie knot & blade
    poly(c, [[anchorX - 11, 892], [anchorX + 11, 892], [anchorX + 8, 912], [anchorX - 8, 912]], '#b81f24', 2);
    poly(c, [[anchorX - 8, 912], [anchorX + 8, 912], [anchorX + 15, 1018], [anchorX - 15, 1018]], '#d42a2f', 2);
    // Suit lapels
    poly(c, [[anchorX - 66, 884], [anchorX - 36, 884], [anchorX - 14, 1016], [anchorX - 58, 962]], '#263450', 2.5);
    poly(c, [[anchorX + 66, 884], [anchorX + 36, 884], [anchorX + 14, 1016], [anchorX + 58, 962]], '#1d2940', 2.5);
    // Pocket square accent
    poly(c, [[anchorX + 66, 956], [anchorX + 94, 952], [anchorX + 92, 966], [anchorX + 66, 966]], '#eef3fa', 1.5);

    // Neck & sculpted presenter head
    rrect(c, anchorX - 24, 840, 48, 52, 12, '#c59e7d', 3);
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath();
    c.ellipse(anchorX, 856, 26, 12, 0, 0, Math.PI * 2);
    c.fill();

    // Ears
    c.beginPath();
    c.ellipse(anchorX - 62, 774, 11, 18, 0, 0, Math.PI * 2);
    c.ellipse(anchorX + 62, 774, 11, 18, 0, 0, Math.PI * 2);
    fs(c, '#cea785', 3);

    // Sculpted jaw & face
    c.beginPath();
    c.moveTo(anchorX - 58, 748);
    c.quadraticCurveTo(anchorX - 60, 825, anchorX - 22, 852);
    c.quadraticCurveTo(anchorX, 862, anchorX + 22, 852);
    c.quadraticCurveTo(anchorX + 60, 825, anchorX + 58, 748);
    c.quadraticCurveTo(anchorX + 56, 688, anchorX, 688);
    c.quadraticCurveTo(anchorX - 56, 688, anchorX - 58, 748);
    c.closePath();
    fs(c, '#deb998', 4);

    // Right-side cheek contour shadow
    c.save();
    c.clip();
    c.fillStyle = 'rgba(22,18,32,0.18)';
    c.fillRect(anchorX + 8, 686, 56, 180);
    c.restore();

    // Styled broadcast hair with parted volume & rim glint
    c.beginPath();
    c.moveTo(anchorX - 60, 756);
    c.quadraticCurveTo(anchorX - 68, 692, anchorX - 18, 676);
    c.quadraticCurveTo(anchorX + 36, 668, anchorX + 64, 706);
    c.quadraticCurveTo(anchorX + 66, 738, anchorX + 56, 756);
    c.quadraticCurveTo(anchorX + 48, 722, anchorX + 22, 718);
    c.quadraticCurveTo(anchorX - 16, 714, anchorX - 48, 730);
    c.closePath();
    fs(c, '#1c212c', 3.5);

    // Defined brows, eyes, nose bridge & speaking mouth
    c.strokeStyle = '#1c1816';
    c.lineWidth = 4.5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(anchorX - 38, 755);
    c.lineTo(anchorX - 12, 758);
    c.moveTo(anchorX + 12, 758);
    c.lineTo(anchorX + 38, 755);
    c.stroke();
    // Eyes
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.ellipse(anchorX - 24, 772, 10, 5.5, 0, 0, Math.PI * 2);
    c.ellipse(anchorX + 24, 772, 10, 5.5, 0, 0, Math.PI * 2);
    c.fill();
    const isBlink = (t % 3.4) > 3.24;
    if (isBlink) {
      c.strokeStyle = '#141820';
      c.lineWidth = 3.2;
      c.beginPath();
      c.moveTo(anchorX - 31, 772);
      c.lineTo(anchorX - 15, 772);
      c.moveTo(anchorX + 15, 772);
      c.lineTo(anchorX + 31, 772);
      c.stroke();
    } else {
      c.fillStyle = '#141820';
      c.beginPath();
      c.arc(anchorX - 23, 772, 4.4, 0, Math.PI * 2);
      c.arc(anchorX + 23, 772, 4.4, 0, Math.PI * 2);
      c.fill();
    }
    // Nose bridge shadow
    c.strokeStyle = 'rgba(85,55,40,0.45)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(anchorX, 770);
    c.lineTo(anchorX - 3, 800);
    c.lineTo(anchorX + 6, 802);
    c.stroke();
    // Animated speaking mouth
    const speakOpen = 3 + Math.abs(Math.sin(t * 11)) * 6;
    c.fillStyle = '#3a1a1c';
    c.beginPath();
    c.ellipse(anchorX, 824, 15, speakOpen, 0, 0, Math.PI * 2);
    c.fill();

    // Studio key rim-light along presenter's hair and left shoulder
    c.strokeStyle = 'rgba(130,205,255,0.72)';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(anchorX - 60, 738);
    c.quadraticCurveTo(anchorX - 62, 688, anchorX - 8, 678);
    c.moveTo(anchorX - 156, 985);
    c.quadraticCurveTo(anchorX - 146, 906, anchorX - 66, 886);
    c.stroke();

    // Sleek glass & dark steel studio anchor desk
    c.fillStyle = 'rgba(0,0,0,0.5)';
    c.fillRect(108, 1044, 864, 128);
    const deskGrad = c.createLinearGradient(0, 1030, 0, 1150);
    deskGrad.addColorStop(0, '#2a3a54');
    deskGrad.addColorStop(0.2, '#172234');
    deskGrad.addColorStop(1, '#0c121e');
    rrect(c, 114, 1032, 852, 124, 10, '#172234', 4.5);
    c.fillStyle = deskGrad;
    c.fillRect(118, 1036, 844, 116);
    // Glowing blue studio accent strip across desk front
    c.fillStyle = '#3c9eff';
    c.fillRect(118, 1054, 844, 5);
    // Script papers on desk
    poly(c, [[310, 1042], [440, 1038], [452, 1052], [300, 1052]], '#eceff5', 2);

    // Gooseneck desk microphone with red on-air ring
    c.strokeStyle = '#0c1018';
    c.lineWidth = 10;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(540, 1038);
    c.quadraticCurveTo(532, 950, 480, 916);
    c.stroke();
    c.strokeStyle = '#6a7688';
    c.lineWidth = 4.5;
    c.stroke();
    rrect(c, 456, 902, 34, 24, 10, '#1c222c', 3);
    c.strokeStyle = '#ff3838';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(482, 905);
    c.lineTo(482, 923);
    c.stroke();

    // Lower-third broadcast graphics bar (BREAKING NEWS + scrolling ticker, cleanly inside frame above y=1280 caption)
    c.fillStyle = '#c82020';
    c.fillRect(78, 1144, 924, 68);
    // Subtle top glossy highlight on banner
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.fillRect(78, 1144, 924, 6);
    c.fillStyle = '#ffffff';
    c.font = '800 50px "Barlow Condensed", sans-serif';
    c.fillText('BREAKING NEWS', 112, 1195);
    // Right-side urgent sub-badge
    rrect(c, 740, 1156, 232, 42, 4, '#111827', 2);
    c.fillStyle = '#f5c542';
    c.font = '700 24px "JetBrains Mono", monospace';
    c.fillText('ALERT LEVEL 5', 758, 1185);

    // Scrolling amber/yellow news ticker
    c.fillStyle = '#f2c14e';
    c.fillRect(78, 1212, 924, 54);
    c.save();
    c.beginPath();
    c.rect(78, 1212, 924, 54);
    c.clip();
    c.fillStyle = '#0e131b';
    c.font = '700 28px "JetBrains Mono", monospace';
    const msg = 'FORCES MOBILIZE · AIRSPACE CLOSED · MARKETS FALL · EMERGENCY TALKS COLLAPSE · ';
    const tw = Math.max(1, c.measureText(msg).width);
    const off = (t * 135) % tw;
    c.fillText(msg + msg + msg, 118 - off, 1248);
    c.restore();

    c.restore();
  },
  SPY_RECON_LOCK(s) {
    const { c, t, u, b, r } = s;
    // High-resolution overhead reconnaissance satellite tile mosaic
    c.fillStyle = '#13211b';
    c.fillRect(0, 0, SCENE_W, SCENE_H);
    for (let i = 0; i < 12; i++) {
      for (let j = 0; j < 15; j++) {
        const hash = (i * 7 + j * 13) % 7;
        c.fillStyle = hash === 0 ? '#274231' : hash === 3 ? '#1e3528' : '#182b21';
        c.fillRect(i * 90, 260 + j * 90, 88, 88);
      }
    }
    // Overhead asphalt highway & access road network
    c.strokeStyle = '#38414c';
    c.lineWidth = 26;
    c.beginPath();
    c.moveTo(0, 1060);
    c.lineTo(460, 995);
    c.lineTo(1080, 1085);
    c.moveTo(540, 995);
    c.lineTo(540, 860);
    c.stroke();

    // Target military compound with long directional sun shadows & fortified revetments
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fillRect(436, 796, 248, 178);
    rrect(c, 418, 774, 248, 178, 6, '#585f6a', 4);
    c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.lineWidth = 2;
    c.strokeRect(434, 790, 216, 146);
    // Parked armored missile launchers inside concrete bays
    for (let i = 0; i < 3; i++) {
      const vx = 446 + i * 66;
      c.fillStyle = 'rgba(0,0,0,0.42)';
      c.fillRect(vx + 6, 976, 46, 26);
      rrect(c, vx, 968, 46, 26, 4, shadeHex(r.armor, 0.1), 3);
    }

    // Scanning optical reconnaissance sweep line
    const scanY = 360 + ((t * 240) % 980);
    const scanG = c.createLinearGradient(0, scanY - 40, 0, scanY + 4);
    scanG.addColorStop(0, 'rgba(110,255,180,0)');
    scanG.addColorStop(1, 'rgba(110,255,180,0.28)');
    c.fillStyle = scanG;
    c.fillRect(0, scanY - 40, SCENE_W, 44);

    // Zooming target acquisition reticle tightly around enemy compound
    const locked = u > 0.68;
    const z = 165 - ease(clamp01(u * 1.45)) * 75;
    const col = locked ? '#ff3c3c' : '#ffd24a';
    brackets(c, CX, 875, z, col, 4.5);
    ring(c, CX, 875, z * 0.62, col, locked ? 0.72 : 0.4, 2.5);
    if (locked) glowAt(c, CX, 875, 110, '#ff3535', 0.28);
    c.strokeStyle = withAlpha(col, 0.45);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(CX, 320);
    c.lineTo(CX, 1340);
    c.moveTo(60, 875);
    c.lineTo(1020, 875);
    c.stroke();

    // Overhead Blue spy satellite emblem
    satellite(s, b, 170, 265, 0.48, 0.28);
  },
  CYBER_OPS_WALL(s) {
    const { c, t, u, b, r } = s;
    const breach = clamp01((u - 0.36) * 2.8);
    const alertPulse = 0.5 + 0.5 * Math.sin(t * 12);
    const screenColor = breach > 0.35 ? '#ff3a3a' : '#35b4ff';

    // Dark subterranean cyber bunker
    const roomG = c.createLinearGradient(0, 0, 0, SCENE_H);
    roomG.addColorStop(0, '#05080f');
    roomG.addColorStop(0.55, '#0b1220');
    roomG.addColorStop(1, '#04070c');
    c.fillStyle = roomG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Ambient wall bounce glow
    glowAt(c, CX, 680, 560, screenColor, 0.22 + breach * alertPulse * 0.14);

    // Multi-panel curved ops wall (left wing, wide center network map, right wing)
    const drawCurvedWing = (
      pts: number[][],
      xMin: number,
      yMin: number,
      w: number,
      h: number,
      seed: number
    ) => {
      poly(c, pts, '#081826', 4.5);
      c.save();
      c.beginPath();
      pts.forEach(([px, py], idx) => (idx ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.closePath();
      c.clip();

      // Scrolling hex / packet stream lines
      c.font = '600 18px "JetBrains Mono", monospace';
      const rows = 15;
      const scroll = Math.floor(t * 10);
      const hexChunks = ['7F 4A C9 01', 'PKT >> 10.4.8', 'SYN_ACK 0xFF', 'SHA256::OK', 'PORT 443 >>', 'EXFIL_NODE'];
      for (let i = 0; i < rows; i++) {
        const yy = yMin + 34 + i * 27;
        const isRed = breach > 0.2 && ((i + seed + scroll) % 3 === 0 || breach > 0.75);
        c.fillStyle = isRed ? withAlpha(r.tracer, 0.9) : withAlpha(b.tracer, 0.78);
        const txt = hexChunks[(i + scroll + seed) % hexChunks.length];
        c.fillText(txt, xMin + 14, yy);
        // Mini packet bar
        const bw = 24 + ((i * 29 + scroll * 13 + seed * 7) % 68);
        c.fillStyle = isRed ? 'rgba(255,60,60,0.35)' : 'rgba(60,185,255,0.28)';
        c.fillRect(xMin + 14, yy + 4, bw, 4);
      }

      // Waveform at bottom of wing panel
      c.strokeStyle = breach > 0.4 ? r.tracer : b.tracer;
      c.lineWidth = 2.5;
      c.beginPath();
      for (let k = 0; k < w; k += 8) {
        const wy = yMin + h - 46 + Math.sin(k * 0.08 + t * 5 + seed) * (16 + breach * 14);
        if (k === 0) c.moveTo(xMin + k, wy);
        else c.lineTo(xMin + k, wy);
      }
      c.stroke();
      c.restore();
    };

    // Left angled curved panel
    drawCurvedWing([[56, 412], [292, 444], [292, 876], [56, 916]], 64, 434, 224, 456, 1);
    // Right angled curved panel
    drawCurvedWing([[788, 444], [1024, 412], [1024, 916], [788, 876]], 794, 434, 224, 456, 4);

    // Wide central theater network screen
    rrect(c, 308, 442, 464, 436, 8, '#071726', 5);
    c.save();
    c.beginPath();
    c.roundRect(312, 446, 456, 428, 6);
    c.clip();

    // World network grid lines
    c.strokeStyle = 'rgba(70,165,240,0.16)';
    c.lineWidth = 1.5;
    for (let x = 340; x < 760; x += 48) {
      c.beginPath();
      c.moveTo(x, 446);
      c.lineTo(x, 874);
      c.stroke();
    }
    for (let y = 480; y < 860; y += 48) {
      c.beginPath();
      c.moveTo(312, y);
      c.lineTo(768, y);
      c.stroke();
    }

    // Stylized continental landmasses on world network map
    c.fillStyle = 'rgba(42,95,138,0.34)';
    poly(c, [[334, 535], [442, 515], [472, 608], [412, 720], [352, 675]], 'rgba(42,95,138,0.36)', 1.5);
    poly(c, [[496, 512], [652, 504], [734, 578], [712, 692], [588, 704], [520, 622]], 'rgba(42,95,138,0.36)', 1.5);
    poly(c, [[648, 738], [736, 734], [748, 812], [662, 818]], 'rgba(42,95,138,0.36)', 1.5);

    // World network nodes & curved arcs flipping from Blue (b) to breached Red (r)
    const nodes: Array<[number, number]> = [
      [388, 572], [430, 646], [534, 560], [608, 605], [684, 562], [692, 770], [568, 668],
    ];
    const links: Array<[number, number]> = [
      [0, 2], [0, 1], [1, 6], [2, 3], [3, 4], [3, 6], [4, 5], [2, 6],
    ];
    links.forEach(([aIdx, bIdx], idx) => {
      const [x1, y1] = nodes[aIdx];
      const [x2, y2] = nodes[bIdx];
      const breachedArc = breach > idx / links.length;
      const col = breachedArc ? r.tracer : b.tracer;
      c.strokeStyle = withAlpha(col, 0.85);
      c.lineWidth = breachedArc ? 3.2 : 2.2;
      c.beginPath();
      c.moveTo(x1, y1);
      c.quadraticCurveTo((x1 + x2) / 2, Math.min(y1, y2) - 42, x2, y2);
      c.stroke();
      // Traveling data packet dot along arc
      const pf = (t * 0.9 + idx * 0.17) % 1;
      const qx = (1 - pf) * (1 - pf) * x1 + 2 * (1 - pf) * pf * ((x1 + x2) / 2) + pf * pf * x2;
      const qy = (1 - pf) * (1 - pf) * y1 + 2 * (1 - pf) * pf * (Math.min(y1, y2) - 42) + pf * pf * y2;
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(qx, qy, 3.8, 0, Math.PI * 2);
      c.fill();
    });
    nodes.forEach(([nx, ny], idx) => {
      const breachedNode = breach > idx / nodes.length;
      const col = breachedNode ? '#ff3b3b' : '#4ec9ff';
      glowAt(c, nx, ny, 28, col, 0.65);
      c.beginPath();
      c.arc(nx, ny, 7, 0, Math.PI * 2);
      fs(c, col, 2);
    });

    // Pulsing "INTRUSION DETECTED" alert banner on center wall
    if (breach > 0.12) {
      c.save();
      c.globalAlpha = clamp01(breach * 1.4) * (0.65 + alertPulse * 0.35);
      rrect(c, 344, 466, 392, 56, 6, '#b81414', 3.5);
      c.fillStyle = '#ffffff';
      c.font = '800 34px "Barlow Condensed", sans-serif';
      c.textAlign = 'center';
      c.fillText('INTRUSION DETECTED', CX, 505);
      c.textAlign = 'left';
      c.restore();
    }
    c.restore();

    // Curved ops console desk with glowing keyboards
    poly(c, [[48, 1138], [1032, 1138], [1065, 1268], [15, 1268]], '#131a26', 4.5);
    c.strokeStyle = withAlpha(screenColor, 0.5);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(52, 1140);
    c.lineTo(1028, 1140);
    c.stroke();

    // 3 detailed operator silhouettes (ergonomic chairs, headsets, shoulder posture, keyboard glow on hands)
    const opPositions = [225, CX, 855];
    opPositions.forEach((ox, idx) => {
      const lean = idx === 0 ? 0.08 : idx === 2 ? -0.08 : 0;
      const bob = Math.sin(t * 4.5 + idx * 1.7) * 3;
      const kbCol = breach > 0.45 && idx === 1 ? '#ff4444' : '#3ecbff';

      // Keyboard glow on console in front of operator
      rrect(c, ox - 68, 1146, 136, 22, 4, '#1b2636', 2);
      c.fillStyle = withAlpha(kbCol, 0.72);
      c.fillRect(ox - 58, 1152, 116, 10);
      glowAt(c, ox, 1142, 115, kbCol, 0.34);

      c.save();
      c.translate(ox, 1168 + bob);
      c.rotate(lean);

      // Cast shadow behind chair
      c.fillStyle = 'rgba(0,0,0,0.58)';
      c.beginPath();
      c.ellipse(0, 92, 82, 20, 0, 0, Math.PI * 2);
      c.fill();

      // Typing forearms/hands reaching forward onto glowing keyboard
      c.strokeStyle = INK;
      c.lineWidth = 22;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-64, 4);
      c.lineTo(-42, -24 + Math.sin(t * 14 + idx) * 4);
      c.moveTo(64, 4);
      c.lineTo(42, -24 + Math.cos(t * 15 + idx) * 4);
      c.stroke();
      c.strokeStyle = '#1d2738';
      c.lineWidth = 15;
      c.stroke();
      // Upward keyboard light on typing hands
      c.fillStyle = withAlpha(kbCol, 0.85);
      c.beginPath();
      c.arc(-40, -24 + Math.sin(t * 14 + idx) * 4, 7, 0, Math.PI * 2);
      c.arc(40, -24 + Math.cos(t * 15 + idx) * 4, 7, 0, Math.PI * 2);
      c.fill();

      // Operator shoulders & back torso silhouette
      c.beginPath();
      c.moveTo(-82, 82);
      c.quadraticCurveTo(-84, -14, -36, -32);
      c.lineTo(36, -32);
      c.quadraticCurveTo(84, -14, 82, 82);
      c.closePath();
      fs(c, '#121926', 4);

      // Head silhouette
      c.beginPath();
      c.ellipse(0, -68, 30, 34, 0, 0, Math.PI * 2);
      fs(c, '#151c2a', 3.5);

      // Crisp tactical headset (headband, ear cups with LED, boom mic silhouette)
      c.strokeStyle = '#2d394c';
      c.lineWidth = 7;
      c.beginPath();
      c.arc(0, -70, 34, Math.PI * 1.05, Math.PI * 1.95);
      c.stroke();
      rrect(c, -40, -82, 13, 28, 5, '#253042', 2.5);
      rrect(c, 27, -82, 13, 28, 5, '#253042', 2.5);
      c.fillStyle = kbCol;
      c.fillRect(-36, -71, 4, 7);
      c.fillRect(32, -71, 4, 7);

      // High-back ergonomic gaming/ops chair silhouette layered behind back
      rrect(c, -56, -12, 112, 102, 24, '#0c111b', 3.5);
      rrect(c, -34, -22, 68, 26, 10, '#131b29', 2.5);
      // Crisp screen rim-light tracing head, headset & shoulders
      c.strokeStyle = withAlpha(screenColor, 0.78);
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, -70, 34, Math.PI * 1.15, Math.PI * 1.85);
      c.stroke();
      c.beginPath();
      c.moveTo(-76, 10);
      c.quadraticCurveTo(-72, -26, -30, -32);
      c.moveTo(76, 10);
      c.quadraticCurveTo(72, -26, 30, -32);
      c.stroke();

      c.restore();
    });
  },
  // ─── 75–77 medical & civilian ───
  FIELD_HOSPITAL_TENT(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    clouds(s, 360, 4, 0.16);
    mountains(s, 1165, shadeHex(LIGHTS[s.p.light].ground, -0.22), 210, 4.7);
    ground(s, 1165, 0.04);

    // Distant medevac chopper approaching
    heli(s, b, 830 - u * 120, 560 + Math.sin(t * 2.5) * 8, 0.56, true);

    // Grounded canvas field hospital tent with tension guy-ropes & cel-shaded folds
    contactShadow(c, CX, 1226, 395, 28, 0.48);
    // Guy ropes anchored to stakes
    c.strokeStyle = '#30363e';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(160, 880);
    c.lineTo(94, 1224);
    c.moveTo(920, 880);
    c.lineTo(986, 1224);
    c.stroke();

    // Main canvas tent body with shadow split
    poly(c, [[156, 1222], [156, 876], [CX, 668], [924, 876], [924, 1222]], '#e9e4d5', 5);
    poly(c, [[CX, 668], [924, 876], [924, 1222], [CX, 1222]], 'rgba(0,0,0,0.12)', 0);
    // Bright sunlit roof ridge rim
    c.strokeStyle = 'rgba(255,255,255,0.65)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(160, 874);
    c.lineTo(CX, 672);
    c.stroke();

    // Bold medical red cross emblem on white placard
    rrect(c, CX - 86, 764, 172, 168, 10, '#f7f5ee', 3);
    c.fillStyle = '#d4362c';
    c.fillRect(CX - 22, 782, 44, 132);
    c.fillRect(CX - 66, 826, 132, 44);

    // Warm backlit interior tent opening & medical cots
    rrect(c, 376, 986, 328, 234, 4, '#241c15', 4);
    glowAt(c, CX, 1065, 220, '#ffcb74', 0.38);
    for (let i = 0; i < 2; i++) {
      rrect(c, 408 + i * 144, 1142, 118, 42, 6, '#d4dce6', 3);
      rrect(c, 416 + i * 144, 1134, 34, 14, 4, '#f0f4fa', 2);
    }

    // Grounded soldier & medic carrying a litter/stretcher with gripping arms into the lit medical tent
    const carryX = 270 + u * 115;
    soldier(s, b, carryX, 1262, 1.0, 0.5, 'none');
    civilian(s, carryX + 104, 1264, 1.0, 1.2, 'medic', false, 1);
    // Stretcher bed + rails gripped by both carriers
    rrect(c, carryX + 6, 1205, 98, 12, 4, '#6a7a8a', 3);
    rrect(c, carryX + 20, 1195, 68, 11, 4, '#d9d4c6', 2);
    c.strokeStyle = INK;
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(carryX + 6, 1184);
    c.lineTo(carryX + 12, 1210);
    c.moveTo(carryX + 100, 1184);
    c.lineTo(carryX + 94, 1210);
    c.stroke();
    c.fillStyle = '#dbb997';
    c.beginPath();
    c.arc(carryX + 12, 1210, 5.5, 0, Math.PI * 2);
    c.arc(carryX + 94, 1210, 5.5, 0, Math.PI * 2);
    c.fill();

    drawMountedFlag(c, b, 905, 1222, 60, t, { mount: 'pole', staffHeight: 330, side: 'blue' });
  },
  REFUGEE_HIGHWAY_EXODUS(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    // Distant burning horizon ember glow & layered drifting smoke columns
    glowAt(c, 815, 960, 320, '#ff7430', 0.36);
    for (let i = 0; i < 8; i++) {
      const k = (t * 0.28 + i / 8) % 1;
      c.fillStyle = `rgba(42,42,48,${0.44 * (1 - k)})`;
      c.beginPath();
      c.arc(810 + Math.sin(t + i * 1.4) * 34 + k * 40, 940 - k * 480, 42 + k * 78, 0, Math.PI * 2);
      c.fill();
    }
    mountains(s, 995, '#434d5b', 200, 9.1);
    ground(s, 995, 0.02);
    roadBand(s, 1075, 185);
    // Stranded stalled civilian car on highway shoulder
    contactShadow(c, 865, 1106, 66, 12, 0.42);
    rrect(c, 808, 1068, 114, 34, 8, '#55606e', 3);
    poly(c, [[828, 1068], [848, 1044], [894, 1044], [910, 1068]], '#7b8b9e', 2.5);
    // Grounded fleeing families carrying duffel bags & luggage along the highway
    for (let i = 0; i < 9; i++) {
      const x = ((u * 265 + i * 134) % 1280) - 95;
      const cy = 1138 + (i % 3) * 42;
      const sc = 0.82 + (i % 3) * 0.1;
      civilian(s, x, cy, sc, i, i % 2 === 0 ? 'coat' : 'pack', false, i);
      rrect(c, x - 34 * sc, cy - 58 * sc, 22 * sc, 32 * sc, 4, '#6e5c47', 2.5);
    }
    drawMountedFlag(c, b, 92, 1080, 46, t, { mount: 'pole', staffHeight: 205, side: 'blue' });
  },
  AIRPORT_EVAC_CROWD(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.62);
    clouds(s, 350, 4, 0.16);
    ground(s, 1185, 0.02);
    // Modern international airport glass-and-steel terminal with cantilevered roof shadow
    contactShadow(c, CX, 1192, 470, 22, 0.45);
    rrect(c, 74, 756, 932, 428, 8, '#c8d2de', 4.5);
    // Cantilevered steel roof overhang
    poly(c, [[46, 758], [1034, 758], [1006, 730], [74, 730]], '#5a6578', 4);
    // Warm-lit glass terminal curtain wall bays
    for (let i = 0; i < 7; i++) {
      const wx = 114 + i * 124;
      rrect(c, wx, 804, 102, 166, 5, '#2b4766', 3.5);
      c.fillStyle = 'rgba(255,222,154,0.32)';
      c.fillRect(wx + 6, 810, 90, 154);
      // Glass diagonal specular reflection
      c.fillStyle = 'rgba(255,255,255,0.16)';
      poly(c, [[wx + 8, 810], [wx + 42, 810], [wx + 12, 960], [wx + 8, 960]], 'rgba(0,0,0,0)', 0);
      c.fill();
    }
    // Crisp LED departure board showing CANCELLED with blinking red status alert
    rrect(c, 244, 1008, 592, 76, 8, '#0b1220', 4);
    const blink = Math.sin(t * 7) > 0;
    c.fillStyle = blink ? '#ff3d3d' : '#702020';
    c.beginPath();
    c.arc(278, 1046, 8, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.beginPath();
    c.rect(294, 1012, 534, 68);
    c.clip();
    c.fillStyle = '#ffd24a';
    c.font = '700 28px "JetBrains Mono", monospace';
    c.textAlign = 'center';
    c.fillText('DEPARTURES  ·  CANCELLED', CX + 14, 1055);
    c.restore();

    drawMountedFlag(c, b, 945, 745, 68, t, { mount: 'mast', staffHeight: 195, side: 'blue' });
    // Grounded surging evacuee crowd at terminal curb
    for (let i = 0; i < 10; i++) {
      civilian(
        s,
        142 + i * 86 + Math.sin(t * 2.2 + i) * 7,
        1202 + (i % 3) * 28,
        0.9 + (i % 3) * 0.08,
        i,
        i % 3 === 0 ? 'suit' : i % 3 === 1 ? 'pack' : 'coat',
        false,
        i,
      );
    }
    // Evacuation aircraft climbing rapidly overhead
    jet(s, b, 260 + u * 540, 545 - u * 60, 0.85, false, 0.45);
  },
  // ─── 78–80 aftermath & ceasefire ───
  BURNING_WRECKAGE_DAWN(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.62);
    // Warm golden dawn sun bloom & crepuscular light rays
    glowAt(c, CX, 1140, 680, '#ffa960', 0.52);
    for (let i = 0; i < 4; i++) {
      const rx = 240 + i * 195;
      const ray = c.createLinearGradient(CX, 1140, rx, 260);
      ray.addColorStop(0, 'rgba(255,210,140,0.22)');
      ray.addColorStop(1, 'rgba(255,210,140,0)');
      c.fillStyle = ray;
      poly(c, [[CX - 40, 1140], [CX + 40, 1140], [rx + 120, 260], [rx - 90, 260]], 'rgba(0,0,0,0)', 0);
      c.fill();
    }
    mountains(s, 1115, '#2b2833', 220, 6.1);
    ground(s, 1115, 0);

    // Scorched disabled enemy armored wrecks positioned cleanly above y=1280 caption
    for (const [x, y, k, th, f] of [[265, 1185, 1.15, r, false], [795, 1205, 0.98, r, true]] as const) {
      c.save();
      c.translate(x, y);
      c.rotate(f ? 0.13 : -0.1);
      c.translate(-x, -y);
      tank(s, th, x, y, k, f, 0.34, false);
      c.restore();
      // Flickering hatch fire core
      glowAt(c, x, y - 62 * k, 88 + Math.sin(t * 14 + x) * 14, '#ff7b24', 0.72);
      glowAt(c, x, y - 68 * k, 40, '#ffe885', 0.85);
      // Rising layered smoke column
      for (let d = 0; d < 8; d++) {
        const rise = (t * 48 + d * 68) % 540;
        const frac = rise / 540;
        c.fillStyle = `rgba(40,40,46,${0.42 * (1 - frac)})`;
        c.beginPath();
        c.arc(x + Math.sin(t * 1.4 + d + x) * 24 + frac * 42, y - 70 * k - rise, 30 + frac * 62, 0, Math.PI * 2);
        c.fill();
      }
      sparks(c, x, y - 68 * k, t + x * 0.01, 8, '#ffbe55', 85);
    }
    // Weathered Blue flag standing tall against the dawn
    drawMountedFlag(c, b, CX, 1215, 72, t, { mount: 'pole', staffHeight: 300, wind: 0.75, side: 'blue' });
  },
  CEASEFIRE_TABLE_SIGNING(s) {
    const { c, t, u, b, r } = s;
    // Rich summit hall interior with mahogany paneling & gold vertical moldings
    const hallG = c.createLinearGradient(0, 260, 0, 1500);
    hallG.addColorStop(0, '#1c1510');
    hallG.addColorStop(0.55, '#120e0b');
    hallG.addColorStop(1, '#090706');
    c.fillStyle = hallG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Architectural wood wall panels & subtle gold trim lines
    for (let i = 0; i < 4; i++) {
      const px = 78 + i * 240;
      rrect(c, px, 330, 204, 650, 6, '#1f1712', 3);
      c.strokeStyle = 'rgba(218,176,94,0.22)';
      c.lineWidth = 2;
      c.strokeRect(px + 12, 346, 180, 618);
    }

    // Warm gilded lamp ambient wash across the hall
    glowAt(c, CX, 950, 580, '#ffd48a', 0.34);

    // Both national flags flanking behind the diplomats with grounded shadows
    c.fillStyle = 'rgba(0,0,0,0.48)';
    c.beginPath();
    c.ellipse(135, 1185, 58, 16, 0, 0, Math.PI * 2);
    c.ellipse(945, 1185, 58, 16, 0, 0, Math.PI * 2);
    c.fill();
    drawMountedFlag(c, b, 135, 1180, 74, t, { mount: 'pole', staffHeight: 440, side: 'blue' });
    drawMountedFlag(c, r, 945, 1180, 74, t, { mount: 'pole', staffHeight: 440, flip: true, side: 'red' });

    // Left (b) & Right (r) diplomats/officers leaning forward toward the central treaty
    const leftSign = ease(clamp01((u - 0.05) / 0.42));
    const rightSign = ease(clamp01((u - 0.45) / 0.42));

    officer(s, b, 275, 1095, 1.38, 0.3, false, {
      lean: 0.16,
      rimColor: '#ffe0a0',
      pose: 'diplomat',
      hideArm: true,
    });
    officer(s, r, 805, 1095, 1.38, 0.3, true, {
      lean: 0.16,
      rimColor: '#ffe0a0',
      pose: 'diplomat',
      hideArm: true,
    });

    // Cast shadow under mahogany treaty table
    c.fillStyle = 'rgba(0,0,0,0.62)';
    c.beginPath();
    c.ellipse(CX, 1285, 470, 52, 0, 0, Math.PI * 2);
    c.fill();

    // Heavy polished mahogany conference table
    const tblG = c.createLinearGradient(0, 1070, 0, 1275);
    tblG.addColorStop(0, '#6a462b');
    tblG.addColorStop(0.25, '#4c311d');
    tblG.addColorStop(1, '#26170d');
    poly(c, [[120, 1072], [960, 1072], [1024, 1272], [56, 1272]], '#4c311d', 5);
    c.save();
    c.beginPath();
    c.moveTo(120, 1072);
    c.lineTo(960, 1072);
    c.lineTo(1024, 1272);
    c.lineTo(56, 1272);
    c.closePath();
    c.clip();
    c.fillStyle = tblG;
    c.fillRect(50, 1070, 980, 205);
    // Warm golden spotlight reflection pool on polished wood
    glowAt(c, CX, 1145, 340, '#ffda92', 0.36);
    c.restore();

    // Ornate gilded diplomatic table lamp at center-back of table
    c.save();
    // Cast lamp base shadow
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.beginPath();
    c.ellipse(CX, 1082, 46, 12, 0, 0, Math.PI * 2);
    c.fill();
    // Brass pedestal & stem
    rrect(c, CX - 34, 1068, 68, 16, 6, '#c89b3c', 3);
    rrect(c, CX - 8, 996, 16, 74, 4, '#ddb24d', 3);
    // Gilded lamp shade & warm downward light cone
    const lampCone = c.createLinearGradient(0, 995, 0, 1220);
    lampCone.addColorStop(0, 'rgba(255,222,140,0.42)');
    lampCone.addColorStop(1, 'rgba(255,200,110,0)');
    c.fillStyle = lampCone;
    c.beginPath();
    c.moveTo(CX - 54, 996);
    c.lineTo(CX + 54, 996);
    c.lineTo(CX + 260, 1235);
    c.lineTo(CX - 260, 1235);
    c.closePath();
    c.fill();
    poly(c, [[CX - 40, 956], [CX + 40, 956], [CX + 62, 998], [CX - 62, 998]], '#d6a43e', 3.5);
    c.fillStyle = '#fff3c4';
    c.fillRect(CX - 54, 994, 108, 6);
    glowAt(c, CX, 996, 130, '#ffdf90', 0.45);
    c.restore();

    // Central treaty document with leather blotter, signature lines & red wax seal
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fillRect(326, 1110, 434, 136);
    rrect(c, 320, 1102, 440, 140, 6, '#1c1816', 3);
    // Parchment treaty sheet
    poly(c, [[356, 1112], [724, 1112], [744, 1232], [336, 1232]], '#f4eedf', 3.5);
    c.fillStyle = '#24201c';
    c.font = '800 22px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('CEASEFIRE ACCORD', CX, 1138);
    c.textAlign = 'left';
    c.fillStyle = 'rgba(40,36,32,0.45)';
    c.fillRect(382, 1148, 316, 4);
    c.fillRect(382, 1160, 294, 4);
    c.fillRect(382, 1172, 310, 4);
    // Signature baselines
    c.strokeStyle = 'rgba(30,30,35,0.55)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(372, 1212);
    c.lineTo(486, 1212);
    c.moveTo(594, 1212);
    c.lineTo(708, 1212);
    c.stroke();

    // Animated ink signature strokes appearing as each diplomat signs
    if (leftSign > 0.02) {
      c.strokeStyle = '#182b52';
      c.lineWidth = 3;
      c.beginPath();
      const steps = Math.max(2, Math.floor(leftSign * 18));
      for (let i = 0; i <= steps; i++) {
        const f = i / 18;
        const sx = 378 + f * 96;
        const sy = 1205 - Math.sin(f * 20) * 7 - Math.cos(f * 9) * 3;
        if (i === 0) c.moveTo(sx, sy);
        else c.lineTo(sx, sy);
      }
      c.stroke();
    }
    if (rightSign > 0.02) {
      c.strokeStyle = '#3c1822';
      c.lineWidth = 3;
      c.beginPath();
      const steps = Math.max(2, Math.floor(rightSign * 18));
      for (let i = 0; i <= steps; i++) {
        const f = i / 18;
        const sx = 600 + f * 96;
        const sy = 1205 - Math.cos(f * 18) * 7 - Math.sin(f * 11) * 3;
        if (i === 0) c.moveTo(sx, sy);
        else c.lineTo(sx, sy);
      }
      c.stroke();
    }

    // Visible crimson wax seal with ribbon tails in center bottom of treaty
    poly(c, [[CX - 14, 1206], [CX - 22, 1236], [CX - 6, 1228]], '#a61c22', 1.8);
    poly(c, [[CX + 14, 1206], [CX + 22, 1236], [CX + 6, 1228]], '#a61c22', 1.8);
    c.beginPath();
    c.arc(CX, 1204, 18, 0, Math.PI * 2);
    fs(c, '#b82026', 2.5);
    c.strokeStyle = '#f2c14e';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(CX, 1204, 11, 0, Math.PI * 2);
    c.stroke();

    // Articulated arms holding gold-nibbed fountain pens for both diplomats
    const drawSigningArm = (
      th: FactionTheme,
      shoulderX: number,
      shoulderY: number,
      nibX: number,
      nibY: number,
      isRight: boolean
    ) => {
      const dir = isRight ? -1 : 1;
      const wristX = nibX - dir * 32;
      const wristY = nibY - 20;
      const elbowX = (shoulderX + wristX) * 0.5 - dir * 24;
      const elbowY = (shoulderY + wristY) * 0.5 + 34;

      // Cast arm shadow onto table
      c.strokeStyle = 'rgba(0,0,0,0.34)';
      c.lineWidth = 30;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shoulderX, shoulderY + 26);
      c.quadraticCurveTo(elbowX, elbowY + 24, wristX, wristY + 20);
      c.stroke();

      // Suit sleeve
      c.strokeStyle = INK;
      c.lineWidth = 42;
      c.beginPath();
      c.moveTo(shoulderX, shoulderY);
      c.quadraticCurveTo(elbowX, elbowY, wristX, wristY);
      c.stroke();
      c.strokeStyle = th.armor;
      c.lineWidth = 32;
      c.stroke();
      // Warm golden lamp rim light along sleeve top
      c.strokeStyle = 'rgba(255,228,168,0.62)';
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(shoulderX, shoulderY - 14);
      c.quadraticCurveTo(elbowX, elbowY - 14, wristX, wristY - 13);
      c.stroke();

      // Crisp white cuff + hand holding fountain pen
      rrect(c, wristX - 10, wristY - 13, 20, 26, 4, '#eef2f7', 2);
      c.beginPath();
      c.arc(wristX + dir * 18, wristY + 6, 15, 0, Math.PI * 2);
      fs(c, '#dbb997', 2.8);

      // Fountain pen barrel & gold nib touching treaty
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(nibX, nibY);
      c.lineTo(nibX - dir * 56, nibY - 46);
      c.stroke();
      c.strokeStyle = '#1b202b';
      c.lineWidth = 5;
      c.stroke();
      // Gold pen nib & band
      c.strokeStyle = '#f2c14e';
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(nibX, nibY);
      c.lineTo(nibX - dir * 13, nibY - 11);
      c.stroke();
    };

    // Left diplomat pen point tracks across left signature line
    const lNibX = 378 + leftSign * 96;
    const lNibY = leftSign > 0.02 && leftSign < 0.98 ? 1205 - Math.sin(leftSign * 20) * 6 : 1192;
    drawSigningArm(b, 312, 1020, lNibX, lNibY, false);

    // Right diplomat pen point tracks across right signature line
    const rNibX = 600 + rightSign * 96;
    const rNibY = rightSign > 0.02 && rightSign < 0.98 ? 1205 - Math.cos(rightSign * 18) * 6 : 1192;
    drawSigningArm(r, 768, 1020, rNibX, rNibY, true);
  },
  VICTORY_OR_STALEMATE_MAP(s) {
    const { c, t, u, b, r } = s;
    // Illuminated digital strategic theater table
    const bg = c.createRadialGradient(CX, 860, 100, CX, 860, 820);
    bg.addColorStop(0, '#13243b');
    bg.addColorStop(1, '#08101c');
    c.fillStyle = bg;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Subtle tactical lat/lon grid across sea backdrop
    c.strokeStyle = 'rgba(120,190,255,0.12)';
    c.lineWidth = 1.5;
    for (let i = 0; i <= 10; i++) {
      c.beginPath();
      c.moveTo(60 + i * 96, 360);
      c.lineTo(60 + i * 96, 1340);
      c.moveTo(60, 360 + i * 98);
      c.lineTo(1020, 360 + i * 98);
      c.stroke();
    }

    const split = 540 + Math.sin(u * 2.2) * 115;
    // Organic sculpted continental theater landmass with coastline
    const drawCoast = () => {
      c.beginPath();
      c.moveTo(130, 500);
      c.lineTo(310, 445);
      c.lineTo(540, 485);
      c.lineTo(790, 455);
      c.lineTo(955, 555);
      c.lineTo(920, 810);
      c.lineTo(960, 1090);
      c.lineTo(810, 1235);
      c.lineTo(520, 1210);
      c.lineTo(250, 1245);
      c.lineTo(145, 1045);
      c.lineTo(185, 760);
      c.closePath();
    };

    // Drop shadow under landmass
    c.save();
    c.translate(10, 14);
    drawCoast();
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fill();
    c.restore();

    // Clipped Blue vs Red territory control fills + contour lines
    c.save();
    drawCoast();
    c.clip();
    c.fillStyle = withAlpha(b.primary, 0.56);
    c.fillRect(0, 420, split, 860);
    c.fillStyle = withAlpha(r.primary, 0.56);
    c.fillRect(split, 420, SCENE_W - split, 860);
    // Topographic ridge elevation rings
    c.strokeStyle = 'rgba(255,255,255,0.16)';
    c.lineWidth = 2;
    for (const [mx, my, rad] of [[320, 740, 120], [740, 780, 130], [540, 960, 150]] as const) {
      c.beginPath();
      c.ellipse(mx, my, rad, rad * 0.65, 0.25, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();

    // Crisp illuminated coastline outline
    drawCoast();
    c.strokeStyle = '#d8e9ff';
    c.lineWidth = 4.5;
    c.stroke();

    // Animated shifting contested frontline with battle flash nodes
    c.strokeStyle = '#ffe078';
    c.setLineDash([20, 12]);
    c.lineDashOffset = -t * 44;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(split, 475);
    for (let y = 515; y <= 1210; y += 58) {
      c.lineTo(split + Math.sin(y * 0.02 + t * 1.4) * 26, y);
    }
    c.stroke();
    c.setLineDash([]);

    for (let k = 0; k < 3; k++) {
      const fy = 620 + k * 210;
      const fx = split + Math.sin(fy * 0.02 + t * 1.4) * 26;
      glowAt(c, fx, fy, 42, '#ffae42', 0.45 + 0.25 * Math.sin(t * 7 + k));
      ring(c, fx, fy, 16 + ((t * 40 + k * 14) % 28), '#ffe078', 0.7, 2.5);
    }

    drawMountedFlag(c, b, split - 245, 965, 58, t, { mount: 'pole', staffHeight: 215, side: 'blue' });
    drawMountedFlag(c, r, split + 245, 965, 58, t, { mount: 'pole', staffHeight: 215, flip: true, side: 'red' });

    // Dramatic crimson STALEMATE stamp slamming down cleanly above Shorts caption zone
    if (u > 0.48) {
      const sp = ease(clamp01((u - 0.48) / 0.14));
      const scale = 1.45 - sp * 0.45;
      c.save();
      c.translate(CX, 1145);
      c.rotate(-0.09);
      c.scale(scale, scale);
      rrect(c, -245, -52, 490, 104, 8, 'rgba(20,10,14,0.82)', 0);
      c.strokeStyle = '#ff4852';
      c.lineWidth = 8;
      c.strokeRect(-240, -48, 480, 96);
      c.fillStyle = '#ff4852';
      c.font = '800 78px "Barlow Condensed", sans-serif';
      c.textAlign = 'center';
      c.fillText('STALEMATE', 0, 27);
      c.textAlign = 'left';
      c.restore();
    }
  },
  // ─── 81–83 strategic & civic ───
  SANCTIONS_EMBARGO_STAMP(s) {
    const { c, t, u, b, r } = s;
    // Stamp timeline: descend 0.15..0.35 -> slam & press 0.35..0.50 -> lift cleanly UP & away by 0.65
    const downP = ease(clamp01((u - 0.15) / 0.2));
    const liftP = ease(clamp01((u - 0.5) / 0.15));
    const impactTime = u >= 0.35 ? clamp01((u - 0.35) / 0.16) : 0;

    c.save();

    // Rich dark executive desk backdrop with warm overhead spotlight
    const deskG = c.createRadialGradient(CX, 840, 80, CX, 900, 780);
    deskG.addColorStop(0, '#3a2b20');
    deskG.addColorStop(0.65, '#221812');
    deskG.addColorStop(1, '#120d0a');
    c.fillStyle = deskG;
    c.fillRect(-20, -20, SCENE_W + 40, SCENE_H + 40);

    // Subtle wood grain lines on desk
    c.strokeStyle = 'rgba(0,0,0,0.16)';
    c.lineWidth = 2;
    for (let y = 320; y < 1460; y += 34) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(SCENE_W, y + Math.sin(y) * 8);
      c.stroke();
    }

    // Cast shadow & stacked paper depth beneath the official directive
    c.fillStyle = 'rgba(0,0,0,0.55)';
    c.fillRect(198, 466, 704, 804);
    rrect(c, 188, 456, 696, 796, 5, '#dfd8c6', 3.5);
    // Main cream archival directive sheet (cleanly above y=1280 caption)
    rrect(c, 178, 444, 704, 796, 5, '#f5efe2', 4.5);
    // Subtle aged parchment border line
    c.strokeStyle = 'rgba(90,78,60,0.38)';
    c.lineWidth = 2.5;
    c.strokeRect(200, 466, 660, 752);

    // National seal flags in header corners
    const blueSeal = new Path2D();
    blueSeal.rect(224, 492, 136, 82);
    fillPathWithFlag(c, b, blueSeal, 224, 492, 136, 82, 'blue');
    c.strokeStyle = '#303846';
    c.lineWidth = 3;
    c.stroke(blueSeal);

    const redSeal = new Path2D();
    redSeal.rect(700, 492, 136, 82);
    fillPathWithFlag(c, r, redSeal, 700, 492, 136, 82, 'red');
    c.strokeStyle = '#303846';
    c.lineWidth = 3;
    c.stroke(redSeal);

    // Directive header & structured decree lines
    c.fillStyle = '#1d222b';
    c.font = '800 36px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('EXECUTIVE SANCTIONS DIRECTIVE', CX, 534);
    c.font = '600 20px "JetBrains Mono", monospace';
    c.fillStyle = '#5a606c';
    c.fillText('ORDER NO. 409-B // IMMEDIATE ENFORCEMENT', CX, 566);
    c.textAlign = 'left';

    c.fillStyle = '#252a34';
    c.fillRect(224, 594, 612, 4);
    c.fillStyle = 'rgba(45,50,62,0.52)';
    const lineWidths = [590, 540, 604, 480, 575, 520, 598, 430, 560, 490];
    lineWidths.forEach((lw, idx) => {
      c.fillRect(224, 622 + idx * 34, lw, 9);
    });

    // Embossed gold notary seal & official cursive signature at bottom of directive
    c.beginPath();
    c.arc(286, 1142, 40, 0, Math.PI * 2);
    fs(c, '#d8a93e', 3);
    c.strokeStyle = '#9c731c';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(286, 1142, 30, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = '#3b4250';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(470, 1168);
    c.lineTo(818, 1168);
    c.stroke();
    c.strokeStyle = '#182b52';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(492, 1154);
    c.bezierCurveTo(530, 1110, 558, 1172, 608, 1134);
    c.bezierCurveTo(648, 1106, 682, 1170, 742, 1138);
    c.bezierCurveTo(765, 1126, 785, 1148, 804, 1142);
    c.stroke();

    // Crisp distressed red "EMBARGO" ink stamp permanently visible from impact (u >= 0.36) onward
    const stampY = 890;
    if (u >= 0.36) {
      c.save();
      c.translate(CX, stampY);
      c.rotate(-0.12);
      // Slight ink bleed halo
      c.fillStyle = 'rgba(186,28,24,0.08)';
      c.fillRect(-268, -94, 536, 188);
      // Double distressed border
      c.strokeStyle = '#b91c18';
      c.lineWidth = 11;
      c.strokeRect(-258, -86, 516, 172);
      c.lineWidth = 3.5;
      c.strokeRect(-242, -70, 484, 140);
      // Bold EMBARGO lettering
      c.fillStyle = '#b91c18';
      c.font = '800 108px "Barlow Condensed", sans-serif';
      c.textAlign = 'center';
      c.fillText('EMBARGO', 0, 22);
      c.font = '700 24px "JetBrains Mono", monospace';
      c.fillText('ASSETS FROZEN · TRADE HALTED', 0, 56);
      c.textAlign = 'left';
      // Realistic paper-grain distress speckles over the ink
      c.fillStyle = 'rgba(245,239,226,0.58)';
      for (let i = 0; i < 42; i++) {
        const dx = ((i * 97) % 490) - 245;
        const dy = ((i * 53) % 156) - 78;
        c.fillRect(dx, dy, 4 + (i % 5), 2.5 + (i % 3));
      }
      c.restore();

      // Impact dust & red ink shockwave bursting radially right after slam (u = 0.36..0.58)
      if (u < 0.62) {
        const waveK = clamp01((u - 0.36) / 0.26);
        ring(c, CX, stampY, 85 + waveK * 320, '#c0261f', 0.68 * (1 - waveK), 5);
        ring(c, CX, stampY, 60 + waveK * 230, '#e8d8be', 0.55 * (1 - waveK), 4);
        // Radial ink/dust particles
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * Math.PI * 2 + 0.2;
          const dist = 135 + waveK * (120 + (i % 3) * 55);
          c.fillStyle = i % 2 === 0 ? withAlpha('#b91c18', 0.72 * (1 - waveK)) : withAlpha('#d8cbb2', 0.65 * (1 - waveK));
          c.beginPath();
          c.arc(CX + Math.cos(ang) * dist, stampY + Math.sin(ang) * dist * 0.65, 5 * (1 - waveK * 0.5), 0, Math.PI * 2);
          c.fill();
        }
      }
    }

    // Heavy wooden/steel rubber stamp: slams down at 0.35..0.50, then lifts cleanly UP and away by 0.65
    if (liftP < 0.999) {
      const hoverHeight = (1 - downP) * 520 + liftP * 760;
      const sx = CX + liftP * 140;
      const sy = stampY - hoverHeight;
      const stampAlpha = 1 - clamp01((liftP - 0.65) / 0.35);

      c.save();
      c.globalAlpha = stampAlpha;
      // Dynamic cast shadow on paper tightening as stamp nears contact
      const shadowScale = 1 + hoverHeight * 0.0008;
      c.fillStyle = `rgba(0,0,0,${Math.max(0.08, 0.42 - hoverHeight * 0.0005)})`;
      c.beginPath();
      c.ellipse(CX + 26 + hoverHeight * 0.14, stampY + 24 + hoverHeight * 0.08, 175 * shadowScale, 48 * shadowScale, -0.12, 0, Math.PI * 2);
      c.fill();

      // Stamp body & turned hardwood handle
      c.translate(sx, sy);
      c.rotate(-0.12 + liftP * 0.1);
      // Rubber base pad with crimson ink edge
      rrect(c, -172, -32, 344, 52, 8, '#1e222b', 4.5);
      c.fillStyle = '#a81c18';
      c.fillRect(-164, 12, 328, 9);
      // Brushed brass mounting plate
      rrect(c, -158, -56, 316, 26, 5, '#c99b3a', 3.5);
      // Sculpted turned mahogany handle
      const hG = c.createLinearGradient(-56, -260, 56, -56);
      hG.addColorStop(0, '#7a4b2d');
      hG.addColorStop(0.55, '#4f2e1a');
      hG.addColorStop(1, '#2b170c');
      c.beginPath();
      c.moveTo(-42, -56);
      c.quadraticCurveTo(-24, -135, -56, -198);
      c.quadraticCurveTo(-64, -258, 0, -266);
      c.quadraticCurveTo(64, -258, 56, -198);
      c.quadraticCurveTo(24, -135, 42, -56);
      c.closePath();
      c.fillStyle = hG;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.stroke();
      // Crisp rim light along left side of wooden handle
      c.strokeStyle = 'rgba(255,222,175,0.58)';
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(-44, -214);
      c.quadraticCurveTo(-48, -248, -8, -256);
      c.stroke();
      c.restore();
    }

    void impactTime;
    c.restore();
  },
  NUCLEAR_FACILITY_CORE(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.64);
    clouds(s, 360, 4, 0.14);
    mountains(s, 1260, '#3a4654', 190, 6.4);
    ground(s, 1260, 0.02);

    // Twin hyperbolic concrete cooling towers (proper curved pinched-waist silhouette + rising steam plumes)
    for (const tx of [185, 895]) {
      // Rising dense cooling-tower steam plumes
      for (let i = 0; i < 8; i++) {
        const k = (t * 0.34 + i / 8) % 1;
        const drift = Math.sin(t * 0.8 + i * 1.3) * 24 + k * 44;
        c.fillStyle = `rgba(235,244,252,${0.48 * (1 - k)})`;
        c.beginPath();
        c.arc(tx + drift, 765 - k * 310, 42 + k * 66, 0, Math.PI * 2);
        c.fill();
      }
      // Hyperbolic cooling tower concrete shell with cel-shading
      const tGrad = c.createLinearGradient(tx - 130, 0, tx + 130, 0);
      tGrad.addColorStop(0, '#dde4ee');
      tGrad.addColorStop(0.55, '#b6c0cf');
      tGrad.addColorStop(1, '#798598');
      c.beginPath();
      c.moveTo(tx - 135, 1280);
      c.quadraticCurveTo(tx - 72, 1010, tx - 86, 775);
      c.lineTo(tx + 86, 775);
      c.quadraticCurveTo(tx + 72, 1010, tx + 135, 1280);
      c.closePath();
      c.fillStyle = tGrad;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 4.5;
      c.stroke();
      // Cooling tower lip rim highlight & structural concrete bands
      c.strokeStyle = 'rgba(255,255,255,0.45)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(tx - 84, 778);
      c.lineTo(tx + 84, 778);
      c.stroke();
      // Diagonal concrete base intake struts
      c.strokeStyle = '#38404d';
      c.lineWidth = 4;
      for (let sx = -110; sx <= 110; sx += 28) {
        c.beginPath();
        c.moveTo(tx + sx, 1254);
        c.lineTo(tx + sx + 14, 1280);
        c.stroke();
      }
    }

    // Overhead containment reactor hall gantry crane spanning across the top (replaces floating triangle!)
    rrect(c, 195, 585, 690, 34, 5, '#d8a62e', 4);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = i % 2 === 0 ? '#1b2029' : '#d8a62e';
      c.fillRect(210 + i * 74, 608, 74, 10);
    }
    // Crane vertical support stanchions
    rrect(c, 224, 618, 28, 360, 3, '#4c5666', 3.5);
    rrect(c, 828, 618, 28, 360, 3, '#4c5666', 3.5);
    // Center hoist carriage lowering control-rod grapple block
    rrect(c, CX - 42, 576, 84, 54, 6, '#36404f', 3.5);
    const hoistY = 820 + Math.sin(t * 1.4) * 18;
    c.strokeStyle = '#c8d2e2';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(CX - 16, 630);
    c.lineTo(CX - 16, hoistY);
    c.moveTo(CX + 16, 630);
    c.lineTo(CX + 16, hoistY);
    c.stroke();
    // Weighted pulley block & fuel-rod grapple claw attached cleanly at cable ends
    rrect(c, CX - 30, hoistY - 4, 60, 28, 5, '#d8a62e', 3.5);
    rrect(c, CX - 18, hoistY + 24, 36, 36, 4, '#36404f', 3);
    c.strokeStyle = '#9aa6b8';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(CX - 14, hoistY + 60);
    c.lineTo(CX - 22, hoistY + 76);
    c.moveTo(CX + 14, hoistY + 60);
    c.lineTo(CX + 22, hoistY + 76);
    c.stroke();

    // Massive reinforced concrete reactor containment dome with structural ribs
    contactShadow(c, CX, 1296, 305, 28, 0.48);
    const domeG = c.createRadialGradient(CX - 70, 960, 40, CX, 1140, 320);
    domeG.addColorStop(0, '#cfd8e6');
    domeG.addColorStop(0.65, '#9ea9ba');
    domeG.addColorStop(1, '#616d80');
    c.beginPath();
    c.arc(CX, 1285, 290, Math.PI, 0);
    c.closePath();
    c.fillStyle = domeG;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 5;
    c.stroke();

    // Crisp authentic circular radiation trefoil insignia mounted on containment wall
    const trY = 1046;
    c.beginPath();
    c.arc(CX, trY, 44, 0, Math.PI * 2);
    fs(c, '#f4c830', 4);
    c.fillStyle = '#12161d';
    for (let k = 0; k < 3; k++) {
      const a0 = -Math.PI / 2 + k * ((Math.PI * 2) / 3) - 0.52;
      c.beginPath();
      c.moveTo(CX, trY);
      c.arc(CX, trY, 34, a0, a0 + 1.04);
      c.closePath();
      c.fill();
    }
    c.beginPath();
    c.arc(CX, trY, 12, 0, Math.PI * 2);
    c.fillStyle = '#f4c830';
    c.fill();
    c.beginPath();
    c.arc(CX, trY, 7, 0, Math.PI * 2);
    c.fillStyle = '#12161d';
    c.fill();

    // Glowing Cherenkov radiation reactor core cutaway pool & animated control rods
    c.beginPath();
    c.arc(CX, 1205, 112, 0, Math.PI * 2);
    fs(c, '#0a1c2e', 5);
    const cherenkovPulse = Math.sin(t * 4.2) * 14;
    glowAt(c, CX, 1205, 195 + cherenkovPulse, '#29e8ff', 0.62);
    glowAt(c, CX, 1205, 115 + cherenkovPulse * 0.5, '#72ffb8', 0.78);

    c.save();
    c.beginPath();
    c.arc(CX, 1205, 106, 0, Math.PI * 2);
    c.clip();
    const rodDrop = ease(clamp01(u * 1.25)) * 74;
    for (let i = -2; i <= 2; i++) {
      const rx = CX + i * 32;
      rrect(c, rx - 7, 1105 + rodDrop, 14, 155, 4, '#d8e4f2', 2.5);
      // Glowing blue-white fuel rod rim
      c.fillStyle = '#8ef6ff';
      c.fillRect(rx - 3, 1145 + rodDrop, 6, 108);
    }
    c.restore();

    drawMountedFlag(c, b, 315, 1285, 62, t, { mount: 'pole', staffHeight: 245, side: 'blue' });
  },
  CAPITAL_FLAG_RALLY(s) {
    const { c, t, b } = s;
    backdrop(s, 0.66);
    clouds(s, 360, 4, 0.14);
    // Warm civic uplighting behind capital dome
    glowAt(c, CX, 860, 460, '#ffd890', 0.32);
    ground(s, 1210, 0.04);

    // Domestic `b` ceremonial fireworks ONLY (zero enemy `r` fireworks!)
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.72 + i * 0.25) % 1;
      const fx = 195 + i * 230;
      const fy = 365 + (i % 2) * 65;
      const col = i % 2 === 0 ? b.highlight : '#ffd65a';
      glowAt(c, fx, fy, 95 * (1 - k), col, 0.35 * (1 - k));
      for (let a = 0; a < 14; a++) {
        const ang = (a / 14) * Math.PI * 2;
        const px = fx + Math.cos(ang) * k * 135;
        const py = fy + Math.sin(ang) * k * 135 + k * k * 52;
        c.fillStyle = withAlpha(col, 1 - k);
        c.beginPath();
        c.arc(px, py, 3.8 * (1 - k * 0.4), 0, Math.PI * 2);
        c.fill();
      }
    }

    // Neoclassical National Capitol Palace with ribbed dome, colonnade & fluttering domestic banners
    contactShadow(c, CX, 1222, 310, 22, 0.46);
    c.beginPath();
    c.arc(CX, 855, 158, Math.PI, 0);
    fs(c, '#cac2b0', 5);
    // Dome architectural ribs & golden spire
    c.strokeStyle = 'rgba(0,0,0,0.22)';
    c.lineWidth = 3;
    for (const rx of [-90, -45, 0, 45, 90]) {
      c.beginPath();
      c.moveTo(CX + rx, 855);
      c.quadraticCurveTo(CX + rx * 0.5, 760, CX, 700);
      c.stroke();
    }
    rrect(c, 265, 852, 550, 366, 5, '#ddd5c4', 5);
    // Classical fluted columns & fluttering vertical domestic `b` banners between columns
    for (let i = 0; i < 6; i++) {
      const colX = 294 + i * 88;
      rrect(c, colX, 898, 36, 318, 3, '#f0eadb', 3);
      if (i < 5) {
        const bx = colX + 46;
        const sway = Math.sin(t * 4.5 + i) * 6;
        poly(
          c,
          [[bx, 908], [bx + 32, 908], [bx + 32 + sway, 1085], [bx + 16 + sway, 1062], [bx + sway, 1085]],
          b.primary,
          2.5,
        );
      }
    }
    // Grand ceremonial stairs
    for (let st = 0; st < 3; st++) {
      rrect(c, 240 - st * 14, 1188 + st * 12, 600 + st * 28, 14, 2, '#cfc7b6', 2);
    }

    // Domestic national flags crowning the capitol & flanking the plaza
    drawMountedFlag(c, b, CX, 705, 224, t, { mount: 'pole', staffHeight: 345, side: 'blue' });
    for (const x of [165, 915]) {
      drawMountedFlag(c, b, x, 1235, 62, t, { mount: 'pole', staffHeight: 335, flip: x > 500, side: 'blue' });
    }

    // Animated cheering & waving crowd silhouettes with raised arms and mini domestic flags
    for (let i = 0; i < 16; i++) {
      const cx = 62 + i * 64;
      const bounce = Math.abs(Math.sin(t * 5.2 + i * 1.15)) * 10;
      const cy = 1232 + (i % 2) * 28 - bounce;
      if (i === 7) {
        soldier(s, b, cx, cy, 0.96, i, 'flag');
      } else {
        civilian(s, cx, cy, 0.9, i, i % 2 === 0 ? 'coat' : 'suit', false, i);
        // Cheering raised arm & small waving domestic pennant
        const wave = Math.sin(t * 8 + i * 1.4) * 14;
        c.strokeStyle = INK;
        c.lineWidth = 8;
        c.beginPath();
        c.moveTo(cx + 14, cy - 66);
        c.lineTo(cx + 26 + wave * 0.4, cy - 114);
        c.stroke();
        if (i % 3 === 0) {
          c.strokeStyle = '#dbe2ec';
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(cx + 26 + wave * 0.4, cy - 114);
          c.lineTo(cx + 28 + wave * 0.6, cy - 156);
          c.stroke();
          poly(
            c,
            [
              [cx + 28 + wave * 0.6, cy - 156],
              [cx + 62 + wave, cy - 146],
              [cx + 28 + wave * 0.6, cy - 134],
            ],
            b.primary,
            2,
          );
        }
      }
    }
  },
  // ─── 84–100 Modern & Escalation ───
  FPV_DRONE_COCKPIT(s) {
    const { c, t, u, b, r } = s;
    const diveScale = 0.28 + Math.pow(u, 1.55) * 3.1;
    const roll = Math.sin(t * 2.1) * 0.1 + (u > 0.65 ? Math.sin(t * 11) * 0.04 : 0);
    const pitchDrop = (u - 0.5) * 260;

    c.save();
    // Tilted FPV camera world space
    c.translate(CX, CY - 40);
    c.rotate(roll);
    c.translate(-CX, -(CY - 40));

    backdrop(s, 0.52);
    mountains(s, 960 - pitchDrop * 0.35, shadeHex(LIGHTS[s.p.light].ground, -0.25), 185, 4.1, false);
    ground(s, 960 - pitchDrop * 0.35, -0.06);

    // Perspective highway rushing outward as drone dives
    const vanishY = 890 - pitchDrop * 0.4;
    poly(
      c,
      [
        [CX - 36, vanishY],
        [CX + 36, vanishY],
        [CX + 560, SCENE_H + 120],
        [CX - 560, SCENE_H + 120],
      ],
      '#242a34',
      4,
    );
    // Dashed center stripe racing past
    c.strokeStyle = 'rgba(235,220,165,0.72)';
    c.lineWidth = 6;
    c.setLineDash([36, 36]);
    c.lineDashOffset = t * 240;
    c.beginPath();
    c.moveTo(CX, vanishY + 20);
    c.lineTo(CX, SCENE_H + 80);
    c.stroke();
    c.setLineDash([]);

    // Target enemy `r` tank growing rapidly in crosshair center
    const tankY = vanishY + 95 + u * 165;
    tank(s, r, CX + Math.sin(t * 1.4) * (1 - u) * 42, tankY, diveScale, false, -0.1, true);
    c.restore();

    // Quadcopter propeller arm tips & spinning prop blur circles at 4 corners
    const propCorners = [
      [115, 290],
      [SCENE_W - 115, 290],
      [115, 1320],
      [SCENE_W - 115, 1320],
    ];
    for (const [px, py] of propCorners) {
      const ang = Math.atan2(py - CY, px - CX);
      c.strokeStyle = INK;
      c.lineWidth = 24;
      c.beginPath();
      c.moveTo(px + Math.cos(ang) * 160, py + Math.sin(ang) * 160);
      c.lineTo(px, py);
      c.stroke();
      c.strokeStyle = '#252d3a';
      c.lineWidth = 14;
      c.stroke();
      // Spinning translucent prop arc
      c.strokeStyle = withAlpha(b.highlight, 0.28);
      c.lineWidth = 8;
      c.beginPath();
      c.arc(px, py, 96, t * 28, t * 28 + Math.PI * 1.35);
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.22)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(px, py, 94, 0, Math.PI * 2);
      c.stroke();
    }

    // Crisp military FPV OSD reticle + telemetry HUD
    const lockCol = u > 0.65 ? '#ff4646' : '#facc15';
    brackets(c, CX, 910, 128 - u * 44, lockCol, 4);
    c.strokeStyle = withAlpha(lockCol, 0.85);
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(CX - 54, 910);
    c.lineTo(CX - 18, 910);
    c.moveTo(CX + 18, 910);
    c.lineTo(CX + 54, 910);
    c.moveTo(CX, 856);
    c.lineTo(CX, 892);
    c.moveTo(CX, 928);
    c.lineTo(CX, 964);
    c.stroke();

    // Horizon pitch ladder lines
    c.strokeStyle = 'rgba(130,255,175,0.55)';
    c.lineWidth = 2;
    for (const dy of [-130, -65, 65, 130]) {
      c.beginPath();
      c.moveTo(CX - 220, 910 + dy);
      c.lineTo(CX - 165, 910 + dy);
      c.moveTo(CX + 165, 910 + dy);
      c.lineTo(CX + 220, 910 + dy);
      c.stroke();
    }

    // OSD text readouts
    c.fillStyle = '#d1fae5';
    c.font = '700 22px "JetBrains Mono", monospace';
    c.fillText(`FPV // ${b.name.slice(0, 8).toUpperCase()}`, 88, 340);
    c.fillText(`ALT ${Math.max(2, Math.round((1 - u) * 185))}M`, 88, 374);
    c.fillText(`SPD ${Math.round(92 + u * 86)} KM/H`, SCENE_W - 280, 340);
    c.fillStyle = u > 0.72 ? '#ff5959' : '#6ee7b7';
    c.fillText(`RSSI ${Math.max(12, Math.round((1 - u * 0.75) * 98))}%`, SCENE_W - 280, 374);
    c.fillStyle = '#fde047';
    c.textAlign = 'center';
    c.fillText(u > 0.65 ? 'ARMED // TERMINAL DIVE' : 'ARMED // LOCKING', CX, 1265);
    c.textAlign = 'left';

    // Impact blast + optional glitch static strictly gated behind s.glitch === true
    if (u > 0.88) {
      const gK = clamp01((u - 0.88) / 0.12);
      glowAt(c, CX, 910, 420 * gK, '#ff8c2b', 0.85 * gK);
      sparks(c, CX, 910, t * 2, 22, '#ffd166', 240);
      if (s.glitch) {
        for (let i = 0; i < 65; i++) {
          const sy = 250 + ((i * 197 + Math.floor(t * 240) * 53) % 1160);
          const sx = ((i * 313 + Math.floor(t * 180) * 97) % 900);
          const sw = 40 + ((i * 47) % 190);
          c.fillStyle = i % 3 === 0 ? `rgba(255,255,255,${0.45 * gK})` : `rgba(12,18,28,${0.6 * gK})`;
          c.fillRect(sx, sy, sw, 4 + (i % 7));
        }
        c.fillStyle = `rgba(255,255,255,${0.28 * gK})`;
        c.fillRect(0, 820 + Math.sin(t * 90) * 180, SCENE_W, 44);
      }
      c.fillStyle = '#ff4646';
      c.font = '800 54px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillText('SIGNAL LOST', CX, 930);
      c.textAlign = 'left';
    }
  },
  USV_DRONE_BOAT_RUN(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.56);
    clouds(s, 360, 4, 0.14);
    glowAt(c, 780, 470, 210, '#8ec5ff', 0.26); // moonlight
    sea(s, 1020, '#0c233f', '#040b18', 12);

    // Distant enemy `r` frigate silhouette on horizon
    const shipX = 760 - u * 55;
    const shipY = 1035;
    ship(s, r, shipX, shipY, 0.58 + u * 0.24, true);

    // Unmanned explosive surface drone boat (USV) skimming foreground waves toward target
    const boatX = lerp(195, shipX - 65, ease(u));
    const boatY = lerp(1290, 1085, ease(u)) + Math.sin(t * 16) * 5;
    const sc = lerp(1.18, 0.72, u);

    // Bright foaming white V-wake & spray tail behind USV
    const wakePts = [
      [boatX - 24 * sc, boatY - 8 * sc],
      [boatX - 270 * sc, boatY + 95 * sc],
      [boatX - 180 * sc, boatY + 125 * sc],
      [boatX - 16 * sc, boatY + 12 * sc],
    ];
    c.fillStyle = 'rgba(218,242,255,0.42)';
    c.beginPath();
    wakePts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
    for (let i = 0; i < 10; i++) {
      const sp = (t * 2.4 + i * 0.19) % 1;
      c.fillStyle = withAlpha('#e6f6ff', (1 - sp) * 0.65);
      c.beginPath();
      c.arc(boatX - 28 * sc - sp * 140 * sc, boatY + (i % 2 ? 12 : -8) * sp * 28 - Math.sin(sp * Math.PI) * 26 * sc, 5 * (1 - sp * 0.4), 0, Math.PI * 2);
      c.fill();
    }

    // USV hull (Borderlands inked)
    c.save();
    c.translate(boatX, boatY);
    c.scale(sc, sc);
    c.rotate(-0.08 + Math.sin(t * 12) * 0.03);
    contactShadow(c, 0, 18, 120, 16, 0.48);
    poly(c, [[-118, 14], [95, 16], [136, -8], [72, -26], [-108, -22]], '#1f2937', 4.5);
    // Faction `b` stripe + explosive nose cone
    poly(c, [[-82, -16], [58, -18], [46, -4], [-86, -4]], b.primary, 2.5);
    poly(c, [[72, -25], [134, -8], [94, 4]], '#dc2626', 3);
    // Optical EO gimbal mast + satcom dome + rim highlight
    rrect(c, -22, -46, 36, 22, 4, '#334155', 3);
    c.beginPath();
    c.arc(-32, -46, 11, 0, Math.PI * 2);
    fs(c, '#cbd5e1', 2.5);
    c.strokeStyle = 'rgba(220,240,255,0.75)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-104, -22);
    c.lineTo(126, -9);
    c.stroke();
    c.restore();

    // Impact fireball at u > 0.84
    if (u > 0.84) {
      const k = (u - 0.84) / 0.16;
      glowAt(c, shipX - 35, shipY - 25, 220 * k, '#ff9f1c', 0.9);
      sparks(c, shipX - 35, shipY - 25, t, 24, '#ffd166', 180 * k);
      ring(c, shipX - 35, shipY - 25, 50 + k * 210, '#ff6b35', 0.85 * (1 - k * 0.4), 5);
    }
  },
  SAT_COMMS_DISH_JAM(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.64);
    clouds(s, 330, 5, 0.18);
    mountains(s, 1120, '#2a3346', 235, 5.2, false);
    ground(s, 1120, -0.05);

    // Distant orbital `b` relay satellite high in dusk sky
    const satX = 760;
    const satY = 395;
    satellite(s, b, satX, satY, 0.65, 0.35 + Math.sin(t * 0.7) * 0.08);

    // Tactical ground satellite comms dish on armored mast (`b`)
    const dishX = 335;
    const dishY = 1140;
    contactShadow(c, dishX, 1165, 130, 20, 0.48);
    drawMountedFlag(c, b, 150, 1158, 54, t, { mount: 'pole', staffHeight: 290, side: 'blue' });

    // Concrete/steel dish pedestal + equipment shelter
    rrect(c, dishX - 95, dishY - 62, 190, 82, 6, '#334155', 4);
    rrect(c, dishX - 80, dishY - 48, 72, 46, 3, b.primary, 2.5);
    // Dish arm & parabolic reflector aimed up toward satellite
    c.save();
    c.translate(dishX + 12, dishY - 68);
    c.rotate(-0.68 + Math.sin(t * 6) * (u > 0.4 ? 0.03 : 0.005));
    c.beginPath();
    c.arc(0, -52, 118, Math.PI * 0.18, Math.PI * 0.82);
    c.quadraticCurveTo(0, -10, -96, -10);
    c.closePath();
    fs(c, '#cbd5e1', 4.5);
    // Rim highlight on dish bowl
    c.strokeStyle = 'rgba(255,255,255,0.75)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, -52, 114, Math.PI * 0.24, Math.PI * 0.76);
    c.stroke();
    // Feedhorn tripod
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(-58, -16);
    c.lineTo(0, -120);
    c.lineTo(58, -16);
    c.stroke();
    c.beginPath();
    c.arc(0, -120, 12, 0, Math.PI * 2);
    fs(c, b.highlight, 3);
    c.restore();

    // Uplink beam breaking up under enemy `r` EW interference
    const linkStrength = Math.max(0, 1 - u * 1.15);
    if (linkStrength > 0.05) {
      c.strokeStyle = withAlpha('#38bdf8', linkStrength * 0.75);
      c.lineWidth = 5;
      c.setLineDash([18, 16]);
      c.lineDashOffset = -t * 140;
      c.beginPath();
      c.moveTo(dishX + 62, dishY - 140);
      c.lineTo(satX, satY);
      c.stroke();
      c.setLineDash([]);
    }

    // Crimson `r` EW jamming interference arcs sweeping in from horizon
    const jamAlpha = clamp01((u - 0.18) / 0.4);
    for (let i = 0; i < 6; i++) {
      const rad = 110 + ((t * 210 + i * 95) % 620);
      c.strokeStyle = withAlpha(r.highlight, jamAlpha * (1 - rad / 740) * 0.82);
      c.lineWidth = 5;
      c.beginPath();
      c.arc(920, 1080, rad, Math.PI * 0.95, Math.PI * 1.52);
      c.stroke();
    }

    // Crisp HUD Signal Strength Bars dropping from 5 green bars -> NO CARRIER
    const bars = u < 0.25 ? 5 : u < 0.45 ? 3 : u < 0.68 ? 1 : 0;
    rrect(c, 695, 625, 290, 185, 10, 'rgba(8,14,24,0.88)', 3.5);
    c.fillStyle = bars === 0 ? '#ef4444' : '#e2e8f0';
    c.font = '700 20px "JetBrains Mono", monospace';
    c.fillText(bars === 0 ? 'LINK LOST // EW JAM' : 'SATCOM UPLINK', 718, 662);
    for (let i = 0; i < 5; i++) {
      const active = i < bars && (bars > 1 || Math.sin(t * 22) > 0);
      const bh = 22 + i * 16;
      rrect(
        c,
        724 + i * 48,
        772 - bh,
        34,
        bh,
        4,
        active ? (bars <= 2 ? '#ef4444' : '#22c55e') : '#1e293b',
        2.5,
      );
    }
  },
  EXOATMOSPHERE_INTERCEPT(s) {
    const { c, t, u, b, r } = s;
    const impU = 0.64;
    const post = clamp01((u - impU) / (1 - impU));
    const blastAge = (u - impU) * s.duration;
    const impactShakeX = dampedImpactOffset(blastAge, 11, 'x');
    const impactShakeY = dampedImpactOffset(blastAge, 7.5, 'y');

    c.save();
    c.translate(impactShakeX, impactShakeY);
    // Layer (a) 0.2x Orbital starfield & luminous curved Earth limb
    const bg = c.createLinearGradient(0, 0, 0, SCENE_H);
    bg.addColorStop(0, '#02040a');
    bg.addColorStop(0.65, '#071226');
    bg.addColorStop(1, '#0e284d');
    c.fillStyle = bg;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    for (let i = 0; i < 72; i++) {
      const sx = (i * 197 + 43 + t * 5) % SCENE_W;
      const sy = (i * 131 + 29) % 1260;
      const sa = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + i));
      c.fillStyle = `rgba(235,245,255,${sa})`;
      c.fillRect(sx, sy, 2.5, 2.5);
    }

    // Layer (b) 0.6x Curved Earth atmosphere glow arc + drifting high cloud wisps
    glowAt(c, CX, 1850, 920, '#38bdf8', 0.44);
    c.beginPath();
    c.arc(CX, 2240, 1260, Math.PI * 1.15, Math.PI * 1.85);
    c.fillStyle = '#091a36';
    c.fill();
    c.strokeStyle = '#7dd3fc';
    c.lineWidth = 7;
    c.stroke();

    const hitX = CX + 15;
    const hitY = 760;
    const kFly = clamp01(u / impU);

    const ekvX = lerp(180, hitX, ease(kFly));
    const ekvY = lerp(1070, hitY, ease(kFly));
    const mirvX = lerp(915, hitX, ease(kFly));
    const mirvY = lerp(490, hitY, ease(kFly));

    c.strokeStyle = withAlpha(b.highlight, 0.55);
    c.lineWidth = 3;
    c.setLineDash([12, 12]);
    c.beginPath();
    c.moveTo(180, 1070);
    c.lineTo(ekvX, ekvY);
    c.stroke();
    c.strokeStyle = withAlpha(r.highlight, 0.55);
    c.beginPath();
    c.moveTo(915, 490);
    c.lineTo(mirvX, mirvY);
    c.stroke();
    c.setLineDash([]);

    if (u < impU) {
      c.save();
      c.translate(ekvX, ekvY);
      c.rotate(Math.atan2(hitY - 1070, hitX - 180));
      rrect(c, -48, -18, 92, 36, 8, '#cbd5e1', 4);
      poly(c, [[44, -16], [76, 0], [44, 16]], b.primary, 3.5);
      if (Math.sin(t * 24) > 0) {
        glowAt(c, -8, -28, 28, '#7dd3fc', 0.88);
        poly(c, [[-14, -18], [-2, -18], [-8, -58]], '#e0f2fe', 0);
      }
      c.restore();
      missile(c, mirvX, mirvY, Math.atan2(hitY - 490, hitX - 915), 1.05, r.primary, t, true);
    } else {
      explosionLightSpill25D(c, hitX, hitY, 360 * (1 - post * 0.4), 1020, '#38bdf8', 0.92 * (1 - post * 0.35));
      drawInterceptShatter25D(c, hitX, hitY, post, -0.45, b.primary, r.armor, 1.55, 19, t);
    }
    c.restore();
  },
  DEFCON_BOARD_FLIP(s) {
    const { c, t, u, b } = s;
    warBase(s);

    // Towering illuminated strategic DEFCON status board on command wall
    const bx = 175;
    const by = 385;
    const bw = 730;
    const bh = 665;
    contactShadow(c, CX, by + bh + 18, 360, 22, 0.55);
    rrect(c, bx - 16, by - 16, bw + 32, bh + 32, 12, '#0d131d', 5);
    rrect(c, bx, by, bw, bh, 8, '#141c2b', 4);

    // Rotating crimson alarm beacons above board once escalated (u > 0.45)
    const alertOn = u > 0.45 && Math.sin(t * 14) > 0;
    for (const lx of [bx + 68, bx + bw - 68]) {
      glowAt(c, lx, by - 26, alertOn ? 140 : 45, alertOn ? '#ff3333' : '#f59e0b', alertOn ? 0.68 : 0.2);
      rrect(c, lx - 18, by - 40, 36, 24, 5, alertOn ? '#ff4444' : '#78350f', 3);
    }

    c.fillStyle = '#e2e8f0';
    c.font = '800 34px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('STRATEGIC COMMAND READINESS', CX, by + 48);

    const levels = [
      { n: 5, tag: 'FADE OUT // NORMAL', col: '#38bdf8', trigger: 0 },
      { n: 4, tag: 'DOUBLE TAKE // WATCH', col: '#22c55e', trigger: 0.14 },
      { n: 3, tag: 'ROUND HOUSE // 15M', col: '#eab308', trigger: 0.3 },
      { n: 2, tag: 'FAST PACE // 6H READY', col: '#f97316', trigger: 0.48 },
      { n: 1, tag: 'COCKED PISTOL // MAX FORCE', col: '#ef4444', trigger: 0.66 },
    ];

    const activeIdx = levels.reduce((acc, lv, idx) => (u >= lv.trigger ? idx : acc), 0);

    levels.forEach((lv, idx) => {
      const ry = by + 82 + idx * 112;
      const isActive = idx === activeIdx;
      const flipProgress = clamp01((u - lv.trigger) / 0.08);
      const flipSquash = isActive && flipProgress < 1 ? Math.abs(Math.cos(flipProgress * Math.PI)) : 1;

      c.save();
      c.translate(CX, ry + 45);
      c.scale(1, Math.max(0.18, flipSquash));
      rrect(
        c,
        -bw / 2 + 28,
        -45,
        bw - 56,
        90,
        7,
        isActive ? withAlpha(lv.col, 0.28) : '#0b1019',
        isActive ? 4 : 2.5,
      );
      if (isActive) {
        c.strokeStyle = lv.col;
        c.lineWidth = 4;
        c.strokeRect(-bw / 2 + 28, -45, bw - 56, 90);
        glowAt(c, 0, 0, 175, lv.col, 0.32);
      }
      // Split-flap horizontal seam across middle of digit block
      c.fillStyle = isActive ? lv.col : '#475569';
      c.font = '800 50px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.fillText(`DEFCON ${lv.n}`, -bw / 2 + 54, 17);
      c.font = '700 24px "Barlow Condensed", sans-serif';
      c.textAlign = 'right';
      c.fillText(lv.tag, bw / 2 - 54, 10);
      c.strokeStyle = 'rgba(0,0,0,0.6)';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(-bw / 2 + 30, 0);
      c.lineTo(bw / 2 - 30, 0);
      c.stroke();
      c.restore();
    });
    c.textAlign = 'left';

    // Faction `b` officers watching command board from dark floor below
    officer(s, b, 275, 1275, 1.05, 0.1, false, { pose: 'idle', rimColor: u > 0.65 ? '#fca5a5' : '#93c5fd' });
    officer(s, b, 805, 1275, 1.05, 0.15, true, { pose: 'idle', rimColor: u > 0.65 ? '#fca5a5' : '#93c5fd' });
  },
  SUB_VLS_HATCH_OPEN(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.12);
    // Deep ocean underwater caustics & vertical sunlit shafts
    const waterG = c.createLinearGradient(0, 0, 0, SCENE_H);
    waterG.addColorStop(0, '#09436b');
    waterG.addColorStop(0.45, '#04233d');
    waterG.addColorStop(1, '#020c18');
    c.fillStyle = waterG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    for (let i = 0; i < 6; i++) {
      const rx = 120 + i * 165 + Math.sin(t * 0.8 + i) * 28;
      const beam = c.createLinearGradient(rx, 0, rx + 70, 1280);
      beam.addColorStop(0, 'rgba(130,225,255,0.18)');
      beam.addColorStop(1, 'rgba(130,225,255,0)');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(rx - 30, 0);
      c.lineTo(rx + 40, 0);
      c.lineTo(rx + 170, 1280);
      c.lineTo(rx - 90, 1280);
      c.closePath();
      c.fill();
    }

    // Ballistic missile submarine cruising underwater (`b`)
    const subX = CX - 20;
    const subY = 980 + Math.sin(t * 1.4) * 8;
    sub(s, b, subX, subY, 1.65, false, 0.96);

    // 4 heavy VLS missile tubes + hydraulic hatches swinging open along dorsal hull behind sail
    for (let i = 0; i < 4; i++) {
      const tx = subX - 185 + i * 68;
      const ty = subY - 58;
      const openK = ease(clamp01((u - (0.12 + i * 0.14)) / 0.25));

      // Tube shaft dark interior + glowing ballistic warhead shroud inside
      rrect(c, tx - 20, ty - 6, 40, 28, 3, '#070c14', 3);
      if (openK > 0.2) {
        glowAt(c, tx, ty - 2, 34 * openK, '#fbbf24', 0.48 * openK);
        poly(c, [[tx - 11, ty + 16], [tx + 11, ty + 16], [tx + 8, ty - 14 * openK], [tx, ty - 24 * openK], [tx - 8, ty - 14 * openK]], '#e2e8f0', 2);
      }

      // Swinging hydraulic armored hatch cover
      c.save();
      c.translate(tx - 22, ty - 6);
      c.rotate(-openK * 1.45);
      rrect(c, 0, -10, 44, 11, 2, '#475569', 3);
      c.restore();

      // Streaming rising air bubble columns escaping open tube
      if (openK > 0.15) {
        for (let k = 0; k < 7; k++) {
          const bp = (t * 0.9 + i * 0.2 + k * 0.14) % 1;
          const bx = tx + Math.sin(t * 4 + k + i) * 14;
          const by = ty - 14 - bp * 360;
          c.fillStyle = `rgba(210,245,255,${(1 - bp) * 0.72 * openK})`;
          c.beginPath();
          c.arc(bx, by, 3 + (1 - bp) * 6, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
  },
  DOOMSDAY_PLANE_SCRAMBLE(s) {
    const { c, t, u, b } = s;
    const rollK = ease(clamp01(u / 0.85));
    const liftK = ease(clamp01((u - 0.32) / 0.65));

    c.save();
    backdrop(s, 0.66);
    clouds(s, 320, 6, 0.28);
    parallaxMidground25D(s, 1180, { samSilhouettes: true, smokePlumes: 3, shiftDir: -1 });
    mountains(s, 1180, '#1e2736', 190, 2.2, false);
    ground(s, 1180, -0.1);

    roadBand(s, 1200, 320);
    for (let i = 0; i < 6; i++) {
      const lx = 110 + i * 175;
      const flash = Math.sin(t * 14 - i * 1.2) > 0.2;
      const col = i % 2 === 0 ? '#f59e0b' : '#ef4444';
      explosionLightSpill25D(c, lx, 1230, flash ? 78 : 24, 1260, col, flash ? 0.55 : 0.16);
      c.fillStyle = flash ? col : '#451a03';
      c.beginPath();
      c.arc(lx, 1230, 8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = withAlpha(col, flash ? 0.28 : 0.08);
      c.fillRect(lx - 6, 1236, 12, 58);
    }

    const jetX = lerp(240, 740, rollK);
    const jetY = lerp(1155, 765, liftK);
    const pitch = -liftK * 0.26;

    // Angled 2.5D runway shadow separating on liftoff
    angledShadow25D(c, jetX - 24, 1272, 215 * (1 - liftK * 0.35), 22, 34, 0.48 * (1 - liftK * 0.6));

    c.save();
    c.translate(jetX, jetY);
    c.rotate(pitch);

    poly(c, [[-195, -18], [-255, -148], [-192, -148], [-115, -22]], '#94a3b8', 4.5);
    poly(c, [[-238, -135], [-198, -135], [-168, -68], [-212, -68]], b.primary, 2.5);
    poly(
      c,
      [[-225, 10], [-210, -26], [-85, -42], [95, -52], [185, -36], [238, -2], [210, 22], [-185, 22]],
      '#cbd5e1',
      5,
    );
    poly(c, [[-45, -42], [12, -68], [68, -62], [88, -42]], '#e2e8f0', 3.5);
    poly(c, [[-195, -4], [218, -8], [210, 6], [-195, 8]], b.primary, 2);
    poly(c, [[145, -36], [198, -22], [184, -12], [136, -24]], '#0f172a', 2.5);
    c.strokeStyle = 'rgba(255,255,255,0.8)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-185, -24);
    c.lineTo(175, -34);
    c.stroke();

    for (const ex of [38, -44]) {
      const ey = ex === 38 ? 28 : 22;
      glowAt(c, ex - 65, ey, 58, '#38bdf8', 0.65);
      poly(c, [[ex - 25, ey], [ex - 125 - Math.sin(t * 45) * 18, ey - 8], [ex - 125, ey + 10], [ex - 25, ey + 6]], '#fbbf24', 0);
      rrect(c, ex - 32, ey - 14, 64, 28, 8, '#475569', 3.5);
    }
    poly(c, [[-28, 6], [62, 6], [-135, 76], [-178, 68]], '#64748b', 4);
    c.strokeStyle = 'rgba(230,245,255,0.48)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-165, 70);
    c.lineTo(-390, 88);
    c.stroke();
    c.restore();

    sparks(c, jetX - 140, jetY + 38, t, 12, '#fbbf24', 95);
    c.restore();
  },
  UN_COUNCIL_VETO(s) {
    const { c, t, u, b, r } = s;
    // Daylight modernist UN Security Council chamber walls & timber curve
    const wall = c.createLinearGradient(0, 220, 0, 1480);
    wall.addColorStop(0, '#1e2c40');
    wall.addColorStop(0.55, '#2b3d55');
    wall.addColorStop(1, '#121a26');
    c.fillStyle = wall;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Circular architectural ceiling ring & warm daylight flood
    glowAt(c, CX, 560, 460, '#fff7dc', 0.34);
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 10;
    c.beginPath();
    c.ellipse(CX, 390, 390, 95, 0, 0, Math.PI * 2);
    c.stroke();

    // Sweeping horseshoe timber council table
    contactShadow(c, CX, 1020, 440, 175, 0.48);
    c.beginPath();
    c.ellipse(CX, 955, 430, 195, 0, Math.PI, Math.PI * 2.02);
    c.lineTo(CX + 265, 955);
    c.ellipse(CX, 955, 265, 112, 0, 0, Math.PI, true);
    c.closePath();
    fs(c, '#7c4a26', 5);
    // Rim highlight on inner table edge
    c.strokeStyle = 'rgba(255,235,195,0.45)';
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(CX, 955, 424, 189, 0, Math.PI * 1.05, Math.PI * 1.95);
    c.stroke();

    // Delegates around horseshoe table + `b` & `r` desk flags
    for (let i = 0; i < 7; i++) {
      const ang = Math.PI + (i / 6) * Math.PI;
      const dx = CX + Math.cos(ang) * 348;
      const dy = 918 + Math.sin(ang) * 145;
      civilian(s, dx, dy, 0.78, i * 0.9, 'suit', i > 3, i);
    }
    drawMountedFlag(c, b, 240, 968, 44, t, { mount: 'pole', staffHeight: 165, side: 'blue' });
    drawMountedFlag(c, r, 840, 968, 44, t, { mount: 'pole', staffHeight: 165, flip: true, side: 'red' });

    // Foreground draft resolution sheet on center desk
    rrect(c, 345, 995, 390, 265, 6, '#f8fafc', 4);
    c.fillStyle = '#1e293b';
    c.font = '800 24px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('DRAFT RESOLUTION S/2026', CX, 1038);
    c.fillStyle = '#94a3b8';
    for (let i = 0; i < 5; i++) {
      c.fillRect(382, 1060 + i * 24, 316 - (i % 2) * 55, 7);
    }

    // One raised delegate arm/hand in foreground extending from bottom-right edge casting VETO authority
    const raiseK = ease(clamp01(u / 0.42));
    const handY = lerp(950, 745, raiseK);
    c.save();
    // Sleeve & forearm rising cleanly from foreground shoulder off bottom-right edge
    poly(c, [[780, 1295], [848, 1295], [802, handY + 34], [766, handY + 34]], r.primary, 4);
    rrect(c, 766, handY + 26, 36, 14, 3, '#f8fafc', 2.5);
    // Raised open palm / hand silhouette
    rrect(c, 764, handY - 16, 40, 46, 8, '#e2b992', 3.5);
    for (let f = 0; f < 4; f++) {
      rrect(c, 765 + f * 9.5, handY - 44, 7.5, 32, 3, '#e2b992', 2.5);
    }
    c.restore();

    // Bold crimson VETO stamp slamming onto draft resolution at u > 0.48
    if (u > 0.48) {
      const sp = ease(clamp01((u - 0.48) / 0.14));
      c.save();
      c.translate(CX, 1140);
      c.rotate(-0.14);
      c.scale(1.38 - sp * 0.38, 1.38 - sp * 0.38);
      c.fillStyle = 'rgba(185,28,28,0.14)';
      c.fillRect(-155, -52, 310, 104);
      c.strokeStyle = '#dc2626';
      c.lineWidth = 9;
      c.strokeRect(-150, -48, 300, 96);
      c.fillStyle = '#dc2626';
      c.font = '800 84px "Barlow Condensed", sans-serif';
      c.fillText('VETO', 0, 28);
      c.restore();
    }
    c.textAlign = 'left';
  },
  OIL_REFINERY_INFERNO(s) {
    const { c, t, u, r } = s;
    backdrop(s, 0.68);
    clouds(s, 330, 5, 0.2);
    const baseFireGlow = u >= 0.6 ? 0.72 + Math.sin(t * 9) * 0.08 : 0.44 + Math.sin(t * 7) * 0.06;
    glowAt(c, CX, 960, 540, '#ff6b1a', baseFireGlow);
    ground(s, 1190, -0.14);

    // Industrial steel truss pipeline gantry & tall cel-shaded cracking towers with orange fire rim-lighting
    c.strokeStyle = INK;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(90, 975);
    c.lineTo(990, 975);
    c.stroke();
    c.strokeStyle = '#64748b';
    c.lineWidth = 5;
    c.stroke();

    for (const [tx, tw, th] of [[210, 44, 340], [420, 54, 420], [785, 48, 370]] as const) {
      drawCelShadedShape(
        c,
        [[tx, 1200 - th], [tx + tw, 1200 - th], [tx + tw, 1200], [tx, 1200]],
        '#334155',
        { lineWidth: 3.8, highlightColor: 'rgba(255, 165, 65, 0.72)' },
      );
      c.strokeStyle = 'rgba(255, 145, 45, 0.78)';
      c.lineWidth = 3.2;
      c.beginPath();
      c.moveTo(tx + tw - 2, 1200 - th + 6);
      c.lineTo(tx + tw - 2, 1195);
      c.stroke();
    }

    // Cel-shaded cylindrical crude oil storage tanks with contact shadows & warm fire rim-lighting
    const tanks: ReadonlyArray<readonly [number, number, number]> = [
      [185, 205, 175],
      [460, 235, 195],
      [745, 195, 165],
    ];
    for (let ti = 0; ti < tanks.length; ti++) {
      const [cx, cw, ch] = tanks[ti];
      const topY = 1210 - ch;
      drawContactShadow(c, cx + cw * 0.5, 1222, cw * 0.56, 17, 0.52);
      drawCelShadedShape(
        c,
        [[cx, topY], [cx + cw, topY], [cx + cw, 1210], [cx, 1210]],
        ti === 2 && u >= 0.6 ? '#2d3748' : '#475569',
        { lineWidth: 4, highlightColor: 'rgba(255, 185, 88, 0.85)' },
      );
      drawCelShadedShape(
        c,
        [[cx + 8, topY - 12], [cx + cw - 8, topY - 12], [cx + cw, topY], [cx, topY]],
        '#94a3b8',
        { lineWidth: 3, highlightColor: 'rgba(255, 205, 120, 0.78)' },
      );
      // Warm orange rim glow facing center blaze
      c.strokeStyle = 'rgba(251, 146, 60, 0.68)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(ti === 0 ? cx + cw - 3 : cx + 3, topY + 4);
      c.lineTo(ti === 0 ? cx + cw - 3 : cx + 3, 1206);
      c.stroke();
    }

    // Primary oil tank blaze & rising black smoke column (Setup 0.0 -> 1.0)
    const fires: Array<[number, number, number]> = [
      [300, 1020, 0.85],
      [578, 995, 1.15],
    ];
    if (u >= 0.6) {
      fires.push([840, 1030, 1.05]);
    }
    for (const [fx, fy, scale] of fires) {
      for (let i = 0; i < 8; i++) {
        const sp = (t * 0.42 + i * 0.125) % 1;
        const px = fx + Math.sin(t * 1.4 + i + fx) * 34 + sp * 58;
        const py = fy - 45 - sp * 620;
        const rad = (42 + sp * 102) * scale;
        c.fillStyle = `rgba(14,17,24,${(1 - sp) * 0.84})`;
        c.beginPath();
        c.arc(px, py, rad, 0, Math.PI * 2);
        c.fill();
      }
      const flicker = 1 + Math.sin(t * 15 + fx) * 0.14;
      glowAt(c, fx, fy - 40, 175 * scale * flicker, '#ff7b00', 0.68);
      poly(
        c,
        [
          [fx - 64 * scale, fy + 10],
          [fx - 36 * scale, fy - 120 * scale * flicker],
          [fx, fy - 180 * scale * flicker],
          [fx + 40 * scale, fy - 110 * scale * flicker],
          [fx + 64 * scale, fy + 10],
        ],
        '#f97316',
        3,
      );
      poly(
        c,
        [
          [fx - 34 * scale, fy + 10],
          [fx, fy - 105 * scale * flicker],
          [fx + 34 * scale, fy + 10],
        ],
        '#fde047',
        0,
      );
    }

    // Phase 2 (0.25..0.60): Secondary incoming strike missile arcing onto right-hand storage tank
    const detX = 840;
    const detY = 1045;
    if (u >= 0.25 && u < 0.6) {
      const mp = (u - 0.25) / 0.35;
      const mx = lerp(1040, detX, mp);
      const my = lerp(520, detY, mp);
      missile(c, mx, my, Math.atan2(detY - 520, detX - 1040), 0.9, r.primary, t, true, r);
    }

    // Phase 3 (0.60..1.00): Secondary storage tank detonation + concrete_chunks & steel_sparks rising into rolling smoke
    if (u >= 0.6) {
      const ip = (u - 0.6) / 0.4;
      if (ip < 0.7) {
        const bp = ip / 0.7;
        glowAt(c, detX, detY - 30, 220 * (1 - bp * 0.3), '#f97316', 0.95 * (1 - bp * 0.35));
        glowAt(c, detX, detY - 30, 115, '#fef08a', 0.92 * (1 - bp * 0.55));
        ring(c, detX, detY - 25, 28 + bp * 165, '#fed7aa', 1 - bp, 5);
      }
      spawnMaterialDebris(c, detX, detY - 20, Math.min(0.99, ip * 1.15), s.debrisStyle ?? 'steel_sparks');
      spawnMaterialDebris(c, detX, detY + 12, Math.min(0.99, ip), 'concrete_chunks');
    }

    // Foreground industrial pipe / gantry silhouette sweeping across lower edge
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'girder');
  },
  AIS_TRANSPONDER_DARK(s) {
    const { c, t, u, r } = s;
    backdrop(s, 0.32);
    // Deep dark maritime radar & sea chart backdrop
    const bg = c.createRadialGradient(CX, 790, 90, CX, 790, 740);
    bg.addColorStop(0, '#092738');
    bg.addColorStop(1, '#030b14');
    c.fillStyle = bg;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Sea horizon & real moving tanker silhouette in lower mid-frame
    sea(s, 1110, '#072235', '#020810', 8);
    const tankerX = lerp(310, 740, u);
    const tankerY = 1135;
    c.save();
    c.translate(tankerX, tankerY);
    contactShadow(c, 0, 18, 185, 16, 0.45);
    poly(c, [[-175, 14], [155, 14], [185, -18], [-168, -18]], '#1e293b', 4);
    poly(c, [[-155, -18], [135, -18], [135, -28], [-155, -28]], r.primary, 2.5);
    // Aft tanker bridge superstructure + deck pipeline manifold
    rrect(c, -142, -74, 48, 46, 3, '#cbd5e1', 3);
    rrect(c, -126, -88, 16, 14, 2, '#94a3b8', 2);
    c.strokeStyle = '#64748b';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-80, -34);
    c.lineTo(120, -34);
    c.stroke();
    c.restore();

    // Concentric Maritime AIS Radar Scope centered over upper mid-frame
    const rx = CX;
    const ry = 670;
    const rr = 340;
    c.fillStyle = 'rgba(4,20,30,0.86)';
    c.beginPath();
    c.arc(rx, ry, rr, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#0ea5e9';
    c.lineWidth = 4;
    c.stroke();

    for (const ringR of [95, 190, 285]) {
      ring(c, rx, ry, ringR, '#38bdf8', 0.25, 2);
    }
    // Sweeping radar cone
    const sweepAng = t * 1.75;
    c.save();
    c.translate(rx, ry);
    c.rotate(sweepAng);
    const swG = c.createRadialGradient(0, 0, 10, 0, 0, rr);
    swG.addColorStop(0, 'rgba(34,197,94,0.34)');
    swG.addColorStop(1, 'rgba(34,197,94,0)');
    c.fillStyle = swG;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, rr, -0.42, 0);
    c.closePath();
    c.fill();
    c.strokeStyle = '#4ade80';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(rr, 0);
    c.stroke();
    c.restore();

    // Tanker radar blip switching OFF around u = 0.45 -> Ghost dashed path
    const blipX = lerp(rx - 150, rx + 135, u);
    const blipY = lerp(ry + 80, ry - 45, u);
    const aisActive = u < 0.45;
    c.strokeStyle = aisActive ? '#4ade80' : 'rgba(148,163,184,0.5)';
    c.lineWidth = 3.5;
    c.setLineDash([10, 10]);
    c.beginPath();
    c.moveTo(rx - 150, ry + 80);
    c.lineTo(blipX, blipY);
    c.stroke();
    c.setLineDash([]);

    if (aisActive) {
      glowAt(c, blipX, blipY, 44, '#22c55e', 0.72);
      c.fillStyle = '#4ade80';
      c.beginPath();
      c.arc(blipX, blipY, 11, 0, Math.PI * 2);
      c.fill();
      c.font = '700 22px "JetBrains Mono", monospace';
      c.fillText('AIS: ON // TANKER 419', blipX - 80, blipY - 26);
    } else {
      const blink = Math.sin(t * 14) > 0;
      c.strokeStyle = blink ? '#ef4444' : '#94a3b8';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(blipX, blipY, 13, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#ef4444';
      c.font = '800 24px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillText('TRANSPONDER OFF // DARK FLEET', rx, ry + rr + 48);
      c.textAlign = 'left';
    }
  },
  SWIFT_BANK_CUTOFF(s) {
    const { c, t, u, b, r } = s;
    const bg = c.createRadialGradient(CX, 790, 90, CX, 790, 760);
    bg.addColorStop(0, '#0d1b2e');
    bg.addColorStop(1, '#040812');
    c.fillStyle = bg;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Subtle global financial grid lines
    c.strokeStyle = 'rgba(56,189,248,0.09)';
    c.lineWidth = 1.5;
    for (let i = 0; i <= 10; i++) {
      c.beginPath();
      c.moveTo(60 + i * 96, 260);
      c.lineTo(60 + i * 96, 1340);
      c.moveTo(60, 260 + i * 108);
      c.lineTo(1020, 260 + i * 108);
      c.stroke();
    }

    const cutoff = u > 0.42;
    const hubX = CX;
    const hubY = 740;
    const nodes = [
      [215, 435],
      [865, 435],
      [175, 760],
      [905, 760],
      [230, 1085],
      [850, 1085],
    ];

    // Fiber network links snapping cleanly when cutoff hits
    nodes.forEach(([nx, ny], idx) => {
      const midX = (hubX + nx) / 2;
      const midY = (hubY + ny) / 2;
      if (!cutoff) {
        c.strokeStyle = 'rgba(56,189,248,0.55)';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(hubX, hubY);
        c.lineTo(nx, ny);
        c.stroke();
        // Moving transfer pulse dots
        const p = (t * 0.9 + idx * 0.18) % 1;
        c.fillStyle = '#38bdf8';
        c.beginPath();
        c.arc(lerp(hubX, nx, p), lerp(hubY, ny, p), 7, 0, Math.PI * 2);
        c.fill();
      } else {
        // Severed link halves with electric spark gap
        c.strokeStyle = 'rgba(239,68,68,0.68)';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(hubX, hubY);
        c.lineTo(lerp(hubX, midX, 0.78), lerp(hubY, midY, 0.78));
        c.moveTo(nx, ny);
        c.lineTo(lerp(nx, midX, 0.78), lerp(ny, midY, 0.78));
        c.stroke();
        if (u < 0.75) {
          sparks(c, midX, midY, t + idx, 5, '#fca5a5', 45);
        }
      }

      // Outer banking nodes
      const isLeft = nx < CX;
      rrect(c, nx - 64, ny - 42, 128, 84, 12, '#0f172a', 4);
      c.strokeStyle = cutoff ? '#ef4444' : isLeft ? b.highlight : r.highlight;
      c.lineWidth = 3.5;
      c.strokeRect(nx - 64, ny - 42, 128, 84);
      c.fillStyle = cutoff ? '#fca5a5' : '#e2e8f0';
      c.font = '800 22px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillText(cutoff ? 'SEVERED' : `NODE 0${idx + 1}`, nx, ny + 8);
    });

    // Central clearing bank vault hub
    glowAt(c, hubX, hubY, 175, cutoff ? '#ef4444' : '#38bdf8', 0.35);
    c.beginPath();
    c.arc(hubX, hubY, 108, 0, Math.PI * 2);
    fs(c, '#0f172a', 5);
    c.strokeStyle = cutoff ? '#ef4444' : '#38bdf8';
    c.lineWidth = 5;
    c.stroke();
    c.fillStyle = '#f8fafc';
    c.font = '800 40px "JetBrains Mono", monospace';
    c.textAlign = 'center';
    c.fillText('SWIFT', hubX, hubY + 4);
    c.font = '700 18px "JetBrains Mono", monospace';
    c.fillStyle = cutoff ? '#f87171' : '#7dd3fc';
    c.fillText(cutoff ? 'CLEARING BLOCKED' : 'CLEARING ACTIVE', hubX, hubY + 34);

    if (cutoff) {
      const pulse = Math.sin(t * 10) > -0.3;
      if (pulse) {
        rrect(c, 220, 1175, 640, 92, 10, 'rgba(127,29,29,0.92)', 4);
        c.strokeStyle = '#ef4444';
        c.lineWidth = 4;
        c.strokeRect(220, 1175, 640, 92);
        c.fillStyle = '#fecaca';
        c.font = '800 44px "JetBrains Mono", monospace';
        c.fillText('ACCESS REVOKED', CX, 1236);
      }
    }
    c.textAlign = 'left';
  },
  METRO_BUNKER_SHELTER(s) {
    const { c, t, b } = s;
    // Underground tiled subway bunker interior with flickering lights
    c.fillStyle = '#0d131d';
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Arched concrete subway vault ceiling + ceramic tile wall bands
    const flicker = Math.sin(t * 27) > -0.65 && Math.sin(t * 7.3) > -0.82 ? 1 : 0.25;
    c.beginPath();
    c.arc(CX, 950, 565, Math.PI, 0);
    c.lineTo(SCENE_W, 1340);
    c.lineTo(0, 1340);
    c.closePath();
    c.fillStyle = '#1f2937';
    c.fill();

    // Subway arch concrete ribs & overhead flickering fluorescent tubes
    for (let i = 0; i < 4; i++) {
      const ry = 465 + i * 105;
      c.strokeStyle = '#111827';
      c.lineWidth = 14;
      c.beginPath();
      c.moveTo(80, ry);
      c.lineTo(SCENE_W - 80, ry);
      c.stroke();
    }
    for (const lx of [280, CX, 800]) {
      glowAt(c, lx, 520, 210 * flicker, '#dbeafe', 0.32 * flicker);
      rrect(c, lx - 85, 495, 170, 14, 4, flicker > 0.5 ? '#f8fafc' : '#475569', 2.5);
    }

    // Parked subway train silhouette along left track edge
    rrect(c, 55, 680, 290, 480, 18, '#334155', 4.5);
    rrect(c, 75, 725, 250, 145, 8, '#0f172a', 3);
    c.fillStyle = withAlpha(b.primary, 0.85);
    c.fillRect(58, 905, 284, 34);
    rrect(c, 425, 580, 230, 56, 6, '#0f172a', 3);
    c.fillStyle = '#f8fafc';
    c.font = '800 24px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('METRO SHELTER', CX, 617);
    c.textAlign = 'left';

    // Subway tiled pillars & concrete platform floor
    for (const px of [380, 745]) {
      rrect(c, px - 28, 490, 56, 690, 4, '#374151', 4);
    }
    ground(s, 1170, -0.18);

    // Pulsing warm headlight beacon on parked subway car
    const hlPulse = 0.55 + 0.35 * Math.sin(t * 2.8);
    glowAt(c, 198, 1020, 125, '#fef08a', 0.28 * hlPulse);
    c.fillStyle = withAlpha('#fef9c3', 0.72 + hlPulse * 0.25);
    c.beginPath();
    c.arc(135, 1020, 12, 0, Math.PI * 2);
    c.arc(262, 1020, 12, 0, Math.PI * 2);
    c.fill();

    // Non-helmeted civilians sheltering with bags & subtle breathing sway
    const styles: Array<'coat' | 'pack' | 'suit'> = ['coat', 'pack', 'suit', 'coat', 'pack', 'coat', 'suit'];
    for (let i = 0; i < 7; i++) {
      const swayX = Math.sin(t * 1.4 + i * 1.3) * 3.5;
      const breatheY = Math.sin(t * 2.2 + i * 0.9) * 2.2;
      const cx = 215 + i * 114 + swayX;
      const cy = 1235 + (i % 2) * 38 + breatheY;
      civilian(s, cx, cy, 0.94, t * 0.9 + i * 0.8, styles[i], i % 2 === 1, i + 2);
      // Small carry-on suitcase beside sheltering civilians
      if (i % 2 === 0) {
        rrect(c, 215 + i * 114 + 18, 1235 + (i % 2) * 38 - 28, 26, 28, 4, '#78350f', 2.5);
      }
    }

    // Subtle drifting dust motes under fluorescent lights
    for (let d = 0; d < 18; d++) {
      const dx = 120 + ((d * 149 + t * (10 + (d % 3) * 4)) % 840);
      const dy = 520 + ((d * 83 + Math.sin(t * 0.8 + d) * 18) % 620);
      c.fillStyle = `rgba(219, 234, 254, ${0.14 + 0.14 * Math.sin(t * 2.1 + d)})`;
      c.beginPath();
      c.arc(dx, dy, 1.5 + (d % 3) * 0.8, 0, Math.PI * 2);
      c.fill();
    }
    drawMountedFlag(c, b, 930, 1175, 48, t, { mount: 'pole', staffHeight: 245, side: 'blue' });
  },
  UNDERGROUND_MISSILE_TUNNEL(s) {
    const { c, t, u, b } = s;
    // Deep subterranean ribbed blast concrete cavern
    const bg = c.createRadialGradient(CX, 790, 60, CX, 790, 760);
    bg.addColorStop(0, '#1f2937');
    bg.addColorStop(1, '#070a10');
    c.fillStyle = bg;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Tunnel vaulted arch ribs receding into mountain cavern
    for (let i = 0; i < 6; i++) {
      const inset = i * 44;
      c.strokeStyle = i % 2 === 0 ? '#334155' : '#1e293b';
      c.lineWidth = 18 - i * 1.6;
      c.beginPath();
      c.arc(CX, 980, 465 - inset, Math.PI, 0);
      c.stroke();
      // Amber tunnel ceiling work lamps
      glowAt(c, CX, 535 + inset * 0.72, 95 - i * 10, '#f59e0b', 0.34 - i * 0.04);
    }

    // Tunnel concrete floor & recessed steel rails
    ground(s, 1185, -0.2);
    c.strokeStyle = '#64748b';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(420, 1185);
    c.lineTo(250, 1540);
    c.moveTo(660, 1185);
    c.lineTo(830, 1540);
    c.stroke();

    // Rolling mobile TEL missile launchers (`b`) emerging as blast doors slide wide
    const doorOpen = ease(clamp01(u / 0.55));
    const rollout = ease(clamp01((u - 0.18) / 0.78));
    truck(s, b, lerp(CX - 90, CX - 135, rollout), lerp(1165, 1235, rollout), lerp(0.84, 1.15, rollout), false, 'missile', 0.25 + rollout * 0.35, false);
    truck(s, b, lerp(CX + 125, CX + 175, rollout), lerp(1160, 1225, rollout), lerp(0.82, 1.12, rollout), true, 'missile', 0.22 + rollout * 0.35, false);

    // Twin heavy armored concrete & steel blast doors sliding left/right from center
    const slide = doorOpen * 410;
    for (const dir of [-1, 1]) {
      const dx = dir < 0 ? 75 - slide : CX + slide;
      rrect(c, dx, 505, 465, 685, 6, '#2b3444', 5);
      // Hazard yellow/black chevron strip along blast door edge
      const edgeX = dir < 0 ? dx + 435 : dx;
      c.fillStyle = '#eab308';
      c.fillRect(edgeX, 515, 24, 665);
      c.fillStyle = INK;
      for (let sy = 530; sy < 1160; sy += 48) {
        c.fillRect(edgeX, sy, 24, 22);
      }
    }
  },
  URBAN_RUINS_OVERWATCH(s) {
    const { c, t, b } = s;
    backdrop(s, 0.58);
    clouds(s, 360, 4, 0.18);
    skyline(s, 1020, 0.12, '#1f2937');
    ground(s, 1020, -0.15);

    // Distant rising smoke columns over contested city blocks
    for (const sx of [295, 635, 815]) {
      for (let i = 0; i < 6; i++) {
        const sp = (t * 0.3 + i * 0.16) % 1;
        c.fillStyle = `rgba(22,26,34,${(1 - sp) * 0.65})`;
        c.beginPath();
        c.arc(sx + sp * 75, 960 - sp * 460, 26 + sp * 68, 0, Math.PI * 2);
        c.fill();
      }
      glowAt(c, sx, 975, 70, '#ff7b29', 0.35);
    }

    // Silhouetted bombed-out apartment interior framing window & jagged brick rubble
    c.fillStyle = '#090d14';
    // Left wall & jagged ceiling slab
    poly(c, [[0, 0], [1080, 0], [1080, 440], [875, 440], [820, 495], [705, 430], [285, 455], [220, 520], [140, 445], [0, 445]], '#0a0e16', 4);
    poly(c, [[0, 445], [160, 445], [190, 990], [150, 1295], [0, 1295]], '#0a0e16', 4);
    poly(c, [[910, 440], [1080, 440], [1080, 1295], [905, 1295], [885, 820]], '#0a0e16', 4);
    // Cracked concrete window sill
    poly(c, [[120, 1140], [340, 1125], [560, 1148], [780, 1128], [940, 1142], [940, 1460], [120, 1460]], '#161d28', 4.5);

    // Exposed twisted rebar rods sticking from shattered concrete
    c.strokeStyle = '#334155';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(220, 520);
    c.lineTo(255, 595);
    c.moveTo(820, 495);
    c.lineTo(785, 565);
    c.stroke();

    // Dusk light shaft streaming through ruined window
    const shaft = c.createLinearGradient(250, 520, 760, 1160);
    shaft.addColorStop(0, 'rgba(255,190,115,0.2)');
    shaft.addColorStop(1, 'rgba(255,190,115,0)');
    c.fillStyle = shaft;
    c.beginPath();
    c.moveTo(230, 515);
    c.lineTo(845, 515);
    c.lineTo(910, 1145);
    c.lineTo(190, 1145);
    c.closePath();
    c.fill();

    // Sniper & spotter team crouched at ruined sill (`b`) with optic glint (stealth overwatch, zero gunfire)
    soldier(s, b, 395, 1140, 1.14, 0.2, 'rifle', false, { stance: 'low_ready', noFire: true });
    soldier(s, b, 585, 1145, 1.08, 1.8, 'none', false);
    // Long sniper barrel & optic glint
    c.strokeStyle = INK;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(410, 1068);
    c.lineTo(548, 1082);
    c.stroke();
    glowAt(c, 505, 1070, 20 + Math.sin(t * 5) * 6, '#fef08a', 0.55);
  },
  TIMELINE_WAR_CALENDAR(s) {
    const { c, t, u, b, r } = s;
    // Tactical theater frontline map backdrop
    const bg = c.createRadialGradient(CX, 840, 80, CX, 840, 780);
    bg.addColorStop(0, '#16283e');
    bg.addColorStop(1, '#09111d');
    c.fillStyle = bg;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Shifting frontline territory split responding to calendar page flips
    const pageIdx = Math.min(3, Math.floor(u * 4));
    const shifts = [0, 95, -45, 40];
    const split = CX + shifts[pageIdx] + Math.sin(t * 1.4) * 16;

    c.fillStyle = withAlpha(b.primary, 0.34);
    c.fillRect(75, 360, split - 75, 890);
    c.fillStyle = withAlpha(r.primary, 0.34);
    c.fillRect(split, 360, SCENE_W - 75 - split, 890);
    c.strokeStyle = '#fde047';
    c.lineWidth = 6;
    c.setLineDash([22, 14]);
    c.beginPath();
    c.moveTo(split, 360);
    for (let y = 410; y <= 1250; y += 60) {
      c.lineTo(split + Math.sin(y * 0.015 + pageIdx) * 28, y);
    }
    c.stroke();
    c.setLineDash([]);

    drawMountedFlag(c, b, 155, 1185, 48, t, { mount: 'pole', staffHeight: 220, side: 'blue' });
    drawMountedFlag(c, r, 925, 1185, 48, t, { mount: 'pole', staffHeight: 220, flip: true, side: 'red' });

    // Large foreground ring-bound military war calendar flipping DAY 1 -> DAY 30 -> DAY 90 -> DAY 365
    const days = ['DAY 1', 'DAY 30', 'DAY 90', 'DAY 365'];
    const phases = ['INITIAL INVASION', 'ATTRITION LINE', 'WINTER STALEMATE', 'YEAR ONE'];
    const calX = 275;
    const calY = 515;
    const calW = 530;
    const calH = 590;

    contactShadow(c, CX, calY + calH + 22, 280, 24, 0.55);
    // Stacked base pages
    rrect(c, calX + 12, calY + 12, calW, calH, 12, '#cbd5e1', 4);
    rrect(c, calX, calY, calW, calH, 12, '#f8fafc', 5);
    // Red calendar header banner
    rrect(c, calX, calY, calW, 112, 12, '#b91c18', 4.5);
    c.fillStyle = '#f8fafc';
    c.font = '800 34px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText(phases[pageIdx], CX, calY + 72);

    // Metallic spiral binding rings along top
    for (let i = 0; i < 8; i++) {
      rrect(c, calX + 46 + i * 60, calY - 22, 16, 44, 6, '#94a3b8', 3);
    }

    // Current day bold numeral + red ink tallies
    c.fillStyle = '#0f172a';
    c.font = '800 128px "Barlow Condensed", sans-serif';
    c.fillText(days[pageIdx], CX, calY + 325);
    c.fillStyle = '#64748b';
    c.font = '700 24px "JetBrains Mono", monospace';
    c.fillText('CONFLICT DURATION LOG', CX, calY + 390);
    // Red pen tally marks at bottom of calendar page
    c.strokeStyle = '#dc2626';
    c.lineWidth = 4;
    for (let m = 0; m < (pageIdx + 1) * 4; m++) {
      const tx = calX + 75 + m * 24;
      c.beginPath();
      c.moveTo(tx, calY + 455);
      c.lineTo(tx, calY + 515);
      c.stroke();
    }

    // Animated curling page flip transition at each quarter mark
    const localU = (u * 4) % 1;
    if (localU > 0.72 && pageIdx < 3) {
      const flipK = ease((localU - 0.72) / 0.28);
      const liftY = lerp(calY + calH, calY + 40, flipK);
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.22)';
      c.fillRect(calX + 8, liftY, calW - 16, 26);
      rrect(c, calX + 4, liftY - (1 - flipK) * 140, calW - 8, Math.max(24, (1 - flipK) * 260), 8, '#e2e8f0', 3.5);
      c.restore();
    }
    c.textAlign = 'left';
  },
  FOREIGN_ARMS_AIRLIFT(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.66);
    clouds(s, 330, 4, 0.16);
    ground(s, 1185, -0.14);
    roadBand(s, 1190, 320);

    // Overhead airfield floodlight towers casting bright diagonal cones
    for (const fx of [185, 895]) {
      glowAt(c, fx, 460, 140, '#fff7cc', 0.45);
      const cone = c.createLinearGradient(fx, 460, CX, 1260);
      cone.addColorStop(0, 'rgba(255,244,195,0.26)');
      cone.addColorStop(1, 'rgba(255,244,195,0)');
      c.fillStyle = cone;
      c.beginPath();
      c.moveTo(fx - 22, 460);
      c.lineTo(fx + 22, 460);
      c.lineTo(fx + 265, 1260);
      c.lineTo(fx - 225, 1260);
      c.closePath();
      c.fill();
      rrect(c, fx - 12, 460, 24, 735, 3, '#1e293b', 3);
    }

    // Giant rear military cargo aircraft fuselage & lowered ramp on left side
    contactShadow(c, 360, 1225, 340, 28, 0.55);
    // Tail boom & high swept T-tail
    poly(c, [[0, 465], [340, 465], [470, 620], [520, 960], [0, 960]], '#334155', 5);
    poly(c, [[60, 465], [175, 290], [295, 290], [215, 465]], '#475569', 4.5);
    // Dark illuminated cargo bay mouth
    rrect(c, 160, 695, 310, 265, 8, '#0b1019', 4);
    glowAt(c, 315, 825, 175, '#f59e0b', 0.24);
    // Lowered steel hydraulic cargo ramp sloping down to apron
    poly(c, [[305, 960], [470, 960], [745, 1215], [585, 1215]], '#475569', 5);
    // Conveyor rollers along ramp
    for (let i = 0; i < 6; i++) {
      const k = i / 5;
      rrect(c, lerp(360, 645, k), lerp(970, 1190, k), 32, 10, 3, '#94a3b8', 2);
    }

    // Marked weapon & missile crates (`b` stencils) sliding down ramp onto tarmac
    for (let i = 0; i < 3; i++) {
      const cu = (u + i * 0.34) % 1;
      const cx = lerp(330, 820, cu);
      const cy = cu < 0.62 ? lerp(915, 1175, cu / 0.62) : 1175;
      c.save();
      c.translate(cx, cy);
      if (cu < 0.62) c.rotate(0.68);
      contactShadow(c, 0, 28, 52, 10, 0.35);
      rrect(c, -48, -42, 96, 56, 4, '#4d5b3e', 3.5);
      c.fillStyle = b.primary;
      c.fillRect(-38, -28, 28, 18);
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 2;
      c.strokeRect(-42, -36, 84, 44);
      c.restore();
    }

    // Ground crew loadmasters directing crates (`b`) — scaled against giant cargo ramp, zero gunfire
    soldier(s, b, 535, 1245, 0.78, 0.5, 'none', true);
    soldier(s, b, 905, 1245, 0.78, 2.2, 'rifle', true, { stance: 'low_ready', noFire: true });
  },
  POW_BRIDGE_EXCHANGE(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.54);
    clouds(s, 330, 5, 0.22);
    mountains(s, 960, '#445064', 240, 6.4, true);

    // Misty dawn river gorge beneath bridge
    sea(s, 1120, '#2a4158', '#101d2b', 6);
    // Drifting dawn river fog ribbon
    for (let i = 0; i < 5; i++) {
      const fx = ((i * 250 + t * 28) % (SCENE_W + 240)) - 120;
      c.fillStyle = 'rgba(235,244,255,0.18)';
      c.beginPath();
      c.ellipse(fx, 1125 + (i % 2) * 35, 220, 38, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Riveted steel truss bridge span across river gorge
    rrect(c, 0, 1005, SCENE_W, 56, 2, '#3b4454', 4.5);
    c.strokeStyle = INK;
    c.lineWidth = 9;
    c.beginPath();
    for (let x = 35; x < SCENE_W; x += 145) {
      c.moveTo(x, 1005);
      c.lineTo(x + 72, 875);
      c.lineTo(x + 145, 1005);
    }
    c.stroke();
    c.strokeStyle = '#64748b';
    c.lineWidth = 4;
    c.stroke();

    // Bridge road deck + center demarcation line
    c.fillStyle = '#475569';
    c.fillRect(0, 1005, SCENE_W, 24);
    c.fillStyle = '#f8fafc';
    c.fillRect(CX - 5, 985, 10, 48);

    // Left bank `b` guard post & flag vs Right bank `r` guard post & flag
    drawMountedFlag(c, b, 92, 1008, 52, t, { mount: 'pole', staffHeight: 265, side: 'blue' });
    drawMountedFlag(c, r, 988, 1008, 52, t, { mount: 'pole', staffHeight: 265, flip: true, side: 'red' });
    soldier(s, b, 145, 1010, 0.94, 0, 'rifle', false, { stance: 'low_ready', noFire: true });
    soldier(s, r, 935, 1010, 0.94, 1.5, 'rifle', true, { stance: 'low_ready', noFire: true });

    // Two opposing lines of unarmed captives walking calmly past each other across center
    for (let i = 0; i < 4; i++) {
      // Returning `b` prisoners walking right -> left
      const bx = 795 - ((t * 58 + i * 118) % 620);
      civilian(s, bx, 1012, 0.88, i * 1.1, 'coat', true, i + 1);
      // Returning `r` prisoners walking left -> right
      const rx = 285 + ((t * 58 + i * 118) % 620);
      civilian(s, rx, 1024, 0.88, i * 1.3 + 2, 'pack', false, i + 4);
    }
  },

  // ── 117–122 Borderlands 2.5D Directorial Cutscenes (zero baked-in text) ──

  CUTSCENE_FALLEN_BROTHER(s) {
    const { c, t, u, stylePreset } = s;
    const b = styleTheme(s, s.b);
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const drawAshAndRain = (density: number, speedMul: number) => {
      c.save();
      c.strokeStyle = isNeon
        ? 'rgba(0,245,255,0.34)'
        : isFlir
          ? 'rgba(148,163,184,0.22)'
          : isWarDoc
            ? 'rgba(180,190,202,0.28)'
            : 'rgba(205,222,242,0.34)';
      c.lineWidth = 2.2;
      for (let i = 0; i < density; i++) {
        const sx = ((i * 97 + t * 210 * speedMul) % (SCENE_W + 140)) - 70;
        const sy = ((i * 151 + t * 520 * speedMul) % (SCENE_H + 120)) - 60;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx - 18, sy + 44);
        c.stroke();
      }
      for (let i = 0; i < Math.round(density * (isWarDoc ? 0.8 : 0.45)); i++) {
        const ax = (i * 131 + Math.sin(t * 1.2 + i) * 45 + t * 48) % SCENE_W;
        const ay = 1480 - ((t * (72 + (i % 4) * 18) + i * 119) % 1200);
        c.fillStyle = isNeon
          ? i % 2 === 0 ? 'rgba(255,42,133,0.75)' : 'rgba(0,245,255,0.68)'
          : isFlir
            ? i % 3 === 0 ? 'rgba(255,176,32,0.78)' : 'rgba(148,163,184,0.32)'
            : i % 3 === 0 ? 'rgba(255,148,66,0.72)' : 'rgba(203,213,225,0.45)';
        c.beginPath();
        c.arc(ax, ay, i % 3 === 0 ? 3.2 : 2.2, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    };

    if (u < 0.34) {
      // Cut 1: Wide ridge silhouette in driving rain & ash
      backdrop(s, 0.56);
      clouds(s, 360, 5, 0.24);
      parallaxMidground25D(s, 1140, { samSilhouettes: false, smokePlumes: 4, shiftDir: -1 });
      mountains(s, 1160, '#1e2736', 320, 4.9, false);
      ground(s, 1150, -0.22);

      // Scarred ridge crest & distant ember glow
      explosionLightSpill25D(c, 220, 1085, 220, 1175, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#f97316', 0.34);
      poly(
        c,
        [[0, 1340], [180, 1165], [520, 1118], [860, 1162], [SCENE_W, 1245], [SCENE_W, 1620], [0, 1620]],
        isNeon ? '#15082e' : isFlir ? '#0b1118' : isWarDoc ? '#252b34' : '#161b24',
        5,
      );
      // Stepped cel-shaded rim on ridge spine
      c.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#ffb020' : 'rgba(148,175,212,0.45)';
      c.lineWidth = isNeon ? 2.8 : 3.5;
      c.beginPath();
      c.moveTo(180, 1165);
      c.lineTo(520, 1118);
      c.lineTo(860, 1162);
      c.stroke();

      // Rifle & helmet memorial cross planted on crest + knelt comrade silhouette
      angledShadow25D(c, 535, 1124, 95, 14, 28, 0.55);
      c.strokeStyle = styleInk();
      c.lineWidth = 10 * styleLwScale();
      c.beginPath();
      c.moveTo(565, 1122);
      c.lineTo(565, 978);
      c.stroke();
      c.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#94a3b8' : '#334155';
      c.lineWidth = 5;
      c.stroke();
      poly(c, [[536, 982], [552, 952], [582, 952], [596, 982]], b.armor, 3.6);
      // Knelt comrade silhouette paying respect
      const comradeCol = isNeon ? '#160934' : isFlir ? '#f59e0b' : '#0c1018';
      poly(c, [[430, 1124], [448, 1068], [488, 1044], [516, 1062], [502, 1124]], comradeCol, 4);
      c.beginPath();
      c.arc(482, 1024, 22, 0, Math.PI * 2);
      fs(c, isFlir ? '#fef08a' : comradeCol, 3.6);
      drawMountedFlag(c, s.b, 685, 1138, 48, t, { mount: 'pole', staffHeight: 210, side: 'blue' });
      drawAshAndRain(74, 1.0);
    } else if (u < 0.68) {
      // Cut 2: Tight close-up on dented combat helmet & dog-tags
      const cu = clamp01((u - 0.34) / 0.34);
      const sky = c.createLinearGradient(0, 0, 0, SCENE_H);
      if (isNeon) {
        sky.addColorStop(0, '#0b0320');
        sky.addColorStop(0.58, '#280d54');
        sky.addColorStop(1, '#090218');
      } else if (isFlir) {
        sky.addColorStop(0, '#05080d');
        sky.addColorStop(0.58, '#0f1722');
        sky.addColorStop(1, '#04060a');
      } else if (isWarDoc) {
        sky.addColorStop(0, '#181c23');
        sky.addColorStop(0.58, '#2d3440');
        sky.addColorStop(1, '#14171d');
      } else {
        sky.addColorStop(0, '#0c1524');
        sky.addColorStop(0.58, '#233145');
        sky.addColorStop(1, '#10141c');
      }
      c.fillStyle = sky;
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      // Key vs fill rim light
      glowAt(c, 220, 820, 420, isNeon ? '#00f5ff' : isFlir ? '#475569' : '#38bdf8', 0.24);
      glowAt(c, 840, 1140, 380, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#fb923c', 0.32);

      // Foreground muddy stone slab supporting helmet
      poly(
        c,
        [[0, 1140], [320, 1095], [780, 1110], [SCENE_W, 1165], [SCENE_W, SCENE_H], [0, SCENE_H]],
        isNeon ? '#160934' : isFlir ? '#0b1017' : isWarDoc ? '#262c35' : '#1c222d',
        5,
      );
      angledShadow25D(c, CX, 1125, 290, 42, 38, 0.62);

      // Hero inked combat helmet with cel-shading bands & battle scratches
      c.save();
      c.translate(CX, 955);
      c.scale(1 + cu * 0.04, 1 + cu * 0.04);
      poly(
        c,
        [[-265, 130], [-245, -45], [-175, -185], [0, -230], [185, -180], [260, -25], [275, 135], [140, 162], [-145, 160]],
        isFlir ? '#f59e0b' : b.armor,
        7,
      );
      // Cel-shaded highlight dome & shadow facet
      poly(c, [[-175, -185], [0, -230], [115, -195], [35, -75], [-195, -55]], isFlir ? '#fef08a' : b.armorHighlight, 3.5);
      poly(c, [[95, -192], [185, -180], [260, -25], [275, 135], [145, 152], [110, 15]], isFlir ? '#b45309' : shadeHex(b.armor, -0.35), 3);
      // Helmet tactical strap & faction stripe
      rrect(c, -235, 32, 475, 26, 8, isNeon ? b.visor : b.primary, 4);
      // Steel dents & scratch marks
      c.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#ffffff' : '#e2e8f0';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-75, -135);
      c.lineTo(-18, -108);
      c.moveTo(-64, -148);
      c.lineTo(-26, -124);
      c.stroke();

      // Twin stainless dog-tags draping from helmet brim swaying gently
      const sway = Math.sin(t * 2.1) * 9;
      c.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#fde047' : '#cbd5e1';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(45, 115);
      c.quadraticCurveTo(68 + sway * 0.4, 210, 82 + sway, 265);
      c.stroke();
      for (const [dx, dy, ang] of [[68 + sway, 285, -0.14], [108 + sway * 1.15, 296, 0.16]] as const) {
        c.save();
        c.translate(dx, dy);
        c.rotate(ang);
        rrect(c, -26, -42, 52, 84, 16, isNeon ? '#1e0a42' : isFlir ? '#f59e0b' : '#94a3b8', 4);
        c.fillStyle = isNeon ? '#ff2a85' : isFlir ? '#fef08a' : '#e2e8f0';
        c.fillRect(-16, -24, 32, 6);
        c.fillRect(-16, -6, 24, 5);
        c.restore();
      }
      c.restore();
      drawAshAndRain(88, 1.15);
    } else {
      // Cut 3: Slow upward pan from smoke pillars into parted storm sky
      const cu = clamp01((u - 0.68) / 0.32);
      const panY = ease(cu) * 380;
      c.save();
      c.translate(0, panY);
      backdrop(s, 0.72);
      // Pale parting light rays descending through storm cloud deck
      for (let i = 0; i < 4; i++) {
        const rx = 210 + i * 210;
        const rg = c.createLinearGradient(rx, -420, rx + 90, 1200);
        rg.addColorStop(
          0,
          isNeon ? 'rgba(0,245,255,0.22)' : isFlir ? 'rgba(255,176,32,0.18)' : 'rgba(255,232,190,0.22)',
        );
        rg.addColorStop(1, 'rgba(255,232,190,0)');
        c.fillStyle = rg;
        c.beginPath();
        c.moveTo(rx - 45, -420);
        c.lineTo(rx + 45, -420);
        c.lineTo(rx + 185, 1200);
        c.lineTo(rx - 15, 1200);
        c.closePath();
        c.fill();
      }
      clouds(s, 140 - panY * 0.4, 6, 0.32);
      // Thick billowing battlefield smoke columns drifting upward
      for (let col = 0; col < 4; col++) {
        const bx = 180 + col * 245;
        for (let k = 0; k < 7; k++) {
          const f = (t * 0.18 + col * 0.23 + k * 0.14) % 1;
          c.fillStyle = isNeon
            ? `rgba(48,14,92,${0.48 * (1 - f)})`
            : isFlir
              ? `rgba(255,176,32,${0.32 * (1 - f)})`
              : `rgba(18,22,30,${0.48 * (1 - f)})`;
          c.beginPath();
          c.arc(bx + Math.sin(t + k + col) * 28, 1180 - f * 1160, 56 + f * 96, 0, Math.PI * 2);
          c.fill();
        }
      }
      mountains(s, 1220, '#18202c', 290, 5.2, false);
      c.restore();
      drawAshAndRain(64, 0.9);
    }
  },

  CUTSCENE_HOME_FRONT_WAIT(s) {
    const { c, t, u, stylePreset } = s;
    const b = styleTheme(s, s.b);
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    if (u < 0.34) {
      // Cut 1: Warm lamp & untouched ceramic teacup on dark wood table
      const bg = c.createLinearGradient(0, 0, 0, SCENE_H);
      if (isNeon) {
        bg.addColorStop(0, '#0b0320');
        bg.addColorStop(0.55, '#1e0a42');
        bg.addColorStop(1, '#090218');
      } else if (isFlir) {
        bg.addColorStop(0, '#04070b');
        bg.addColorStop(0.55, '#0b111a');
        bg.addColorStop(1, '#040609');
      } else if (isWarDoc) {
        bg.addColorStop(0, '#14171d');
        bg.addColorStop(0.55, '#22262e');
        bg.addColorStop(1, '#121214');
      } else {
        bg.addColorStop(0, '#090d16');
        bg.addColorStop(0.55, '#171923');
        bg.addColorStop(1, '#0c0908');
      }
      c.fillStyle = bg;
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      // Warm radial tungsten pool vs cold moonlight / neon edge
      glowAt(c, 160, 520, 420, isNeon ? '#00f5ff' : isFlir ? '#334155' : '#38bdf8', isNeon ? 0.22 : 0.12);
      glowAt(c, 740, 780, 540, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#ffae42', 0.52);

      // Heavy table plane
      poly(
        c,
        [[0, 1080], [SCENE_W, 1055], [SCENE_W, SCENE_H], [0, SCENE_H]],
        isNeon ? '#160934' : isFlir ? '#0c131d' : isWarDoc ? '#252220' : '#2c1b12',
        5,
      );
      c.fillStyle = isNeon ? 'rgba(0,245,255,0.24)' : isFlir ? 'rgba(255,176,32,0.18)' : 'rgba(255,188,92,0.18)';
      c.fillRect(0, 1080, SCENE_W, 18);

      // Brass/neon lamp at right casting light cone downward
      angledShadow25D(c, 760, 1135, 110, 20, -35, 0.48);
      rrect(c, 710, 1060, 125, 34, 8, isNeon ? '#1e0a42' : isFlir ? '#475569' : '#78562b', 4);
      c.strokeStyle = styleInk();
      c.lineWidth = 14 * styleLwScale();
      c.beginPath();
      c.moveTo(772, 1060);
      c.lineTo(772, 745);
      c.stroke();
      c.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#ffb020' : '#b48a46';
      c.lineWidth = 7;
      c.stroke();
      poly(c, [[640, 760], [690, 625], [855, 625], [905, 760]], isNeon ? '#ff2a85' : isFlir ? '#fef08a' : '#f59e0b', 5);
      const cone = c.createLinearGradient(772, 760, 620, 1320);
      cone.addColorStop(
        0,
        isNeon ? 'rgba(255,42,133,0.38)' : isFlir ? 'rgba(255,176,32,0.38)' : 'rgba(255,212,120,0.42)',
      );
      cone.addColorStop(1, 'rgba(255,175,70,0)');
      c.fillStyle = cone;
      c.beginPath();
      c.moveTo(648, 760);
      c.lineTo(895, 760);
      c.lineTo(980, 1340);
      c.lineTo(240, 1340);
      c.closePath();
      c.fill();

      // Untouched porcelain cup on saucer + subtle cooling steam + folded letter
      angledShadow25D(c, 420, 1165, 92, 18, -28, 0.52);
      c.beginPath();
      c.ellipse(420, 1152, 82, 20, 0, 0, Math.PI * 2);
      fs(c, isNeon ? '#00f5ff' : isFlir ? '#f59e0b' : '#cbd5e1', 4);
      poly(c, [[362, 1058], [478, 1058], [462, 1146], [378, 1146]], isFlir ? '#fef08a' : '#f1f5f9', 4.5);
      c.strokeStyle = styleInk();
      c.lineWidth = 8 * styleLwScale();
      c.beginPath();
      c.arc(482, 1098, 22, -Math.PI * 0.45, Math.PI * 0.45);
      c.stroke();
      c.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#fef08a' : '#e2e8f0';
      c.lineWidth = 4;
      c.stroke();
      // Subtle fading steam wisp (bright thermal signature in FLIR)
      for (let i = 0; i < 3; i++) {
        const sf = (t * 0.35 + i * 0.33) % 1;
        c.strokeStyle = isNeon
          ? `rgba(0,245,255,${0.42 * (1 - sf)})`
          : isFlir
            ? `rgba(255,176,32,${0.55 * (1 - sf)})`
            : `rgba(255,244,220,${0.32 * (1 - sf)})`;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(410 + i * 10, 1045 - sf * 110);
        c.quadraticCurveTo(395 + Math.sin(t * 2 + i) * 18, 995 - sf * 120, 428, 940 - sf * 120);
        c.stroke();
      }
      // Folded dispatch envelope with blue emblem seal
      poly(c, [[165, 1155], [310, 1125], [340, 1215], [190, 1245]], isNeon ? '#261447' : isFlir ? '#334155' : '#e2d9c8', 3.6);
      c.fillStyle = b.primary;
      c.fillRect(198, 1152, 34, 22);
    } else if (u < 0.68) {
      // Cut 2: Silhouette at rain-streaked apartment window
      c.fillStyle = isNeon ? '#080216' : isFlir ? '#04070b' : '#070b14';
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      const winX = 140;
      const winY = 440;
      const winW = 800;
      const winH = 880;
      const nightSky = c.createLinearGradient(0, winY, 0, winY + winH);
      if (isNeon) {
        nightSky.addColorStop(0, '#0b0320');
        nightSky.addColorStop(0.65, '#3b0764');
        nightSky.addColorStop(1, '#ff2a85');
      } else if (isFlir) {
        nightSky.addColorStop(0, '#06090e');
        nightSky.addColorStop(0.65, '#111824');
        nightSky.addColorStop(1, '#1a2332');
      } else if (isWarDoc) {
        nightSky.addColorStop(0, '#171b22');
        nightSky.addColorStop(0.65, '#2b313d');
        nightSky.addColorStop(1, '#262b33');
      } else {
        nightSky.addColorStop(0, '#09152a');
        nightSky.addColorStop(0.65, '#192f4d');
        nightSky.addColorStop(1, '#1e293b');
      }
      c.fillStyle = nightSky;
      c.fillRect(winX, winY, winW, winH);

      // Distant city rooftop silhouettes outside window
      for (let i = 0; i < 9; i++) {
        const bx = winX + i * 92;
        const bh = 95 + ((i * 53) % 135);
        poly(
          c,
          [[bx, winY + winH], [bx, winY + winH - bh], [bx + 86, winY + winH - bh], [bx + 86, winY + winH]],
          isNeon ? '#14062b' : isFlir ? '#0b1017' : '#0a101d',
          3,
        );
      }

      // Rain droplets streaking down glass pane
      c.strokeStyle = isNeon ? 'rgba(0,245,255,0.5)' : isFlir ? 'rgba(148,163,184,0.28)' : 'rgba(186,230,253,0.45)';
      c.lineWidth = 2.4;
      for (let i = 0; i < 36; i++) {
        const rx = winX + 20 + ((i * 67) % (winW - 40));
        const ry = winY + ((i * 93 + t * 240) % (winH - 40));
        c.beginPath();
        c.moveTo(rx, ry);
        c.lineTo(rx, ry + 28);
        c.stroke();
      }

      // Person silhouette standing motionless before window (hot amber thermal signature in FLIR)
      const bodyCol = isNeon ? '#0f0424' : isFlir ? '#f59e0b' : '#05080f';
      const headCol = isFlir ? '#fef08a' : bodyCol;
      poly(c, [[395, 1320], [420, 965], [472, 912], [595, 912], [652, 965], [678, 1320]], bodyCol, 4);
      c.beginPath();
      c.arc(535, 845, 58, 0, Math.PI * 2);
      fs(c, headCol, 4);
      // Rim light around head/shoulders
      c.strokeStyle = isNeon ? 'rgba(0,245,255,0.85)' : isFlir ? '#ffffff' : 'rgba(125,211,252,0.65)';
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(535, 845, 57, Math.PI * 0.9, Math.PI * 1.9);
      c.stroke();

      // Window frame & mullions inked over foreground
      c.strokeStyle = isNeon ? '#1a0a3c' : '#0f172a';
      c.lineWidth = 22;
      c.strokeRect(winX, winY, winW, winH);
      c.lineWidth = 14;
      c.beginPath();
      c.moveTo(CX, winY);
      c.lineTo(CX, winY + winH);
      c.moveTo(winX, winY + 430);
      c.lineTo(winX + winW, winY + 430);
      c.stroke();
    } else {
      // Cut 3: Slow pull-back as horizon flash illuminates the darkened room
      const cu = clamp01((u - 0.68) / 0.32);
      const flash = Math.sin(Math.min(1, cu * 1.35) * Math.PI * 0.65);
      const pull = 1.12 - ease(cu) * 0.18;

      c.save();
      c.translate(CX, CY);
      c.scale(pull, pull);
      c.translate(-CX, -CY);

      c.fillStyle = isNeon ? '#080216' : '#070a11';
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      const winX = 240;
      const winY = 470;
      const winW = 600;
      const winH = 560;
      const skyG = c.createLinearGradient(0, winY, 0, winY + winH);
      skyG.addColorStop(0, isNeon ? '#0b0320' : '#0b1426');
      skyG.addColorStop(1, flash > 0.2 ? (isNeon ? '#00f5ff' : '#fef3c7') : isNeon ? '#280d54' : '#1e293b');
      c.fillStyle = skyG;
      c.fillRect(winX, winY, winW, winH);

      // Distant horizon flash & light spill across floor
      glowAt(c, 620, winY + winH - 35, 580 * (0.4 + flash), isNeon ? '#ff2a85' : '#fde68a', 0.92 * flash);
      glowAt(c, 620, winY + winH - 35, 360 * (0.4 + flash), '#ffffff', 0.85 * flash);

      const spill = c.createLinearGradient(CX, winY + winH, CX - 120, 1520);
      spill.addColorStop(0, isNeon ? `rgba(0,245,255,${0.56 * flash})` : `rgba(254,243,199,${0.56 * flash})`);
      spill.addColorStop(1, 'rgba(254,243,199,0)');
      c.fillStyle = spill;
      c.beginPath();
      c.moveTo(winX, winY + winH);
      c.lineTo(winX + winW, winY + winH);
      c.lineTo(940, 1540);
      c.lineTo(120, 1540);
      c.closePath();
      c.fill();

      // Table & lamp silhouette in lower foreground
      poly(c, [[120, 1260], [520, 1260], [560, 1540], [80, 1540]], isNeon ? '#160934' : '#120d0a', 4);
      c.strokeStyle = isNeon ? '#00f5ff' : '#090d16';
      c.lineWidth = isNeon ? 10 : 18;
      c.strokeRect(winX, winY, winW, winH);
      c.beginPath();
      c.moveTo(CX, winY);
      c.lineTo(CX, winY + winH);
      c.stroke();
      c.restore();
    }
  },

  CUTSCENE_LAST_TRANSMISSION(s) {
    const { c, t, u, stylePreset } = s;
    const b = styleTheme(s, s.b);
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    if (u < 0.35) {
      // Cut 1: Cracked helmet visor & cockpit instrument close-up
      c.fillStyle = isNeon ? '#0b0320' : isFlir ? '#04070b' : '#050811';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      const alertBlink = Math.sin(t * 11) > 0;
      glowAt(c, 260, 740, 420, isNeon ? '#ff2a85' : alertBlink ? '#ef4444' : '#7f1d1d', alertBlink ? 0.45 : 0.16);
      glowAt(c, 740, 920, 440, b.tracer, 0.25);

      // Pilot flight helmet shell & oxygen mask close-up
      poly(
        c,
        [[210, 1290], [185, 760], [295, 520], [545, 445], [810, 525], [885, 795], [820, 1290]],
        isFlir ? '#f59e0b' : b.armor,
        7,
      );
      poly(c, [[295, 520], [545, 445], [760, 505], [640, 650], [275, 680]], isFlir ? '#fef08a' : b.armorHighlight, 4);

      // Cracked stealth visor with radial spiderweb fracture lines
      const vg = c.createLinearGradient(250, 620, 820, 980);
      if (isNeon) {
        vg.addColorStop(0, '#1e0a42');
        vg.addColorStop(0.5, '#00f5ff');
        vg.addColorStop(1, '#ff2a85');
      } else {
        vg.addColorStop(0, '#1e293b');
        vg.addColorStop(0.5, isFlir ? '#ffb020' : '#b45309');
        vg.addColorStop(1, '#0f172a');
      }
      c.beginPath();
      c.roundRect(245, 625, 595, 345, 95);
      fs(c, isNeon ? '#00f5ff' : '#92400e', 6);
      c.fillStyle = vg;
      c.fill();
      c.stroke();

      // Visor HUD glare & cracked glass spiderweb centered right
      glowAt(c, 690, 765, 160, isNeon ? '#00f5ff' : '#fbbf24', 0.45);
      c.strokeStyle = isNeon ? '#ffffff' : '#e2e8f0';
      c.lineWidth = 3.5;
      const fx = 660;
      const fy = 775;
      for (const [dx, dy] of [[-190, -110], [-235, 25], [-145, 130], [115, -105], [140, 95], [25, 155]] as const) {
        c.beginPath();
        c.moveTo(fx, fy);
        c.lineTo(fx + dx * 0.45, fy + dy * 0.52);
        c.lineTo(fx + dx, fy + dy);
        c.stroke();
      }
      // Oxygen respirator mask & braided hose
      poly(c, [[380, 945], [705, 945], [645, 1210], [435, 1210]], isNeon ? '#160934' : isFlir ? '#f59e0b' : '#1e293b', 5.5);
      rrect(c, 470, 1185, 140, 165, 22, isNeon ? '#0b0320' : isFlir ? '#b45309' : '#0f172a', 5);
    } else if (u < 0.7) {
      // Cut 2: Pulsing radio waveform oscilloscope
      c.fillStyle = isNeon ? '#0b0320' : '#070b12';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      rrect(c, 74, 480, 932, 860, 26, isNeon ? '#1e0a42' : '#1c2432', 7);
      rrect(c, 110, 520, 860, 520, 18, isNeon ? '#080218' : isFlir ? '#04080d' : '#04120c', 6);

      const scopeCol = isNeon ? '#00f5ff' : isFlir || isWarDoc ? '#ffb020' : '#4ade80';
      const gridCol = isNeon ? 'rgba(255,42,133,0.22)' : isFlir || isWarDoc ? 'rgba(255,176,32,0.18)' : 'rgba(34,197,94,0.18)';

      // Subtle CRT grid
      c.strokeStyle = gridCol;
      c.lineWidth = 2;
      for (let x = 160; x < 940; x += 80) {
        c.beginPath();
        c.moveTo(x, 535);
        c.lineTo(x, 1025);
        c.stroke();
      }
      for (let y = 580; y < 1010; y += 72) {
        c.beginPath();
        c.moveTo(125, y);
        c.lineTo(955, y);
        c.stroke();
      }

      // Live pulsing voice/carrier waveform
      const cu = clamp01((u - 0.35) / 0.35);
      const decay = 1 - cu * 0.35;
      glowAt(c, CX, 780, 320, scopeCol, 0.24 * decay);
      c.strokeStyle = scopeCol;
      c.lineWidth = 6;
      c.beginPath();
      for (let x = 132; x <= 948; x += 12) {
        const k = (x - 132) / 816;
        const env = Math.sin(k * Math.PI) * decay;
        const wave =
          Math.sin(k * 26 + t * 18) * 105 * env +
          Math.sin(k * 64 - t * 32) * 44 * env;
        const y = 780 + wave;
        if (x === 132) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      // Brushed metal radio controls & blinking TX lamp
      for (let i = 0; i < 4; i++) {
        const kx = 215 + i * 165;
        c.beginPath();
        c.arc(kx, 1190, 52, 0, Math.PI * 2);
        fs(c, isNeon ? '#261447' : '#334155', 5);
        c.beginPath();
        c.arc(kx, 1190, 34, 0, Math.PI * 2);
        fs(c, isNeon ? '#00f5ff' : '#475569', 3);
      }
      const txOn = Math.sin(t * 14) > 0;
      const txCol = isNeon ? '#ff2a85' : isFlir ? '#fef08a' : '#ef4444';
      c.beginPath();
      c.arc(875, 1190, 26, 0, Math.PI * 2);
      fs(c, txOn ? txCol : '#450a0a', 4);
      if (txOn) glowAt(c, 875, 1190, 88, txCol, 0.65);
    } else {
      // Cut 3: Radar blip fading & dissolving into CRT static snow
      const cu = clamp01((u - 0.7) / 0.3);
      c.fillStyle = isNeon ? '#0b0320' : '#04080e';
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      const radarStroke = isNeon ? 'rgba(0,245,255,0.34)' : isFlir || isWarDoc ? 'rgba(255,176,32,0.28)' : 'rgba(34,197,94,0.28)';
      const sweepCol = isNeon ? 'rgba(255,42,133,0.75)' : isFlir || isWarDoc ? 'rgba(255,176,32,0.72)' : 'rgba(74,222,128,0.65)';

      // Circular radar bezel
      c.beginPath();
      c.arc(CX, CY, 425, 0, Math.PI * 2);
      fs(c, isNeon ? '#100426' : isFlir ? '#040910' : '#03120b', 10);

      for (const rad of [110, 220, 330, 410]) {
        c.strokeStyle = radarStroke;
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(CX, CY, rad, 0, Math.PI * 2);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(CX - 410, CY);
      c.lineTo(CX + 410, CY);
      c.moveTo(CX, CY - 410);
      c.lineTo(CX, CY + 410);
      c.stroke();

      // Radar sweep arm
      const sw = t * 2.6;
      c.strokeStyle = sweepCol;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(CX, CY);
      c.lineTo(CX + Math.cos(sw) * 415, CY + Math.sin(sw) * 415);
      c.stroke();

      // Fading friendly contact blip turning into static interference
      const blipAlpha = Math.max(0, 1 - cu * 1.45);
      if (blipAlpha > 0.02) {
        const bx = CX + 175;
        const by = CY - 145;
        glowAt(c, bx, by, 54, b.highlight, blipAlpha * 0.8);
        c.fillStyle = withAlpha(isNeon ? '#00f5ff' : isFlir ? '#fef08a' : '#86efac', blipAlpha);
        c.beginPath();
        c.arc(bx, by, 12, 0, Math.PI * 2);
        c.fill();
      }

      // Increasing CRT static snow inside bezel
      const snowDensity = Math.round(cu * 240);
      c.save();
      c.beginPath();
      c.arc(CX, CY, 418, 0, Math.PI * 2);
      c.clip();
      for (let i = 0; i < snowDensity; i++) {
        const sx = CX - 420 + ((i * 193 + Math.floor(t * 60) * 71) % 840);
        const sy = CY - 420 + ((i * 257 + Math.floor(t * 60) * 113) % 840);
        c.fillStyle = isNeon
          ? `rgba(0,245,255,${0.18 + ((i * 13) % 5) * 0.14})`
          : `rgba(226,232,240,${0.18 + ((i * 13) % 5) * 0.14})`;
        c.fillRect(sx, sy, 10 + (i % 4) * 8, 4);
      }
      c.restore();
    }
  },

  CUTSCENE_EVAC_LAST_SEAT(s) {
    const { c, t, u, stylePreset } = s;
    const b = styleTheme(s, s.b);
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';
    if (u < 0.34) {
      // Cut 1: Low-angle helicopter rear ramp in swirling dust & floodlights
      const drift = Math.sin(t * 1.4) * 2.0;
      c.save();
      c.translate(drift, drift * 0.5);
      backdrop(s, 0.58);
      parallaxMidground25D(s, 1180, { samSilhouettes: false, smokePlumes: 3, shiftDir: -1 });
      ground(s, 1180, -0.15);

      // Cargo ramp floodlight cone
      const floodCol = isNeon ? '#00f5ff' : isFlir ? '#ffb020' : '#f59e0b';
      glowAt(c, CX, 780, 420, floodCol, 0.45);
      const cone = c.createLinearGradient(CX, 720, CX, 1340);
      cone.addColorStop(0, isNeon ? 'rgba(0,245,255,0.42)' : 'rgba(255,212,120,0.45)');
      cone.addColorStop(1, 'rgba(255,212,120,0.02)');
      c.fillStyle = cone;
      c.beginPath();
      c.moveTo(390, 720);
      c.lineTo(690, 720);
      c.lineTo(910, 1350);
      c.lineTo(170, 1350);
      c.closePath();
      c.fill();

      // Rear low-angle cargo helicopter silhouette hovering just above LZ
      angledShadow25D(c, CX, 1265, 360, 34, 24, 0.58);
      c.fillStyle = isNeon ? 'rgba(0,245,255,0.28)' : isFlir ? 'rgba(255,176,32,0.26)' : 'rgba(215,232,248,0.28)';
      c.beginPath();
      c.ellipse(CX, 495, 495, 32, 0, 0, Math.PI * 2);
      c.fill();
      poly(c, [[150, 825], [220, 560], [860, 560], [930, 825], [820, 930], [260, 930]], isFlir ? '#f59e0b' : b.armor, 6);
      if (isFlir) glowAt(c, CX, 660, 220, '#fef08a', 0.42);
      // Open illuminated cargo bay & lowered hydraulic ramp
      rrect(c, 345, 650, 390, 275, 16, isNeon ? '#100426' : '#141822', 5);
      poly(c, [[355, 920], [725, 920], [805, 1185], [275, 1185]], isNeon ? '#261447' : '#334155', 5);

      // Running soldiers scrambling up ramp + rotor-wash dust vortex
      for (let i = 0; i < 3; i++) {
        soldier(s, s.b, 340 + i * 165, 1165 - i * 28, 0.86, t * 2 + i, 'rifle', i > 1, {
          stance: 'low_ready',
          noFire: true,
        });
      }
      for (let d = 0; d < 12; d++) {
        const k = (t * 1.4 + d / 12) % 1;
        const side = d % 2 === 0 ? 1 : -1;
        c.fillStyle = isNeon
          ? `rgba(255,42,133,${0.32 * (1 - k)})`
          : isFlir
            ? `rgba(255,176,32,${0.34 * (1 - k)})`
            : `rgba(186,166,136,${0.4 * (1 - k)})`;
        c.beginPath();
        c.arc(CX + side * (160 + k * 360), 1235 - Math.sin(k * Math.PI) * 55, 32 + k * 42, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    } else if (u < 0.68) {
      // Cut 2: Intense close-up outstretched hand grab
      const cu = clamp01((u - 0.34) / 0.34);
      const clasp = ease(clamp01(cu * 1.4));
      c.save();

      const bg = c.createLinearGradient(0, 0, SCENE_W, SCENE_H);
      if (isNeon) {
        bg.addColorStop(0, '#0b0320');
        bg.addColorStop(0.5, '#ff2a85');
        bg.addColorStop(1, '#12052c');
      } else if (isFlir) {
        bg.addColorStop(0, '#04070b');
        bg.addColorStop(0.5, '#1e293b');
        bg.addColorStop(1, '#04070b');
      } else {
        bg.addColorStop(0, '#1e1b2e');
        bg.addColorStop(0.5, '#7c2d12');
        bg.addColorStop(1, '#090d16');
      }
      c.fillStyle = bg;
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      glowAt(c, 360, 560, 480, isNeon ? '#00f5ff' : '#fbbf24', 0.45);

      const topY = lerp(680, 790, clasp);
      poly(
        c,
        [[110, 260], [320, 240], [505, topY - 45], [395, topY + 25], [160, 450]],
        isFlir ? '#fef08a' : b.armorHighlight,
        7,
      );
      poly(
        c,
        [[395, topY + 25], [505, topY - 45], [595, topY + 25], [545, topY + 110], [420, topY + 95]],
        isNeon ? '#00f5ff' : isFlir ? '#f59e0b' : '#1f2937',
        6,
      );

      const botY = lerp(1040, 860, clasp);
      poly(
        c,
        [[970, 1460], [740, 1480], [510, botY + 80], [600, botY + 10], [890, 1240]],
        isFlir ? '#f59e0b' : b.armor,
        7,
      );
      poly(
        c,
        [[510, botY + 80], [600, botY + 10], [515, botY - 85], [430, botY - 45], [440, botY + 55]],
        isNeon ? '#ff2a85' : isFlir ? '#fde047' : '#374151',
        6,
      );

      const sparkCol = isNeon ? '#00f5ff' : '#fde047';
      ring(c, 520, (topY + botY) * 0.5, 55 + Math.sin(t * 14) * 14, sparkCol, 0.72 * clasp, 5);
      sparks(c, 520, (topY + botY) * 0.5, t, 18, isNeon ? '#ff2a85' : '#ffbe55', 140);
      c.restore();
    } else {
      // Cut 3: Chopper banking steeply away across dusk sky popping IR decoy flares
      const cu = clamp01((u - 0.68) / 0.32);
      backdrop(s, 0.68);
      clouds(s, 420, 6, 0.25);
      mountains(s, 1340, '#1e2636', 250, 3.2, false);
      ground(s, 1330, -0.2);

      const hx = lerp(340, 790, ease(cu));
      const hy = lerp(980, 620, ease(cu));
      c.save();
      c.translate(hx, hy);
      c.rotate(0.24 + cu * 0.14);
      heli(s, s.b, 0, 0, 1.55, false);
      c.restore();

      // Cascading golden decoy flares trailing behind banking tailboom
      for (let i = 0; i < 10; i++) {
        const k = (cu * 1.4 + i * 0.09) % 1;
        const fx = hx - 95 - k * 210 + Math.sin(i * 2.4) * 24;
        const fy = hy + 30 + k * 340;
        c.strokeStyle = isNeon ? `rgba(0,245,255,${0.55 * (1 - k)})` : `rgba(245,240,232,${0.48 * (1 - k)})`;
        c.lineWidth = 6 * (1 - k * 0.4);
        c.beginPath();
        c.moveTo(fx, fy);
        c.lineTo(fx - 35 * k, fy - 75 * k);
        c.stroke();
        glowAt(c, fx, fy, 54 * (1 - k) + 12, isNeon ? '#ff2a85' : '#ffb838', 0.92 * (1 - k));
        c.fillStyle = '#fffbeb';
        c.beginPath();
        c.arc(fx, fy, 6 * (1 - k) + 2, 0, Math.PI * 2);
        c.fill();
      }
    }
  },

  CUTSCENE_WAR_ROOM_SATIRE(s) {
    const { c, t, u, stylePreset } = s;
    const b = styleTheme(s, s.b);
    const r = styleTheme(s, s.r);
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';
    if (u < 0.3) {
      // Cut 1: High-angle overhead war-room tactical map table
      warBase(s);
      rrect(c, 105, 480, 870, 820, 26, isNeon ? '#1a0938' : isFlir ? '#111824' : '#261b14', 8);
      rrect(c, 145, 520, 790, 740, 14, isNeon ? '#080218' : isFlir ? '#04080e' : '#0c2630', 5);
      // Grid lines & crooked wooden force markers
      c.strokeStyle = isNeon ? 'rgba(0,245,255,0.32)' : isFlir ? 'rgba(255,176,32,0.26)' : 'rgba(56,189,248,0.22)';
      c.lineWidth = 2;
      for (let x = 220; x < 900; x += 95) {
        c.beginPath();
        c.moveTo(x, 535);
        c.lineTo(x, 1245);
        c.stroke();
      }
      for (let y = 590; y < 1210; y += 95) {
        c.beginPath();
        c.moveTo(160, y);
        c.lineTo(920, y);
        c.stroke();
      }
      // Crooked scattered red & blue map tokens
      for (let i = 0; i < 6; i++) {
        const th = i % 2 === 0 ? b : r;
        c.save();
        c.translate(280 + (i % 3) * 230, 710 + Math.floor(i / 3) * 240);
        c.rotate((i - 2.5) * 0.28 + Math.sin(t * 2 + i) * 0.05);
        rrect(c, -28, -18, 56, 36, 4, th.primary, 4);
        c.restore();
      }
      // Spilled mug rings & scattered manila folders
      c.strokeStyle = isNeon ? 'rgba(255,42,133,0.65)' : 'rgba(120,68,30,0.65)';
      c.lineWidth = 6;
      c.beginPath();
      c.arc(760, 645, 42, 0.2, Math.PI * 1.85);
      c.stroke();
      for (let i = 0; i < 3; i++) {
        c.save();
        c.translate(275 + i * 65, 1110 - i * 18);
        c.rotate(-0.22 + i * 0.16);
        rrect(c, -70, -48, 140, 96, 4, isNeon ? '#261447' : isFlir ? '#f59e0b' : '#e7d5a8', 3.5);
        c.fillStyle = isNeon ? '#ff2a85' : isFlir ? '#fef08a' : '#ef4444';
        c.fillRect(-52, -32, 48, 12);
        c.restore();
      }
    } else if (u < 0.72) {
      // Cut 2: Rapid whip-pan between two over-medaled commanders tossing folders while red hotline bounces
      const cu = clamp01((u - 0.3) / 0.42);
      const whip = Math.sin(cu * Math.PI * 3.0) * 195;
      warBase(s);

      c.save();
      c.translate(whip, 0);
      for (const [cx, flip, th, wavePhase] of [
        [285, false, b, 0],
        [795, true, r, 1.5],
      ] as const) {
        c.save();
        c.translate(cx, 885);
        c.scale(flip ? -1 : 1, 1);
        poly(c, [[-95, 180], [-78, -20], [78, -20], [95, 180]], isFlir ? '#f59e0b' : '#232e3f', 5.5);
        for (let m = 0; m < 6; m++) {
          c.fillStyle = isNeon ? (m % 2 === 0 ? '#00f5ff' : '#ff2a85') : m % 2 === 0 ? '#facc15' : '#ef4444';
          c.fillRect(-52 + (m % 3) * 24, 34 + Math.floor(m / 3) * 18, 16, 12);
        }
        const armAng = -0.6 + Math.sin(t * 14 + wavePhase) * 0.45;
        c.save();
        c.translate(54, 18);
        c.rotate(armAng);
        rrect(c, 0, -14, 115, 28, 10, isFlir ? '#f59e0b' : '#2c394d', 4.5);
        c.restore();
        c.beginPath();
        c.arc(0, -68, 48, 0, Math.PI * 2);
        fs(c, isFlir ? '#fef08a' : '#e2b590', 4.5);
        poly(c, [[-62, -96], [76, -96], [52, -138], [-54, -138]], th.primary, 4.5);
        c.restore();
      }

      // Flying manila folders arcing mid-air between them
      for (let i = 0; i < 5; i++) {
        const fp = (t * 1.15 + i * 0.2) % 1;
        const fx = lerp(330, 750, i % 2 === 0 ? fp : 1 - fp);
        const fy = 780 - Math.sin(fp * Math.PI) * (170 + (i % 3) * 55);
        c.save();
        c.translate(fx, fy);
        c.rotate(t * 6 + i);
        rrect(c, -36, -24, 72, 48, 3, isNeon ? '#1e0a42' : isFlir ? '#fef08a' : '#f3e5ab', 3.5);
        c.fillStyle = isNeon ? '#00f5ff' : '#dc2626';
        c.fillRect(-26, -14, 28, 8);
        c.restore();
      }
      c.restore();

      // Foreground conference desk & violently bouncing red rotary hotline phone
      rrect(c, 80, 1030, 920, 265, 16, isNeon ? '#14062b' : isFlir ? '#0b1017' : '#2b1c12', 6);
      const bounce = Math.abs(Math.sin(t * 28)) * 22;
      const tilt = Math.sin(t * 56) * 0.14;
      c.save();
      c.translate(CX, 1020 - bounce);
      c.rotate(tilt);
      rrect(c, -78, -28, 156, 62, 10, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#dc2626', 5);
      poly(c, [[-98, -32], [-58, -68], [58, -68], [98, -32], [68, -22], [-68, -22]], isNeon ? '#00f5ff' : isFlir ? '#fef08a' : '#ef4444', 5);
      for (const side of [-1, 1]) {
        c.strokeStyle = isNeon ? '#00f5ff' : '#fde047';
        c.lineWidth = 5;
        c.beginPath();
        c.arc(side * 104, -52, 26, side > 0 ? -0.9 : Math.PI - 0.9, side > 0 ? 0.9 : Math.PI + 0.9);
        c.stroke();
      }
      c.restore();
    } else {
      // Cut 3: Stepped cel-shaded comic freeze-frame with halftone dots, speed-lines & starburst (zero text)
      c.fillStyle = isNeon ? '#0b0320' : isFlir ? '#04070b' : '#181824';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      poly(c, [[0, 320], [SCENE_W, 320], [SCENE_W, 1020], [0, 860]], b.shadow, 0);
      poly(c, [[0, 860], [SCENE_W, 1020], [SCENE_W, 1480], [0, 1480]], shadeHex(r.primary, -0.35), 0);

      // Stepped halftone comic dot field
      c.fillStyle = isNeon ? 'rgba(0,245,255,0.16)' : isFlir ? 'rgba(255,176,32,0.12)' : 'rgba(255,255,255,0.12)';
      for (let gx = 80; gx < SCENE_W; gx += 46) {
        for (let gy = 360; gy < 1440; gy += 46) {
          c.beginPath();
          c.arc(gx, gy, 5, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Radial speed-lines converging on chaotic hotline freeze-frame
      c.strokeStyle = styleInk();
      c.lineWidth = 5 * styleLwScale();
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        c.beginPath();
        c.moveTo(CX + Math.cos(a) * 235, 860 + Math.sin(a) * 235);
        c.lineTo(CX + Math.cos(a) * 620, 860 + Math.sin(a) * 620);
        c.stroke();
      }

      // Comic jagged graphic starburst flash centered over frozen phone
      const pts: number[][] = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const rad = i % 2 === 0 ? 275 : 175;
        pts.push([CX + Math.cos(a) * rad, 860 + Math.sin(a) * rad]);
      }
      poly(c, pts, isNeon ? '#00f5ff' : isFlir ? '#ffb020' : '#facc15', 8);

      // Frozen ringing phone silhouette at epicenter of starburst
      rrect(c, CX - 92, 835, 184, 72, 12, isNeon ? '#ff2a85' : isFlir ? '#fef08a' : '#dc2626', 6);
      poly(c, [[CX - 116, 825], [CX - 68, 780], [CX + 68, 780], [CX + 116, 825], [CX + 82, 838], [CX - 82, 838]], isNeon ? '#1e0a42' : '#ef4444', 6);

      c.strokeStyle = styleInk();
      c.lineWidth = 18 * styleLwScale();
      c.strokeRect(42, 330, SCENE_W - 84, 1130);
    }
  },

  CUTSCENE_EMPTY_OUTPOST_DAWN(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const isTight = u < 0.44;
    const pull = isTight ? 1.48 : lerp(1.42, 0.92, ease(clamp01((u - 0.44) / 0.56)));

    c.save();
    c.translate(CX, 1080);
    c.scale(pull, pull);
    c.translate(-CX, -1080);

    // Dawn sky gradient adapted per active Style Pack
    const sky = c.createLinearGradient(0, 0, 0, SCENE_H);
    if (isNeon) {
      sky.addColorStop(0, '#0b0320');
      sky.addColorStop(0.45, '#3b0764');
      sky.addColorStop(0.62, '#ff2a85');
      sky.addColorStop(1, '#12052c');
    } else if (isFlir) {
      sky.addColorStop(0, '#04070b');
      sky.addColorStop(0.58, '#0c131d');
      sky.addColorStop(1, '#05080d');
    } else if (isWarDoc) {
      sky.addColorStop(0, '#1e242c');
      sky.addColorStop(0.48, '#525963');
      sky.addColorStop(0.65, '#8c8374');
      sky.addColorStop(1, '#1c2026');
    } else {
      sky.addColorStop(0, '#1e2f4f');
      sky.addColorStop(0.45, '#d98c66');
      sky.addColorStop(0.62, '#fde2ad');
      sky.addColorStop(1, '#262f26');
    }
    c.fillStyle = sky;
    c.fillRect(-300, -300, SCENE_W + 600, SCENE_H + 600);

    glowAt(c, 740, 960, 620, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#ffd89b', isFlir ? 0.25 : 0.48);
    clouds(s, 420, 4, 0.16);
    mountains(s, 1140, '#3a4654', 240, 2.8, false);
    mountains(s, 1210, '#2a352c', 150, 5.4, false);
    ground(s, 1185, 0.02);

    // Quiet morning valley mist drifting along the empty border
    for (let i = 0; i < 6; i++) {
      const mx = ((i * 220 + t * 14) % (SCENE_W + 300)) - 150;
      c.fillStyle = isNeon
        ? 'rgba(0,245,255,0.14)'
        : isFlir
          ? 'rgba(148,163,184,0.10)'
          : 'rgba(255,244,225,0.16)';
      c.beginPath();
      c.ellipse(mx, 1190 + (i % 2) * 28, 220, 32, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Sandbagged empty frontier outpost with angled dawn shadows
    const ox = 470;
    const oy = 1175;
    angledShadow25D(c, ox + 15, oy + 44, 210, 24, -46, 0.45);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        const bagCol = isNeon
          ? row % 2 === 0 ? '#1e0a42' : '#281154'
          : isFlir
            ? row % 2 === 0 ? '#1e293b' : '#0f172a'
            : isWarDoc
              ? row % 2 === 0 ? '#5c5a52' : '#4a4842'
              : row % 2 === 0 ? '#9c8c6c' : '#857558';
        rrect(c, ox - 140 + col * 48, oy - row * 22, 46, 22, 8, bagCol, 3);
      }
    }
    poly(
      c,
      [[ox - 165, oy - 82], [ox + 165, oy - 82], [ox + 185, oy - 102], [ox - 145, oy - 102]],
      isNeon ? '#ff2a85' : isFlir ? '#334155' : '#5c4938',
      4,
    );
    // Ammo crate + abandoned tin mug (warm thermal spot in FLIR)
    rrect(c, ox + 148, oy - 16, 64, 42, 4, isNeon ? '#14062b' : isFlir ? '#f59e0b' : '#47553b', 3.5);
    rrect(c, ox + 168, oy - 34, 18, 18, 3, isNeon ? '#00f5ff' : isFlir ? '#fef08a' : '#cbd5e1', 2.5);

    // Lone national flag fluttering peacefully in morning breeze
    drawMountedFlag(c, s.b, ox - 115, oy + 12, 58, t, { mount: 'pole', staffHeight: 285, side: 'blue' });
    c.restore();
  },

  LIFE_MORNING_COOKING(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const ink = isNeon ? '#00f5ff' : styleInk();

    // Warm morning kitchen backdrop + tile backsplash
    const wallG = c.createLinearGradient(0, 0, 0, SCENE_H);
    if (isNeon) {
      wallG.addColorStop(0, '#0b0320');
      wallG.addColorStop(0.6, '#1a0938');
      wallG.addColorStop(1, '#0d0424');
    } else if (isFlir) {
      wallG.addColorStop(0, '#05080d');
      wallG.addColorStop(0.65, '#0b121c');
      wallG.addColorStop(1, '#04060a');
    } else if (isWarDoc) {
      wallG.addColorStop(0, '#444b52');
      wallG.addColorStop(0.65, '#333940');
      wallG.addColorStop(1, '#1e2228');
    } else {
      wallG.addColorStop(0, '#f5d7ad');
      wallG.addColorStop(0.55, '#e8be8c');
      wallG.addColorStop(1, '#5a4332');
    }
    c.fillStyle = wallG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Subtle tile backsplash grid behind stove
    c.strokeStyle = isNeon
      ? 'rgba(0,245,255,0.16)'
      : isFlir
        ? 'rgba(148,163,184,0.12)'
        : 'rgba(120,84,54,0.18)';
    c.lineWidth = 2;
    for (let tx = 80; tx <= SCENE_W - 80; tx += 76) {
      c.beginPath();
      c.moveTo(tx, 610);
      c.lineTo(tx, 1020);
      c.stroke();
    }
    for (let ty = 610; ty <= 1020; ty += 68) {
      c.beginPath();
      c.moveTo(80, ty);
      c.lineTo(SCENE_W - 80, ty);
      c.stroke();
    }

    // Morning kitchen window (left) + warm sunbeam cone
    rrect(c, 92, 340, 290, 410, 10, isNeon ? '#14062b' : isFlir ? '#0b131f' : '#fdf0d5', 5);
    c.fillStyle = isNeon ? '#ff2a85' : isFlir ? '#1e293b' : '#ffe8b0';
    c.fillRect(108, 356, 258, 378);
    // Window crossbars
    c.fillStyle = isNeon ? '#1e0a42' : isFlir ? '#0f172a' : '#5e4430';
    c.fillRect(232, 356, 12, 378);
    c.fillRect(108, 536, 258, 12);

    // Volumetric morning sunbeam ray across kitchen
    const sunG = c.createLinearGradient(140, 380, 920, 1340);
    sunG.addColorStop(0, isNeon ? 'rgba(255,42,133,0.22)' : isFlir ? 'rgba(255,176,32,0.12)' : 'rgba(255,236,178,0.34)');
    sunG.addColorStop(0.7, isNeon ? 'rgba(0,245,255,0.06)' : 'rgba(255,220,150,0.08)');
    sunG.addColorStop(1, 'rgba(255,220,150,0)');
    c.fillStyle = sunG;
    c.beginPath();
    c.moveTo(108, 356);
    c.lineTo(366, 356);
    c.lineTo(1040, 1340);
    c.lineTo(520, 1460);
    c.closePath();
    c.fill();

    // Floating illuminated dust motes in morning sunbeam
    for (let i = 0; i < 20; i++) {
      const mx = 190 + ((i * 113 + t * 14) % 690);
      const my = 440 + ((i * 89 + Math.sin(t * 1.4 + i) * 32) % 720);
      c.fillStyle = isNeon ? 'rgba(0,245,255,0.36)' : 'rgba(255,244,210,0.42)';
      c.beginPath();
      c.arc(mx, my, 2 + (i % 3) * 1.1, 0, Math.PI * 2);
      c.fill();
    }

    // Kitchen upper shelf + spice jars
    rrect(c, 450, 520, 520, 22, 6, isNeon ? '#1e0a42' : isFlir ? '#1e293b' : '#6c4932', 4);
    for (let j = 0; j < 5; j++) {
      const jx = 490 + j * 94;
      const jCol = isFlir ? '#334155' : ['#d97706', '#dc2626', '#16a34a', '#ca8a04', '#ea580c'][j];
      rrect(c, jx, 454, 48, 64, 8, jCol, 3);
      rrect(c, jx + 6, 442, 36, 12, 3, isNeon ? '#00f5ff' : '#d6d3d1', 2.5);
    }

    // Kitchen floor + counter cabinet
    c.fillStyle = isNeon ? '#12052c' : isFlir ? '#070b11' : isWarDoc ? '#26292e' : '#73533d';
    c.fillRect(0, 1280, SCENE_W, 640);
    // Countertop & stove body
    angledShadow25D(c, 710, 1296, 285, 28, -32, 0.42);
    rrect(c, 420, 1005, 580, 285, 10, isNeon ? '#190836' : isFlir ? '#131b26' : '#a88464', 5);
    c.fillStyle = isNeon ? '#26114d' : isFlir ? '#1e293b' : '#d4c3b0';
    c.fillRect(408, 990, 604, 24);
    c.strokeStyle = ink;
    c.lineWidth = 4 * styleLwScale();
    c.strokeRect(408, 990, 604, 24);

    // Gas stove base + glowing blue/thermal burner ring
    rrect(c, 535, 962, 270, 28, 6, isNeon ? '#0f0524' : '#27303d', 3.5);
    const flameFlicker = 0.86 + Math.sin(t * 24) * 0.14;
    glowAt(c, 670, 956, 75, isFlir ? '#ffb020' : '#38bdf8', 0.55 * flameFlicker);
    for (let f = -3; f <= 3; f++) {
      c.fillStyle = isFlir ? '#fef08a' : isNeon ? '#00f5ff' : '#60a5fa';
      c.beginPath();
      c.ellipse(670 + f * 18, 954, 6, 11 * flameFlicker, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Cooking pan / tawa slightly bobbing during stir
    const stirCycle = t * 4.4;
    const stirX = Math.cos(stirCycle) * 16;
    const stirY = Math.sin(stirCycle * 2) * 3.5;
    c.save();
    c.translate(670 + stirX * 0.18, 944 + stirY * 0.2);
    rrect(c, -94, -18, 188, 28, 10, isFlir ? '#f59e0b' : '#1f2937', 4);
    rrect(c, -172, -16, 82, 11, 5, '#111827', 3); // pan handle
    // Simmering golden curry / veggies inside pan
    c.fillStyle = isFlir ? '#fef08a' : '#f59e0b';
    c.beginPath();
    c.ellipse(0, -18, 72, 11, 0, 0, Math.PI * 2);
    c.fill();
    // Wooden spatula stirring inside the pan
    c.strokeStyle = isNeon ? '#ff2a85' : '#b45309';
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(stirX * 0.8, -18);
    c.lineTo(-108 + stirX * 0.35, -72 + stirY);
    c.stroke();
    c.restore();

    // Secondary follow-through motion: curling rising cooking steam ribbons
    for (let st = 0; st < 7; st++) {
      const sp = (t * 0.65 + st * 0.145) % 1;
      const baseSx = 620 + st * 17;
      const sy = lerp(924, 610, sp);
      const sx = baseSx + Math.sin(t * 2.8 + st * 1.4 + sp * 5) * (14 + sp * 28);
      const alpha = Math.sin(sp * Math.PI) * (isFlir ? 0.45 : 0.36);
      c.fillStyle = isNeon
        ? `rgba(0,245,255,${alpha})`
        : isFlir
          ? `rgba(255,176,32,${alpha})`
          : `rgba(255,248,236,${alpha})`;
      c.beginPath();
      c.arc(sx, sy, 12 + sp * 28, 0, Math.PI * 2);
      c.fill();
    }

    // 3-joint articulated cook standing left of stove stirring & breathing smoothly
    const cookScale = 3.25;
    const armReachX = 28 + Math.cos(stirCycle) * 7;
    const armReachY = -20 + Math.sin(stirCycle * 2) * 3.5;
    articulatedPerson25D(s, {
      x: 345,
      y: 1320,
      scale: cookScale,
      phase: u * 2,
      walkSpeed: 0,
      torsoTilt: 0.08 + Math.sin(stirCycle) * 0.035,
      torsoColor: isNeon ? '#ff2a85' : '#3b82f6',
      pantsColor: '#1e293b',
      apronColor: isNeon ? '#14062b' : '#f8fafc',
      frontArmTarget: [armReachX, armReachY],
      backArmTarget: [20, -14],
      headTilt: 0.12 + Math.sin(t * 1.7) * 0.04,
    });
  },

  LIFE_LAUNDRY_WASH(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const ink = isNeon ? '#00f5ff' : styleInk();

    // Sunny courtyard sky + sunlit terrace tiles
    backdrop(s, 0.56);
    clouds(s, 310, 5, 0.22);
    mountains(s, 960, isWarDoc ? '#58626e' : '#7b8fa3', 140, 1.9, false);

    // Neighboring apartment balcony walls behind courtyard
    rrect(c, 50, 620, 290, 420, 6, isNeon ? '#15062d' : isFlir ? '#0f172a' : '#d6c3a8', 4);
    rrect(c, 740, 640, 290, 400, 6, isNeon ? '#1a0836' : isFlir ? '#131d2c' : '#cbb496', 4);

    // Courtyard stone ground
    ground(s, 1020, 0.05);
    c.strokeStyle = 'rgba(0,0,0,0.12)';
    c.lineWidth = 2;
    for (let gy = 1080; gy < SCENE_H; gy += 90) {
      c.beginPath();
      c.moveTo(0, gy);
      c.lineTo(SCENE_W, gy);
      c.stroke();
    }

    // Steel laundry poles left and right
    for (const px of [120, 960]) {
      angledShadow25D(c, px + 18, 1260, 46, 12, -25, 0.35);
      rrect(c, px - 10, 690, 20, 570, 5, isNeon ? '#26114d' : isFlir ? '#334155' : '#64748b', 4);
    }

    // Secondary breeze motion: swaying clotheslines + hanging garments billowing cleanly
    const breeze = (x: number, amp: number) => Math.sin(t * 2.9 + x * 0.011) * amp + Math.cos(t * 1.4 + x * 0.006) * amp * 0.4;
    for (const row of [0, 1]) {
      const lyBase = row === 0 ? 745 : 855;
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.beginPath();
      for (let x = 120; x <= 960; x += 24) {
        const sag = Math.sin(((x - 120) / 840) * Math.PI) * 32;
        const wy = lyBase + sag + breeze(x, 6);
        if (x === 120) c.moveTo(x, wy);
        else c.lineTo(x, wy);
      }
      c.stroke();

      const items = row === 0 ? [220, 390, 580, 770] : [290, 680, 840];
      const colors = row === 0 ? ['#f8fafc', '#38bdf8', '#f59e0b', '#fb7185'] : ['#a7f3d0', '#fef08a', '#c4b5fd'];
      items.forEach((ix, idx) => {
        const sag = Math.sin(((ix - 120) / 840) * Math.PI) * 32;
        const topY = lyBase + sag + breeze(ix, 6);
        const sway = breeze(ix + idx * 40, 22);
        const col = isFlir ? '#64748b' : isNeon ? (idx % 2 === 0 ? '#00f5ff' : '#ff2a85') : colors[idx];
        const w = idx === 2 && row === 0 ? 132 : 84;
        const h = idx === 2 && row === 0 ? 156 : 112;
        poly(
          c,
          [
            [ix - w * 0.5, topY],
            [ix + w * 0.5, topY],
            [ix + w * 0.5 + sway, topY + h],
            [ix - w * 0.5 + sway * 0.85, topY + h],
          ],
          col,
          3.2,
        );
        // Clothespins
        rrect(c, ix - w * 0.38, topY - 12, 8, 16, 2, '#92400e', 2);
        rrect(c, ix + w * 0.3, topY - 12, 8, 16, 2, '#92400e', 2);
      });
    }

    // Water wash bucket + concentric liquid surface ripples + falling droplets
    const bx = 715;
    const by = 1325;
    angledShadow25D(c, bx, by + 48, 86, 20, -24, 0.45);
    poly(c, [[bx - 74, by - 30], [bx + 74, by - 30], [bx + 56, by + 48], [bx - 56, by + 48]], isNeon ? '#ff2a85' : isFlir ? '#475569' : '#0284c7', 4.5);
    c.fillStyle = isFlir ? '#94a3b8' : '#38bdf8';
    c.beginPath();
    c.ellipse(bx, by - 30, 72, 16, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.stroke();

    // Expanding liquid ripples inside bucket
    for (let rp = 0; rp < 3; rp++) {
      const rPhase = (t * 0.9 + rp * 0.33) % 1;
      c.strokeStyle = `rgba(255,255,255,${(1 - rPhase) * 0.72})`;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(bx, by - 30, 12 + rPhase * 52, 3 + rPhase * 10, 0, 0, Math.PI * 2);
      c.stroke();
    }
    // Dripping water drops off hung laundry down into courtyard
    for (let dr = 0; dr < 4; dr++) {
      const dp = (t * 1.15 + dr * 0.25) % 1;
      const dx = 580 + dr * 58;
      const dy = lerp(930, 1290, dp * dp);
      c.fillStyle = isNeon ? '#00f5ff' : 'rgba(186,230,253,0.85)';
      c.beginPath();
      c.ellipse(dx, dy, 3.5, 7, 0, 0, Math.PI * 2);
      c.fill();
    }

    // 3-joint articulated person hanging/adjusting wet garment onto the line
    const reachWave = springWave(t * 2.1);
    const liftY = -36 - reachWave * 16;
    articulatedPerson25D(s, {
      x: 470,
      y: 1350,
      scale: 3.15,
      phase: u * 2.5,
      walkSpeed: 0,
      torsoTilt: -0.04 + reachWave * 0.05,
      torsoColor: isNeon ? '#00f5ff' : '#ec4899',
      pantsColor: '#334155',
      frontArmTarget: [24, liftY],
      backArmTarget: [16, liftY + 6],
      headTilt: -0.14 + reachWave * 0.04,
      squat: Math.max(0, -reachWave) * 0.35,
    });
  },

  LIFE_HOUSE_CLEANING(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const ink = isNeon ? '#00f5ff' : styleInk();

    // Living room walls & wooden plank floor
    c.fillStyle = isNeon ? '#0d0424' : isFlir ? '#05080d' : isWarDoc ? '#2f353d' : '#efe3ce';
    c.fillRect(0, 0, SCENE_W, 1140);
    c.fillStyle = isNeon ? '#160738' : isFlir ? '#090e15' : isWarDoc ? '#21252b' : '#9c6f44';
    c.fillRect(0, 1140, SCENE_W, SCENE_H - 1140);

    // Floor plank perspective lines
    c.strokeStyle = isNeon ? 'rgba(0,245,255,0.18)' : 'rgba(40,22,8,0.22)';
    c.lineWidth = 2.5;
    for (let px = -300; px <= SCENE_W + 300; px += 140) {
      c.beginPath();
      c.moveTo(CX + (px - CX) * 0.45, 1140);
      c.lineTo(px, SCENE_H);
      c.stroke();
    }

    // Living room window casting sunlit beam across room
    rrect(c, 690, 360, 300, 420, 8, isNeon ? '#1e0a42' : isFlir ? '#0f172a' : '#d8f3dc', 5);
    c.fillStyle = isNeon ? '#ff2a85' : isFlir ? '#1e293b' : '#fef3c7';
    c.fillRect(706, 376, 268, 388);
    const beamG = c.createLinearGradient(840, 380, 260, 1380);
    beamG.addColorStop(0, isNeon ? 'rgba(0,245,255,0.24)' : isFlir ? 'rgba(255,176,32,0.14)' : 'rgba(255,245,204,0.34)');
    beamG.addColorStop(1, 'rgba(255,245,204,0)');
    c.fillStyle = beamG;
    c.beginPath();
    c.moveTo(706, 376);
    c.lineTo(974, 376);
    c.lineTo(560, 1420);
    c.lineTo(120, 1320);
    c.closePath();
    c.fill();

    // Living room sofa + framed wall art + potted indoor plant
    rrect(c, 220, 490, 210, 160, 6, isNeon ? '#14062b' : '#f8fafc', 4);
    rrect(c, 240, 510, 170, 120, 4, isNeon ? '#ff2a85' : isFlir ? '#334155' : '#60a5fa', 2);

    // Sofa
    angledShadow25D(c, 290, 1165, 220, 24, 24, 0.35);
    rrect(c, 84, 920, 400, 225, 18, isNeon ? '#26114d' : isFlir ? '#1e293b' : '#475569', 5);
    rrect(c, 118, 1020, 332, 65, 12, isNeon ? '#190836' : isFlir ? '#334155' : '#64748b', 3.5);

    // Potted plant gently swaying in breeze
    rrect(c, 855, 1030, 74, 96, 8, isNeon ? '#ff2a85' : isFlir ? '#334155' : '#b45309', 4);
    for (let lf = -2; lf <= 2; lf++) {
      const sway = Math.sin(t * 2.1 + lf) * 10;
      c.fillStyle = isFlir ? '#64748b' : isNeon ? '#00f5ff' : '#16a34a';
      c.beginPath();
      c.ellipse(892 + lf * 20 + sway * 0.5, 965 - Math.abs(lf) * 12, 16, 48, lf * 0.32 + sway * 0.008, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 2.5;
      c.stroke();
    }

    // Sweeping broom/mop motion + glistening cleaned floor arc + trailing dust puffs
    const sweepWave = springWave(t * 3.1);
    const mopX = 635 + sweepWave * 125;
    const mopY = 1358 + Math.abs(sweepWave) * 12;

    // Fresh mopped glossy floor streak
    c.fillStyle = isNeon ? 'rgba(0,245,255,0.22)' : 'rgba(255,255,255,0.22)';
    c.beginPath();
    c.ellipse(635, 1365, 175, 24, 0, 0, Math.PI * 2);
    c.fill();

    // Secondary floating dust puffs kicked up around broom head
    for (let d = 0; d < 6; d++) {
      const dp = (t * 1.4 + d * 0.16) % 1;
      const dx = mopX - sweepWave * 45 + (d - 2.5) * 18;
      const dy = mopY - dp * 78;
      c.fillStyle = `rgba(255,244,214,${(1 - dp) * 0.42})`;
      c.beginPath();
      c.arc(dx, dy, 6 + dp * 14, 0, Math.PI * 2);
      c.fill();
    }

    // Articulated person gripping & pushing sweeping broom/mop
    const handleTopX = 525 + sweepWave * 28;
    const handleTopY = 1095;
    articulatedPerson25D(s, {
      x: 500 + sweepWave * 12,
      y: 1355,
      scale: 3.15,
      phase: u * 2,
      walkSpeed: 0,
      torsoTilt: 0.14 + sweepWave * 0.07,
      torsoColor: isNeon ? '#00f5ff' : '#f59e0b',
      pantsColor: '#1e293b',
      frontArmTarget: [14 + sweepWave * 9, -22],
      backArmTarget: [8 + sweepWave * 6, -34],
      headTilt: 0.1 + sweepWave * 0.04,
      squat: 0.16 + Math.abs(sweepWave) * 0.1,
    });

    // Draw broom/mop shaft & head cleanly aligned to hands + floor
    c.strokeStyle = isNeon ? '#ff2a85' : '#78350f';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(handleTopX - 24, handleTopY - 62);
    c.lineTo(mopX, mopY);
    c.stroke();
    rrect(c, mopX - 44, mopY - 12, 88, 22, 6, isFlir ? '#fbbf24' : '#e2e8f0', 3.5);
  },

  LIFE_CHAI_MORNING_NEWS(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const ink = isNeon ? '#00f5ff' : styleInk();

    // Dawn city sky from apartment balcony
    backdrop(s, 0.54);
    glowAt(c, 780, 740, 480, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#fde09b', 0.42);
    clouds(s, 300, 5, 0.18);

    // Distant city apartment skyline silhouettes
    for (let i = 0; i < 8; i++) {
      const bx = 40 + i * 135;
      const bh = 210 + (i % 3) * 85;
      building(c, bx, 1020 - bh, 118, bh, isWarDoc ? '#38404a' : '#2f3d52', '#fde68a', 0.35, i + 4);
    }

    // Balcony floor & iron railing
    c.fillStyle = isNeon ? '#12052c' : isFlir ? '#080c12' : '#7c5d47';
    c.fillRect(0, 1020, SCENE_W, 900);
    c.strokeStyle = ink;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(0, 860);
    c.lineTo(SCENE_W, 860);
    c.stroke();
    c.lineWidth = 5;
    for (let rx = 40; rx < SCENE_W; rx += 68) {
      c.beginPath();
      c.moveTo(rx, 860);
      c.lineTo(rx, 1020);
      c.stroke();
    }

    // Breakfast balcony table + saucer + glass chai cup
    angledShadow25D(c, 580, 1345, 210, 26, -34, 0.44);
    rrect(c, 370, 1045, 420, 26, 8, isNeon ? '#26114d' : isFlir ? '#1e293b' : '#8b5e3c', 4.5);
    rrect(c, 560, 1071, 36, 265, 4, isNeon ? '#190836' : '#4a3525', 4);

    // Chai cup & saucer on table
    const cupX = 590;
    const cupY = 1022;
    c.fillStyle = '#f8fafc';
    c.beginPath();
    c.ellipse(cupX, cupY + 18, 48, 10, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.stroke();
    poly(c, [[cupX - 24, cupY - 22], [cupX + 24, cupY - 22], [cupX + 18, cupY + 18], [cupX - 18, cupY + 18]], isFlir ? '#f59e0b' : '#f1f5f9', 3.5);
    c.fillStyle = isFlir ? '#fef08a' : '#b45309';
    c.beginPath();
    c.ellipse(cupX, cupY - 14, 20, 6, 0, 0, Math.PI * 2);
    c.fill();

    // Kettle pouring curved parabolic liquid chai stream into glass cup
    const pourBob = Math.sin(t * 2.2) * 0.08;
    c.save();
    c.translate(698, 916);
    c.rotate(-0.48 + pourBob);
    rrect(c, -36, -26, 76, 56, 14, isFlir ? '#94a3b8' : '#cbd5e1', 4);
    poly(c, [[-36, -10], [-66, -24], [-60, -8], [-36, 6]], isFlir ? '#94a3b8' : '#cbd5e1', 3); // spout
    c.restore();

    // Curved parabolic chai stream + cup ripples
    c.strokeStyle = isFlir ? '#fef08a' : isNeon ? '#ff2a85' : '#d97706';
    c.lineWidth = 6 + Math.sin(t * 16) * 1.2;
    c.beginPath();
    c.moveTo(640, 944);
    c.quadraticCurveTo(605, 962, cupX, cupY - 12);
    c.stroke();

    // Rising curling aromatic steam ribbons from hot chai cup
    for (let st = 0; st < 6; st++) {
      const sp = (t * 0.62 + st * 0.16) % 1;
      const sx = cupX + Math.sin(t * 2.6 + st * 1.3 + sp * 4.5) * (8 + sp * 20);
      const sy = lerp(cupY - 22, cupY - 225, sp);
      const alpha = Math.sin(sp * Math.PI) * 0.42;
      c.fillStyle = isFlir ? `rgba(255,176,32,${alpha})` : `rgba(255,248,236,${alpha})`;
      c.beginPath();
      c.arc(sx, sy, 7 + sp * 18, 0, Math.PI * 2);
      c.fill();
    }

    // Articulated person seated beside balcony table reading fluttering morning newspaper
    articulatedPerson25D(s, {
      x: 345,
      y: 1320,
      scale: 3.15,
      phase: u * 1.5,
      walkSpeed: 0,
      torsoTilt: 0.08 + Math.sin(t * 1.6) * 0.025,
      torsoColor: isNeon ? '#00f5ff' : '#0ea5e9',
      pantsColor: '#334155',
      frontArmTarget: [32, -24],
      backArmTarget: [26, -26],
      headTilt: 0.18 + Math.sin(t * 1.8) * 0.03,
      squat: 0.45,
    });

    // Fluttering morning newspaper held in front of reader (abstract columns, zero text)
    const flutter = Math.sin(t * 5.2) * 8 + Math.cos(t * 3.1) * 5;
    c.save();
    c.translate(458, 1020);
    poly(c, [[0, -54], [64, -64 + flutter], [56, 36 + flutter * 0.6], [-4, 34]], isFlir ? '#94a3b8' : '#f8fafc', 3.5);
    poly(c, [[-48, -50 - flutter * 0.4], [0, -54], [-4, 34], [-42, 32]], isFlir ? '#64748b' : '#e2e8f0', 3.5);
    c.fillStyle = isNeon ? '#ff2a85' : '#475569';
    c.fillRect(10, -40, 38, 10);
    c.fillRect(10, -22, 34, 6);
    c.fillRect(10, -10, 32, 6);
    c.fillRect(-34, -36, 26, 22);
    c.restore();
  },

  LIFE_DELHI_STREET_COMMUTE(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
    const isFlir = stylePreset === 'FLIR_RECON';
    const ink = isNeon ? '#00f5ff' : styleInk();

    // Warm hazy Delhi morning sky + distant elevated metro viaduct (0.4x parallax)
    backdrop(s, 0.56);
    glowAt(c, 820, 420, 360, isNeon ? '#ff2a85' : isFlir ? '#ffb020' : '#fcd34d', 0.45);
    clouds(s, 270, 4, 0.14);

    // Distant elevated Delhi Metro concrete viaduct & gliding metro train
    rrect(c, -20, 740, SCENE_W + 40, 42, 0, isNeon ? '#1e0a42' : isFlir ? '#1e293b' : '#94a3b8', 3.5);
    for (const px of [180, 540, 900]) {
      rrect(c, px - 22, 782, 44, 260, 4, isNeon ? '#14062b' : isFlir ? '#0f172a' : '#64748b', 3);
    }
    const metroX = ((t * 210) % (SCENE_W + 640)) - 340;
    rrect(c, metroX, 688, 360, 52, 10, isFlir ? '#cbd5e1' : '#e2e8f0', 3.5);
    c.fillStyle = isNeon ? '#00f5ff' : '#2563eb';
    c.fillRect(metroX + 12, 706, 336, 12);

    // Streetfront shops & roadside trees
    for (let i = 0; i < 6; i++) {
      const sx = 20 + i * 185;
      rrect(c, sx, 845, 168, 220, 4, isNeon ? '#190836' : isFlir ? '#0f172a' : '#d6b899', 4);
      // Striped shop awnings
      poly(
        c,
        [[sx - 8, 935], [sx + 176, 935], [sx + 188, 972], [sx - 18, 972]],
        isNeon ? (i % 2 === 0 ? '#00f5ff' : '#ff2a85') : isFlir ? '#334155' : i % 2 === 0 ? '#ea580c' : '#0284c7',
        3,
      );
    }

    // Overhead sagging utility wires
    c.strokeStyle = ink;
    c.lineWidth = 2.5;
    for (let w = 0; w < 3; w++) {
      c.beginPath();
      c.moveTo(0, 590 + w * 24);
      c.quadraticCurveTo(CX, 650 + w * 24 + Math.sin(t * 2 + w) * 5, SCENE_W, 595 + w * 24);
      c.stroke();
    }

    // Asphalt avenue & zebra crosswalk
    roadBand(s, 1060, 540);
    c.fillStyle = isNeon ? 'rgba(0,245,255,0.65)' : 'rgba(248,250,252,0.82)';
    for (let z = 0; z < 6; z++) {
      rrect(c, 420, 1110 + z * 78, 180, 38, 4, isFlir ? '#64748b' : '#f1f5f9', 2);
    }

    // Articulated morning commuters walking briskly across crosswalk & sidewalk
    const ped1X = (210 + t * 68) % (SCENE_W + 120) - 60;
    const ped2X = SCENE_W + 60 - ((150 + t * 54) % (SCENE_W + 120));
    articulatedPerson25D(s, {
      x: ped1X,
      y: 1125,
      scale: 2.05,
      phase: 0.4,
      walkSpeed: 6.2,
      torsoColor: isNeon ? '#00f5ff' : '#f97316',
      pantsColor: '#1e293b',
      backArmTarget: [-10, -4],
    });
    articulatedPerson25D(s, {
      x: ped2X,
      y: 1175,
      scale: 2.25,
      phase: 2.1,
      flip: true,
      walkSpeed: 5.5,
      torsoColor: isNeon ? '#ff2a85' : '#0ea5e9',
      pantsColor: '#334155',
    });

    // Rolling auto-rickshaw #1 (iconic green & yellow body with spring bob & spinning spoked wheels)
    const drawAuto = (ax: number, ay: number, scale: number, dir: number, ph: number) => {
      const bob = Math.sin(t * 14 + ph) * 2.8;
      c.save();
      c.translate(ax, ay + bob);
      c.scale(dir * scale, scale);
      angledShadow25D(c, 0, 54, 108, 18, -18 * dir, 0.46);
      // Trailing warm exhaust/dust puffs behind tailpipe
      for (let ex = 0; ex < 4; ex++) {
        const ep = (t * 2.1 + ex * 0.25 + ph) % 1;
        c.fillStyle = `rgba(214,211,209,${(1 - ep) * 0.45})`;
        c.beginPath();
        c.arc(-84 - ep * 85, 34 - ep * 24, 9 + ep * 18, 0, Math.PI * 2);
        c.fill();
      }
      // Yellow canopy + green lower cab body
      poly(c, [[-76, -54], [48, -54], [74, -6], [-72, -6]], isFlir ? '#f59e0b' : isNeon ? '#00f5ff' : '#facc15', 4);
      poly(c, [[-82, -6], [86, -6], [88, 36], [-80, 36]], isFlir ? '#d97706' : isNeon ? '#ff2a85' : '#16a34a', 4);
      // Windshield + glowing warm headlight
      poly(c, [[38, -48], [62, -8], [40, -8]], '#1e293b', 2.5);
      glowAt(c, 92, 16, 46, isFlir ? '#fef08a' : '#fde047', 0.55);
      // Spinning front & rear wheels
      for (const wx of [-46, 56]) {
        c.save();
        c.translate(wx, 38);
        c.rotate(t * 11 * dir);
        c.beginPath();
        c.arc(0, 0, 22, 0, Math.PI * 2);
        fs(c, '#111827', 3.5);
        c.strokeStyle = '#94a3b8';
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(-14, 0);
        c.lineTo(14, 0);
        c.moveTo(0, -14);
        c.lineTo(0, 14);
        c.stroke();
        c.restore();
      }
      c.restore();
    };

    const auto1X = ((220 + t * 185) % (SCENE_W + 420)) - 210;
    const auto2X = SCENE_W + 210 - ((110 + t * 150) % (SCENE_W + 420));
    drawAuto(auto1X, 1280, 1.35, 1, 0);
    drawAuto(auto2X, 1445, 1.55, -1, 1.8);

    // Commuter motor-scooter weaving smoothly alongside the rickshaws
    const scootX = ((40 + t * 245) % (SCENE_W + 320)) - 160;
    const scootBob = Math.sin(t * 16 + 0.7) * 2.5;
    c.save();
    c.translate(scootX, 1355 + scootBob);
    angledShadow25D(c, 0, 34, 62, 11, -12, 0.42);
    for (const wx of [-34, 34]) {
      c.save();
      c.translate(wx, 24);
      c.rotate(t * 15);
      c.beginPath();
      c.arc(0, 0, 15, 0, Math.PI * 2);
      fs(c, '#111827', 3);
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-10, 0);
      c.lineTo(10, 0);
      c.stroke();
      c.restore();
    }
    poly(c, [[-44, 6], [30, 12], [44, -22], [28, -28], [16, 4], [-36, -6]], isFlir ? '#f59e0b' : isNeon ? '#00f5ff' : '#38bdf8', 3.2);
    // Rider leaning slightly into motion
    articulatedPerson25D(s, {
      x: -4,
      y: 2,
      scale: 1.5,
      phase: 0.7,
      walkSpeed: 0,
      torsoTilt: 0.22,
      torsoColor: isNeon ? '#ff2a85' : '#e11d48',
      pantsColor: '#1e293b',
      frontArmTarget: [28, -28],
      backArmTarget: [24, -26],
      squat: 0.55,
    });
    c.restore();

    // Foreground commuter stepping off curb (keeps foreground clear of caption bar zone)
    articulatedPerson25D(s, {
      x: 185 + Math.sin(u * Math.PI) * 75,
      y: 1390,
      scale: 2.8,
      phase: 1.2,
      walkSpeed: 5.2,
      torsoColor: isWarDoc ? '#64748b' : '#eab308',
      pantsColor: '#1e293b',
    });
  },

  LIFE_APARTMENT_BLACKOUT(s) {
    const { c, t, u, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';
    const ink = isNeon ? '#00f5ff' : styleInk();

    // Power snaps off at u = 0.28 after rapid tungsten sputter between 0.18 and 0.28
    const flicker =
      u < 0.18
        ? 1
        : u < 0.28
          ? Math.sin(t * 48) * Math.cos(t * 31) > 0
            ? 0.85
            : 0.1
          : 0;
    const isDark = flicker < 0.35;

    // Room backdrop shifts smoothly from lit apartment evening to blackout shadow
    c.fillStyle = isNeon
      ? '#0b0320'
      : isFlir
        ? '#05080d'
        : isDark
          ? '#0b101a'
          : '#3e332c';
    c.fillRect(0, 0, SCENE_W, 1180);
    c.fillStyle = isDark ? '#070a12' : '#574234';
    c.fillRect(0, 1180, SCENE_W, SCENE_H - 1180);

    // Wide apartment window overlooking neighbor city block
    rrect(c, 580, 390, 390, 440, 10, '#0f172a', 5);
    c.fillStyle = isDark ? '#050811' : '#1e293b';
    c.fillRect(598, 408, 354, 404);
    // Neighbor buildings inside window (lit windows go dark cleanly on cascade)
    for (let nb = 0; nb < 4; nb++) {
      const bx = 612 + nb * 84;
      const bh = 180 + (nb % 2) * 85;
      rrect(c, bx, 812 - bh, 72, bh, 2, '#0b111c', 2);
      if (!isDark) {
        c.fillStyle = isFlir ? '#f59e0b' : '#fde047';
        for (let wy = 812 - bh + 20; wy < 790; wy += 36) {
          c.fillRect(bx + 14, wy, 16, 16);
          c.fillRect(bx + 42, wy, 16, 16);
        }
      }
    }
    // Distant storm lightning flash outside window post-blackout
    const lightning = isDark && Math.sin(t * 7.3) > 0.94 ? 0.55 : 0;
    if (lightning > 0) {
      c.fillStyle = `rgba(186,230,253,${lightning})`;
      c.fillRect(598, 408, 354, 404);
    }

    // Ceiling fan spinning briskly before blackout, then coasting down with rotational inertia
    const fanCutT = 0.28;
    const fanAngle =
      u < fanCutT
        ? t * 13
        : 2.2 + (u - fanCutT) * 16 * Math.exp(-(u - fanCutT) * 3.4);
    c.save();
    c.translate(CX, 300);
    rrect(c, -8, -80, 16, 80, 4, '#334155', 3);
    // Ceiling bulb socket
    c.beginPath();
    c.arc(0, 16, 22, 0, Math.PI * 2);
    fs(c, flicker > 0.4 ? '#fef08a' : '#1e293b', 3);
    if (flicker > 0.35) {
      glowAt(c, 0, 24, 520 * flicker, '#fde68a', 0.45 * flicker);
    }
    // Rotating fan blades foreshortened in 2.5D
    for (let b = 0; b < 3; b++) {
      const ba = fanAngle + (b * Math.PI * 2) / 3;
      const bxSpan = Math.cos(ba) * 195;
      const byTilt = Math.sin(ba) * 26;
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.fillStyle = isFlir ? '#475569' : '#64748b';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(bxSpan, byTilt - 10);
      c.lineTo(bxSpan, byTilt + 10);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.restore();

    // Living room sofa + TV console
    rrect(c, 92, 960, 410, 230, 18, isDark ? '#141b26' : '#475569', 5);
    rrect(c, 740, 1040, 250, 145, 8, isDark ? '#111622' : '#574234', 4);
    rrect(c, 775, 920, 180, 112, 6, '#090d14', 4);

    // Dark shadow wash over room once blackout kicks in
    if (isDark) {
      c.fillStyle = isFlir ? 'rgba(4,7,11,0.45)' : 'rgba(2,5,14,0.72)';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
    }

    // Articulated resident reacts & raises handheld emergency torch / phone beam sweeping organically
    const torchOn = u > 0.34;
    const sweepAim = torchOn ? Math.sin((u - 0.34) * 7.2) * 0.28 : 0;
    const armAimY = torchOn ? -36 + Math.sin(t * 2.1) * 8 : -8;
    articulatedPerson25D(s, {
      x: 410,
      y: 1345,
      scale: 3.15,
      phase: u * 2,
      walkSpeed: 0,
      torsoTilt: torchOn ? 0.06 : 0.01,
      torsoColor: isNeon ? '#ff2a85' : '#3b82f6',
      pantsColor: '#1e293b',
      frontArmTarget: [torchOn ? 30 : 12, armAimY],
      backArmTarget: [-8, 4],
      headTilt: torchOn ? -0.08 + sweepAim * 0.3 : 0.02,
    });

    // Organic emergency torch beam cone illuminating walls, window, and drifting dust
    if (torchOn) {
      const tx = 505;
      const ty = 1130 + armAimY * 2.2;
      c.save();
      c.translate(tx, ty);
      c.rotate(sweepAim - 0.26);
      const torchG = c.createRadialGradient(0, 0, 12, 0, 0, 560);
      torchG.addColorStop(0, isFlir ? 'rgba(254,240,138,0.88)' : isNeon ? 'rgba(0,245,255,0.72)' : 'rgba(255,248,214,0.75)');
      torchG.addColorStop(0.45, isFlir ? 'rgba(255,176,32,0.28)' : 'rgba(254,240,138,0.24)');
      torchG.addColorStop(1, 'rgba(254,240,138,0)');
      c.fillStyle = torchG;
      c.beginPath();
      c.moveTo(0, -10);
      c.lineTo(540, -195);
      c.lineTo(540, 195);
      c.lineTo(0, 10);
      c.closePath();
      c.fill();
      c.restore();

      // Dust motes caught in torchlight
      for (let d = 0; d < 14; d++) {
        const dx = 540 + ((d * 67 + t * 16) % 360);
        const dy = 860 + ((d * 43 + Math.sin(t * 2 + d) * 22) % 260);
        c.fillStyle = 'rgba(255,250,225,0.48)';
        c.beginPath();
        c.arc(dx, dy, 2, 0, Math.PI * 2);
        c.fill();
      }
    }
  },
  ARMORED_COLUMN_ADVANCE(s) {
    const { c, t, u, b } = s;
    c.save();
    const eraSpeed = s.era === 'WWI' ? 0.45 : s.era === 'WWII' ? 0.74 : 1.0;
    const marchFreq = s.era === 'WWI' ? 4.4 : s.era === 'WWII' ? 6.0 : 7.2;
    marchBase(s, 980);
    // Distant ridge silhouette patrol aircraft & scout armor
    jet(s, b, ((u * 920 * eraSpeed + 80) % 1400) - 180, 440, 0.78, false, s.era === 'MODERN' ? 1.0 : 0.7);
    tank(s, b, 240 + ((u * 140 * eraSpeed) % 180), 1020, 0.44, false, -0.04, false);

    // Synchronized 50-soldier flanking battalion (5 staggered depth rows x 10, port-arms, zero gunfire)
    for (let row = 0; row < 5; row++) {
      const rowScale = 0.48 + row * 0.06;
      const rowY = 1045 + row * 48;
      const depthTintAlpha = (4 - row) * 0.11;
      const syncCadencePhase = t * marchFreq + row * 0.15;
      const scroll = (t * 58 * eraSpeed) % 108;
      for (let col = 0; col < 10; col++) {
        const sx = 54 + col * 106 + ((row % 2) * 48) + scroll - 60;
        if (sx < -40 || sx > SCENE_W + 40) continue;
        soldier(s, b, sx, rowY, rowScale, 0, row === 2 && col === 5 ? 'flag' : 'port_arms', false, {
          noFire: true,
          syncCadencePhase,
          depthTintAlpha,
        });
      }
    }

    // Separate trailing dust pass behind entire vanguard column (prevents foreground dust washing over rear vehicles)
    for (let i = 0; i < 3; i++) {
      const k = 0.86 + i * 0.34;
      const x = ((u * 390 * eraSpeed + 110 + i * 335) % 1360) - 140;
      const y = 1175 + i * 108;
      dust(c, x - 135 * k, y + 36 * k, k * 1.15, 7);
    }
    // Main forward armored vanguard column (era-scaled speed & country-accurate armor)
    for (let i = 0; i < 3; i++) {
      const k = 0.86 + i * 0.34;
      const x = ((u * 390 * eraSpeed + 110 + i * 335) % 1360) - 140;
      const y = 1175 + i * 108;
      if (i === 1 && s.era !== 'WWI') {
        ifv(s, b, x, y, k);
      } else {
        tank(s, b, x, y, k, false, -0.06 + Math.sin(t * 2.2 + i) * 0.02, i === 2);
      }
    }
    drawMountedFlag(c, b, 92, 1085, 56, t, { mount: 'pole', staffHeight: 230, side: 'blue' });
    c.restore();
  },
  NAVAL_CARRIER_STRIKE_GROUP(s) {
    const { c, t, u, b, stylePreset } = s;
    const th = styleTheme(s, b);
    const hw = resolveCountryHardware(b);
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';
    const isSkiCarrier = hw.ship === 'vikrant_ski_carrier';

    backdrop(s, 0.56);
    clouds(s, 330, 5, 0.2);

    // Deep blue ocean surface with horizon glow and animated rolling swells
    const seaY = 820;
    const seaG = c.createLinearGradient(0, seaY, 0, SCENE_H);
    seaG.addColorStop(0, isNeon ? '#161144' : isFlir ? '#0b1926' : '#1e3a5f');
    seaG.addColorStop(0.45, isNeon ? '#0f0a30' : isFlir ? '#07111a' : '#122946');
    seaG.addColorStop(1, isNeon ? '#09041d' : '#081322');
    c.fillStyle = seaG;
    c.fillRect(0, seaY, SCENE_W, SCENE_H - seaY);

    c.strokeStyle = isNeon ? 'rgba(34,211,238,0.28)' : 'rgba(186,230,253,0.26)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, seaY);
    c.lineTo(SCENE_W, seaY);
    c.stroke();

    for (let w = 0; w < 11; w++) {
      const wy = seaY + 38 + w * 86;
      c.strokeStyle = isNeon ? 'rgba(56,189,248,0.16)' : 'rgba(186,230,253,0.16)';
      c.lineWidth = 2.2;
      c.beginPath();
      for (let wx = 0; wx <= SCENE_W; wx += 48) {
        const yOff = Math.sin(wx * 0.014 + t * 2.2 + w * 1.1) * 5.5;
        if (wx === 0) c.moveTo(wx, wy + yOff);
        else c.lineTo(wx, wy + yOff);
      }
      c.stroke();
    }

    if (s.era === 'WWII' || s.era === 'WWI') {
      const isWwi = s.era === 'WWI';
      const drift = u * 72;
      // Escort warships (WWI dreadnought destroyers / WWII gun destroyers)
      c.strokeStyle = 'rgba(226, 242, 255, 0.34)';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(155 + drift * 0.45, 932);
      c.lineTo(15 + drift * 0.45, 944);
      c.moveTo(945 + drift * 0.4, 958);
      c.lineTo(1065 + drift * 0.4, 970);
      c.stroke();
      ship(s, b, 245 + drift * 0.45, 922, 0.72, false);
      ship(s, b, 855 + drift * 0.4, 948, 0.66, true);
      // Centerpiece Hero Battleship / Dreadnought firing heavy broadside salvo
      const bx = 505 + drift * 0.7;
      const by = 1142;
      ship(s, b, bx, by, 1.56, false);
      if (u > 0.25 && u < 0.85) {
        const salvoP = ((u - 0.25) * 2.1) % 1;
        if (salvoP < 0.28) {
          muzzleFlash(c, bx + 235, by - 58, -0.25, 1.35, t, '#fb923c');
        }
        const shellX = bx + 245 + salvoP * 320;
        const shellY = by - 64 - salvoP * 260 + salvoP * salvoP * 85;
        glowAt(c, shellX, shellY, 22, '#fde047', 0.85);
      }
      // Era-accurate prop fighters or biplanes flying CAP overhead
      jet(s, b, ((u * 720 + 180) % 1360) - 140, 465, 0.88, false, 0);
      jet(s, b, ((u * 720 + 40) % 1360) - 140, 545, 0.72, false, 0);
      if (isWwi) {
        // Thick coal-smoke horizon haze for WWI fleet
        for (let k = 0; k < 5; k++) {
          c.fillStyle = 'rgba(20, 24, 30, 0.26)';
          c.beginPath();
          c.ellipse(260 + k * 145, 845 - k * 12, 95, 28, -0.08, 0, Math.PI * 2);
          c.fill();
        }
      }
      return;
    }

    const drift = u * 72;

    // Helper: sleek modern gray guided-missile destroyer escort with active VLS cell
    const drawDestroyerEscort = (dx: number, dy: number, k: number, vlsLaunchPhase: number, hullTag: string) => {
      const bob = Math.sin(t * 2.3 + dx * 0.01) * 2.8;
      const useRig = !isNeon && !isFlir && getDestroyerRigImages() !== null;
      const hullDark = isNeon ? '#1b1145' : isFlir ? '#334155' : '#475569';
      const hullMid = isNeon ? '#261a5e' : isFlir ? '#64748b' : '#64748b';
      const deckCol = isNeon ? '#150c38' : '#334155';
      const bootRed = isNeon ? '#be185d' : isFlir ? '#1e293b' : '#7f1d1d';

      if (useRig) {
        ship(s, b, dx, dy, k, false, { forceDestroyer: true });
      } else {
        c.save();
        c.translate(dx, dy + bob);
        c.scale(k, k);

        // Wake trail
        for (let wk = 0; wk < 4; wk++) {
          const wf = (t * 0.9 + wk * 0.25) % 1;
          c.fillStyle = isFlir ? `rgba(255,176,32,${0.32 * (1 - wf)})` : `rgba(226,242,255,${0.44 * (1 - wf)})`;
          c.beginPath();
          c.ellipse(-185 - wf * 105, 16, 26 + wf * 24, 4.5 + wf * 3, 0, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = 'rgba(241,245,249,0.65)';
        c.beginPath();
        c.ellipse(185, 12, 18, 5.5, -0.2, 0, Math.PI * 2);
        c.fill();

        // Main destroyer hull + stealth flared sheer + red boot stripe
        poly(c, [[-175, -18], [156, -18], [202, -44], [182, -2], [142, 18], [-162, 18]], hullMid, 3.4);
        poly(c, [[-165, 10], [152, 10], [142, 18], [-162, 18]], bootRed, 2.0);
        c.fillStyle = deckCol;
        c.fillRect(-162, -18, 310, 6);

        // Forward 5-inch deck gun & VLS deck bank
        rrect(c, 104, -30, 28, 12, 3, hullMid, 2.2);
        c.strokeStyle = styleInk();
        c.lineWidth = 3.5;
        c.beginPath();
        c.moveTo(132, -25);
        c.lineTo(164, -32);
        c.stroke();
        rrect(c, 58, -24, 34, 7, 2, '#1e293b', 2);

        // Enclosed stealth superstructure + phased-array mast + aft hangar
        poly(c, [[-88, -18], [-70, -68], [38, -68], [60, -18]], hullDark, 3.0);
        poly(c, [[-34, -68], [-16, -112], [16, -112], [30, -68]], hullMid, 2.6);
        rrect(c, 4, -58, 22, 14, 3, th.visor, 2);
        c.fillStyle = isNeon ? th.visor : '#94a3b8';
        for (let w = -52; w < 24; w += 15) {
          c.fillRect(w, -54, 9, 5);
        }
        // Mast & spinning radar bar
        c.strokeStyle = styleInk();
        c.lineWidth = 3.2;
        c.beginPath();
        c.moveTo(0, -112);
        c.lineTo(0, -138);
        c.moveTo(-16, -126);
        c.lineTo(16, -126);
        c.stroke();

        c.fillStyle = 'rgba(248,250,252,0.78)';
        c.font = 'bold 12px "JetBrains Mono", monospace';
        c.fillText(hullTag, 118, 2);

        c.restore();
      }

      // Active VLS vertical missile launch from destroyer forward deck
      const lp = (u + vlsLaunchPhase) % 1;
      if (lp > 0.08 && lp < 0.92) {
        const fly = (lp - 0.08) / 0.84;
        const vlsOrigin = useRig
          ? getDestroyerWeaponWorldPos(s, b, dx, dy, k, false, 'vls', true)
          : { x: dx + 74 * k, y: dy + bob - 24 * k };
        const vlsX = vlsOrigin.x;
        const vlsY = vlsOrigin.y;
        const mX = vlsX + Math.pow(fly, 1.35) * 145 * k;
        const mY = vlsY - Math.pow(fly, 0.88) * 390 * k;

        // Billowing VLS cold/hot launch cloud on deck
        if (fly < 0.48) {
          const puffK = fly / 0.48;
          for (let pf = 0; pf < 5; pf++) {
            c.fillStyle = `rgba(241,245,249,${0.62 * (1 - puffK) * (1 - pf * 0.14)})`;
            c.beginPath();
            c.arc(
              vlsX - pf * 8 * k + Math.sin(pf * 2) * 14 * puffK,
              vlsY - pf * 10 * puffK * k,
              (12 + pf * 6 + puffK * 18) * k,
              0,
              Math.PI * 2,
            );
            c.fill();
          }
        }

        // Rocket exhaust smoke trail & flame
        c.strokeStyle = isNeon ? withAlpha(th.primary, 0.65) : 'rgba(241,245,249,0.72)';
        c.lineWidth = 7 * k;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(vlsX, vlsY);
        c.quadraticCurveTo(vlsX + 26 * fly * k, vlsY - 210 * fly * k, mX, mY);
        c.stroke();

        glowAt(c, mX, mY + 8 * k, 34 * k, '#fb923c', 0.75);
        const ang = Math.atan2(mY - vlsY, mX - vlsX);
        c.save();
        c.translate(mX, mY);
        c.rotate(ang);
        poly(c, [[-14 * k, -3.5 * k], [12 * k, -3.5 * k], [20 * k, 0], [12 * k, 3.5 * k], [-14 * k, 3.5 * k]], '#f8fafc', 2);
        c.fillStyle = th.primary;
        c.fillRect(-6 * k, -3 * k, 8 * k, 6 * k);
        c.restore();
      }
    };

    // Flanking modern gray guided-missile destroyer escorts (mid-ocean band)
    drawDestroyerEscort(240 + drift * 0.5, 922, 0.74, 0.02, 'DDG-108');
    drawDestroyerEscort(845 + drift * 0.45, 948, 0.68, 0.42, 'DDG-114');

    // Hero multi-layer 2.5D Aircraft Carrier centerpiece (angled flight deck, island, parked + launching jets)
    const cx = 495 + drift * 0.72;
    const cy = 1135 + Math.sin(t * 1.45) * 3.5;
    const ck = 1.06;
    const carrierHull = isNeon ? '#180d3d' : isFlir ? '#334155' : '#475569';
    const carrierSide = isNeon ? '#10082a' : isFlir ? '#1e293b' : '#334155';
    const deckColor = isNeon ? '#0d0622' : isFlir ? '#475569' : '#2b3444';
    const waterRed = isNeon ? '#be185d' : isFlir ? '#0f172a' : '#7f1d1d';

    c.save();
    c.translate(cx, cy);
    c.scale(ck, ck);

    // Wide stern wake + Kelvin bow V-foam
    for (let sw = 0; sw < 6; sw++) {
      const wf = (t * 0.75 + sw / 6) % 1;
      c.fillStyle = isFlir ? `rgba(255,176,32,${0.32 * (1 - wf)})` : `rgba(226,242,255,${0.48 * (1 - wf)})`;
      c.beginPath();
      c.ellipse(-365 - wf * 155, 36 + (sw % 2 === 0 ? -7 : 7), 44 + wf * 42, 7 + wf * 6, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = 'rgba(241,245,249,0.58)';
    c.lineWidth = 4.5;
    c.beginPath();
    c.moveTo(355, 36);
    c.lineTo(-420, 108);
    c.moveTo(355, 36);
    c.lineTo(-340, 2);
    c.stroke();

    // Multi-tier lower hull + red anti-fouling boot stripe + sponson shadows
    poly(
      c,
      [[-345, -10], [295, -10], [362, 16], [330, 44], [-318, 44], [-358, 18]],
      carrierHull,
      4.2,
    );
    poly(c, [[-326, 29], [342, 29], [330, 44], [-318, 44]], waterRed, 2.4);
    // Hangar bay openings & hull armor sponsons
    poly(c, [[-295, -8], [260, -8], [248, 22], [-285, 22]], carrierSide, 2.6);
    for (const bx of [-165, 35, 165]) {
      rrect(c, bx, -2, 54, 20, 3, '#0f172a', 2);
    }

    // Sweeping 2.5D angled flight deck overhang (top oblique perspective)
    const bowTipY = isSkiCarrier ? -96 : -54;
    const deckPts: Array<[number, number]> = isSkiCarrier
      ? [[-368, -22], [-318, -74], [95, -74], [190, -68], [358, bowTipY], [372, -46], [285, -10], [-348, -10]]
      : [[-372, -20], [-320, -76], [280, -64], [368, bowTipY], [378, -24], [285, -8], [-348, -10]];
    poly(c, deckPts, deckColor, 4.2);

    // Deck safety edge stripe & angled landing corridor stripes
    c.strokeStyle = '#f8fafc';
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(-344, -22);
    c.lineTo(280, -14);
    c.stroke();

    // Angled landing area centerline (dashed yellow/white) + arresting wires
    c.save();
    c.strokeStyle = '#facc15';
    c.lineWidth = 3.2;
    c.setLineDash([18, 14]);
    c.beginPath();
    c.moveTo(-332, -46);
    c.lineTo(148, -26);
    c.stroke();
    c.setLineDash([]);

    // 4 arresting wires across landing zone
    c.strokeStyle = 'rgba(226,232,240,0.65)';
    c.lineWidth = 2;
    for (let w = 0; w < 4; w++) {
      const wx = -255 + w * 26;
      c.beginPath();
      c.moveTo(wx, -64);
      c.lineTo(wx + 12, -22);
      c.stroke();
    }

    // Bow catapult tracks (or ski-jump ramp rails)
    c.strokeStyle = '#facc15';
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(110, -48);
    c.lineTo(348, bowTipY + 12);
    c.moveTo(135, -32);
    c.lineTo(352, bowTipY + 26);
    c.stroke();
    c.restore();

    // Parked carrier-wing aircraft spotted neatly on aft/mid deck
    const drawDeckJet = (jx: number, jy: number, ang: number, jk: number) => {
      c.save();
      c.translate(jx, jy);
      c.rotate(ang);
      c.scale(jk, jk);
      poly(c, [[-26, 0], [-6, -15], [22, -4], [30, 0], [22, 4], [-6, 15]], th.armorHighlight, 2.2);
      c.fillStyle = th.visor;
      c.beginPath();
      c.ellipse(12, 0, 7, 2.6, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    };
    drawDeckJet(-215, -56, -0.35, 0.92);
    drawDeckJet(-145, -56, -0.35, 0.92);
    drawDeckJet(-75, -54, -0.32, 0.92);
    drawDeckJet(195, -52, 0.14, 0.92);

    // Multi-tier starboard Island Superstructure with radar arrays, bridge windows, lattice mast
    const ix = isSkiCarrier ? 18 : -48;
    poly(c, [[ix - 54, -56], [ix - 40, -148], [ix + 48, -148], [ix + 64, -56]], isNeon ? '#261a5e' : '#64748b', 3.6);
    poly(c, [[ix - 34, -148], [ix - 22, -196], [ix + 34, -196], [ix + 44, -148]], carrierHull, 3.2);
    // Bridge & flight-control glass
    rrect(c, ix - 22, -138, 56, 16, 3, th.visor, 2.2);
    rrect(c, ix - 14, -178, 36, 12, 3, th.visor, 2);
    // Phased-array octagonal radar panels
    rrect(c, ix - 36, -112, 22, 22, 4, '#cbd5e1', 2.2);
    rrect(c, ix + 16, -112, 20, 20, 4, '#cbd5e1', 2.2);
    // Hull number on island side
    c.fillStyle = '#f8fafc';
    c.font = '900 18px "JetBrains Mono", monospace';
    c.textAlign = 'center';
    c.fillText(hw.key === 'INDIA' ? 'R11' : hw.key === 'USA' ? '78' : '01', ix + 4, -72);
    c.textAlign = 'left';
    // Lattice communications mast + spinning air-search radar bar
    c.strokeStyle = styleInk();
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(ix + 8, -196);
    c.lineTo(ix + 8, -246);
    c.moveTo(ix - 18, -224);
    c.lineTo(ix + 34, -224);
    c.stroke();
    const radW = 24 * Math.max(0.25, Math.abs(Math.cos(t * 3.1)));
    c.fillStyle = '#e2e8f0';
    c.fillRect(ix + 8 - radW, -250, radW * 2, 6);

    if (!isNeon && !isFlir) drawCountryRoundel(c, hw, -235, 6, 8.5);
    c.restore();

    // Faction mast flag atop carrier island
    drawMastFlag(c, b, cx + (isSkiCarrier ? 26 : -40) * ck, cy - 232 * ck, ck * 0.95, t, false, 'blue');

    // Steam catapult / ski-jump launching jet clearing the carrier bow!
    const launchCycle = (u * 1.15) % 1;
    const catX = cx + 120 * ck + launchCycle * 460;
    const catY = cy - 48 * ck - Math.pow(launchCycle, 1.5) * 290;
    // White steam-catapult wisp across bow deck
    if (launchCycle < 0.55) {
      for (let st = 0; st < 5; st++) {
        c.fillStyle = `rgba(241,245,249,${0.48 * (1 - launchCycle / 0.55)})`;
        c.beginPath();
        c.ellipse(cx + (150 + st * 42) * ck, cy - (50 + st * 6) * ck, 26 + st * 6, 8, -0.1, 0, Math.PI * 2);
        c.fill();
      }
    }
    jet(s, b, catX, catY, 0.78, false, 1.25);

    // Overhead Combat Air Patrol (CAP) fighters cleanly above carrier (inside safe focal zone)
    jet(s, b, ((u * 780 + 180) % 1360) - 140, 465, 0.88, false, 1.0);
    jet(s, b, ((u * 780 + 40) % 1360) - 140, 545, 0.72, false, 0.8);
  },
  COVERT_OPS_WAR_ROOM(s) {
    const { c, t, b, r } = s;
    warBase(s);
    // Back-wall tactical radar & telemetry screens
    rrect(c, 150, 350, 780, 320, 10, '#07111e', 5);
    c.strokeStyle = 'rgba(56,189,248,0.35)';
    c.lineWidth = 2;
    c.strokeRect(168, 368, 744, 284);
    // Live radar ring + sweep on wall display
    const rCx = 360;
    const rCy = 510;
    for (const rad of [46, 86, 122]) {
      c.strokeStyle = 'rgba(56,189,248,0.28)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(rCx, rCy, rad, 0, Math.PI * 2);
      c.stroke();
    }
    const swAng = t * 2.1;
    c.strokeStyle = '#38bdf8';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(rCx, rCy);
    c.lineTo(rCx + Math.cos(swAng) * 122, rCy + Math.sin(swAng) * 122);
    c.stroke();
    // Pulsing target blips
    for (const [bx, by, col] of [[rCx + 52, rCy - 40, r.primary], [rCx - 64, rCy + 34, b.primary], [rCx + 24, rCy + 64, '#fbbf24']] as const) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(bx, by, 6 + Math.sin(t * 7) * 2, 0, Math.PI * 2);
      c.fill();
    }
    // Right monitor bars
    for (let row = 0; row < 5; row++) {
      const bw = 140 + Math.sin(t * 2 + row * 1.4) * 55;
      c.fillStyle = row % 2 === 0 ? b.primary : r.primary;
      c.fillRect(545, 405 + row * 44, bw, 18);
      c.fillStyle = 'rgba(248,250,252,0.2)';
      c.fillRect(545, 428 + row * 44, 260, 4);
    }
    // Flanking command officers stand BEHIND the situation table rim (proper 2.5D depth)
    articulatedPerson25D(s, {
      x: 290,
      y: 1188 + Math.sin(t * 2.1) * 2.5,
      scale: 2.35,
      phase: t * 1.1 + 0.4,
      walkSpeed: 0,
      torsoTilt: 0.08 + Math.sin(t * 1.5) * 0.02,
      torsoColor: shadeHex(b.armor, -0.15),
      pantsColor: '#111827',
      frontArmTarget: [28 + Math.sin(t * 2.0) * 6, -22 + Math.sin(t * 2.4) * 8],
      backArmTarget: [-10, -8],
      headTilt: 0.08 + Math.sin(t * 1.7) * 0.04,
    });
    articulatedPerson25D(s, {
      x: 790,
      y: 1188 + Math.cos(t * 2.0) * 2.5,
      scale: 2.3,
      flip: true,
      phase: t * 1.0 + 1.6,
      walkSpeed: 0,
      torsoTilt: 0.06 + Math.cos(t * 1.6) * 0.02,
      torsoColor: '#1f2937',
      pantsColor: '#111827',
      frontArmTarget: [26 + Math.cos(t * 2.2) * 7, -20 + Math.cos(t * 2.6) * 7],
      backArmTarget: [-12, -10],
      headTilt: 0.07 + Math.cos(t * 1.5) * 0.04,
    });
    // Foreground situation table with illuminated holographic theater line & animated scan arc
    rrect(c, 160, 1180, 760, 190, 14, '#1b2434', 4.5);
    c.fillStyle = 'rgba(56,189,248,0.24)';
    c.fillRect(210, 1210, 660, 110);
    glowAt(c, CX, 1210, 235 + Math.sin(t * 3.1) * 18, '#38bdf8', 0.28);
    // Animated holographic missile arc over war-room table
    c.save();
    c.strokeStyle = 'rgba(248, 113, 113, 0.85)';
    c.lineWidth = 3;
    c.setLineDash([10, 8]);
    c.lineDashOffset = -t * 42;
    c.beginPath();
    c.moveTo(270, 1208);
    c.quadraticCurveTo(CX, 1085 + Math.sin(t * 1.8) * 10, 810, 1208);
    c.stroke();
    c.setLineDash([]);
    const holoU = (t * 0.45) % 1;
    const hx = (1 - holoU) * (1 - holoU) * 270 + 2 * (1 - holoU) * holoU * CX + holoU * holoU * 810;
    const hy = (1 - holoU) * (1 - holoU) * 1208 + 2 * (1 - holoU) * holoU * 1085 + holoU * holoU * 1208;
    glowAt(c, hx, hy, 22, '#f87171', 0.9);
    c.restore();
  },
  TROOP_MARCH_MOBILIZATION(s) {
    const { c, t, u, b, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';

    c.save();
    backdrop(s, 0.58);
    clouds(s, 340, 6, 0.24);

    // Dusk dust-storm atmospheric gradient haze
    const stormG = c.createLinearGradient(0, 380, 0, 1180);
    stormG.addColorStop(0, 'rgba(180, 120, 64, 0)');
    stormG.addColorStop(0.55, isNeon ? 'rgba(255, 42, 133, 0.16)' : isFlir ? 'rgba(255, 176, 32, 0.12)' : 'rgba(196, 136, 76, 0.28)');
    stormG.addColorStop(1, isNeon ? 'rgba(24, 5, 59, 0.36)' : 'rgba(112, 74, 42, 0.42)');
    c.fillStyle = stormG;
    c.fillRect(0, 380, SCENE_W, 800);

    mountains(s, 960, isNeon ? '#1a0a3c' : '#4a3d36', 220, 2.7, false);
    ground(s, 960, -0.05);

    const eraSpeed = s.era === 'WWI' ? 0.5 : s.era === 'WWII' ? 0.76 : 1.0;

    // Trench berm & forward supply roadBand
    poly(c, [[0, 990], [SCENE_W, 990], [SCENE_W, 1135], [0, 1135]], s.era === 'WWI' ? '#3a2d21' : '#3a322c', 3);
    if (s.era === 'MODERN') {
      c.strokeStyle = 'rgba(251, 191, 36, 0.42)';
      c.lineWidth = 4;
      c.setLineDash([28, 24]);
      c.lineDashOffset = t * 145;
      c.beginPath();
      c.moveTo(0, 1068);
      c.lineTo(SCENE_W, 1068);
      c.stroke();
      c.setLineDash([]);
    }

    roadBand(s, 1130, 440);

    // Escort armor (WWI Mark V rhomboid / WWII-Modern IFV)
    const ifvX = 240 + ((u * 210 * eraSpeed) % 280);
    const ifvY = 1235;
    dust(c, ifvX - 130, ifvY + 34, 1.15, 7);
    // Exhaust heat shimmer behind rear deck
    for (let h = 0; h < 6; h++) {
      const hf = (t * 2.2 + h / 6) % 1;
      c.fillStyle = isFlir
        ? `rgba(254, 240, 138, ${0.32 * (1 - hf)})`
        : s.era === 'WWI'
          ? `rgba(92, 86, 80, ${0.32 * (1 - hf)})`
          : `rgba(255, 224, 178, ${0.18 * (1 - hf)})`;
      c.beginPath();
      c.ellipse(
        ifvX - 118 - hf * 78,
        ifvY - 18 - Math.sin(t * 14 + h * 1.4) * 7 - hf * 14,
        14 + hf * 18,
        6 + hf * 8,
        0,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    if (s.era === 'WWI') {
      tank(s, b, ifvX, ifvY, 1.04, false, -0.04, false);
    } else {
      ifv(s, b, ifvX, ifvY, 1.12);
    }

    // Synchronized 60-soldier battalion column (5 staggered depth rows x 12 columns, port-arms, ZERO gunfire)
    const marchFreq = s.era === 'WWI' ? 4.4 : s.era === 'WWII' ? 6.0 : 7.2;
    const battalionRows = 5;
    const battalionCols = 12;
    const marchScroll = (t * 62 * eraSpeed) % 94;
    for (let row = 0; row < battalionRows; row++) {
      const rowScale = 0.48 + row * 0.065;
      const rowY = 1138 + row * 82;
      const syncCadencePhase = t * marchFreq + row * 0.15;
      const depthTintAlpha = ((battalionRows - 1 - row) / (battalionRows - 1)) * 0.48;
      const staggerOffset = (row % 2) * 44;
      for (let col = 0; col < battalionCols; col++) {
        const walkX = 28 + col * 92 + staggerOffset + marchScroll - 64;
        if (walkX < -45 || walkX > SCENE_W + 45) continue;
        const carryMode = row === 3 && col === 7 ? 'flag' : 'port_arms';
        soldier(s, b, walkX, rowY, rowScale, 0, carryMode, false, {
          noFire: true,
          syncCadencePhase,
          depthTintAlpha,
        });
      }
    }

    // Drifting storm dust particles
    for (let d = 0; d < 26; d++) {
      const px = ((d * 137 + t * (190 + (d % 5) * 35)) % (SCENE_W + 120)) - 60;
      const py = 540 + ((d * 89 + Math.sin(t * 2.1 + d) * 28) % 980);
      c.fillStyle = `rgba(224, 178, 120, ${0.16 + (d % 4) * 0.05})`;
      c.beginPath();
      c.ellipse(px, py, 14 + (d % 3) * 8, 2.5, -0.06, 0, Math.PI * 2);
      c.fill();
    }

    // Foreground parallax silhouettes: WWI sandbags + barbed wire, WWII stone parapet, MODERN Jersey barriers
    const barShift = (t * 230 * eraSpeed) % 420;
    for (let bx = -420; bx < SCENE_W + 420; bx += 420) {
      const rx = bx - barShift;
      if (s.era === 'WWI') {
        for (let row = 0; row < 2; row++) {
          for (let sb = 0; sb < 3; sb++) {
            rrect(c, rx + sb * 74 + row * 18, 1690 + row * 48, 72, 42, 16, '#4b3f30', 3);
          }
        }
        c.strokeStyle = '#18181b';
        c.lineWidth = 3;
        for (let wx = 20; wx < 220; wx += 36) {
          c.beginPath();
          c.arc(rx + wx, 1665, 22, 0, Math.PI * 2);
          c.stroke();
        }
      } else if (s.era === 'WWII') {
        poly(c, [[rx, 1890], [rx + 18, 1665], [rx + 96, 1682], [rx + 148, 1658], [rx + 225, 1890]], '#292623', 4);
      } else {
        poly(
          c,
          [[rx, 1890], [rx + 42, 1650], [rx + 185, 1650], [rx + 225, 1890]],
          '#141820',
          4,
        );
        c.fillStyle = 'rgba(245, 158, 11, 0.45)';
        c.fillRect(rx + 64, 1672, 92, 12);
      }
    }

    drawMountedFlag(c, b, 94, 1140, 56, t, { mount: 'pole', staffHeight: 225, side: 'blue' });
    c.restore();
  },
  SUBMARINE_TORPEDO_AMBUSH(s) {
    const { c, t, u, b, r, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';

    // Deep-ocean abyssal gradient (#040d18 to #0a1f33)
    const abyssG = c.createLinearGradient(0, 0, 0, SCENE_H);
    abyssG.addColorStop(0, isNeon ? '#140638' : '#0a1f33');
    abyssG.addColorStop(0.22, isNeon ? '#0d0428' : '#071728');
    abyssG.addColorStop(1, isNeon ? '#04010f' : '#040d18');
    c.fillStyle = abyssG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Subtle surface sheen band & distant surface warship silhouette in upper third
    const surfY = 390;
    const surfG = c.createLinearGradient(0, 0, 0, surfY);
    surfG.addColorStop(0, isFlir ? 'rgba(255,176,32,0.18)' : 'rgba(56, 189, 248, 0.22)');
    surfG.addColorStop(1, 'rgba(10, 31, 51, 0)');
    c.fillStyle = surfG;
    c.fillRect(0, 0, SCENE_W, surfY);

    // Caustic light shafts angling down from ocean surface
    for (let i = 0; i < 6; i++) {
      const sx = 90 + i * 185 + Math.sin(t * 0.8 + i) * 28;
      const shaftG = c.createLinearGradient(sx, 0, sx + 120, 1080);
      shaftG.addColorStop(0, isFlir ? 'rgba(255,176,32,0.14)' : 'rgba(125, 211, 252, 0.16)');
      shaftG.addColorStop(1, 'rgba(10, 31, 51, 0)');
      c.fillStyle = shaftG;
      c.beginPath();
      c.moveTo(sx - 28, 0);
      c.lineTo(sx + 46, 0);
      c.lineTo(sx + 210, 1080);
      c.lineTo(sx + 20, 1080);
      c.closePath();
      c.fill();
    }

    // Distant enemy surface warship silhouette at top third
    const targetX = 760 - u * 55;
    const targetY = 395;
    ship(s, r, targetX, targetY, 0.56, true);

    // Subtle sonar sweep wedge & expanding ping rings from submarine bow sonar
    const subX = 335 + u * 62;
    const subY = 1140 + Math.sin(t * 1.4) * 5;
    const bowX = subX + 225;
    const bowY = subY - 6;

    for (let p = 0; p < 3; p++) {
      const pf = (t * 0.68 + p / 3) % 1;
      const rad = 40 + pf * 760;
      c.strokeStyle = isFlir
        ? `rgba(255, 176, 32, ${0.52 * (1 - pf)})`
        : `rgba(56, 189, 248, ${0.52 * (1 - pf)})`;
      c.lineWidth = 3.2;
      c.beginPath();
      c.arc(bowX, bowY, rad, -Math.PI * 0.62, Math.PI * 0.18);
      c.stroke();
    }

    // Subtle HUD sonar sweep beam & depth/bearing ticks along edges
    const swAng = -Math.PI * 0.42 + Math.sin(t * 1.5) * 0.28;
    const beamG = c.createRadialGradient(bowX, bowY, 20, bowX, bowY, 860);
    beamG.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
    beamG.addColorStop(1, 'rgba(34, 211, 238, 0)');
    c.fillStyle = beamG;
    c.beginPath();
    c.moveTo(bowX, bowY);
    c.arc(bowX, bowY, 860, swAng - 0.14, swAng + 0.14);
    c.closePath();
    c.fill();

    // Multi-layer 2D attack submarine silhouette + bow/sail hydroplanes
    sub(s, b, subX, subY, 1.24, false, 1);
    // Explicit bow & sail hydroplane fins for extra silhouette sharpness
    poly(c, [[subX + 125, subY - 4], [subX + 168, subY - 11], [subX + 164, subY + 3], [subX + 122, subY + 6]], shadeHex(b.armor, 0.12), 2.8);
    poly(c, [[subX - 10, subY - 58], [subX + 42, subY - 64], [subX + 38, subY - 50], [subX - 14, subY - 48]], b.armorHighlight, 2.6);

    // Launch 2 wire-guided torpedoes racing diagonally up toward target warship
    const fireP = clamp01((u - 0.12) / 0.85);
    for (let k = 0; k < 2; k++) {
      const tp = clamp01(fireP * 1.15 - k * 0.14);
      if (tp <= 0.01) continue;
      const startX = bowX + 8;
      const startY = bowY + (k === 0 ? -12 : 16);
      const endX = targetX - 30 + k * 42;
      const endY = targetY + 26;
      const tx = startX + (endX - startX) * tp;
      const ty = startY + (endY - startY) * tp;
      const ang = Math.atan2(endY - startY, endX - startX);

      // Guidance wire trailing back to submarine tube
      c.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      c.lineWidth = 1.6;
      c.setLineDash([8, 6]);
      c.beginPath();
      c.moveTo(startX, startY);
      c.lineTo(tx, ty);
      c.stroke();
      c.setLineDash([]);

      // Crisp bubble wake behind torpedo
      for (let bw = 0; bw < 14; bw++) {
        const bf = bw / 14;
        const bx = tx - Math.cos(ang) * (24 + bf * 220 * tp);
        const by = ty - Math.sin(ang) * (24 + bf * 220 * tp) + Math.sin(t * 14 + bw + k) * 4;
        c.fillStyle = `rgba(224, 242, 254, ${0.65 * (1 - bf)})`;
        c.beginPath();
        c.arc(bx, by, 2.5 + bf * 5.5, 0, Math.PI * 2);
        c.fill();
      }

      // Wire-guided torpedo body with warhead cone
      c.save();
      c.translate(tx, ty);
      c.rotate(ang);
      rrect(c, -26, -6.5, 42, 13, 4, '#334155', 2.4);
      poly(c, [[16, -6.5], [32, 0], [16, 6.5]], isFlir ? '#fbbf24' : '#f97316', 2.2);
      c.fillStyle = '#fef08a';
      c.fillRect(-30, -3.5, 5, 7);
      c.restore();
    }

    // Floating deep-sea plankton & micro-bubbles
    for (let i = 0; i < 32; i++) {
      const bx = (i * 113 + Math.sin(t * 0.7 + i) * 24) % SCENE_W;
      const by = (SCENE_H - ((i * 157 + t * (28 + (i % 4) * 10)) % SCENE_H));
      c.fillStyle = `rgba(186, 230, 253, ${0.14 + (i % 3) * 0.08})`;
      c.beginPath();
      c.arc(bx, by, 1.8 + (i % 3) * 1.1, 0, Math.PI * 2);
      c.fill();
    }

    // Subtle perimeter depth & bearing HUD ticks (clear of y=0.15 and y=0.67 safe zones)
    c.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    c.lineWidth = 2;
    for (let dy = 480; dy <= 1040; dy += 56) {
      const tickLen = dy % 112 === 0 ? 18 : 9;
      c.beginPath();
      c.moveTo(42, dy);
      c.lineTo(42 + tickLen, dy);
      c.moveTo(SCENE_W - 42, dy);
      c.lineTo(SCENE_W - 42 - tickLen, dy);
      c.stroke();
    }
    for (let bx = 220; bx <= 860; bx += 64) {
      const tickH = bx % 128 === 0 ? 14 : 7;
      c.beginPath();
      c.moveTo(bx, 1520);
      c.lineTo(bx, 1520 - tickH);
      c.stroke();
    }
  },
  CYBER_GRID_BREACH(s) {
    const { c, t, u, b, r, stylePreset } = s;
    const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = stylePreset === 'FLIR_RECON';

    // Dark war-room tactical cyber grid backdrop
    const bgG = c.createLinearGradient(0, 0, 0, SCENE_H);
    bgG.addColorStop(0, isNeon ? '#09021c' : '#050a14');
    bgG.addColorStop(0.5, isNeon ? '#11042e' : '#0b1424');
    bgG.addColorStop(1, '#04070d');
    c.fillStyle = bgG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Crisp tactical coordinate grid
    c.strokeStyle = isFlir ? 'rgba(255,176,32,0.08)' : 'rgba(56, 189, 248, 0.08)';
    c.lineWidth = 1.5;
    for (let gx = 0; gx <= SCENE_W; gx += 72) {
      c.beginPath();
      c.moveTo(gx, 0);
      c.lineTo(gx, SCENE_H);
      c.stroke();
    }
    for (let gy = 0; gy <= SCENE_H; gy += 72) {
      c.beginPath();
      c.moveTo(0, gy);
      c.lineTo(SCENE_W, gy);
      c.stroke();
    }

    // Subtle dark tactical landmass polygon inside central map canvas (y = 380..1210)
    poly(
      c,
      [[180, 520], [380, 410], [690, 390], [890, 540], [920, 860], [760, 1140], [420, 1190], [210, 960]],
      'rgba(15, 28, 48, 0.72)',
      3,
    );

    const nodes = [
      { x: 260, y: 560, hitAt: 0.08 },
      { x: 520, y: 455, hitAt: 0.24 },
      { x: 785, y: 545, hitAt: 0.42 },
      { x: 405, y: 745, hitAt: 0.52 },
      { x: 675, y: 765, hitAt: 0.66 },
      { x: 295, y: 1020, hitAt: 0.76 },
      { x: 570, y: 1055, hitAt: 0.85 },
      { x: 805, y: 975, hitAt: 0.92 },
    ] as const;

    const links: Array<[number, number, number]> = [
      [0, 1, 0.08],
      [1, 2, 0.24],
      [0, 3, 0.14],
      [1, 3, 0.3],
      [1, 4, 0.44],
      [2, 4, 0.48],
      [3, 4, 0.56],
      [3, 5, 0.62],
      [4, 6, 0.7],
      [4, 7, 0.74],
      [5, 6, 0.8],
      [6, 7, 0.86],
    ];

    const blueFiber = isFlir ? '#fbbf24' : b.primary || '#38bdf8';
    const redBreach = isNeon ? '#ff2a85' : '#ef4444';

    // Glowing fiber routes pulsing between cities + racing red breach packets
    for (let li = 0; li < links.length; li++) {
      const [aIdx, bIdx, startU] = links[li];
      const na = nodes[aIdx];
      const nb = nodes[bIdx];
      const breached = u > startU + 0.14;

      // Fiber route base glow
      c.strokeStyle = breached ? withAlpha(redBreach, 0.62) : withAlpha(blueFiber, 0.48);
      c.lineWidth = breached ? 5 : 3.5;
      c.beginPath();
      c.moveTo(na.x, na.y);
      c.lineTo(nb.x, nb.y);
      c.stroke();

      // Steady cyan telemetry pulse along intact routes
      const flowP = (t * 0.95 + li * 0.23) % 1;
      const fx = na.x + (nb.x - na.x) * flowP;
      const fy = na.y + (nb.y - na.y) * flowP;
      c.fillStyle = breached ? '#f59e0b' : '#7dd3fc';
      c.beginPath();
      c.arc(fx, fy, 4, 0, Math.PI * 2);
      c.fill();

      // Animated red breach packet racing across link
      const pktP = clamp01((u - startU) / 0.14);
      if (pktP > 0 && pktP < 1) {
        const px = na.x + (nb.x - na.x) * pktP;
        const py = na.y + (nb.y - na.y) * pktP;
        glowAt(c, px, py, 36, redBreach, 0.78);
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(px, py, 7.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = redBreach;
        c.lineWidth = 3;
        c.stroke();
      }
    }

    // Power/telecom city nodes + cascading failure sparks, amber-to-crimson rings & hexagonal firewall shatter
    for (let ni = 0; ni < nodes.length; ni++) {
      const nd = nodes[ni];
      const hitDelta = u - nd.hitAt;
      const isHit = hitDelta >= 0;
      const nodeCol = !isHit ? blueFiber : hitDelta < 0.12 ? '#f59e0b' : redBreach;

      if (isHit) {
        // Amber-to-crimson alert ring
        const ringP = (t * 1.4 + ni * 0.2) % 1;
        c.strokeStyle = withAlpha(hitDelta < 0.15 ? '#f59e0b' : redBreach, 0.72 * (1 - ringP));
        c.lineWidth = 3.5;
        c.beginPath();
        c.arc(nd.x, nd.y, 20 + ringP * 58, 0, Math.PI * 2);
        c.stroke();

        // Brief hexagonal firewall shatter burst right after breach impact
        if (hitDelta < 0.22) {
          const shP = hitDelta / 0.22;
          for (let side = 0; side < 6; side++) {
            const ang = (side * Math.PI) / 3 + shP * 0.45;
            const dist = 24 + shP * 56;
            const sx = nd.x + Math.cos(ang) * dist;
            const sy = nd.y + Math.sin(ang) * dist;
            c.strokeStyle = withAlpha('#fde047', 1 - shP);
            c.lineWidth = 3.5;
            c.beginPath();
            c.moveTo(sx - Math.sin(ang) * 12, sy + Math.cos(ang) * 12);
            c.lineTo(sx + Math.sin(ang) * 12, sy - Math.cos(ang) * 12);
            c.stroke();
          }
          // Node-failure sparks
          for (let sp = 0; sp < 8; sp++) {
            const sAng = (sp * Math.PI) / 4 + ni;
            const r1 = 18 + shP * 24;
            const r2 = r1 + 18 * (1 - shP);
            c.strokeStyle = '#fb923c';
            c.lineWidth = 2.5;
            c.beginPath();
            c.moveTo(nd.x + Math.cos(sAng) * r1, nd.y + Math.sin(sAng) * r1);
            c.lineTo(nd.x + Math.cos(sAng) * r2, nd.y + Math.sin(sAng) * r2);
            c.stroke();
          }
        }
      }

      // Outer node ink shell + core
      c.fillStyle = '#090d16';
      c.beginPath();
      c.arc(nd.x, nd.y, 20, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = nodeCol;
      c.lineWidth = 4;
      c.stroke();

      c.fillStyle = isHit ? nodeCol : '#e0f2fe';
      c.beginPath();
      c.arc(nd.x, nd.y, 9, 0, Math.PI * 2);
      c.fill();
    }

    // Clean terminal/packet-trace side telemetry bars strictly inside y = 440..1100 (clear of y=0.15 and y=0.67 safe zones)
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const bx = sideIdx === 0 ? 44 : SCENE_W - 124;
      rrect(c, bx, 450, 80, 620, 8, 'rgba(9, 15, 28, 0.86)', 2.5);
      for (let bar = 0; bar < 12; bar++) {
        const by = 472 + bar * 48;
        const level = 0.25 + 0.72 * Math.abs(Math.sin(t * (2.6 + sideIdx) + bar * 0.75));
        const alertBar = u > 0.35 && bar % 3 === 0;
        c.fillStyle = 'rgba(148, 163, 184, 0.16)';
        c.fillRect(bx + 12, by, 56, 22);
        c.fillStyle = alertBar ? redBreach : blueFiber;
        c.fillRect(bx + 12, by, Math.max(8, 56 * level), 22);
      }
    }
  },
  TANK_DUEL_DESERT(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.56);
    clouds(s, 335, 4, 0.14);
    glowAt(c, CX, 780, 560, '#f59e0b', 0.28);

    // Layered ochre desert mesas and cel-shaded rolling sand dunes (clear of safe zones)
    mountains(s, 955, '#8c6239', 160, 4.1, false);
    drawCelShadedShape(
      c,
      [[0, 990], [220, 935], [510, 985], [790, 925], [1080, 975], [1080, SCENE_H], [0, SCENE_H]],
      '#b5834c',
      { lineWidth: 3.5, shadowShiftY: 1120 },
    );
    ground(s, 1085, 0.04);

    // Desert ridge crest highlights
    c.strokeStyle = 'rgba(255,236,179,0.45)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, 992);
    c.quadraticCurveTo(220, 935, 510, 985);
    c.quadraticCurveTo(790, 925, 1080, 975);
    c.stroke();

    // Strict 3-phase combat cadence:
    // Setup (0.00-0.25): turret elevation lock + engine dust
    // Fire  (0.25-0.60): Blue fires APFSDS tracer L->R, Red returns fire slightly staggered
    // Impact & Smoke (0.60-1.00): steel_sparks + sand_clods eruption + lingering dark hull smoke BEFORE cut
    const blueAge = (u - 0.25) * s.duration;
    const redAge = (u - 0.34) * s.duration;
    const blueRec = dampedBarrelRecoil(blueAge, 15, 0.35);
    const redRec = dampedBarrelRecoil(redAge, 14, 0.35);
    const blueTurretElev = u < 0.25 ? lerp(0.03, -0.05, ease(u / 0.25)) : -0.05;
    const redTurretElev = u < 0.25 ? lerp(0.02, -0.04, ease(u / 0.25)) : -0.04;

    const blueTankX = 278 + u * 26;
    const redTankX = 804 - u * 20;

    // Grounded contact shadows & track dust
    drawContactShadow(c, blueTankX, 1148, 128, 22, 0.52);
    drawContactShadow(c, redTankX, 1138, 124, 21, 0.5);
    dust(c, blueTankX - 18, 1154, 0.8, 5);
    dust(c, redTankX + 18, 1144, 0.72, 5);

    // Tighter turret crop facing off across desert basin (barrel-only recoil, hull stays planted)
    tank(s, b, blueTankX, 1114, 1.04, false, blueTurretElev, true, blueRec);
    tank(s, r, redTankX, 1104, 1.0, true, redTurretElev, true, redRec);

    const blueMuzzle = getTankMuzzleWorldPos(s, b, blueTankX, 1114, 1.04, false, blueTurretElev, blueRec);
    const redMuzzle = getTankMuzzleWorldPos(s, r, redTankX, 1104, 1.0, true, redTurretElev, redRec);

    // Phase 1 (Setup): laser rangefinder glints from actual barrel tip
    if (u < 0.25) {
      const lockPulse = 0.35 + 0.45 * Math.sin(u * Math.PI * 6);
      c.strokeStyle = `rgba(250, 204, 21, ${lockPulse * 0.45})`;
      c.lineWidth = 2;
      c.setLineDash([8, 8]);
      c.beginPath();
      c.moveTo(blueMuzzle.x, blueMuzzle.y);
      c.lineTo(redTankX - 52, 1068);
      c.stroke();
      c.setLineDash([]);
    }

    // Phase 2 (0.25-0.60): Blue cannon muzzle blast + APFSDS tracer flight from actual PNG barrel tip
    const muzzleX = blueMuzzle.x;
    const muzzleY = blueMuzzle.y;
    const hitX = redTankX - 24;
    const hitY = 1068;

    if (u >= 0.25 && u < 0.37) {
      const fp = (u - 0.25) / 0.12;
      glowAt(c, muzzleX, muzzleY, 96 * (1 - fp * 0.35), '#fde047', 0.94 * (1 - fp));
      ring(c, muzzleX, muzzleY, 20 + fp * 86, '#fed7aa', 1 - fp, 5);
      if (fp < 0.55) {
        muzzleFlash(c, muzzleX, muzzleY, blueMuzzle.angle, 0.92, t, '#ffba52');
      }
    }
    if (u >= 0.26 && u <= 0.6) {
      const sp = clamp01((u - 0.26) / 0.34);
      const sx = lerp(muzzleX + 8, hitX, sp);
      const sy = lerp(muzzleY, hitY, sp);
      c.strokeStyle = '#fef08a';
      c.lineWidth = 6.5;
      c.beginPath();
      c.moveTo(sx - 68, sy - 2);
      c.lineTo(sx, sy);
      c.stroke();
      glowAt(c, sx, sy, 30, '#fb923c', 0.86);
    }

    // Counter-fire tracer from Red actual PNG barrel tip
    if (u >= 0.34 && u < 0.44) {
      const rfp = (u - 0.34) / 0.1;
      glowAt(c, redMuzzle.x, redMuzzle.y, 78, '#fde047', 0.85 * (1 - rfp));
      ring(c, redMuzzle.x, redMuzzle.y, 16 + rfp * 66, '#fed7aa', 1 - rfp, 4);
      if (rfp < 0.55) {
        muzzleFlash(c, redMuzzle.x, redMuzzle.y, redMuzzle.angle, 0.82, t + 0.3, '#ff9c38');
      }
    }
    if (u >= 0.35 && u <= 0.66) {
      const rp = clamp01((u - 0.35) / 0.31);
      const rx = lerp(redMuzzle.x, blueTankX + 64, rp);
      const ry = lerp(redMuzzle.y, 1082, rp);
      c.strokeStyle = '#fca5a5';
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(rx + 48, ry - 2);
      c.lineTo(rx, ry);
      c.stroke();
    }

    // Phase 3 (0.60-1.00): Armor hit completed BEFORE cut + sparks + sand clods + smoke plume
    if (u >= 0.6) {
      const ip = clamp01((u - 0.6) / 0.4);
      glowAt(c, hitX, hitY, 130 * (1 - ip * 0.45), '#f97316', 0.94 * (1 - ip * 0.72));
      ring(c, hitX, hitY, 20 + ip * 112, '#fdba74', 1 - ip, 4.5);
      spawnMaterialDebris(c, hitX, hitY, ip, s.debrisStyle ?? 'steel_sparks');
      spawnMaterialDebris(c, hitX, 1132, clamp01(ip * 1.15), 'sand_clods');
      // Persistent rising dark smoke plume from stricken hull
      for (let i = 0; i < 6; i++) {
        const smP = clamp01(ip - i * 0.08);
        if (smP > 0) {
          c.fillStyle = `rgba(24, 24, 27, ${0.65 * (1 - smP * 0.5)})`;
          c.beginPath();
          c.ellipse(hitX + i * 11, hitY - 22 - smP * (135 + i * 24), 22 + smP * 38, 16 + smP * 24, 0, 0, Math.PI * 2);
          c.fill();
        }
      }
    }

    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'sandbag');
  },
  BRIDGE_CROSSING_ASSAULT(s) {
    const { c, t, u, b, r, era } = s;
    backdrop(s, 0.54);
    clouds(s, 330, 4, 0.16);
    mountains(s, 995, '#3a4658', 225, 3.2, true);

    // Wide churning river channel below bridge span (y = 1075..SCENE_H)
    sea(s, 1088, '#1b6482', '#061a28', 6);
    const bankCol = shadeHex(LIGHTS[s.p.light].ground, 0.04);
    drawCelShadedShape(c, [[0, 995], [145, 1045], [115, SCENE_H], [0, SCENE_H]], bankCol, { lineWidth: 4 });
    drawCelShadedShape(c, [[935, 1045], [SCENE_W, 995], [SCENE_W, SCENE_H], [965, SCENE_H]], bankCol, { lineWidth: 4 });

    // Reinforced concrete river piers with cel lighting & churning water wake
    for (const px of [265, 540, 815]) {
      drawCelShadedShape(
        c,
        [[px - 28, 1054], [px + 28, 1054], [px + 32, 1280], [px - 32, 1280]],
        '#515a68',
        { lineWidth: 3.5, shadowShiftY: 1120 },
      );
      c.fillStyle = 'rgba(224,242,254,0.45)';
      c.fillRect(px - 38, 1138, 76, 9);
    }

    // Steel truss superstructure spanning across the river (y = 835..1058)
    c.strokeStyle = INK;
    c.lineWidth = 15;
    c.beginPath();
    c.moveTo(42, 1042);
    c.lineTo(175, 848);
    c.lineTo(905, 848);
    c.lineTo(1038, 1042);
    for (let x = 175; x < 905; x += 121.6) {
      c.moveTo(x, 848);
      c.lineTo(x + 60.8, 1042);
      c.lineTo(x + 121.6, 848);
      c.moveTo(x, 848);
      c.lineTo(x, 1042);
    }
    c.stroke();
    c.strokeStyle = '#64748b';
    c.lineWidth = 7.5;
    c.stroke();

    // Heavy cel-shaded bridge roadway deck + guardrails
    drawCelShadedShape(
      c,
      [[8, 1036], [SCENE_W - 8, 1036], [SCENE_W - 8, 1074], [8, 1074]],
      '#363d47',
      { lineWidth: 4, shadowShiftY: 1056 },
    );
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(18, 1020);
    c.lineTo(SCENE_W - 18, 1020);
    c.stroke();

    // Strict 3-phase bridge assault cadence:
    // Setup (0.00-0.25): lead column rolls onto span
    // Fire  (0.25-0.60): incoming shells streak down + lead tank fires counter-salvo
    // Impact (0.60-1.00): towering water_plume splashes settle beside the piers BEFORE cut
    const leadX = lerp(260, 825, ease(u));
    const midX = leadX - 245;
    const rearX = leadX - 480;

    drawContactShadow(c, leadX, 1036, 92, 12, 0.5);
    drawContactShadow(c, midX, 1036, 98, 12, 0.48);
    const midRec = dampedBarrelRecoil((u - 0.25) * s.duration, 15, 0.35);
    const midGun = era === 'MODERN' ? -0.05 : -0.04;
    if (era === 'MODERN') {
      ifv(s, b, leadX, 1002, 0.74, false);
      tank(s, b, midX, 1002, 0.70, false, midGun, true, midRec);
      if (rearX > -120) {
        drawContactShadow(c, rearX, 1036, 86, 11, 0.44);
        ifv(s, b, rearX, 1002, 0.72, false);
      }
    } else {
      tank(s, b, leadX, 1002, 0.74, false, -0.04, true);
      tank(s, b, midX, 1002, 0.70, false, midGun, false, midRec);
      if (rearX > -80) {
        soldier(s, b, rearX, 1032, lockedSoldierScale('tank', 0.70), 1.2, 'rifle', false, {
          stance: 'low_ready',
          noFire: true,
        });
      }
    }

    // Phase 2: lead armor muzzle flash from actual barrel tip + incoming artillery arcs
    if (u >= 0.25 && u < 0.4) {
      const fp = (u - 0.25) / 0.15;
      const midMuzzle = getTankMuzzleWorldPos(s, b, midX, 1002, 0.70, false, midGun, midRec);
      glowAt(c, midMuzzle.x, midMuzzle.y, 72, '#fde047', 0.92 * (1 - fp));
      ring(c, midMuzzle.x, midMuzzle.y, 16 + fp * 64, '#fed7aa', 1 - fp, 4);
      if (fp < 0.55) {
        muzzleFlash(c, midMuzzle.x, midMuzzle.y, midMuzzle.angle, 0.68, t, '#ffba52');
      }
    }
    if (u >= 0.35 && u < 0.6) {
      const sp = (u - 0.35) / 0.25;
      for (const gx of [360, 620]) {
        const sx = lerp(gx + 140, gx, sp);
        const sy = lerp(690, 1146, sp);
        c.strokeStyle = 'rgba(253, 224, 71, 0.75)';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(sx + 26, sy - 75);
        c.lineTo(sx, sy);
        c.stroke();
      }
    }

    // Phase 3 (0.60-1.00): synchronized water_plume geysers peaking and settling before beat cut
    if (u >= 0.6) {
      const wp = clamp01((u - 0.6) / 0.4);
      const splashes = [
        { gx: 360, gy: 1146, offset: 0 },
        { gx: 620, gy: 1164, offset: 0.08 },
      ];
      for (const sp of splashes) {
        const localP = clamp01((wp - sp.offset) / (1 - sp.offset));
        if (localP > 0 && localP < 1) {
          spawnMaterialDebris(c, sp.gx, sp.gy, localP, s.debrisStyle ?? 'water_plume');
        }
      }
    }

    // Far bank defense & fast-moving foreground steel girder silhouette passing the lens
    tank(s, r, 1015, 994, 0.44, true, -0.04, true);
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'girder');
  },
  TRENCH_MORTAR_BARRAGE(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.52);
    clouds(s, 315, 5, 0.18);
    mountains(s, 795, shadeHex(LIGHTS[s.p.light].ground, -0.24), 210, 2.7, false);
    ground(s, 795, 0.05);

    // No-man's-land shell craters across the center field (y = 830..1080)
    for (const [cx, cy, rx] of [[440, 910, 38], [625, 865, 44], [780, 945, 50], [905, 880, 36]] as const) {
      c.fillStyle = 'rgba(20,16,12,0.48)';
      c.beginPath();
      c.ellipse(cx, cy, rx, rx * 0.34, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Cel-shaded opposing ridge trench on right (y = 820..910)
    drawCelShadedShape(
      c,
      [[520, 865], [1080, 825], [1080, 885], [520, 910]],
      '#3b332b',
      { lineWidth: 3 },
    );

    // Cel-shaded foreground mortar pit on lower left (y = 1040..1255)
    drawCelShadedShape(
      c,
      [[0, 1070], [490, 1045], [560, 1235], [0, 1255]],
      '#4a3d2e',
      { lineWidth: 4, shadowShiftY: 1140 },
    );
    for (let sx = 35; sx <= 460; sx += 58) {
      rrect(c, sx, 1042 + ((sx * 7) % 14), 54, 24, 9, '#8c785c', 3);
      rrect(c, sx + 14, 1062, 52, 22, 8, '#76654d', 3);
    }

    // Strict 3-phase mortar fire sequence so every fired shell lands BEFORE beat end:
    // Setup (0.00-0.25): crew drops shell into tube + aim settle
    // Fire  (0.25-0.60): mortar recoil flash + high-arcing round crosses valley
    // Impact (0.60-1.00): explosive blast + sand_clods debris + rising smoke cloud
    const mortarSites = [
      { mx: 168, my: 1124, tx: 660, ty: 868, delay: 0 },
      { mx: 332, my: 1142, tx: 845, ty: 892, delay: 0.06 },
    ];
    for (let i = 0; i < mortarSites.length; i++) {
      const ms = mortarSites[i];
      const fireU = clamp01((u - (0.25 + ms.delay)) / 0.35);
      const recoil = fireU > 0 && fireU < 0.38 ? Math.sin((fireU / 0.38) * Math.PI) * 9 : 0;

      drawContactShadow(c, ms.mx + 22, ms.my + 26, 46, 12, 0.5);
      drawContactShadow(c, ms.mx - 36, ms.my + 32, 26, 9, 0.46);

      // Bipod & heavy cel-shaded mortar tube
      c.strokeStyle = INK;
      c.lineWidth = 6.5;
      c.beginPath();
      c.moveTo(ms.mx, ms.my + 20);
      c.lineTo(ms.mx + 38, ms.my - 28);
      c.moveTo(ms.mx + 56, ms.my + 22);
      c.lineTo(ms.mx + 38, ms.my - 28);
      c.stroke();
      c.save();
      c.translate(ms.mx + 4 - recoil * 0.5, ms.my + 18 + recoil);
      c.rotate(-0.88);
      rrect(c, -8, -10, 88, 18, 4, '#27303d', 3.5);
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.fillRect(-4, -8, 80, 4);
      c.restore();

      soldier(s, b, ms.mx - 36, ms.my + 26, 0.94, i * 1.4 + (u < 0.25 ? u * 2.2 : 0), 'none', false);

      const muzzleX = ms.mx + 58;
      const muzzleY = ms.my - 46;

      // Phase 2 muzzle blast & rising parabolic mortar trajectory
      if (fireU > 0 && fireU < 0.28) {
        const mf = fireU / 0.28;
        glowAt(c, muzzleX, muzzleY, 72, '#fde047', 0.94 * (1 - mf));
        ring(c, muzzleX, muzzleY, 16 + mf * 72, '#e2e8f0', 1 - mf, 4);
      }

      if (u >= 0.25 + ms.delay && u <= 0.6 + ms.delay * 0.5) {
        const fp = clamp01((u - (0.25 + ms.delay)) / (0.35 - ms.delay * 0.5));
        const sx = lerp(muzzleX, ms.tx, fp);
        const arcH = Math.sin(fp * Math.PI) * 390;
        const sy = lerp(muzzleY, ms.ty, fp) - arcH;
        const prevFp = Math.max(0, fp - 0.08);
        c.strokeStyle = 'rgba(253, 224, 71, 0.68)';
        c.lineWidth = 4.5;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(lerp(muzzleX, ms.tx, prevFp), lerp(muzzleY, ms.ty, prevFp) - Math.sin(prevFp * Math.PI) * 390);
        c.stroke();
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(sx, sy, 6.5, 0, Math.PI * 2);
        c.fill();
      }

      // Phase 3 (0.60-1.00): Direct trench impact blast + sand_clods + smoke plume before cut
      if (u >= 0.6 + ms.delay * 0.5) {
        const ip = clamp01((u - (0.6 + ms.delay * 0.5)) / (0.4 - ms.delay * 0.5));
        glowAt(c, ms.tx, ms.ty - 14, 130 * (1 - ip * 0.38), '#f97316', 0.95 * (1 - ip * 0.65));
        ring(c, ms.tx, ms.ty, 22 + ip * 105, '#fdba74', 1 - ip, 4.5);
        spawnMaterialDebris(c, ms.tx, ms.ty, ip, s.debrisStyle ?? 'sand_clods');
        sparks(c, ms.tx, ms.ty - 20, t + i, 12, '#fde047', 110);
      }
    }

    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'sandbag');
  },
  URBAN_BREACH_CONVOY(s) {
    const { c, t, u, b, era } = s;
    backdrop(s, 0.54);
    clouds(s, 330, 4, 0.2);
    skyline(s, 1085, 0.16, '#242d3c');
    ground(s, 1085, -0.05);
    roadBand(s, 1110, 320);

    // Multi-building cel-shaded concrete city street corridor on left & right flanks
    const buildings: Array<[number, number, number, string]> = [
      [0, 185, 420, '#2a3240'],
      [155, 125, 560, '#232a36'],
      [SCENE_W - 185, 185, 410, '#2a3240'],
      [SCENE_W - 280, 125, 575, '#222934'],
    ];
    for (const [bx, bw, topY, col] of buildings) {
      drawCelShadedShape(
        c,
        [[bx, topY], [bx + bw, topY], [bx + bw, 1110], [bx, 1110]],
        col,
        { lineWidth: 3.8 },
      );
      for (let wy = topY + 48; wy < 990; wy += 88) {
        rrect(c, bx + 20, wy, Math.max(36, bw - 40), 46, 2, '#0d121a', 2.4);
      }
    }

    // Strict 3-phase timing: Setup 0.0-0.25 -> Fire & Advance 0.25-0.60 -> Barricade Breach & Smoke Wall 0.60-1.0
    const isFire = u >= 0.25 && u < 0.6;
    const isImpact = u >= 0.6;
    const impactP = isImpact ? (u - 0.6) / 0.4 : 0;

    // Concrete road barricades & steel hedgehogs down street flank (breached at u=0.60)
    const barLocations: Array<[number, number]> = isImpact ? [[885, 1168]] : [[710, 1138], [885, 1168]];
    for (const [barX, barY] of barLocations) {
      drawContactShadow(c, barX, barY + 28, 42, 9, 0.48);
      drawCelShadedShape(
        c,
        [[barX - 24, barY - 12], [barX + 24, barY - 12], [barX + 38, barY + 26], [barX - 38, barY + 26]],
        '#525b68',
        { lineWidth: 3.2 },
      );
      c.fillStyle = '#f59e0b';
      c.fillRect(barX - 22, barY - 4, 44, 6);
    }

    // Rolling tactical smoke wall building behind advancing breach unit
    const smokeDensity = isImpact ? 14 : 9;
    for (let i = 0; i < smokeDensity; i++) {
      const dr = (t * 0.34 + i * 0.09) % 1;
      const sx = (isImpact ? 490 : 620) + Math.sin(t * 1.3 + i * 1.1) * 54 + dr * 115;
      const sy = 1148 - dr * 155;
      c.fillStyle = `rgba(226, 232, 240, ${(isImpact ? 0.54 : 0.38) * (1 - dr)})`;
      c.beginPath();
      c.arc(sx, sy, 40 + dr * 68, 0, Math.PI * 2);
      c.fill();
    }

    // Two staggered IFVs advancing down the street corridor + contact shadows
    const leadX = lerp(330, 565, u);
    const trailX = leadX - 265;
    const ifvFireRec = isFire && era === 'MODERN' ? dampedBarrelRecoil(((u - 0.25) * s.duration) % 0.45, 9, 0.28) : 0;
    drawContactShadow(c, leadX, 1142, 108, 15, 0.52);
    drawContactShadow(c, trailX, 1134, 92, 13, 0.45);
    if (era === 'MODERN') {
      ifv(s, b, leadX, 1118, 0.94, false, false, -0.02, ifvFireRec);
      ifv(s, b, trailX, 1112, 0.80, false, false);
    } else {
      tank(s, b, leadX, 1118, 0.90, false, -0.05, true);
      tank(s, b, trailX, 1112, 0.76, false, -0.04, false);
    }

    // 4 articulated advancing soldiers in staggered breach stack (scaled to IFV/tank, fire ONLY in Phase 2)
    const squadK = lockedSoldierScale(era === 'MODERN' ? 'ifv' : 'tank', era === 'MODERN' ? 0.94 : 0.90);
    for (let i = 0; i < 4; i++) {
      const sx = leadX - 130 + i * 66;
      const sy = 1178 + (i % 2) * 18;
      drawContactShadow(c, sx, sy + 2, 16, 4.5, 0.45);
      soldier(s, b, sx, sy, squadK, i * 0.72, 'rifle', false, {
        stance: isFire ? 'fire' : 'low_ready',
        moving: true,
      });
    }

    // Phase 2 muzzle flashes + tracer rounds from lead IFV barrel tip & infantry (0.25..0.60)
    if (isFire) {
      const fp = (u - 0.25) / 0.35;
      const ifvMuzzle =
        era === 'MODERN'
          ? getIfvMuzzleWorldPos(s, b, leadX, 1118, 0.94, false, -0.02, ifvFireRec)
          : { x: leadX + 86, y: 1068, angle: 0 };
      muzzleFlash(c, ifvMuzzle.x, ifvMuzzle.y, ifvMuzzle.angle, 0.85, t, '#fde047');
      const tx = lerp(ifvMuzzle.x + 10, 710, fp);
      const ty = lerp(ifvMuzzle.y, 1126, fp);
      c.strokeStyle = '#fde047';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(tx - 44, ty - 6);
      c.lineTo(tx, ty);
      c.stroke();
    }

    // Phase 3 barricade breach blast + concrete_chunks & steel_sparks (0.60..1.0)
    if (isImpact) {
      const bx = 710;
      const by = 1134;
      if (impactP < 0.65) {
        const bp = impactP / 0.65;
        glowAt(c, bx, by, 145 * (1 - bp * 0.35), '#f97316', 0.92 * (1 - bp * 0.45));
        ring(c, bx, by, 24 + bp * 135, '#fed7aa', 1 - bp, 4.5);
      }
      spawnMaterialDebris(c, bx, by, Math.min(0.99, impactP * 1.1), s.debrisStyle ?? 'concrete_chunks');
      spawnMaterialDebris(c, bx, by - 14, Math.min(0.99, impactP * 1.15), 'steel_sparks');
    }

    // Shattered concrete barrier passing the lens for instant 2.5D foreground depth
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'concrete_barrier');
  },
  ANTI_TANK_AMBUSH(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.52);
    clouds(s, 320, 4, 0.16);
    mountains(s, 920, '#3a4252', 235, 5.4, true);

    // Winding valley road far below (y = 1090..1245)
    ground(s, 1020, 0.03);
    roadBand(s, 1125, 195);

    // Enemy armor column rolling along the valley road below
    const enemyX = lerp(890, 585, clamp01(u * 0.72));
    tank(s, r, enemyX, 1142, 0.74, true, -0.05, true);
    tank(s, r, enemyX + 225, 1148, 0.64, true, -0.04, false);

    // High rocky ambush ridge on left foreground overlooking road (y = 755..1060)
    poly(
      c,
      [[0, 740], [285, 795], [395, 965], [275, 1140], [0, 1180]],
      '#3f3a36',
      4.5,
    );
    poly(
      c,
      [[0, 740], [285, 795], [235, 835], [0, 795]],
      '#615950',
      3,
    );

    // Ambush team on ridge ledge with shoulder-fired ATGM / RPG tube
    const gunnerX = 185;
    const gunnerY = 788;
    soldier(s, b, gunnerX - 58, gunnerY + 8, 0.92, 0.2, 'rifle', false, { stance: 'low_ready', noFire: true });
    soldier(s, b, gunnerX, gunnerY, 0.98, 0.6, 'none', false);

    // Shoulder-aimed ATGM launch tube angled diagonally down at enemy tank
    const aimAng = Math.atan2(1130 - (gunnerY - 46), enemyX - gunnerX);
    c.save();
    c.translate(gunnerX + 6, gunnerY - 46);
    c.rotate(aimAng);
    rrect(c, -22, -7, 74, 14, 3, '#2d4739', 2.8);
    rrect(c, 12, -13, 18, 8, 2, '#111827', 2);
    c.restore();

    // Repeating guided ATGM launch -> diagonal streak -> devastating turret impact
    const cyc = (t * 0.42) % 1;
    const lx = gunnerX + 46;
    const ly = gunnerY - 32;
    if (cyc < 0.16) {
      // Backblast puff behind launcher
      const bp = cyc / 0.16;
      glowAt(c, gunnerX - 24, gunnerY - 62, 56 * (1 - bp * 0.4), '#fbbf24', 0.8);
      dust(c, gunnerX - 38, gunnerY - 60, 0.85 * (1 - bp), 4);
    }
    if (cyc >= 0.05 && cyc < 0.62) {
      const mp = (cyc - 0.05) / 0.57;
      const mx = lerp(lx, enemyX - 8, mp);
      const my = lerp(ly, 1126, mp) - Math.sin(mp * Math.PI) * 38;
      // Crisp trailing smoke ribbon & bright rocket glow
      c.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      c.lineWidth = 4;
      c.setLineDash([12, 8]);
      c.beginPath();
      c.moveTo(lx, ly);
      c.lineTo(mx, my);
      c.stroke();
      c.setLineDash([]);
      missile(c, mx, my, aimAng, 0.72, b.primary, t, true, b);
    } else if (cyc >= 0.62) {
      const ip = (cyc - 0.62) / 0.38;
      glowAt(c, enemyX, 1118, 165 * (1 - ip * 0.35), '#ff6b1a', 0.95 * (1 - ip));
      glowAt(c, enemyX, 1118, 72, '#fef08a', 0.9 * (1 - ip));
      ring(c, enemyX, 1118, 28 + ip * 125, '#fde047', 1 - ip, 5);
      sparks(c, enemyX, 1112, t, 16, '#fb923c', 120);
    }
  },
  AMPHIBIOUS_BEACH_ASSAULT(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.46);
    clouds(s, 310, 4, 0.18);
    // Coastal cliff dunes & fortified concrete pillbox on upper beach (y = 850..960)
    mountains(s, 865, '#465261', 155, 3.2, false);
    poly(c, [[0, 865], [SCENE_W, 895], [SCENE_W, 1080], [0, 1060]], '#b89a6c', 3.5);
    // Concrete coastal bunker & Czech anti-tank hedgehogs
    poly(c, [[685, 864], [945, 864], [980, 952], [655, 952]], '#5b636e', 4);
    c.fillStyle = '#0f172a';
    c.fillRect(735, 892, 138, 16);
    if (Math.sin(t * 16) > 0.45) glowAt(c, 780, 900, 32, '#ef4444', 0.85);

    for (const hx of [210, 455, 690, 875]) {
      const hy = 975 + ((hx * 11) % 24);
      c.strokeStyle = '#1e293b';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(hx - 20, hy - 22);
      c.lineTo(hx + 20, hy + 18);
      c.moveTo(hx + 20, hy - 22);
      c.lineTo(hx - 20, hy + 18);
      c.moveTo(hx, hy - 26);
      c.lineTo(hx, hy + 20);
      c.stroke();
    }

    // Churning coastal surf & shallow ocean (y = 1045..SCENE_H)
    sea(s, 1045, '#1b6d8c', '#072235', 7);
    // Rolling white foam surf line along wet beach
    for (let sx = -40; sx < SCENE_W + 40; sx += 95) {
      const surfY = 1045 + Math.sin(t * 2.8 + sx * 0.02) * 8;
      c.fillStyle = 'rgba(235, 248, 255, 0.56)';
      c.beginPath();
      c.ellipse(sx, surfY, 64, 9, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Two ramp-down landing craft / LCACs grounded in the surf disgorging troops & armor
    for (let li = 0; li < 2; li++) {
      const lx = li === 0 ? 255 : 640;
      const ly = 1138 + Math.sin(t * 2.8 + li) * 4;
      contactShadow(c, lx, ly + 36, 148, 16, 0.44);
      poly(c, [[lx - 134, ly + 26], [lx - 118, ly - 32], [lx + 100, ly - 22], [lx + 128, ly + 26]], b.armor, 4);
      // Lowered bow ramp & pilot house onto wet sand
      poly(c, [[lx - 78, ly - 16], [lx - 18, ly - 72], [lx + 58, ly - 72], [lx + 82, ly - 16]], shadeHex(b.armor, 0.12), 3.2);
      c.fillStyle = b.primary;
      c.fillRect(lx - 108, ly + 6, 208, 7);
    }

    // Assault infantry storming up the beach toward the pillbox (scaled to landing craft & bunker)
    for (let si = 0; si < 5; si++) {
      const prog = clamp01(u * 0.78 + si * 0.08);
      const sx = 240 + si * 115 + prog * 36;
      const sy = lerp(1078, 965, prog) + (si % 2) * 16;
      soldier(s, b, sx, sy, 0.5, si * 0.85, 'rifle', false, { stance: 'fire', moving: true });
    }

    // Coastal shell water splash
    const wc = (t * 0.55) % 1;
    if (wc < 0.5) {
      const sp = wc / 0.5;
      glowAt(c, 480, 1110, 62 * (1 - sp * 0.4), '#e0f2fe', 0.72 * (1 - sp));
      ring(c, 480, 1145, 22 + sp * 58, '#bae6fd', 1 - sp, 3.5);
    }
  },
  DESTROYER_CIWS_INTERCEPT(s) {
    const { c, t, u, b, r } = s;
    const isNeon = s.stylePreset === 'BLOOD_DRAGON_NEON';
    const isFlir = s.stylePreset === 'FLIR_RECON';
    backdrop(s, 0.56);
    clouds(s, 360, 4, 0.18);
    drawEnvLayer(s, 'naval', 1124, { targetHeight: 196, alpha: 0.8, seed: 1.4, parallaxSpeed: 0.08 });
    sea(s, 1115, '#133e59', '#051320', 7);

    // Hero Faction A destroyer with tighter CIWS focal framing & waterline shadow
    const shipX = 335;
    const shipY = 1098;
    const useDestroyerRig = s.era === 'MODERN' && !isNeon && !isFlir && getDestroyerRigImages() !== null;
    drawContactShadow(c, shipX + 10, shipY + 34, 210, 16, 0.42);
    ship(s, b, shipX, shipY, 1.44, false, { forceDestroyer: true });

    // Strict 3-phase timing: Setup 0.0-0.25 -> CIWS tracer sweep 0.25-0.60 -> Mid-air intercept & water plume 0.60-1.0
    const isFire = u >= 0.25 && u < 0.6;
    const isIntercept = u >= 0.6;
    const impP = isIntercept ? (u - 0.6) / 0.4 : 0;

    const startX = 1025;
    const startY = 675;
    const hitX = 765;
    const hitY = 855;
    const trackP = clamp01(u / 0.6);
    const curX = lerp(startX, hitX, trackP);
    const curY = lerp(startY, hitY, trackP);

    let ciwsMuzzleX: number;
    let ciwsMuzzleY: number;

    if (useDestroyerRig) {
      // Anchor CIWS rotary tracking barrel & tracer emission directly to destroyer_turret.png Phalanx mount
      const ciwsPivot = getDestroyerWeaponWorldPos(s, b, shipX, shipY, 1.44, false, 'ciws_pivot', true);
      const aimAng = Math.atan2(curY - ciwsPivot.y, curX - ciwsPivot.x);
      c.save();
      c.translate(ciwsPivot.x, ciwsPivot.y);
      c.rotate(aimAng);
      rrect(c, -2, -4, 32, 8, 2, '#1e293b', 2.2);
      if (isFire) {
        muzzleFlash(c, 32, 0, 0, 0.72, t, '#fde047');
        glowAt(c, 34, 0, 38, '#fde047', 0.88);
      }
      c.restore();
      ciwsMuzzleX = ciwsPivot.x + Math.cos(aimAng) * 32;
      ciwsMuzzleY = ciwsPivot.y + Math.sin(aimAng) * 32;
    } else {
      // Fallback vector Phalanx / CIWS mount + white radar dome + rotary barrel assembly on bow deck
      const ciwsX = shipX + 102;
      const ciwsY = shipY - 48;
      drawCelShadedShape(
        c,
        [[ciwsX - 20, ciwsY - 24], [ciwsX + 20, ciwsY - 24], [ciwsX + 24, ciwsY + 2], [ciwsX - 24, ciwsY + 2]],
        '#475569',
        { lineWidth: 3 },
      );
      c.beginPath();
      c.arc(ciwsX, ciwsY - 28, 17, Math.PI, 0);
      fs(c, '#f1f5f9', 3);

      const aimAng = Math.atan2(curY - (ciwsY - 20), curX - ciwsX);
      c.save();
      c.translate(ciwsX + 10, ciwsY - 18);
      c.rotate(aimAng);
      rrect(c, 0, -4, 34, 8, 2, '#1e293b', 2.4);
      if (isFire) {
        glowAt(c, 38, 0, 38, '#fde047', 0.88);
      }
      c.restore();
      ciwsMuzzleX = ciwsX + 10 + Math.cos(aimAng) * 34;
      ciwsMuzzleY = ciwsY - 18 + Math.sin(aimAng) * 34;
    }

    const mAng = Math.atan2(hitY - startY, hitX - startX);
    if (!isIntercept) {
      const hyperWarhead = s.era === 'MODERN' && !isNeon && !isFlir ? getHypersonicWarheadImage() : null;
      if (hyperWarhead) {
        const whW = 148;
        const whH = whW * (256 / 900);
        c.save();
        c.translate(curX, curY);
        c.rotate(mAng);
        const flen = 96 + Math.sin(t * 58) * 16;
        glowAt(c, -whW * 0.56, 0, 56, '#ff8a2a', 0.68);
        const fg = c.createLinearGradient(-whW * 0.44, 0, -whW * 0.44 - flen, 0);
        fg.addColorStop(0, '#fff7d6');
        fg.addColorStop(0.35, 'rgba(255,150,40,0.94)');
        fg.addColorStop(1, 'rgba(255,80,20,0)');
        c.fillStyle = fg;
        c.beginPath();
        c.moveTo(-whW * 0.44, -9);
        c.lineTo(-whW * 0.44 - flen, 0);
        c.lineTo(-whW * 0.44, 9);
        c.closePath();
        c.fill();
        c.drawImage(hyperWarhead, -whW * 0.5, -whH * 0.5, whW, whH);
        c.restore();
      } else {
        missile(c, curX, curY, mAng, 0.96, r.primary, t, true, r);
      }
      if (isFire) {
        // Dense golden CIWS rotary tracer stream from actual CIWS barrel tip into incoming anti-ship missile
        for (let tr = 0; tr < 9; tr++) {
          const tp = (t * 5.6 + tr * 0.11) % 1;
          const prevTp = Math.max(0, tp - 0.09);
          const jitter = Math.sin(tr + t * 20) * 4 * tp;
          const tx0 = lerp(ciwsMuzzleX, curX, prevTp);
          const ty0 = lerp(ciwsMuzzleY, curY, prevTp) + jitter;
          const tx1 = lerp(ciwsMuzzleX, curX, tp);
          const ty1 = lerp(ciwsMuzzleY, curY, tp) + jitter;
          c.strokeStyle = '#fde047';
          c.lineWidth = 4;
          c.beginPath();
          c.moveTo(tx0, ty0);
          c.lineTo(tx1, ty1);
          c.stroke();
        }
      }
    } else {
      // Mid-air intercept fireball + oversized bloom + spinning vector debris shatter + falling ocean splash
      drawInterceptShatter25D(c, hitX, hitY, impP, mAng, r.primary, r.armor, 1.18, 23, t);
      if (impP >= 0.25) {
        const wp = Math.min(0.99, (impP - 0.25) / 0.75);
        spawnMaterialDebris(c, hitX + 24, 1118, wp, 'water_plume');
      }
    }
  },
  HARBOR_BLOCKADE_MINES(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.48);
    clouds(s, 330, 4, 0.18);
    // Distant naval port horizon behind blockade warships (procedural cranes fallback if PNG missing)
    const navalPortDrawn = drawEnvLayer(s, 'naval', 958, { targetHeight: 215, alpha: 0.9, seed: 2.1, parallaxSpeed: 0.06 });
    if (!navalPortDrawn) {
      skyline(s, 945, 0.22, '#223044');
      for (const cx of [180, 420, 760]) {
        c.strokeStyle = '#64748b';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(cx, 945);
        c.lineTo(cx, 815);
        c.lineTo(cx + 68, 835);
        c.stroke();
      }
    }

    // Sea surface at y = 945 with clear abyssal cross-section below (y = 945..SCENE_H)
    const waterG = c.createLinearGradient(0, 945, 0, SCENE_H);
    waterG.addColorStop(0, '#134e6f');
    waterG.addColorStop(0.28, '#0b2c44');
    waterG.addColorStop(1, '#040e1a');
    c.fillStyle = waterG;
    c.fillRect(0, 945, SCENE_W, SCENE_H - 945);

    // Animated choppy waterline
    c.strokeStyle = 'rgba(186, 230, 253, 0.65)';
    c.lineWidth = 4;
    c.beginPath();
    for (let x = 0; x <= SCENE_W; x += 24) {
      const wy = 945 + Math.sin(x * 0.025 + t * 2.5) * 6;
      if (x === 0) c.moveTo(x, wy);
      else c.lineTo(x, wy);
    }
    c.stroke();

    // Patrol warship blocking the harbor channel & halted rival vessel behind (waterline at y=945)
    ship(s, r, 785, 954, 0.68, true);
    ship(s, b, lerp(255, 395, u * 0.65), 962, 0.96, false);

    // Tethered naval contact mines bobbing menacingly below the surface (strictly in y = 1010..1215)
    for (const [mx, my, rad] of [[240, 1085, 26], [495, 1140, 32], [725, 1075, 25], [905, 1130, 28]] as const) {
      const bobY = my + Math.sin(t * 2.2 + mx * 0.03) * 8;
      // Tether mooring chain down into the abyss
      c.strokeStyle = '#334155';
      c.lineWidth = 3.5;
      c.setLineDash([7, 5]);
      c.beginPath();
      c.moveTo(mx, bobY + rad);
      c.lineTo(mx, SCENE_H);
      c.stroke();
      c.setLineDash([]);

      // Contact mine spikes
      c.strokeStyle = INK;
      c.lineWidth = 5;
      for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI) / 4 + t * 0.25;
        c.beginPath();
        c.moveTo(mx + Math.cos(ang) * (rad - 3), bobY + Math.sin(ang) * (rad - 3));
        c.lineTo(mx + Math.cos(ang) * (rad + 14), bobY + Math.sin(ang) * (rad + 14));
        c.stroke();
      }
      // Armored sphere hull & pulsing warning beacon
      c.beginPath();
      c.arc(mx, bobY, rad, 0, Math.PI * 2);
      fs(c, '#293548', 4);
      const blink = Math.sin(t * 5 + mx) > 0.2;
      if (blink) glowAt(c, mx, bobY - 4, 28, '#ef4444', 0.72);
      c.fillStyle = blink ? '#ef4444' : '#7f1d1d';
      c.beginPath();
      c.arc(mx, bobY - 4, 5, 0, Math.PI * 2);
      c.fill();
    }
  },
  HELICOPTER_GUNSHIP_STRIKE(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.58);
    clouds(s, 330, 4, 0.16);
    mountains(s, 1085, '#3b4557', 265, 3.9, true);
    ground(s, 1085, 0.04);

    // Distant target Red armored vehicles on valley floor (y = 1130..1185)
    tank(s, r, 785, 1136, 0.72, true, -0.05, true);
    truck(s, r, 945, 1152, 0.56, true, 'fuel', 0);

    // Two low-level attack gunships sweeping diagonally across center sky (y = 630..790)
    const helis = [
      { x: 245 + Math.sin(t * 1.1) * 35 + u * 65, y: 655, k: 1.18 },
      { x: 465 + Math.cos(t * 1.2) * 28 + u * 45, y: 765, k: 0.92 },
    ];
    for (let hi = 0; hi < helis.length; hi++) {
      const h = helis[hi];
      heli(s, b, h.x, h.y, h.k, false);
    }

    // Staggered unguided rocket pod salvos diving from lead gunship onto Red convoy
    for (let ri = 0; ri < 3; ri++) {
      const rp = (t * 0.88 + ri * 0.33) % 1;
      const sx = helis[0].x + 28;
      const sy = helis[0].y + 18;
      const tx = 790 + ri * 65;
      const ty = 1126;
      if (rp < 0.68) {
        const fp = rp / 0.68;
        const rx = lerp(sx, tx, fp);
        const ry = lerp(sy, ty, fp);
        c.strokeStyle = 'rgba(226, 232, 240, 0.45)';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(lerp(sx, tx, Math.max(0, fp - 0.18)), lerp(sy, ty, Math.max(0, fp - 0.18)));
        c.lineTo(rx, ry);
        c.stroke();
        missile(c, rx, ry, Math.atan2(ty - sy, tx - sx), 0.58, b.primary, t, true, b);
      } else {
        const ip = (rp - 0.68) / 0.32;
        glowAt(c, tx, ty - 14, 130 * (1 - ip * 0.35), '#ff7b1a', 0.9 * (1 - ip));
        glowAt(c, tx, ty - 14, 58, '#fde047', 0.92 * (1 - ip));
        ring(c, tx, ty, 24 + ip * 98, '#fdba74', 1 - ip, 4);
        sparks(c, tx, ty - 12, t + ri, 10, '#fef08a', 95);
      }
    }
  },
  BOMBER_CARPET_RUN(s) {
    const { c, t, u, b, era } = s;
    backdrop(s, 0.58);
    clouds(s, 440, 5, 0.22);
    mountains(s, 1085, '#303949', 180, 6.2, true);
    ground(s, 1085, -0.02);

    // Target industrial depot silhouette along horizon
    for (const [bx, bw, bh] of [[240, 95, 75], [380, 120, 95], [560, 110, 82], [720, 140, 105]] as const) {
      rrect(c, bx, 1095 - bh, bw, bh, 4, '#242c38', 3.5);
    }

    // 3-ship heavy bomber wedge formation sweeping cleanly across upper center (y = 485..655)
    const leadX = lerp(220, 810, u);
    const planes: Array<[number, number, number]> = [
      [leadX, 535, 1.08],
      [leadX - 185, 470, 0.82],
      [leadX - 185, 605, 0.82],
    ];
    for (let pi = 0; pi < planes.length; pi++) {
      const [px, py, pk] = planes[pi];
      if (era === 'MODERN') {
        jet(s, b, px, py, pk, false, 1.1);
      } else {
        // WWII / heavy multi-engine prop bomber silhouette
        c.save();
        c.translate(px, py);
        c.scale(pk, pk);
        poly(c, [[-82, -8], [-22, -16], [56, -12], [86, 0], [56, 12], [-78, 12]], b.armor, 3.5);
        poly(c, [[-18, -8], [-46, -68], [-20, -68], [22, -8]], b.armorHighlight, 3.2);
        poly(c, [[-18, 8], [-46, 68], [-20, 68], [22, 8]], shadeHex(b.armor, -0.15), 3.2);
        // Spinning radial prop blurs on wings
        for (const ey of [-34, 34]) {
          c.fillStyle = 'rgba(226,232,240,0.48)';
          c.fillRect(-10, ey - 14, 5, 28);
        }
        c.restore();
      }
    }

    // Sequential falling bomb sticks walking fiery explosions across the depot corridor
    for (let bi = 0; bi < 6; bi++) {
      const cyc = (t * 0.48 + bi * 0.16) % 1;
      const bx = 240 + bi * 112;
      if (cyc < 0.56) {
        const fp = cyc / 0.56;
        const by = lerp(555, 1085, fp * fp);
        c.save();
        c.translate(bx, by);
        c.rotate(0.85);
        rrect(c, -12, -5, 24, 10, 4, '#1e293b', 2.4);
        c.restore();
      } else {
        const ip = (cyc - 0.56) / 0.44;
        glowAt(c, bx, 1080, 155 * (1 - ip * 0.35), '#ff6b1a', 0.92 * (1 - ip));
        glowAt(c, bx, 1080, 66, '#fde047', 0.95 * (1 - ip));
        ring(c, bx, 1085, 24 + ip * 115, '#fb923c', 1 - ip, 4);
      }
    }
  },
  DRONE_SWARM_STRIKE(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.55);
    clouds(s, 330, 4, 0.16);
    mountains(s, 1085, '#3b4252', 230, 4.7, true);
    ground(s, 1085, 0.04);

    // Enemy armor & mobile radar targets on ground below
    tank(s, r, 330, 1135, 0.78, true, -0.05, true);
    tank(s, r, 745, 1142, 0.82, true, -0.05, true);

    // Swarm of 12 delta-wing FPV/loitering drones diving steeply from upper sky
    const targetXs = [330, 745];
    for (let di = 0; di < 12; di++) {
      const cyc = (t * 0.55 + di * 0.11) % 1;
      const tx = targetXs[di % 2] + ((di % 3) - 1) * 28;
      const ty = 1118;
      const sx = 120 + ((di * 137) % 840);
      const sy = 420 + ((di * 59) % 150);

      if (cyc < 0.72) {
        const fp = cyc / 0.72;
        const dx = lerp(sx, tx, fp);
        const dy = lerp(sy, ty, fp * fp);
        const ang = Math.atan2(ty - sy, tx - sx);

        // Faint dashed swarm telemetry path
        c.strokeStyle = 'rgba(239, 68, 68, 0.25)';
        c.lineWidth = 1.6;
        c.setLineDash([6, 8]);
        c.beginPath();
        c.moveTo(dx, dy);
        c.lineTo(tx, ty);
        c.stroke();
        c.setLineDash([]);

        // Delta loitering munition silhouette
        c.save();
        c.translate(dx, dy);
        c.rotate(ang);
        poly(c, [[-18, -14], [20, 0], [-18, 14], [-10, 0]], b.armorHighlight, 2.8);
        c.fillStyle = '#ef4444';
        c.beginPath();
        c.arc(6, 0, 3.2, 0, Math.PI * 2);
        c.fill();
        c.restore();
      } else {
        const ip = (cyc - 0.72) / 0.28;
        glowAt(c, tx, ty - 10, 115 * (1 - ip * 0.4), '#fb923c', 0.9 * (1 - ip));
        ring(c, tx, ty - 8, 16 + ip * 86, '#fde047', 1 - ip, 3.8);
        sparks(c, tx, ty - 12, t + di, 8, '#fef08a', 85);
      }
    }
  },
  CRUISE_MISSILE_LOW_ALT(s) {
    const { c, t, b } = s;
    backdrop(s, 0.56);
    clouds(s, 360, 5, 0.2);

    // High-speed terrain canyon parallax scrolling beneath the missile (right -> left motion illusion)
    c.save();
    const scroll1 = (t * 210) % 1080;
    const scroll2 = (t * 420) % 1080;
    for (let rep = -1; rep <= 1; rep++) {
      mountains(s, 1020, '#333d4f', 240, 2.2 + rep * 0.01, true);
      c.fillStyle = '#1f2633';
      poly(
        c,
        [
          [rep * 1080 - scroll1, 1190],
          [rep * 1080 + 260 - scroll1, 1030],
          [rep * 1080 + 580 - scroll1, 1125],
          [rep * 1080 + 880 - scroll1, 995],
          [rep * 1080 + 1080 - scroll1, 1190],
          [rep * 1080 + 1080 - scroll1, SCENE_H],
          [rep * 1080 - scroll1, SCENE_H],
        ],
        '#252c38',
        3.5,
      );
    }
    // Blurring ground speed streaks
    c.strokeStyle = 'rgba(226, 232, 240, 0.25)';
    c.lineWidth = 3;
    for (let si = 0; si < 8; si++) {
      const sx = ((1080 - ((scroll2 * 1.4 + si * 210) % 1280)) + 1280) % 1280 - 100;
      const sy = 1090 + (si % 4) * 32;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + 115, sy);
      c.stroke();
    }
    c.restore();

    // Hero low-altitude cruise missile hugging terrain contours at Mach speed
    const my = 805 + Math.sin(t * 2.4) * 34;
    const pitch = Math.cos(t * 2.4) * 0.055;
    // Supersonic air shock-cone & wake lines
    c.strokeStyle = 'rgba(241, 245, 249, 0.42)';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(410, my - 88);
    c.lineTo(695, my);
    c.lineTo(410, my + 88);
    c.stroke();

    missile(c, 535, my, pitch, 2.25, b.primary, t, true, b);
  },
  SATELLITE_RECON_ORBIT(s) {
    const { c, t, u, b, r } = s;
    // Deep space black-indigo backdrop (no horizon clouds)
    const spaceG = c.createLinearGradient(0, 0, 0, SCENE_H);
    spaceG.addColorStop(0, '#02040a');
    spaceG.addColorStop(0.55, '#070f21');
    spaceG.addColorStop(1, '#091b38');
    c.fillStyle = spaceG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Crisp starfield
    for (let i = 0; i < 42; i++) {
      const sx = (i * 197 + 43) % SCENE_W;
      const sy = 340 + ((i * 113 + 29) % 580);
      const tw = 0.35 + 0.55 * Math.sin(t * 2.5 + i);
      c.fillStyle = `rgba(226, 242, 255, ${tw})`;
      c.fillRect(sx, sy, 2.5, 2.5);
    }

    // Glowing curved Earth limb filling lower mid-frame (y = 950..SCENE_H)
    glowAt(c, CX, 1840, 1020, '#38bdf8', 0.42);
    c.beginPath();
    c.arc(CX, 1840, 895, Math.PI, 0);
    const earthG = c.createLinearGradient(0, 945, 0, 1480);
    earthG.addColorStop(0, '#0f365c');
    earthG.addColorStop(0.35, '#09223c');
    earthG.addColorStop(1, '#040d1a');
    fs(c, '#0b2540', 4);
    c.fillStyle = earthG;
    c.fill();
    c.strokeStyle = 'rgba(125, 211, 252, 0.72)';
    c.lineWidth = 6;
    c.stroke();

    // Dark continental landmass silhouette + red ground target reticle on Earth surface
    poly(c, [[310, 1055], [470, 995], [685, 1020], [790, 1110], [640, 1210], [385, 1185]], '#16352f', 2.5);
    const tgtX = 565;
    const tgtY = 1090;

    // Gliding Faction B recon satellite in upper-center orbit
    const satX = lerp(290, 745, u);
    const satY = 580 + Math.sin(u * Math.PI) * -32;

    // Conical cyan SAR/optical scan beam projecting onto target
    const scanG = c.createLinearGradient(satX, satY + 25, tgtX, tgtY);
    scanG.addColorStop(0, 'rgba(56, 189, 248, 0.44)');
    scanG.addColorStop(1, 'rgba(56, 189, 248, 0.08)');
    c.fillStyle = scanG;
    c.beginPath();
    c.moveTo(satX - 18, satY + 28);
    c.lineTo(satX + 18, satY + 28);
    c.lineTo(tgtX + 95 - u * 45, tgtY + 25);
    c.lineTo(tgtX - 95 + u * 45, tgtY + 25);
    c.closePath();
    c.fill();

    satellite(s, b, satX, satY, 1.55, -0.14);

    // Target lock brackets & pulsing red coordinate crosshair
    const brR = lerp(74, 34, clamp01(u * 1.4));
    brackets(c, tgtX, tgtY, brR, r.primary, 4);
    ring(c, tgtX, tgtY, 18 + ((t * 42) % 36), '#ef4444', 0.65, 2.5);
  },
  RADAR_JAMMING_BLACKOUT(s) {
    const { c, t, u, b, r } = s;
    warBase(s);
    // Large glowing tactical air-defense radar screen inside center command wall (y = 420..1120)
    rrect(c, 130, 420, 820, 690, 12, '#050b14', 5);
    const rcx = CX;
    const rcy = 765;
    const rad = 285;

    // Concentric crisp cyan radar rings
    for (let ri = 1; ri <= 4; ri++) {
      c.strokeStyle = u > 0.62 ? 'rgba(239, 68, 68, 0.35)' : 'rgba(56, 189, 248, 0.32)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(rcx, rcy, (rad / 4) * ri, 0, Math.PI * 2);
      c.stroke();
    }

    // Sweeping radar wedge before EW jamming overwhelms display
    const sweepA = t * 2.6;
    const wedge = c.createRadialGradient(rcx, rcy, 12, rcx, rcy, rad);
    wedge.addColorStop(0, withAlpha(b.tracer, 0.42));
    wedge.addColorStop(1, 'rgba(56, 189, 248, 0)');
    c.fillStyle = wedge;
    c.beginPath();
    c.moveTo(rcx, rcy);
    c.arc(rcx, rcy, rad, sweepA - 0.55, sweepA);
    c.closePath();
    c.fill();

    // Jagged red/magenta EW jamming noise arcs & blackout static blocks growing with u
    const jamStrength = clamp01((u - 0.12) * 1.15);
    if (jamStrength > 0) {
      for (let wi = 0; wi < 4; wi++) {
        const rp = (t * 1.8 + wi * 0.25) % 1;
        c.strokeStyle = withAlpha(r.primary, (1 - rp) * jamStrength * 0.85);
        c.lineWidth = 4;
        c.beginPath();
        for (let a = 0; a <= 40; a++) {
          const ang = (a / 40) * Math.PI * 2;
          const jag = Math.sin(ang * 14 + t * 22 + wi) * 18 * jamStrength;
          const rr = rp * rad + jag;
          const px = rcx + Math.cos(ang) * rr;
          const py = rcy + Math.sin(ang) * rr;
          if (a === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.closePath();
        c.stroke();
      }
      // Static interference blackout blocks shattering the radar picture
      const blockCount = Math.floor(jamStrength * 18);
      for (let bi = 0; bi < blockCount; bi++) {
        const bx = 165 + ((bi * 173 + Math.floor(t * 18) * 53) % 720);
        const by = 460 + ((bi * 97 + Math.floor(t * 12) * 31) % 580);
        c.fillStyle = bi % 3 === 0 ? 'rgba(239, 68, 68, 0.55)' : 'rgba(12, 18, 30, 0.9)';
        c.fillRect(bx, by, 44 + (bi % 3) * 28, 16);
      }
    }
  },
  SPECIAL_FORCES_HALO_DROP(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.52);
    clouds(s, 460, 5, 0.24);
    clouds(s, 860, 4, 0.16);
    // Moonlit distant enemy compound & mountains far below (y = 1090..1240)
    mountains(s, 1110, '#161f30', 185, 5.1, true);
    ground(s, 1110, -0.18);
    rrect(c, 390, 1115, 290, 54, 4, '#1e293b', 3);
    c.fillStyle = 'rgba(250, 204, 21, 0.35)';
    c.fillRect(425, 1130, 28, 16);
    c.fillRect(585, 1130, 28, 16);

    // 4 HALO spec-ops troopers descending through cloud layer & popping stealth ram-air canopies
    for (let i = 0; i < 4; i++) {
      const px = 240 + i * 195 + Math.sin(t * 1.4 + i) * 16;
      const startY = 425 + (i % 2) * 65;
      const py = lerp(startY, 965 - (i % 2) * 40, u);
      const canopyOpen = u >= 0.45 + i * 0.04;

      // Speed-line fall streaks during freefall
      if (!canopyOpen) {
        c.strokeStyle = 'rgba(226, 232, 240, 0.35)';
        c.lineWidth = 2.5;
        for (let l = -1; l <= 1; l++) {
          c.beginPath();
          c.moveTo(px + l * 16, py - 95);
          c.lineTo(px + l * 16, py - 35);
          c.stroke();
        }
      } else {
        // Dark ram-air rectangular stealth parafoil canopy
        const cw = 84;
        c.strokeStyle = '#64748b';
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(px - cw * 0.85, py - 88);
        c.lineTo(px, py - 32);
        c.lineTo(px + cw * 0.85, py - 88);
        c.stroke();
        poly(
          c,
          [[px - cw, py - 88], [px - cw * 0.72, py - 116], [px + cw * 0.72, py - 116], [px + cw, py - 88]],
          '#1e293b',
          3.2,
        );
        c.fillStyle = b.primary;
        c.fillRect(px - 22, py - 108, 44, 6);
      }
      soldier(s, b, px, py + 24, 0.72, i * 0.9, 'rifle', false, { stance: 'low_ready', noFire: true });
      // Glowing green IR strobe on helmet
      if (Math.sin(t * 8 + i) > 0.3) {
        glowAt(c, px, py - 36, 16, '#4ade80', 0.85);
      }
    }
  },
  RAILWAY_SUPPLY_STRIKE(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.56);
    clouds(s, 330, 4, 0.16);
    mountains(s, 1020, '#3e4756', 225, 4.4, true);
    ground(s, 1020, 0.02);

    // Crushed gravel rail bed & steel rails (y = 1135..1175)
    poly(c, [[0, 1135], [SCENE_W, 1135], [SCENE_W, 1195], [0, 1195]], '#403b38', 3);
    c.fillStyle = '#1e242e';
    c.fillRect(0, 1132, SCENE_W, 12);
    c.fillStyle = '#cbd5e1';
    c.fillRect(0, 1132, SCENE_W, 4);

    // Enemy supply train (armored locomotive + 3 freight flatcars carrying crates/tankers)
    const trainOff = lerp(60, 180, clamp01(u * 0.6));
    for (let ci = 0; ci < 3; ci++) {
      const cx = 135 + ci * 275 + trainOff;
      rrect(c, cx, 1094, 246, 26, 4, '#363d48', 3.5);
      for (const wx of [cx + 38, cx + 82, cx + 164, cx + 208]) {
        c.beginPath();
        c.arc(wx, 1126, 13, 0, Math.PI * 2);
        fs(c, '#171b22', 2.6);
      }
      if (ci === 2) {
        // Locomotive engine cab
        rrect(c, cx + 12, 1022, 224, 72, 6, r.armor, 4);
        c.fillStyle = r.primary;
        c.fillRect(cx + 12, 1054, 224, 8);
      } else {
        // Munitions & fuel crates on flatbed
        rrect(c, cx + 22, 1044, 92, 50, 4, '#5a6352', 3);
        rrect(c, cx + 126, 1044, 96, 50, 4, '#6b5344', 3);
      }
    }

    // Strike jet overhead + precision munition slamming into middle supply car!
    jet(s, b, lerp(140, 880, u), 500 - u * 45, 0.94, false, 1.1);
    const hitX = 535 + trainOff;
    const hitY = 1072;
    const cyc = clamp01(u * 1.15);
    if (cyc < 0.52) {
      const fp = cyc / 0.52;
      const mx = lerp(290, hitX, fp);
      const my = lerp(520, hitY, fp);
      missile(c, mx, my, Math.atan2(hitY - 520, hitX - 290), 0.85, b.primary, t, true, b);
    } else {
      const ip = (cyc - 0.52) / 0.48;
      glowAt(c, hitX, hitY - 24, 210 * (1 - ip * 0.25), '#ff6b1a', 0.95);
      glowAt(c, hitX, hitY - 24, 92, '#fef08a', 0.92);
      ring(c, hitX, hitY - 12, 28 + ip * 155, '#fb923c', 1 - ip, 5);
      sparks(c, hitX, hitY - 28, t, 20, '#fde047', 160);
    }
  },
  AIRPORT_EVACUATION_CHAOS(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.56);
    clouds(s, 330, 4, 0.18);
    ground(s, 1105, -0.04);

    // Distant terminal building & blinking amber evacuation beacon
    rrect(c, 55, 845, 620, 260, 6, '#273244', 4);
    for (let wx = 85; wx < 640; wx += 95) {
      rrect(c, wx, 885, 72, 110, 4, '#13263d', 2.8);
      c.fillStyle = 'rgba(255, 224, 150, 0.3)';
      c.fillRect(wx + 6, 891, 60, 98);
    }
    // Air traffic control tower on left
    rrect(c, 92, 575, 48, 270, 4, '#364152', 3.5);
    poly(c, [[66, 575], [166, 575], [150, 535], [82, 535]], '#1e293b', 3.5);
    if (Math.sin(t * 7) > 0) glowAt(c, 116, 530, 32, '#ef4444', 0.88);

    // Wide-body heavy evacuation transport plane on tarmac with lowered rear ramp (right side)
    const planeX = 765;
    const planeY = 1042;
    contactShadow(c, planeX - 35, 1122, 230, 18, 0.45);
    poly(
      c,
      [[planeX - 240, planeY - 26], [planeX - 180, planeY - 82], [planeX + 190, planeY - 72], [planeX + 265, planeY - 12], [planeX + 230, planeY + 26], [planeX - 210, planeY + 26]],
      '#64748b',
      4,
    );
    // Tail fin + lowered boarding ramp
    poly(c, [[planeX + 165, planeY - 72], [planeX + 225, planeY - 210], [planeX + 265, planeY - 210], [planeX + 240, planeY - 40]], b.armorHighlight, 4);
    poly(c, [[planeX - 210, planeY + 24], [planeX - 305, 1118], [planeX - 285, 1126], [planeX - 185, planeY + 26]], '#475569', 3.5);

    // Grounded tarmac crowd surging toward the lowered transport ramp
    for (let i = 0; i < 12; i++) {
      const surge = ((u * 0.4 + i * 0.08) % 1) * 85;
      civilian(
        s,
        130 + i * 36 + surge,
        1130 + (i % 3) * 28,
        0.92,
        i * 0.85,
        i % 3 === 0 ? 'suit' : i % 3 === 1 ? 'pack' : 'coat',
        false,
        i,
      );
    }
  },
  STOCK_MARKET_CRASH_BOARD(s) {
    const { c, t, u } = s;
    // Stark financial trading exchange dark floor & crimson ticker display (clear of y=0.15 & y=0.67 safe zones)
    const bgG = c.createLinearGradient(0, 0, 0, SCENE_H);
    bgG.addColorStop(0, '#070910');
    bgG.addColorStop(0.55, '#120810');
    bgG.addColorStop(1, '#05060a');
    c.fillStyle = bgG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Pulsing circuit-breaker alert glow around frame as crash deepens
    const alertIntensity = clamp01((u - 0.35) * 1.6) * (0.45 + 0.55 * Math.sin(t * 7.5));
    if (alertIntensity > 0.05) {
      glowAt(c, CX, 760, 560, '#ef4444', 0.18 * alertIntensity);
    }
    // Master trading exchange display frame strictly in y = 390..1130
    rrect(c, 58, 390, SCENE_W - 116, 740, 14, '#0c1018', 5);
    c.strokeStyle = `rgba(239, 68, 68, ${(0.38 + 0.48 * alertIntensity).toFixed(2)})`;
    c.lineWidth = 3 + alertIntensity * 2.5;
    c.strokeRect(72, 404, SCENE_W - 144, 712);
    // Subtle rolling telemetry scanline sweep
    const scanY = 408 + ((t * 140) % 700);
    c.fillStyle = 'rgba(248, 113, 113, 0.07)';
    c.fillRect(74, scanY, SCENE_W - 148, 18);

    // Financial grid lines
    c.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    c.lineWidth = 1.5;
    for (let gy = 480; gy <= 1040; gy += 80) {
      c.beginPath();
      c.moveTo(92, gy);
      c.lineTo(SCENE_W - 92, gy);
      c.stroke();
    }
    for (let gx = 150; gx <= 930; gx += 110) {
      c.beginPath();
      c.moveTo(gx, 430);
      c.lineTo(gx, 1080);
      c.stroke();
    }

    // Animated collapsing red candlesticks & crashing market trend curve
    const bars = 12;
    const activeBars = Math.max(2, Math.floor(ease(clamp01(u * 1.15)) * bars));
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < bars; i++) {
      const bx = 128 + i * 74;
      const stepDrop = i < 3 ? 520 + i * 28 : 580 + (i - 2) * 44;
      const cy = Math.min(1040, stepDrop);
      pts.push([bx + 18, cy]);
      if (i < activeBars) {
        const isGreen = i === 1;
        const barCol = isGreen ? '#22c55e' : '#ef4444';
        const hBar = isGreen ? 36 : 48 + (i % 3) * 28;
        c.strokeStyle = barCol;
        c.lineWidth = 3.5;
        c.beginPath();
        c.moveTo(bx + 18, cy - hBar - 18);
        c.lineTo(bx + 18, cy + 24);
        c.stroke();
        rrect(c, bx, cy - hBar, 36, hBar, 3, barCol, 2.5);
      }
    }

    // Jagged glowing crimson crash index line + plunging down-arrow tip
    if (activeBars >= 2) {
      c.strokeStyle = '#fca5a5';
      c.lineWidth = 7;
      c.beginPath();
      for (let i = 0; i < activeBars; i++) {
        const [px, py] = pts[i];
        if (i === 0) c.moveTo(px, py - 24);
        else c.lineTo(px, py - 10);
      }
      c.stroke();
      const [lx, ly] = pts[activeBars - 1];
      glowAt(c, lx, ly - 10, 68, '#ef4444', 0.72);
      poly(c, [[lx - 22, ly - 24], [lx + 24, ly - 8], [lx - 6, ly + 22]], '#ef4444', 3);
    }

    // Flashing red circuit-breaker alert bars along top inside board frame (y = 420..465)
    if (Math.sin(t * 9) > -0.2) {
      rrect(c, 110, 418, 360, 42, 6, '#7f1d1d', 3);
      c.fillStyle = '#fecaca';
      c.font = '700 24px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillText('CIRCUIT BREAKER · LIMIT DOWN', 290, 447);
      c.textAlign = 'left';
    }
  },
  PEACE_SUMMIT_SIGNING(s) {
    const { c, t, u, b, r } = s;
    // Formal sunlit diplomatic summit rotunda (clear of y=0.15 & y=0.67 safe zones)
    const hallG = c.createLinearGradient(0, 260, 0, 1480);
    hallG.addColorStop(0, '#1e293b');
    hallG.addColorStop(0.55, '#151c28');
    hallG.addColorStop(1, '#090d14');
    c.fillStyle = hallG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Tall sunlit arched diplomatic windows behind summit table
    for (const wx of [220, CX, 860]) {
      rrect(c, wx - 115, 360, 230, 540, 110, '#2c425e', 4);
      const sunG = c.createLinearGradient(wx, 360, wx, 920);
      sunG.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
      sunG.addColorStop(1, 'rgba(254, 215, 170, 0.08)');
      c.fillStyle = sunG;
      c.fillRect(wx - 102, 375, 204, 515);
    }

    glowAt(c, CX, 920, 560, '#fde68a', 0.34);

    // Both national flags standing proudly flanking the summit desk
    drawMountedFlag(c, b, 132, 1165, 72, t, { mount: 'pole', staffHeight: 430, side: 'blue' });
    drawMountedFlag(c, r, 948, 1165, 72, t, { mount: 'pole', staffHeight: 430, flip: true, side: 'red' });

    // Both summit leaders seated/leaning toward center treaty table
    officer(s, b, 285, 1085, 1.36, 0.25, false, {
      lean: 0.14,
      rimColor: '#fde68a',
      pose: 'diplomat',
      hideArm: true,
    });
    officer(s, r, 795, 1085, 1.36, 0.25, true, {
      lean: 0.14,
      rimColor: '#fde68a',
      pose: 'diplomat',
      hideArm: true,
    });

    // Polished oak treaty desk (y = 1045..1195)
    rrect(c, 155, 1045, 770, 145, 10, '#5c3a21', 4.5);
    c.fillStyle = 'rgba(255, 224, 178, 0.22)';
    c.fillRect(168, 1052, 744, 14);

    // Central cream treaty parchment + red wax seal descending cleanly onto signature line
    posterDoc(c, CX - 135, 965, 270, 165);
    const sealDrop = ease(clamp01((u - 0.35) / 0.35));
    if (sealDrop > 0.05) {
      const sy = lerp(905, 1082, sealDrop);
      c.beginPath();
      c.arc(CX, sy, 22, 0, Math.PI * 2);
      fs(c, '#b91c1c', 3);
      glowAt(c, CX, sy, 48, '#fde047', 0.45 * sealDrop);
    }
  },
  THREE_WAY_STANDOFF_SPLIT(s) {
    const { c, t, u } = s;
    const bandH = 640;
    const panels = [
      { y0: 0, label: 'TOKYO', status: 'ALERT LEVEL 4', skyTop: '#161b33', skyBot: '#3a2d4c', accent: '#f5c542', seed: 1.1, dir: 1 },
      { y0: bandH, label: 'PYONGYANG', status: 'LAUNCH READY', skyTop: '#0d1321', skyBot: '#291722', accent: '#ef4444', seed: 2.7, dir: -1 },
      { y0: bandH * 2, label: 'SEOUL', status: 'DEFCON HEIGHTENED', skyTop: '#0b1829', skyBot: '#1d3557', accent: '#38bdf8', seed: 4.3, dir: 1 },
    ];

    for (let i = 0; i < panels.length; i++) {
      const p = panels[i];
      c.save();
      c.beginPath();
      c.rect(0, p.y0, SCENE_W, bandH);
      c.clip();

      // Sky gradient
      const sg = c.createLinearGradient(0, p.y0, 0, p.y0 + bandH);
      sg.addColorStop(0, p.skyTop);
      sg.addColorStop(1, p.skyBot);
      c.fillStyle = sg;
      c.fillRect(0, p.y0, SCENE_W, bandH);

      // Subtle tactical grid lines
      c.strokeStyle = 'rgba(255,255,255,0.05)';
      c.lineWidth = 1;
      for (let gx = 0; gx < SCENE_W; gx += 90) {
        c.beginPath();
        c.moveTo(gx, p.y0);
        c.lineTo(gx, p.y0 + bandH);
        c.stroke();
      }

      // Sweeping searchlights
      for (let k = 0; k < 2; k++) {
        const sx = 240 + k * 540;
        const ang = Math.sin(t * (1.2 + k * 0.4) + p.seed) * 0.42 * p.dir;
        c.save();
        c.translate(sx, p.y0 + bandH - 48);
        c.rotate(ang);
        const bg = c.createLinearGradient(0, 0, 0, -560);
        bg.addColorStop(0, withAlpha(p.accent, 0.28));
        bg.addColorStop(1, withAlpha(p.accent, 0));
        c.fillStyle = bg;
        c.beginPath();
        c.moveTo(-16, 0);
        c.lineTo(-140, -560);
        c.lineTo(140, -560);
        c.lineTo(16, 0);
        c.closePath();
        c.fill();
        c.restore();
      }

      // Parallax city/mountain skyline silhouette per capital
      const baseY = p.y0 + bandH - 96;
      c.fillStyle = '#090c12';
      c.beginPath();
      c.moveTo(0, p.y0 + bandH);
      if (i === 1) {
        // Pyongyang ridge + concrete command towers
        for (let bx = 0; bx <= SCENE_W; bx += 60) {
          const ridge = 55 + Math.sin(bx * 0.012 + p.seed) * 38 + Math.cos(bx * 0.025) * 18;
          c.lineTo(bx, baseY - ridge);
        }
      } else {
        // Tokyo / Seoul urban towers
        for (let bx = 0; bx < SCENE_W; bx += 48) {
          const bh = 42 + ((Math.sin(bx * 1.7 + p.seed * 10) * 0.5 + 0.5) * 145);
          c.lineTo(bx, baseY - bh);
          c.lineTo(bx + 44, baseY - bh);
          c.lineTo(bx + 44, baseY - 12);
        }
      }
      c.lineTo(SCENE_W, p.y0 + bandH);
      c.closePath();
      c.fill();

      // Ground strip & moving alert marker (jet in Tokyo, launch plume in Pyongyang, armor dots in Seoul)
      c.fillStyle = '#0f141e';
      c.fillRect(0, baseY + 12, SCENE_W, 88);
      if (i === 0) {
        const jx = -120 + ((u * 1360) % 1360);
        const jy = p.y0 + 215 + Math.sin(t * 2.1) * 8;
        c.fillStyle = withAlpha(p.accent, 0.9);
        c.fillRect(jx - 32, jy - 2, 26, 4);
        poly(c, [[jx, jy], [jx - 18, jy - 8], [jx - 18, jy + 8]], '#e2e8f0', 0);
      } else if (i === 1) {
        const glowR = 54 + Math.sin(t * 5.2) * 14;
        glowAt(c, SCENE_W * 0.5, baseY - 18, glowR * 2.2, '#ef4444', 0.58);
        c.fillStyle = '#fee2e2';
        c.fillRect(SCENE_W * 0.5 - 6, baseY - 82 - u * 44, 12, 68 + u * 44);
      } else {
        for (let tx = 0; tx < 3; tx++) {
          const cx = ((t * 95 + tx * 310) % (SCENE_W + 160)) - 80;
          rrect(c, cx, baseY - 14, 72, 22, 5, '#334155', 2);
          c.fillStyle = '#38bdf8';
          c.fillRect(cx + 62, baseY - 10, 8, 5);
        }
      }

      // Crisp city badge top-left inside each third
      const badgeX = 48;
      const badgeY = p.y0 + 44;
      rrect(c, badgeX, badgeY, 390, 68, 8, 'rgba(9,12,18,0.84)', 2.5);
      c.fillStyle = p.accent;
      c.fillRect(badgeX, badgeY, 10, 68);
      c.font = 'bold 28px "Inter", "Segoe UI", sans-serif';
      c.fillStyle = '#f8fafc';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(p.label, badgeX + 26, badgeY + 26);
      c.font = '600 18px "JetBrains Mono", monospace';
      c.fillStyle = p.accent;
      c.fillText(p.status, badgeX + 26, badgeY + 51);

      c.restore();
    }

    // Soft vertical edge vignette + crisp horizontal standoff divider bars between thirds
    for (const dy of [bandH, bandH * 2]) {
      const vgTop = c.createLinearGradient(0, dy - 38, 0, dy);
      vgTop.addColorStop(0, 'rgba(9,12,18,0)');
      vgTop.addColorStop(1, 'rgba(9,12,18,0.68)');
      c.fillStyle = vgTop;
      c.fillRect(0, dy - 38, SCENE_W, 38);
      const vgBot = c.createLinearGradient(0, dy, 0, dy + 38);
      vgBot.addColorStop(0, 'rgba(9,12,18,0.68)');
      vgBot.addColorStop(1, 'rgba(9,12,18,0)');
      c.fillStyle = vgBot;
      c.fillRect(0, dy, SCENE_W, 38);
      c.fillStyle = '#090c12';
      c.fillRect(0, dy - 7, SCENE_W, 14);
      c.fillStyle = '#f5c542';
      c.fillRect(0, dy - 2, SCENE_W, 4);
    }
  },
  CITY_NIGHT_CURFEW_SEARCHLIGHTS(s) {
    const { c, t, u, b, r, era } = s;
    // Patlabor 2 / Schindler's List moody occupied night avenue
    const skyG = c.createLinearGradient(0, 0, 0, 1150);
    skyG.addColorStop(0, '#04070e');
    skyG.addColorStop(0.6, '#0b1220');
    skyG.addColorStop(1, '#151e2e');
    c.fillStyle = skyG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Dark shuttered apartment canyon flanking the wet avenue (y = 390..1110)
    skyline(s, 1110, 0.03, '#101722');
    for (const [bx, bw, bh] of [[24, 215, 650], [840, 220, 680]] as const) {
      rrect(c, bx, 1110 - bh, bw, bh, 4, '#111824', 4);
      for (let wy = 1110 - bh + 44; wy < 1040; wy += 68) {
        for (let wx = bx + 26; wx < bx + bw - 36; wx += 52) {
          const isSlit = wx === bx + 78 && wy > 640 && wy < 760;
          c.fillStyle = isSlit ? 'rgba(253, 224, 138, 0.48)' : '#070a10';
          c.fillRect(wx, wy, isSlit ? 10 : 32, 42);
        }
      }
    }

    // Rain-slicked wet avenue asphalt (y = 1110..SCENE_H) with shimmering vertical light reflections
    const roadG = c.createLinearGradient(0, 1110, 0, SCENE_H);
    roadG.addColorStop(0, '#131b28');
    roadG.addColorStop(0.5, '#0b1019');
    roadG.addColorStop(1, '#05070c');
    c.fillStyle = roadG;
    c.fillRect(0, 1110, SCENE_W, SCENE_H - 1110);

    // Sweeping armored patrol searchlights cutting through rain mist
    const sweep1 = -0.38 + Math.sin(t * 0.72) * 0.34;
    const sweep2 = 0.25 + Math.cos(t * 0.61 + 1.2) * 0.32;
    for (const [ox, oy, ang, tint] of [
      [795, 1082, sweep1, 'rgba(254, 243, 199, 0.26)'],
      [255, 1140, sweep2, 'rgba(186, 230, 253, 0.18)'],
    ] as const) {
      c.save();
      c.translate(ox, oy);
      c.rotate(ang);
      const cone = c.createLinearGradient(0, 0, -680, -420);
      cone.addColorStop(0, tint);
      cone.addColorStop(1, 'rgba(255, 255, 255, 0)');
      c.fillStyle = cone;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-760, -560);
      c.lineTo(-760, -240);
      c.closePath();
      c.fill();
      c.restore();
    }

    // Wet street searchlight sheen reflections & animated rain splash ripples (y = 1125..1235)
    for (let i = 0; i < 6; i++) {
      const rx = 210 + i * 135 + Math.sin(t * 0.9 + i) * 35;
      c.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.14)' : 'rgba(148, 163, 184, 0.10)';
      c.beginPath();
      c.ellipse(rx, 1175 + (i % 2) * 26, 56, 7, 0, 0, Math.PI * 2);
      c.fill();
    }
    for (let rp = 0; rp < 8; rp++) {
      const rpU = (t * 1.9 + rp * 0.37) % 1;
      const rpx = 140 + ((rp * 137) % 800);
      const rpy = 1135 + ((rp * 53) % 110);
      c.strokeStyle = `rgba(186, 230, 253, ${(0.28 * (1 - rpU)).toFixed(3)})`;
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(rpx, rpy, 6 + rpU * 24, 2 + rpU * 6, 0, 0, Math.PI * 2);
      c.stroke();
    }
    // Crisp slanted night rain streaks catching the patrol searchlights
    c.strokeStyle = 'rgba(203, 213, 225, 0.22)';
    c.lineWidth = 1.5;
    for (let rn = 0; rn < 34; rn++) {
      const rnx = ((rn * 179 + t * 140) % (SCENE_W + 120)) - 60;
      const rny = ((rn * 251 + t * 760) % 1260);
      c.beginPath();
      c.moveTo(rnx, rny);
      c.lineTo(rnx - 14, rny + 42);
      c.stroke();
    }
    drawAmbientMotes(c, t, 20, '226,232,240', 480, 1190, 22, -4, 0.2);

    // Defender-side quiet night patrol (zero gunfire, zero cross-faction clash!)
    const curfewComb = resolveAttackerDefender(b, r, s.attackerSide ?? 'B', s.coalitionA, s.coalitionB);
    const defCurfew = curfewComb.defenderTheme;
    const patrolX = lerp(835, 675, clamp01(u * 0.65));
    if (era === 'MODERN') {
      ifv(s, defCurfew, patrolX, 1112, 0.90, true, false);
    } else {
      tank(s, defCurfew, patrolX, 1112, 0.86, true, -0.02, false);
    }
    glowAt(c, patrolX - 88, 1086, 54, '#fef3c7', 0.78);

    // Concrete checkpoint booth (2.8x sentry height), closed red gate bar & SAME-faction non-firing sentry
    rrect(c, 98, 1002, 92, 168, 4, '#1b2230', 3.5);
    c.fillStyle = 'rgba(239, 68, 68, 0.65)';
    c.fillRect(114, 1024, 60, 22);
    c.strokeStyle = '#dc2626';
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(190, 1125);
    c.lineTo(395, 1125);
    c.stroke();
    // Quiet non-firing patrol guard silhouette (matches checkpoint defender coalition, Global Scale Lock)
    const sentryK = Math.min(
      lockedSoldierScale(era === 'MODERN' ? 'ifv' : 'tank', era === 'MODERN' ? 0.90 : 0.86),
      lockedSoldierScale('door', 168),
    );
    soldier(s, defCurfew, 245, 1168, sentryK, 0.0, 'rifle', false, { stance: 'idle', noFire: true });

    // Fine diagonal night rain streaks across frame
    c.strokeStyle = 'rgba(203, 213, 225, 0.24)';
    c.lineWidth = 1.6;
    for (let ri = 0; ri < 34; ri++) {
      const rx = ((ri * 173 + t * 240) % (SCENE_W + 140)) - 70;
      const ry = 320 + ((ri * 197 + t * 720) % 940);
      c.beginPath();
      c.moveTo(rx, ry);
      c.lineTo(rx - 14, ry + 42);
      c.stroke();
    }
  },
  FATHER_DAUGHTER_BUNKER_RADIO(s) {
    const { c, t, u } = s;
    // Grave of the Fireflies concrete basement shelter in intimate tungsten amber shadow
    const bgG = c.createLinearGradient(0, 0, 0, SCENE_H);
    bgG.addColorStop(0, '#070608');
    bgG.addColorStop(0.5, '#120e0b');
    bgG.addColorStop(1, '#060506');
    c.fillStyle = bgG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Concrete bunker back wall, masonry seams & heavy overhead timber beam (y = 330..1230)
    rrect(c, 58, 330, SCENE_W - 116, 895, 6, '#1c1816', 4.5);
    rrect(c, 42, 330, SCENE_W - 84, 38, 4, '#2d2218', 4);
    for (const bx of [110, 915]) {
      rrect(c, bx, 368, 55, 855, 3, '#251c15', 3.5);
    }

    // Swaying overhead warm amber battery bulb casting dramatic cone of light
    const rumble = Math.sin(t * 1.45) > 0.78 ? Math.sin(t * 6.5) * 1.6 : 0;
    const bulbAng = Math.sin(t * 1.35) * 0.06 + rumble * 0.008;
    c.save();
    c.translate(CX, 368);
    c.rotate(bulbAng);
    c.strokeStyle = '#09090b';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 125);
    c.stroke();

    const coneG = c.createLinearGradient(0, 130, 0, 860);
    coneG.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
    coneG.addColorStop(0.55, 'rgba(245, 158, 11, 0.12)');
    coneG.addColorStop(1, 'rgba(245, 158, 11, 0)');
    c.fillStyle = coneG;
    c.beginPath();
    c.moveTo(-18, 130);
    c.lineTo(18, 130);
    c.lineTo(340, 840);
    c.lineTo(-340, 840);
    c.closePath();
    c.fill();

    glowAt(c, 0, 142, 165 + Math.sin(t * 11) * 10, '#f59e0b', 0.65);
    c.fillStyle = '#fef08a';
    c.beginPath();
    c.arc(0, 140, 13, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Concrete floor slab & folded wool shelter blanket (y = 1140..1235)
    c.fillStyle = '#121010';
    c.fillRect(58, 1140, SCENE_W - 116, 85);
    poly(c, [[230, 1185], [560, 1152], [600, 1212], [210, 1218]], '#3f2e26', 3.5);

    // Parent & child silhouettes huddled warmly beside the shortwave radio
    // Parent silhouette (hunched gently over child with protective arm)
    contactShadow(c, 395, 1205, 135, 18, 0.55);
    poly(
      c,
      [[278, 1192], [295, 1018], [348, 976], [420, 1002], [442, 1192]],
      '#1e2430',
      4,
    );
    c.beginPath();
    c.arc(368, 944, 34, 0, Math.PI * 2);
    fs(c, '#292524', 3.5);
    // Warm amber rim light along parent shoulder & face edge facing bulb
    c.strokeStyle = 'rgba(253, 224, 138, 0.68)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(368, 944, 33, -0.8, 0.75);
    c.stroke();

    // Child silhouette leaning warmly beside parent toward radio
    poly(
      c,
      [[422, 1194], [435, 1072], [472, 1048], [516, 1074], [525, 1194]],
      '#362a26',
      3.8,
    );
    c.beginPath();
    c.arc(478, 1022, 25, 0, Math.PI * 2);
    fs(c, '#2d2420', 3);

    // Wooden crate + glowing analog shortwave radio receiver (right-center, y = 1045..1195)
    rrect(c, 610, 1110, 195, 86, 4, '#452f1d', 3.8);
    rrect(c, 632, 1015, 152, 95, 8, '#2b2725', 4);
    // Whip antenna
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(762, 1015);
    c.lineTo(762, 865);
    c.stroke();

    // Glowing amber analog frequency dial & needle
    rrect(c, 650, 1034, 116, 36, 4, '#78350f', 2.5);
    c.fillStyle = '#fbbf24';
    c.fillRect(656, 1040, 104, 24);
    const dialX = 670 + (0.5 + 0.5 * Math.sin(t * 1.1 + u * 2)) * 78;
    c.strokeStyle = '#dc2626';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(dialX, 1040);
    c.lineTo(dialX, 1064);
    c.stroke();
    glowAt(c, 708, 1052, 72, '#f59e0b', 0.45);

    // Gentle speaker grille & pulsing radio wave arcs
    for (let gy = 1080; gy <= 1096; gy += 6) {
      c.fillStyle = '#18181b';
      c.fillRect(654, gy, 74, 3);
    }
    for (let wi = 0; wi < 3; wi++) {
      const wp = (t * 0.9 + wi * 0.33) % 1;
      ring(c, 762, 865, 16 + wp * 68, '#fbbf24', (1 - wp) * 0.5, 2.2);
    }

    // Falling concrete ceiling dust motes trembling in the amber beam
    for (let di = 0; di < 22; di++) {
      const dx = 220 + ((di * 167 + Math.sin(t * 1.6 + di) * 32 + rumble * 4) % 640);
      const dy = 395 + ((di * 119 + t * (28 + (di % 4) * 9)) % 720);
      c.fillStyle = `rgba(253, 230, 138, ${0.22 + (di % 3) * 0.1})`;
      c.beginPath();
      c.arc(dx, dy, 1.8 + (di % 2), 0, Math.PI * 2);
      c.fill();
    }
  },
  MEDIC_RAIN_STRETCHER_CARRY(s) {
    const { c, t, u, b } = s;
    // Hacksaw Ridge / Saving Private Ryan rain-swept dusk ridge lit by falling crimson parachute flare
    backdrop(s, 0.56);
    clouds(s, 330, 5, 0.24);

    // Falling crimson parachute signal flare in upper-right sky bathing the scene in red rim-lighting
    const flareY = lerp(420, 670, clamp01(u * 0.85));
    const flareX = 765 + Math.sin(t * 1.4) * 14;
    c.strokeStyle = '#94a3b8';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(flareX - 24, flareY - 46);
    c.lineTo(flareX, flareY);
    c.lineTo(flareX + 24, flareY - 46);
    c.stroke();
    poly(c, [[flareX - 28, flareY - 46], [flareX, flareY - 66], [flareX + 28, flareY - 46]], '#cbd5e1', 2.4);
    glowAt(c, flareX, flareY, 295 + Math.sin(t * 14) * 14, '#ef4444', 0.62);
    glowAt(c, flareX, flareY, 76, '#fef08a', 0.92);
    for (let si = 0; si < 6; si++) {
      const sy = flareY - 12 - si * 28;
      c.fillStyle = `rgba(239, 68, 68, ${0.24 - si * 0.035})`;
      c.beginPath();
      c.arc(flareX + Math.sin(t * 2 + si) * 12, sy, 14 + si * 7, 0, Math.PI * 2);
      c.fill();
    }

    // Muddy shell-scarred dusk ridge terrain (y = 1020..SCENE_H)
    mountains(s, 1020, '#2a2832', 210, 3.6, false);
    ground(s, 1025, -0.06);

    // Smoking disabled tank wreck on left ridge with contact shadow & cel ember glow
    drawContactShadow(c, 205, 1094, 112, 16, 0.48);
    c.save();
    c.translate(205, 1072);
    c.rotate(-0.09);
    c.translate(-205, -1072);
    tank(s, b, 205, 1072, 0.74, false, 0.16, false);
    c.restore();
    glowAt(c, 222, 1036, 62, '#ea580c', 0.45 + 0.1 * Math.sin(t * 5));
    for (let sm = 0; sm < 8; sm++) {
      const sp = (t * 0.44 + sm * 0.125) % 1;
      c.fillStyle = `rgba(24, 26, 34, ${0.58 * (1 - sp)})`;
      c.beginPath();
      c.arc(212 + Math.sin(t * 1.5 + sm) * 20 + sp * 48, 1020 - sp * 340, 28 + sp * 52, 0, Math.PI * 2);
      c.fill();
    }

    // Two articulated medics carrying a stretcher with crimson flare rim-lighting across the ridge
    const carryX = lerp(415, 650, u);
    const carryY = 1142;
    const stepBob = Math.abs(Math.sin(t * 5.2)) * 3.2;
    const stY = carryY - 38 - stepBob;

    drawContactShadow(c, carryX, carryY + 18, 138, 15, 0.5);
    for (const [mx, ph] of [[carryX - 112, 0], [carryX + 112, Math.PI]] as const) {
      drawContactShadow(c, mx, carryY + 16, 28, 7, 0.45);
      soldier(s, b, mx, carryY + 12, 0.98, ph, 'none', false, { moving: true });
      // Red flare rim highlight across medic helmet & shoulder
      c.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(mx + 2, carryY - 78, 15, -Math.PI * 0.75, 0.1);
      c.stroke();
      // Medic helmet white badge & red cross
      rrect(c, mx - 8, carryY - 82, 16, 12, 2, '#f8fafc', 1.6);
      c.fillStyle = '#dc2626';
      c.fillRect(mx - 2, carryY - 80, 4, 8);
      c.fillRect(mx - 4, carryY - 78, 8, 4);
      drawArticulatedLimb25D(c, mx + 4, carryY - 62, mx + 2, carryY - 46, mx, stY + 2, 5.2, '#475569', INK);
    }

    // Cel-shaded field stretcher suspended between medics + wounded soldier with red flare rim-light
    c.strokeStyle = '#334155';
    c.lineWidth = 6.5;
    c.beginPath();
    c.moveTo(carryX - 120, stY);
    c.lineTo(carryX + 120, stY);
    c.stroke();
    drawCelShadedShape(
      c,
      [[carryX - 92, stY - 8], [carryX + 92, stY - 8], [carryX + 92, stY + 10], [carryX - 92, stY + 10]],
      '#57534e',
      { lineWidth: 3, highlightColor: 'rgba(248, 113, 113, 0.65)' },
    );
    drawCelShadedShape(
      c,
      [[carryX - 54, stY - 26], [carryX + 58, stY - 22], [carryX + 76, stY - 8], [carryX - 80, stY - 8]],
      '#64748b',
      { lineWidth: 3, highlightColor: 'rgba(248, 113, 113, 0.78)' },
    );
    c.beginPath();
    c.arc(carryX - 66, stY - 22, 11, 0, Math.PI * 2);
    fs(c, '#d6b494', 2.4);

    // Abundant diagonal wind-driven rain streaks across sky & terrain
    c.strokeStyle = 'rgba(226, 232, 240, 0.36)';
    c.lineWidth = 1.9;
    for (let ri = 0; ri < 64; ri++) {
      const rx = ((ri * 137 + t * 310) % (SCENE_W + 180)) - 90;
      const ry = 280 + ((ri * 193 + t * 920) % 1020);
      c.beginPath();
      c.moveTo(rx, ry);
      c.lineTo(rx - 22, ry + 56);
      c.stroke();
    }

    // Foreground sandbag ridge silhouette passing the lens
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'sandbag');
  },
  MEMORIAL_BOOTS_HELMET_FIELD(s) {
    const { c, t, b, era } = s;
    // Band of Brothers / All Quiet quiet golden dawn mist over empty scarred field
    const skyG = c.createLinearGradient(0, 0, 0, 1080);
    skyG.addColorStop(0, '#1e293b');
    skyG.addColorStop(0.45, '#645460');
    skyG.addColorStop(0.8, '#d98a5f');
    skyG.addColorStop(1, '#fbd38d');
    c.fillStyle = skyG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Soft glowing golden dawn sun disc + crepuscular rays fanning upward
    glowAt(c, CX, 1020, 620, '#fde68a', 0.48);
    c.fillStyle = '#fef3c7';
    c.beginPath();
    c.arc(CX, 1025, 92, 0, Math.PI * 2);
    c.fill();
    for (let i = -2; i <= 2; i++) {
      const rx = CX + i * 195;
      const rayG = c.createLinearGradient(CX, 1025, rx, 260);
      rayG.addColorStop(0, 'rgba(254, 243, 199, 0.2)');
      rayG.addColorStop(1, 'rgba(254, 243, 199, 0)');
      c.fillStyle = rayG;
      poly(c, [[CX - 36, 1025], [CX + 36, 1025], [rx + 120, 260], [rx - 90, 260]], 'rgba(0,0,0,0)', 0);
      c.fill();
    }

    // Quiet scarred dawn hills & muddy ash field (y = 1015..SCENE_H)
    mountains(s, 1015, '#3b3338', 135, 2.8, false);
    ground(s, 1025, -0.08);

    // Slow drifting ground mist ribbons across the battlefield
    for (let mi = 0; mi < 5; mi++) {
      const mx = ((mi * 290 + t * 24) % (SCENE_W + 320)) - 160;
      c.fillStyle = 'rgba(254, 243, 199, 0.14)';
      c.beginPath();
      c.ellipse(mx, 1065 + (mi % 2) * 44, 185, 22, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Three soldier's-cross memorial markers (inverted rifle, combat boots, helmet, swaying dog tags)
    const markers: Array<[number, number, number]> = [
      [270, 1140, 0.84],
      [CX, 1180, 1.18],
      [815, 1132, 0.8],
    ];
    for (let i = 0; i < markers.length; i++) {
      const [mx, my, mk] = markers[i];
      c.save();
      c.translate(mx, my);
      c.scale(mk, mk);

      contactShadow(c, 0, 8, 52, 11, 0.48);

      // Pair of muddy combat boots standing beside the bayonet-planted rifle
      for (const bx of [-28, 8]) {
        rrect(c, bx, -24, 18, 28, 3, '#29221d', 2.8);
        rrect(c, bx - 3, -6, 26, 12, 4, '#1c1917', 2.8);
      }

      // Inverted vertical rifle silhouette planted in soil
      rrect(c, -5, -138, 10, 140, 2, '#27272a', 3);
      rrect(c, -11, -138, 22, 24, 3, '#452b1a', 2.6);

      // Gently swaying dog-tag chain near trigger guard
      const sway = Math.sin(t * 2.1 + i * 1.4) * 5;
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(4, -76);
      c.lineTo(14 + sway, -54);
      c.stroke();
      c.fillStyle = '#e2e8f0';
      c.fillRect(10 + sway, -54, 7, 10);

      // Era-authentic helmet perched solemnly atop rifle butt with golden dawn rim highlight
      if (era === 'WWI') {
        poly(c, [[-34, -134], [34, -134], [24, -156], [-24, -156]], b.armor, 3.2);
      } else {
        c.beginPath();
        c.arc(0, -138, 26, Math.PI, 0);
        c.closePath();
        fs(c, b.armor, 3.2);
      }
      c.strokeStyle = 'rgba(254, 243, 199, 0.78)';
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(0, -138, 24, Math.PI * 1.12, Math.PI * 1.88);
      c.stroke();
      c.restore();
    }

    // Soft floating ash particles drifting slowly upward in sunrise light
    for (let ai = 0; ai < 26; ai++) {
      const ax = (ai * 151 + Math.sin(t * 0.9 + ai) * 28) % SCENE_W;
      const ay = 1220 - ((ai * 97 + t * (26 + (ai % 4) * 7)) % 760);
      c.fillStyle = 'rgba(255, 247, 237, 0.42)';
      c.beginPath();
      c.arc(ax, ay, 1.8 + (ai % 2) * 1.1, 0, Math.PI * 2);
      c.fill();
    }
  },
  SURRENDER_WHITE_FLAG_RUINS(s) {
    const { c, t, u, b, r } = s;
    // Stalingrad / Dunkirk shattered grey ruined city square in cold ash smoke
    const bgG = c.createLinearGradient(0, 0, 0, 1120);
    bgG.addColorStop(0, '#181e27');
    bgG.addColorStop(0.55, '#2b323d');
    bgG.addColorStop(1, '#47505e');
    c.fillStyle = bgG;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    clouds(s, 360, 5, 0.24);
    skyline(s, 1085, 0.01, '#262d38');

    // Jagged bombed concrete archway & fallen masonry beams across ruins
    poly(c, [[0, 620], [185, 680], [235, 1085], [0, 1085]], '#2e3540', 4.5);
    poly(c, [[SCENE_W, 590], [885, 675], [840, 1085], [SCENE_W, 1085]], '#29303b', 4.5);
    ground(s, 1085, -0.08);

    // Cold pale smoke drifting slowly across bombed rubble
    for (let si = 0; si < 7; si++) {
      const sx = ((si * 210 + t * 32) % (SCENE_W + 240)) - 120;
      c.fillStyle = 'rgba(203, 213, 225, 0.16)';
      c.beginPath();
      c.arc(sx, 1075 + (si % 2) * 32, 68 + (si % 3) * 26, 0, Math.PI * 2);
      c.fill();
    }

    // Opposing enemy tanks halted on right rubble flank, barrels lowered silently (+0.18 rad)
    tank(s, r, 845, 1112, 0.92, true, 0.16, true);
    tank(s, r, 995, 1082, 0.62, true, 0.14, false);

    // Exhausted defenders emerging slowly from left rubble carrying a crisp white truce flag (scaled to tanks)
    const marchX = lerp(225, 425, ease(u));
    const surrK = lockedSoldierScale('tank', 0.92);
    soldier(s, b, marchX - 66, 1152, surrK * 0.96, 0.4, 'none', false, { moving: true });
    soldier(s, b, marchX - 28, 1164, surrK, 1.3, 'none', false, { moving: true });
    soldier(s, b, marchX + 16, 1156, surrK * 1.04, 2.2, 'none', false, { moving: true });

    // Tall staff held aloft with crisp fluttering white surrender truce cloth
    const poleX = marchX + 34;
    const poleTop = 945;
    c.strokeStyle = INK;
    c.lineWidth = 6.5;
    c.beginPath();
    c.moveTo(poleX, 1142);
    c.lineTo(poleX, poleTop);
    c.stroke();
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 3;
    c.stroke();

    const wave1 = Math.sin(t * 2.8) * 10;
    const wave2 = Math.cos(t * 3.4) * 12;
    poly(
      c,
      [
        [poleX, poleTop + 4],
        [poleX - 62, poleTop + 14 + wave1],
        [poleX - 118, poleTop + 8 + wave2],
        [poleX - 114, poleTop + 76 + wave2],
        [poleX - 58, poleTop + 82 + wave1],
        [poleX, poleTop + 72],
      ],
      '#f8fafc',
      3.5,
    );
  },
  CITY_CAPTURE_FLAG_RAISE(s) {
    const { c, t, u, b, era } = s;
    backdrop(s, 0.56);
    clouds(s, 335, 5, 0.22);

    // Ruined smoking city blocks across skyline with glowing ember windows
    skyline(s, 1085, 0.34, '#1f2632');
    for (const [rx, rw, ry] of [[30, 175, 560], [220, 145, 650], [725, 155, 620], [895, 165, 535]] as const) {
      drawCelShadedShape(
        c,
        [[rx, ry + 35], [rx + rw * 0.35, ry], [rx + rw * 0.72, ry + 48], [rx + rw, ry + 15], [rx + rw, 1085], [rx, 1085]],
        '#2b3342',
        { lineWidth: 4 },
      );
      for (let wy = ry + 75; wy < 1010; wy += 95) {
        const lit = (wy + rx) % 3 === 0;
        rrect(c, rx + 24, wy, rw - 48, 44, 2, lit ? '#7c2d12' : '#0b1018', 2.4);
        if (lit) glowAt(c, rx + rw * 0.5, wy + 22, 42, '#f97316', 0.28);
      }
      for (let sm = 0; sm < 5; sm++) {
        const sp = (t * 0.36 + sm * 0.2 + rx * 0.002) % 1;
        c.fillStyle = `rgba(30, 35, 45, ${0.46 * (1 - sp)})`;
        c.beginPath();
        c.arc(rx + rw * 0.5 + Math.sin(t + sm) * 18 + sp * 42, ry - sp * 250, 26 + sp * 44, 0, Math.PI * 2);
        c.fill();
      }
    }

    ground(s, 1085, -0.05);
    roadBand(s, 1175, 225);

    // Central cel-shaded masonry rubble mound where Faction A flag is hoisted
    drawContactShadow(c, 522, 1142, 240, 18, 0.52);
    drawCelShadedShape(
      c,
      [[395, 1048], [520, 995], [645, 1032], [775, 1142], [270, 1142]],
      '#474b54',
      { lineWidth: 4 },
    );
    drawCelShadedShape(
      c,
      [[495, 1020], [600, 1048], [670, 1128], [380, 1110]],
      '#5b606b',
      { lineWidth: 3 },
    );
    // Exposed rebar rods jutting out of rubble
    c.strokeStyle = '#1e293b';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(435, 1048);
    c.lineTo(405, 1004);
    c.moveTo(615, 1042);
    c.lineTo(652, 1002);
    c.stroke();

    // Flagpole hoisting cleanly to full height at u = 0.56 BEFORE beat cut
    const hoistP = easeOutBack(clamp01(u / 0.56));
    const poleTilt = lerp(0.65, 0.02, clamp01(hoistP));
    const basePoleX = 525;
    const basePoleY = 1022;
    const staffLen = 300;

    // Squad of 3 articulated cel-shaded soldiers hoisting Faction A flag with grounded shadows (scaled to street armor)
    const capK = lockedSoldierScale('tank', 0.95);
    drawContactShadow(c, 456, 1072, 18, 5, 0.48);
    drawContactShadow(c, 505, 1044, 19, 5, 0.5);
    drawContactShadow(c, 566, 1058, 18, 5, 0.48);
    soldier(s, b, 456, 1068, capK, 0.3, 'none', false);
    soldier(s, b, 505, 1040, capK * 1.04, 1.1, 'none', false);
    soldier(s, b, 566, 1054, capK, 2.0, 'rifle', true, { stance: 'low_ready', noFire: true });

    drawArticulatedLimb25D(c, 460, 1024, 484, 1004, lerp(492, basePoleX + 10, 0.7), lerp(994, basePoleY - 62, 0.7), 4.2, b.armor, INK);
    drawArticulatedLimb25D(c, 510, 996, 522, 972, basePoleX + Math.sin(poleTilt) * 90, basePoleY - Math.cos(poleTilt) * 90, 4.2, b.armor, INK);

    // Flagstaff & billowing Faction A banner locked at full vertical height from u=0.56..1.0
    c.save();
    c.translate(basePoleX, basePoleY);
    c.rotate(poleTilt);
    c.strokeStyle = INK;
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(0, 14);
    c.lineTo(0, -staffLen);
    c.stroke();
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 4;
    c.stroke();
    drawWavingFlag(c, b, 4, -staffLen + 8, 142, 88, t, { side: 'blue' });
    c.restore();

    // Tier-1 rubble impact dust & debris burst when flag plants firmly (u = 0.56..0.92)
    if (u >= 0.56) {
      const pp = clamp01((u - 0.56) / 0.36);
      if (pp < 0.8) {
        glowAt(c, basePoleX, basePoleY, 105 * (1 - pp * 0.4), '#fbbf24', 0.78 * (1 - pp));
        ring(c, basePoleX, basePoleY, 20 + pp * 95, '#e2e8f0', 0.85 * (1 - pp), 3.5);
      }
      spawnMaterialDebris(c, basePoleX, basePoleY, Math.min(0.99, pp * 1.1), s.debrisStyle ?? 'concrete_chunks');
    }

    // Foreground street armor holding the captured avenue with contact shadows
    drawContactShadow(c, 215, 1212, 118, 16, 0.5);
    drawContactShadow(c, 845, 1214, 105, 15, 0.48);
    tank(s, b, 215, 1188, 0.95, false, -0.08, true);
    if (era === 'MODERN') {
      ifv(s, b, 845, 1192, 0.88, true);
    } else {
      tank(s, b, 855, 1192, 0.82, true, -0.06, false);
    }

    // Foreground structural rebar/girder passing the low-angle lens
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'girder');
  },
  SIM_CHOPPER_MAYDAY(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.58);
    clouds(s, 330, 5, 0.2);
    mountains(s, 1035, '#2b3342', 265, 3.8, true);
    ground(s, 1040, 0.04);
    roadBand(s, 1165, 155);

    // Enemy RPG team crouched on cel-shaded rocky ridge firing upward
    const rpgX = 195;
    const rpgY = 1135;
    drawContactShadow(c, rpgX - 5, rpgY + 46, 120, 14, 0.52);
    drawCelShadedShape(
      c,
      [[160, 1110], [275, 1142], [320, 1195], [45, 1190]],
      '#353942',
      { lineWidth: 3.5 },
    );
    drawContactShadow(c, rpgX, rpgY + 6, 26, 6, 0.45);
    soldier(s, r, rpgX, rpgY, 0.96, 0.4, 'none', false);
    c.save();
    c.translate(rpgX + 6, rpgY - 52);
    c.rotate(-0.68);
    rrect(c, -26, -5, 76, 10, 3, '#334155', 2.5);
    poly(c, [[50, -8], [68, 0], [50, 8]], '#4d5d42', 2);
    c.restore();

    // Strict 3-phase timing:
    // Setup & RPG launch (0..0.44) -> Direct fuselage hit at u=0.44 -> Spinning smoky descent (0.44..0.86) -> Ground crash & burning wreck BEFORE beat cut (0.86..1.0)
    const hitU = 0.44;
    const crashU = 0.86;
    let hx: number;
    let hy: number;
    let hRot = -0.05;
    let hScale = 1.15;

    if (u < hitU) {
      const p1 = u / hitU;
      hx = lerp(245, 585, p1);
      hy = lerp(580, 655, p1) + Math.sin(t * 3.4) * 5;
      hRot = -0.05 + Math.sin(t * 2.2) * 0.02;
    } else {
      const pFall = clamp01((u - hitU) / (crashU - hitU));
      const easeFall = pFall * pFall * (1.25 - 0.25 * pFall);
      hx = lerp(585, 845, pFall);
      hy = lerp(655, 1072, easeFall);
      hRot = lerp(-0.05, 0.95, clamp01(pFall * 1.15)) + Math.sin((u - hitU) * 32) * 0.2 * (1 - pFall * 0.35);
      hScale = lerp(1.15, 0.86, pFall);
    }

    // RPG launch flash & upward rocket streak (u = 0.16..0.44)
    if (u >= 0.16 && u < hitU) {
      const rp = (u - 0.16) / (hitU - 0.16);
      if (rp < 0.25) {
        glowAt(c, rpgX - 24, rpgY - 62, 62 * (1 - rp * 3), '#fbbf24', 0.82);
        dust(c, rpgX - 38, rpgY - 58, 0.9 * (1 - rp * 3), 4);
      }
      const rx = lerp(rpgX + 42, hx - 12, rp);
      const ry = lerp(rpgY - 72, hy + 6, rp) - Math.sin(rp * Math.PI) * 35;
      c.strokeStyle = 'rgba(226, 232, 240, 0.62)';
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(rpgX + 42, rpgY - 72);
      c.lineTo(rx, ry);
      c.stroke();
      missile(c, rx, ry, Math.atan2(hy - (rpgY - 72), hx - (rpgX + 42)), 0.72, '#f97316', t, true, r);
    }

    // Thick black smoke trail & burning embers behind spinning helicopter (u >= 0.44)
    if (u >= hitU) {
      const trailSteps = 14;
      for (let i = 0; i < trailSteps; i++) {
        const backFrac = i / trailSteps;
        const pastU = Math.max(hitU, Math.min(crashU, u) - backFrac * 0.24);
        const pf = clamp01((pastU - hitU) / (crashU - hitU));
        const px = lerp(585, 845, pf) + Math.sin(t * 2 + i) * 14 * backFrac;
        const py = lerp(655, 1072, pf * pf * (1.25 - 0.25 * pf)) - backFrac * 55;
        const smokeAlpha = Math.max(0.08, 0.72 - backFrac * 0.56);
        c.fillStyle = i < 3 ? `rgba(234, 88, 12, ${smokeAlpha * 0.85})` : `rgba(20, 22, 28, ${smokeAlpha})`;
        c.beginPath();
        c.arc(px, py, 16 + backFrac * 48, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Render flying/spinning helicopter until crashU (no blackout strobe unless s.glitch === true)
    if (u < crashU) {
      c.save();
      c.translate(hx, hy);
      c.rotate(hRot);
      const rotorRate = u < hitU ? 1 : 0.22;
      heli({ ...s, t: t * rotorRate }, b, 0, 0, hScale, false);
      if (u >= hitU) {
        glowAt(c, -22, 4, 48 * hScale, '#f97316', 0.8);
      }
      c.restore();
    }

    // Direct fuselage RPG hit blast + deterministic steel_sparks (u = 0.44..0.60)
    if (u >= hitU && u < hitU + 0.16) {
      const ip = (u - hitU) / 0.16;
      glowAt(c, hx - 10, hy + 4, 175 * (1 - ip * 0.3), '#fff7ed', 0.95 * (1 - ip));
      glowAt(c, hx - 10, hy + 4, 130, '#fb923c', 0.88 * (1 - ip));
      ring(c, hx - 10, hy + 4, 24 + ip * 150, '#fde047', 1 - ip, 5);
      spawnMaterialDebris(c, hx - 10, hy + 4, Math.min(0.99, ip * 1.1), s.debrisStyle ?? 'steel_sparks');
    }

    // Ground crash + burning valley wreck settling cleanly before beat cut (u = 0.86..1.0)
    if (u >= crashU) {
      const cp = clamp01((u - crashU) / (1 - crashU));
      const cx = 845;
      const cy = 1072;
      drawContactShadow(c, cx, cy + 16, 105, 16, 0.56);
      // Twisted smoking wreck silhouette on valley floor
      drawCelShadedShape(
        c,
        [[cx - 72, cy + 6], [cx - 24, cy - 26], [cx + 58, cy - 12], [cx + 82, cy + 14], [cx - 64, cy + 18]],
        '#1f2937',
        { lineWidth: 3.5 },
      );
      glowAt(c, cx, cy - 18, 200 * (0.65 + cp * 0.35), '#f97316', 0.88);
      glowAt(c, cx, cy - 18, 95, '#fef08a', 0.72 * (1 - cp * 0.4));
      if (cp < 0.72) {
        ring(c, cx, cy, 34 + cp * 185, '#fdba74', 1 - cp / 0.72, 5.5);
      }
      spawnMaterialDebris(c, cx, cy - 14, Math.min(0.99, cp * 1.15), 'steel_sparks');
      spawnMaterialDebris(c, cx, cy + 12, Math.min(0.99, cp), 'sand_clods');
      for (let sm = 0; sm < 7; sm++) {
        c.fillStyle = `rgba(18, 20, 26, ${0.74 - sm * 0.08})`;
        c.beginPath();
        c.arc(cx + Math.sin(t + sm) * 16, cy - 35 - sm * 42 * (0.35 + cp * 0.65), 34 + sm * 17, 0, Math.PI * 2);
        c.fill();
      }
    }

    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'sandbag');
  },
  TANK_FENDER_CAM(s) {
    const { c, t, u, b, r, era } = s;
    const hwB = resolveCountryHardware(b);
    const hwR = resolveCountryHardware(r);
    // Battlefield 1 style low fender-mounted cam looking forward over tracks & main gun barrel
    backdrop(s, 0.52);
    clouds(s, 310, 5, 0.16);
    glowAt(c, 690, 740, 480, '#f59e0b', 0.28);

    // Distant desert/mountain ridge & ground plain approaching under chassis
    mountains(s, 865, '#6b5342', 185, 3.6, true);
    drawCelShadedShape(
      c,
      [[0, 865], [SCENE_W, 855], [SCENE_W, SCENE_H], [0, SCENE_H]],
      '#8f6d49',
      { lineWidth: 3 },
    );
    ground(s, 910, 0.06);

    // Churning perspective dust ruts scrolling rapidly past lower-right tracks
    const rutScroll = (t * 280) % 120;
    c.strokeStyle = 'rgba(54, 38, 24, 0.42)';
    c.lineWidth = 5;
    for (let rx = 280 - rutScroll; rx < SCENE_W + 120; rx += 120) {
      c.beginPath();
      c.moveTo(rx, 1020);
      c.lineTo(rx - 140, SCENE_H);
      c.stroke();
    }

    // Strict 3-phase timing: Setup 0.0-0.25 -> Fire 0.25-0.60 -> Impact & Smoke 0.60-1.0
    const isFire = u >= 0.25 && u < 0.6;
    const isImpact = u >= 0.6;
    const fireP = isFire ? (u - 0.25) / 0.35 : 0;
    const impactP = isImpact ? (u - 0.6) / 0.4 : 0;

    // Distant enemy tank (e.g. PAK Al-Khalid composite wedge) rolling across ridge into gunners' crosshair
    const targetX = lerp(745, 792, u);
    const targetY = 935;
    drawContactShadow(c, targetX, targetY + 26, 72, 10, 0.48);
    tank(s, r, targetX, targetY, 0.66, true, -0.04, true);
    if (era === 'MODERN') {
      c.save();
      c.font = '800 15px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillStyle = 'rgba(254, 202, 202, 0.72)';
      c.fillText(hwR.labels.tank.toUpperCase(), targetX, targetY + 46);
      c.restore();
    }

    // Gun barrel recoil kick & fender vibration at u=0.25
    const recoilDist = u >= 0.25 && u < 0.44 ? -48 * Math.sin(((u - 0.25) / 0.19) * Math.PI * 0.5) * (1 - (u - 0.25) / 0.19) : 0;
    const fenderPitch = u >= 0.25 && u < 0.44 ? -0.018 * (1 - (u - 0.25) / 0.19) : 0;

    // Own Tank (IND T-90 / country hardware) Foreground Bolted Fender + Spinning Track Links + Main Barrel
    c.save();
    c.translate(0, Math.sin(t * 22) * 1.4);
    c.rotate(fenderPitch);

    // Spinning heavy track links along lower-left diagonal running away from camera
    drawCelShadedShape(
      c,
      [[0, 1090], [320, 1015], [510, 1055], [475, 1340], [0, 1460]],
      '#1a202a',
      { lineWidth: 5 },
    );
    const linkScroll = (t * 340) % 44;
    c.strokeStyle = '#64748b';
    c.lineWidth = 6;
    for (let li = 0; li < 11; li++) {
      const dist = li * 44 + linkScroll;
      const lx0 = 18 + dist * 0.92;
      const ly0 = 1135 - dist * 0.18;
      if (lx0 > 460) continue;
      c.beginPath();
      c.moveTo(lx0, ly0);
      c.lineTo(lx0 - 38, ly0 + 58);
      c.stroke();
    }
    // Massive front roadwheel/drive sprocket visible beneath mudguard
    c.beginPath();
    c.arc(275, 1148, 74, 0, Math.PI * 2);
    fs(c, '#2d3748', 4.5);
    c.strokeStyle = '#64748b';
    c.lineWidth = 3.5;
    const spAng = t * 13;
    for (let k = 0; k < 6; k++) {
      const a = spAng + (k * Math.PI) / 3;
      c.beginPath();
      c.moveTo(275, 1148);
      c.lineTo(275 + Math.cos(a) * 62, 1148 + Math.sin(a) * 62);
      c.stroke();
    }

    // Cel-shaded armored side fender + ERA reactive armor tiles in Force A skin
    drawCelShadedShape(
      c,
      [[-20, 965], [375, 920], [505, 985], [465, 1068], [-20, 1115]],
      b.armor,
      { lineWidth: 4.5, strokeColor: INK },
    );
    // ERA armor blocks bolted along fender skirt
    for (let tx = 48; tx <= 328; tx += 74) {
      drawCelShadedShape(
        c,
        [[tx, 976 - tx * 0.08], [tx + 62, 970 - tx * 0.08], [tx + 56, 1032 - tx * 0.08], [tx - 6, 1038 - tx * 0.08]],
        b.armorHighlight,
        { lineWidth: 3 },
      );
    }
    // Country turret / hull plate edge on upper-left + T-90 Shtora IR emitter box or emblem
    drawCelShadedShape(
      c,
      [[-20, 740], [285, 755], [360, 885], [220, 948], [-20, 965]],
      b.armorHighlight,
      { lineWidth: 4.5 },
    );
    if (era === 'MODERN' && (hwB.tank === 'arjun_t90' || hwB.tank === 't90m_relikt')) {
      rrect(c, 265, 795, 36, 26, 4, '#1e293b', 3);
      glowAt(c, 283, 808, 28, '#ef4444', 0.72);
    }
    c.fillStyle = b.primary;
    c.fillRect(60, 830, 115, 16);
    drawCountryRoundel(c, hwB, 118, 868, 13);

    // Heavy perspective 125mm/120mm main barrel jutting forward toward center-right aimpoint
    const barrelStartX = 248 + recoilDist * 0.85;
    const barrelStartY = 835 - recoilDist * 0.12;
    const barrelTipX = 635 + recoilDist;
    const barrelTipY = 790 - recoilDist * 0.14;
    drawCelShadedShape(
      c,
      [
        [barrelStartX, barrelStartY - 26],
        [barrelTipX, barrelTipY - 12],
        [barrelTipX + 16, barrelTipY + 12],
        [barrelStartX + 10, barrelStartY + 28],
      ],
      shadeHex(b.armor, -0.32),
      { lineWidth: 4 },
    );
    // Bore evacuator collar midway along perspective barrel
    const boreX = lerp(barrelStartX, barrelTipX, 0.44);
    const boreY = lerp(barrelStartY, barrelTipY, 0.44);
    drawCelShadedShape(
      c,
      [[boreX - 24, boreY - 26], [boreX + 34, boreY - 22], [boreX + 36, boreY + 22], [boreX - 20, boreY + 26]],
      shadeHex(b.armor, -0.18),
      { lineWidth: 3.5 },
    );
    // Muzzle rim highlight
    c.fillStyle = '#090d16';
    c.beginPath();
    c.ellipse(barrelTipX + 8, barrelTipY, 10, 13, 0.1, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Mounted whipping faction pennant on turret corner
    drawTurretFlag(c, b, 185, 748, 0.95, t, false, 'blue');

    // Phase 2 (0.25..0.60): Muzzle flash + shockwave + glowing APFSDS shell streaking to distant target
    if (u >= 0.25 && u < 0.35) {
      const mp = (u - 0.25) / 0.1;
      glowAt(c, barrelTipX + 22, barrelTipY, 150 * (1 - mp * 0.3), '#fde047', 0.96 * (1 - mp));
      glowAt(c, barrelTipX + 22, barrelTipY, 68, '#ffffff', 0.9 * (1 - mp));
      ring(c, barrelTipX + 22, barrelTipY, 26 + mp * 120, '#fed7aa', 1 - mp, 5);
    }
    if (isFire) {
      const sx = lerp(barrelTipX + 18, targetX - 18, fireP);
      const sy = lerp(barrelTipY, targetY - 18, fireP);
      c.strokeStyle = '#fef08a';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(sx - 54, sy + 14);
      c.lineTo(sx, sy);
      c.stroke();
      glowAt(c, sx, sy, 34, '#fb923c', 0.88);
    }

    // Phase 3 (0.60..1.0): Distant enemy hull impact blast + steel sparks + sand clods + rising smoke before beat cut
    if (isImpact) {
      const hitX = targetX - 16;
      const hitY = targetY - 16;
      if (impactP < 0.65) {
        const bp = impactP / 0.65;
        glowAt(c, hitX, hitY, 138 * (1 - bp * 0.35), '#f97316', 0.95 * (1 - bp * 0.45));
        ring(c, hitX, hitY, 24 + bp * 135, '#fde047', 1 - bp, 4.5);
      }
      spawnMaterialDebris(c, hitX, hitY, Math.min(0.99, impactP * 1.15), s.debrisStyle ?? 'steel_sparks');
      spawnMaterialDebris(c, hitX, hitY + 28, Math.min(0.99, impactP), 'sand_clods');
      for (let sm = 0; sm < 6; sm++) {
        c.fillStyle = `rgba(16, 18, 24, ${(0.78 - sm * 0.09) * Math.min(1, impactP * 2.4)})`;
        c.beginPath();
        c.arc(hitX + Math.sin(t * 2 + sm) * 16, hitY - 14 - impactP * (45 + sm * 34), 22 + sm * 11, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Fast-moving foreground whip antenna & fender corner silhouette for Battlefield 1 POV depth
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'antenna');
  },
  SIM_NIGHT_VISION(s) {
    const { c, t, u, b, r } = s;
    // Moonlit night backdrop + ridge (nvg_green visual filter & vignette applied cleanly in drawArchetype)
    backdrop(s, 0.45);
    clouds(s, 315, 4, 0.16);
    mountains(s, 960, '#1e293b', 225, 3.6, false);
    ground(s, 960, -0.08);

    // Target enemy trench bunker on upper-right slope (y = 890..985)
    const bunkerX = 785;
    const bunkerY = 935;
    drawContactShadow(c, bunkerX, bunkerY + 32, 130, 15, 0.52);
    drawCelShadedShape(
      c,
      [[bunkerX - 108, bunkerY - 34], [bunkerX + 98, bunkerY - 34], [bunkerX + 124, bunkerY + 34], [bunkerX - 128, bunkerY + 34]],
      '#334155',
      { lineWidth: 3.8 },
    );
    c.fillStyle = '#090d16';
    c.fillRect(bunkerX - 64, bunkerY - 12, 118, 16);

    // Forward cel-shaded trench parapet & sandbags on lower-left ridge
    drawCelShadedShape(
      c,
      [[95, 1080], [490, 1080], [525, 1175], [65, 1175]],
      '#2d3748',
      { lineWidth: 3.8 },
    );

    // Strict 3-phase timing: Setup & IR lock 0.0-0.25 -> Night squad advance & laser fire 0.25-0.60 -> Bunker breach & secure 0.60-1.0
    const isFire = u >= 0.25 && u < 0.6;
    const isImpact = u >= 0.6;
    const impactP = isImpact ? (u - 0.6) / 0.4 : 0;

    // 4 cel-shaded night squad soldiers clearing the trench with contact shadows
    const pushX = lerp(0, 115, clamp01(u * 0.95));
    const squadSpots: Array<[number, number, number]> = [
      [210 + pushX, 1110, 0.2],
      [305 + pushX, 1096, 1.0],
      [395 + pushX, 1114, 1.8],
      [480 + pushX, 1102, 2.5],
    ];
    for (let si = 0; si < squadSpots.length; si++) {
      const [sx, sy, phase] = squadSpots[si];
      drawContactShadow(c, sx, sy + 12, 26, 7, 0.48);
      soldier(s, b, sx, sy, 1.0, phase, 'rifle', false, { stance: isFire ? 'fire' : 'low_ready', moving: true });

      // Crisp IR laser designator beams locked onto enemy bunker embrasure
      const muzzleX = sx + (isFire ? 38 : 26);
      const muzzleY = sy - (isFire ? 54 : 48);
      const aimX = bunkerX - 32 + si * 14;
      const aimY = bunkerY - 4 + (si % 2) * 6;
      c.save();
      c.strokeStyle = 'rgba(134, 239, 172, 0.85)';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(muzzleX, muzzleY);
      c.lineTo(aimX, aimY);
      c.stroke();
      glowAt(c, aimX, aimY, 16, '#bbf7d0', 0.85);
      c.restore();

      if (isFire && si % 2 === Math.floor(u * 24) % 2) {
        muzzleFlash(c, muzzleX, muzzleY, Math.atan2(aimY - muzzleY, aimX - muzzleX), 0.72, t, '#ecfccb');
      }
    }

    if (isFire) {
      const fp = (u - 0.25) / 0.35;
      const tx = lerp(395 + pushX, bunkerX - 24, fp);
      const ty = lerp(1058, bunkerY - 4, fp);
      c.strokeStyle = '#fef9c3';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(tx - 38, ty + 8);
      c.lineTo(tx, ty);
      c.stroke();
    }

    if (isImpact) {
      if (impactP < 0.7) {
        const bp = impactP / 0.7;
        glowAt(c, bunkerX - 12, bunkerY - 6, 155 * (1 - bp * 0.3), '#ecfccb', 0.94 * (1 - bp * 0.45));
        ring(c, bunkerX - 12, bunkerY - 6, 24 + bp * 125, '#d9f99d', 1 - bp, 4.5);
      }
      spawnMaterialDebris(c, bunkerX - 12, bunkerY - 8, Math.min(0.99, impactP * 1.15), 'steel_sparks');
      spawnMaterialDebris(c, bunkerX - 12, bunkerY + 20, Math.min(0.99, impactP), 'sand_clods');
    }

    // Subtle NVG optical stadia ticks (crisp, zero flicker)
    c.save();
    c.strokeStyle = 'rgba(187, 247, 208, 0.34)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(CX, CY - 20, 42, 0, Math.PI * 2);
    c.moveTo(CX - 68, CY - 20);
    c.lineTo(CX - 22, CY - 20);
    c.moveTo(CX + 22, CY - 20);
    c.lineTo(CX + 68, CY - 20);
    c.stroke();
    c.restore();

    // Foreground trench sandbag rim passing across the lower edge
    drawForegroundSilhouette(c, SCENE_W, SCENE_H, t, 'sandbag');
  },
};

function marchBase(s: S, horizon: number) {
  const { c, p } = s;
  backdrop(s, 0.62);
  clouds(s, 330, 5, 0.18);
  mountains(s, horizon, shadeHex(LIGHTS[p.light].ground, -0.22), 235, 2.4, true);
  ground(s, horizon, 0.03);
  roadBand(s, 1180, 380);
  c.fillStyle = 'rgba(0,0,0,0.08)';
  c.fillRect(0, horizon, SCENE_W, 38);
}

function borderBase(s: S) {
  const { c, t } = s;
  backdrop(s, 0.62);
  clouds(s, 350, 4, 0.16);
  mountains(s, 1080, '#4f5a6b', 265, 3.8, true);
  ground(s, 1080, 0.05);
  c.strokeStyle = 'rgba(235,242,250,0.85)';
  c.lineWidth = 6;
  c.setLineDash([30, 22]);
  c.lineDashOffset = -t * 22;
  c.beginPath();
  c.moveTo(CX, 1060);
  c.lineTo(CX, 1680);
  c.stroke();
  c.setLineDash([]);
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
