/**
 * 6-Layer 2D Puppet Storytelling Engine (`src/engine2d/storyStageRenderer.ts`)
 *
 * Crisp 1080×1920 flat-vector cartoon storytelling engine featuring:
 *  1. Smooth virtual 2D camera (easeInOutCubic pan/zoom + close-up background DOF blur)
 *  2. Alive articulated 2D puppet rigs (breathing, eye-blink, lip-sync, moods, gestures, FX)
 *  3. 3-layer parallax stage sets (`room_day`, `room_night`, `desk_office`, `open_sky`)
 *  4. Spring-eased (`backOut`) thought bubbles & animated props
 *  5. Word-by-word dark-pill captions with amber active word highlight (MarginV=315 safe zone)
 *  6. Cliffhanger blur end-card with teaser question & staggered CTA pills
 */

export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;
export const STORY_MARGIN_V = 315;
export const STORY_CAPTION_BOTTOM_MAX = STORY_HEIGHT - STORY_MARGIN_V; // 1605px

const INK = '#1e1b18';
const INK_W = 4.5;

export type StoryCameraTarget =
  | 'wide'
  | 'left_closeup'
  | 'right_closeup'
  | 'center_pop'
  | 'prop_zoom';

export type StoryStageSetId =
  | 'room_day'
  | 'room_night'
  | 'desk_office'
  | 'open_sky'
  | 'bengal_river_ghat'
  | 'terracotta_court'
  | 'colonial_study'
  | 'parchment_map_table';

export const STORY_STAGE_SETS: readonly StoryStageSetId[] = [
  'room_day',
  'room_night',
  'desk_office',
  'open_sky',
  'bengal_river_ghat',
  'terracotta_court',
  'colonial_study',
  'parchment_map_table',
] as const;

export function isBengalStageSet(setId: StoryStageSetId): boolean {
  return (
    setId === 'bengal_river_ghat' ||
    setId === 'terracotta_court' ||
    setId === 'colonial_study' ||
    setId === 'parchment_map_table'
  );
}

export type StoryAttireStyle = 'plain' | 'kurta' | 'saree' | 'shawl';

export type PuppetGesture =
  | 'idle'
  | 'point'
  | 'offer'
  | 'shock'
  | 'crossed'
  | 'facepalm';

export type PuppetMood =
  | 'neutral'
  | 'happy'
  | 'angry'
  | 'sad'
  | 'shocked'
  | 'smug';

export type PuppetFxType = 'none' | 'sweat' | 'tear' | 'sparkle' | 'angry_mark';

export type StoryPropKind =
  | 'note'
  | 'envelope'
  | 'chart'
  | 'warning_x'
  | 'falling_item'
  | 'scroll';

export interface StoryCharacterSpec {
  id: string;
  name: string;
  /** Base stage X in 1080px space (e.g. 320 left, 760 right). */
  baseX: number;
  /** Ground feet/hip baseline Y in 1920px space (e.g. 1290). */
  baseY: number;
  scale?: number;
  facing?: 1 | -1;
  skinColor: string;
  hairColor: string;
  hairStyle: 'bob' | 'short' | 'bun' | 'cap';
  shirtColor: string;
  accentColor: string;
  pantsColor?: string;
  glasses?: boolean;
  attire?: StoryAttireStyle;
}

export interface StoryCharacterBeatState {
  gesture?: PuppetGesture;
  mood?: PuppetMood;
  speaking?: boolean;
  fx?: PuppetFxType;
  thought?: string;
}

export interface StoryPropSpec {
  kind: StoryPropKind;
  label?: string;
  sublabel?: string;
  /** Normalized start / end X in stage coords (0..1080). */
  fromX: number;
  fromY: number;
  toX?: number;
  toY?: number;
  scale?: number;
  bars?: Array<{ label: string; value: number; color: string }>;
}

export interface StoryMapPinSpec {
  id: string;
  label: string;
  xNorm: number;
  yNorm: number;
  color?: string;
  delaySec?: number;
}

export interface StoryMapRouteSpec {
  from: [number, number];
  to: [number, number];
  curve?: number;
  color?: string;
  delaySec?: number;
  durSec?: number;
}

export interface StoryMapOverlaySpec {
  pins?: StoryMapPinSpec[];
  routes?: StoryMapRouteSpec[];
  highlightLabel?: string;
  panTo?: [number, number];
  zoom?: number;
  showGrid?: boolean;
}

export interface StoryShotSpec {
  id: string;
  startSec: number;
  durationSec: number;
  camera: StoryCameraTarget;
  /** Optional per-shot backdrop override (falls back to reel stageSet). */
  stageSet?: StoryStageSetId;
  /** Optional heritage top-right year pill (e.g. "1700", "1757", "1905"). */
  yearBadge?: string;
  /** Optional Vox-style animated cartography overlay (routes, pins, highlight banner). */
  mapOverlay?: StoryMapOverlaySpec;
  /** Character ID kept sharp during close-up shots while others receive DOF blur. */
  focusCharId?: string;
  characters: Record<string, StoryCharacterBeatState>;
  prop?: StoryPropSpec;
}

export interface StoryCaptionLine {
  t: number;
  dur: number;
  text: string;
}

export interface StoryEndCardSpec {
  startSec: number;
  question: string;
  subtitle?: string;
  ctaPills?: string[];
}

export interface StoryReelSpec {
  stageSet: StoryStageSetId;
  characters: StoryCharacterSpec[];
  shots: StoryShotSpec[];
  endCard?: StoryEndCardSpec;
}

// ---------------------------------------------------------------------------
// Easing Helpers
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeInOutCubic(x: number): number {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutCubic(x: number): number {
  const t = clamp01(x);
  return 1 - Math.pow(1 - t, 3);
}

export function backOut(x: number): number {
  const t = clamp01(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1000;
}

// ---------------------------------------------------------------------------
// Canvas Geometry Helpers
// ---------------------------------------------------------------------------

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawCapsuleLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  fill: string,
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = thickness + INK_W * 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = fill;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Layer 1: Smooth Virtual 2D Camera
// ---------------------------------------------------------------------------

interface CameraPose {
  /** World focus point mapped to screen center (540, 860). */
  focusX: number;
  focusY: number;
  zoom: number;
  panDeltaX: number;
}

function cameraPresetCoords(
  target: StoryCameraTarget,
  characters: StoryCharacterSpec[],
  prop?: StoryPropSpec,
): { focusX: number; focusY: number; zoom: number } {
  const left = characters[0];
  const right = characters[1] ?? characters[0];
  switch (target) {
    case 'left_closeup':
      return {
        focusX: (left?.baseX ?? 340) + 45,
        focusY: (left?.baseY ?? 1290) - 340,
        zoom: 1.56,
      };
    case 'right_closeup':
      return {
        focusX: (right?.baseX ?? 740) - 45,
        focusY: (right?.baseY ?? 1290) - 340,
        zoom: 1.56,
      };
    case 'center_pop':
      return {
        focusX: 540,
        focusY: 940,
        zoom: 1.24,
      };
    case 'prop_zoom':
      if (prop?.kind === 'chart') {
        return {
          focusX: 540,
          focusY: 890,
          zoom: 1.0,
        };
      }
      return {
        focusX: prop ? prop.toX ?? prop.fromX : 540,
        focusY: prop ? prop.toY ?? prop.fromY : 860,
        zoom: 1.48,
      };
    case 'wide':
    default:
      return {
        focusX: 540,
        focusY: 900,
        zoom: 1.0,
      };
  }
}

function computeSmoothCamera(
  story: StoryReelSpec,
  tSec: number,
  shotIdx: number,
  localT: number,
): CameraPose {
  const currShot = story.shots[shotIdx];
  const prevShot = shotIdx > 0 ? story.shots[shotIdx - 1] : currShot;
  const fromPose = cameraPresetCoords(prevShot.camera, story.characters, prevShot.prop);
  const toPose = cameraPresetCoords(currShot.camera, story.characters, currShot.prop);

  const transitionDur = shotIdx === 0 ? 0.01 : Math.min(0.68, currShot.durationSec * 0.45);
  const ease = easeInOutCubic(localT / transitionDur);

  // Subtle living handheld drift (±4px) so shot holds feel alive without distracting
  const driftX = Math.sin(tSec * 0.72) * 4;
  const driftY = Math.cos(tSec * 0.56) * 3.5;
  const focusX = lerp(fromPose.focusX, toPose.focusX, ease) + driftX;
  const focusY = lerp(fromPose.focusY, toPose.focusY, ease) + driftY;
  const zoom = lerp(fromPose.zoom, toPose.zoom, ease);

  return {
    focusX,
    focusY,
    zoom,
    panDeltaX: focusX - 540,
  };
}

function applyCameraTransform(ctx: CanvasRenderingContext2D, cam: CameraPose): void {
  const anchorScreenY = 890;
  ctx.translate(STORY_WIDTH * 0.5, anchorScreenY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.focusX, -cam.focusY);
}

// ---------------------------------------------------------------------------
// Layer 3: Rich Parallax Stage Sets (with continuous ambient life)
// ---------------------------------------------------------------------------

function drawSpinningFan(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  tSec: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.moveTo(0, -140);
  ctx.lineTo(0, 0);
  ctx.stroke();

  const speed = tSec * 4.2;
  for (let b = 0; b < 3; b++) {
    const a = speed + (b * Math.PI * 2) / 3;
    const w = Math.cos(a) * 115;
    const h = 18;
    ctx.fillStyle = '#94a3b8';
    roundedRect(ctx, -Math.abs(w) * 0.1 + (w < 0 ? w : 0), -h * 0.5, Math.max(20, Math.abs(w)), h, 9);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTickingClock(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  tSec: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#fefce8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = INK_W;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ticks
  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * (radius - 12), Math.sin(ang) * (radius - 12));
    ctx.lineTo(Math.cos(ang) * (radius - 5), Math.sin(ang) * (radius - 5));
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Hour hand
  const hrAng = -Math.PI * 0.35 + tSec * 0.02;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(hrAng) * (radius * 0.48), Math.sin(hrAng) * (radius * 0.48));
  ctx.stroke();

  // Second hand ticking
  const steppedSec = Math.floor(tSec) + easeOutCubic((tSec % 1) * 4) * 0.2;
  const secAng = -Math.PI * 0.5 + (steppedSec * Math.PI * 2) / 60;
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(secAng) * (radius * 0.72), Math.sin(secAng) * (radius * 0.72));
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSteamingMug(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tSec: number,
): void {
  ctx.save();
  ctx.translate(x, y);

  // Rising animated steam wisps
  for (let i = 0; i < 3; i++) {
    const phase = (tSec * 0.75 + i * 0.33) % 1;
    const sx = -10 + i * 11 + Math.sin(tSec * 3.2 + i * 2) * 5;
    const sy = -54 - phase * 58;
    ctx.save();
    ctx.globalAlpha = (1 - phase) * 0.65;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy + 16);
    ctx.quadraticCurveTo(sx - 8, sy + 6, sx + 4, sy - 6);
    ctx.stroke();
    ctx.restore();
  }

  // Handle
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(26, -24, 13, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(26, -24, 13, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();

  // Body
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = INK_W;
  roundedRect(ctx, -26, -48, 52, 48, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDriftingClouds(
  ctx: CanvasRenderingContext2D,
  tSec: number,
  night = false,
): void {
  const clouds = [
    { base: 140, y: 260, s: 1.0, spd: 22 },
    { base: 640, y: 360, s: 0.85, spd: 16 },
    { base: 940, y: 220, s: 1.1, spd: 28 },
  ];
  ctx.save();
  clouds.forEach((c) => {
    const cx = ((c.base + tSec * c.spd) % 1400) - 160;
    ctx.save();
    ctx.translate(cx, c.y);
    ctx.scale(c.s, c.s);
    ctx.fillStyle = night ? '#334155' : '#fffdf7';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-42, 10, 32, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(-8, -12, 40, Math.PI * 1.05, Math.PI * 1.95);
    ctx.arc(42, 8, 30, Math.PI * 1.45, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
}

let cachedPaperTile: HTMLCanvasElement | null = null;
const cachedGrainBySize = new Map<string, HTMLCanvasElement>();
const cachedBackdropByKey = new Map<string, HTMLCanvasElement>();

function getParchmentPaperTile(): HTMLCanvasElement | null {
  if (cachedPaperTile) return cachedPaperTile;
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = 256;
  tile.height = 256;
  const tctx = tile.getContext('2d');
  if (tctx) {
    let s = 1337;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    tctx.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 620; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const w = 1 + rand() * 3.5;
      const h = 1 + rand() * 1.8;
      tctx.fillStyle = rand() > 0.45 ? '#78350f' : '#ffffff';
      tctx.fillRect(x, y, w, h);
    }
    tctx.strokeStyle = '#92400e';
    tctx.lineWidth = 0.8;
    for (let i = 0; i < 45; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      tctx.beginPath();
      tctx.moveTo(x, y);
      tctx.lineTo(x + (rand() - 0.5) * 28, y + (rand() - 0.5) * 14);
      tctx.stroke();
    }
  }
  cachedPaperTile = tile;
  return cachedPaperTile;
}

function getCachedFullGrainCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `grain_${width}x${height}`;
  const existing = cachedGrainBySize.get(key);
  if (existing) return existing;
  const tile = getParchmentPaperTile();
  if (!tile) return null;
  const full = document.createElement('canvas');
  full.width = width;
  full.height = height;
  const fctx = full.getContext('2d');
  if (fctx) {
    const pat = fctx.createPattern(tile, 'repeat');
    if (pat) {
      fctx.globalAlpha = 0.042;
      fctx.fillStyle = pat;
      fctx.fillRect(0, 0, width, height);
    }
  }
  cachedGrainBySize.set(key, full);
  return full;
}

function renderParchmentGrainOverlay(ctx: CanvasRenderingContext2D): void {
  const full = getCachedFullGrainCanvas(STORY_WIDTH, STORY_HEIGHT);
  if (!full) return;
  ctx.drawImage(full, 0, 0);
}

function drawBengalNoukaBoat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tSec: number,
): void {
  const bobY = Math.sin(tSec * 2.1) * 5;
  const rock = Math.sin(tSec * 1.5) * 0.035;
  ctx.save();
  ctx.translate(x, y + bobY);
  ctx.rotate(rock);

  // Arched bamboo canopy (chhoi)
  ctx.fillStyle = '#b45309';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-48, -10);
  ctx.quadraticCurveTo(0, -64, 48, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Weave lines on canopy
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2;
  for (let i = -24; i <= 24; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, -12);
    ctx.lineTo(i * 0.7, -42);
    ctx.stroke();
  }

  // Crescent wooden hull
  ctx.fillStyle = '#451a03';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-125, -24);
  ctx.quadraticCurveTo(-72, 22, 0, 22);
  ctx.quadraticCurveTo(72, 22, 125, -26);
  ctx.quadraticCurveTo(64, -4, 0, -4);
  ctx.quadraticCurveTo(-64, -4, -125, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gentle trailing boatman oar
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-64, -8);
  ctx.lineTo(-96 + Math.sin(tSec * 2.1) * 10, 28);
  ctx.stroke();
  ctx.restore();
}

function mapNormToPx(pt: [number, number]): [number, number] {
  return [pt[0] * STORY_WIDTH, pt[1] * 1100];
}

function drawVoxAnimatedMapLayers(
  ctx: CanvasRenderingContext2D,
  mapOverlay: StoryMapOverlaySpec | undefined,
  localT: number,
  tSec: number,
  dimPinLabels = false,
): void {
  const hasRoutes = Boolean(mapOverlay?.routes && mapOverlay.routes.length > 0);
  const hasPins = Boolean(mapOverlay?.pins && mapOverlay.pins.length > 0);

  // 1. Progressive draw-on routes (`easeInOutCubic`) with moving arrowheads
  if (hasRoutes && mapOverlay?.routes) {
    mapOverlay.routes.forEach((route, idx) => {
      const delay = route.delaySec ?? idx * 0.45;
      const dur = Math.max(0.2, route.durSec ?? 0.65);
      const rawP = clamp01((localT - delay) / dur);
      if (rawP <= 0.005) return;
      const p = easeInOutCubic(rawP);

      const [x0, y0] = mapNormToPx(route.from);
      const [x2, y2] = mapNormToPx(route.to);
      const dx = x2 - x0;
      const dy = y2 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const curveAmt = (route.curve ?? 0.08) * len;
      const cx = (x0 + x2) * 0.5 + nx * curveAmt;
      const cy = (y0 + y2) * 0.5 + ny * curveAmt;

      const color = route.color ?? '#be123c';
      const steps = 28;
      const maxStep = Math.max(1, Math.round(steps * p));

      const qPt = (u: number): [number, number] => {
        const inv = 1 - u;
        return [
          inv * inv * x0 + 2 * inv * u * cx + u * u * x2,
          inv * inv * y0 + 2 * inv * u * cy + u * u * y2,
        ];
      };

      ctx.save();
      // Subtle warm glow under route
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      for (let s = 1; s <= maxStep; s++) {
        const u = (s / maxStep) * p;
        const [ux, uy] = qPt(u);
        ctx.lineTo(ux, uy);
      }
      ctx.stroke();

      // Main crisp ink route stroke
      ctx.strokeStyle = color;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      for (let s = 1; s <= maxStep; s++) {
        const u = (s / maxStep) * p;
        const [ux, uy] = qPt(u);
        ctx.lineTo(ux, uy);
      }
      ctx.stroke();

      // Moving arrowhead at current tip
      const [tipX, tipY] = qPt(p);
      const [prevX, prevY] = qPt(Math.max(0, p - 0.04));
      const ang = Math.atan2(tipY - prevY, tipX - prevX);
      ctx.translate(tipX, tipY);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#f5ecd7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-12, -9);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-12, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  } else {
    // Default animated dashed curved trade route arrows into Bay of Bengal
    ctx.save();
    ctx.strokeStyle = '#be123c';
    ctx.lineWidth = 5;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -tSec * 44;
    ctx.beginPath();
    ctx.moveTo(645, 515);
    ctx.quadraticCurveTo(790, 760, 560, 910);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(395, 615);
    ctx.quadraticCurveTo(220, 780, 360, 920);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Sequential pulsing sonar pins + ink/parchment pill labels (`backOut`)
  const defaultPins: StoryMapPinSpec[] = [
    { id: 'murshidabad', label: 'Murshidabad', xNorm: 405 / STORY_WIDTH, yNorm: 390 / 1100, delaySec: 0 },
    { id: 'dhaka', label: 'Dhaka', xNorm: 650 / STORY_WIDTH, yNorm: 500 / 1100, delaySec: 0.12 },
    { id: 'kolkata', label: 'Kolkata', xNorm: 395 / STORY_WIDTH, yNorm: 615 / 1100, delaySec: 0.24 },
    { id: 'tamralipta', label: 'Tamralipta', xNorm: 285 / STORY_WIDTH, yNorm: 700 / 1100, delaySec: 0.36 },
  ];
  const pins = hasPins && mapOverlay?.pins ? mapOverlay.pins : defaultPins;

  pins.forEach((pt, idx) => {
    const delay = pt.delaySec ?? idx * 0.24;
    const age = localT - delay;
    if (hasPins && age < 0) return;

    const pop = hasPins ? backOut(clamp01(age / 0.32)) : 1;
    const [px, py] = mapNormToPx([pt.xNorm, pt.yNorm]);
    const pinColor = pt.color ?? '#be123c';

    // Expanding pulsing sonar ring(s)
    const sonarCycle = ((Math.max(0, tSec + idx * 0.55) * 0.9) % 1);
    const sonarR = 12 + sonarCycle * 30;
    const sonarAlpha = (1 - sonarCycle) * 0.52;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(pop, pop);

    ctx.strokeStyle = pinColor;
    ctx.globalAlpha = sonarAlpha;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, sonarR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#d97706';
    const glowPulse = 1 + 0.28 * Math.sin(tSec * 3.4 + idx * 1.1);
    ctx.beginPath();
    ctx.arc(0, 0, 17 * glowPulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Pin dot
    ctx.fillStyle = pinColor;
    ctx.strokeStyle = '#f5ecd7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp ink/parchment pill label (faded to 0.15 opacity when chart scrim is active)
    ctx.globalAlpha = dimPinLabels ? 0.15 : 1;
    ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(pt.label).width;
    const pillW = textW + 22;
    const pillH = 34;
    const pillX = px > STORY_WIDTH * 0.68 ? -16 - pillW : 16;

    ctx.fillStyle = '#f5ecd7';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    roundedRect(ctx, pillX, -pillH / 2, pillW, pillH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pt.label, pillX + pillW / 2, 1);
    ctx.restore();
  });
}

function getOrCreateStaticBackdropCanvas(
  setId: StoryStageSetId,
  width: number,
  height: number,
  showGrid = true,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = setId === 'parchment_map_table' && !showGrid
    ? `${setId}_${width}x${height}_nogrid`
    : `${setId}_${width}x${height}`;
  const cached = cachedBackdropByKey.get(key);
  if (cached) return cached;

  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const octx = off.getContext('2d');
  if (!octx) return null;

  if (setId === 'open_sky') {
    const sky = octx.createLinearGradient(0, -100, 0, 1450);
    sky.addColorStop(0, '#38bdf8');
    sky.addColorStop(0.55, '#bae6fd');
    sky.addColorStop(1, '#fef3c7');
    octx.fillStyle = sky;
    octx.fillRect(0, 0, width, height);

    octx.fillStyle = '#86efac';
    octx.strokeStyle = INK;
    octx.lineWidth = INK_W;
    octx.beginPath();
    octx.moveTo(-400, 1260);
    octx.quadraticCurveTo(180, 1020, 620, 1180);
    octx.quadraticCurveTo(1040, 1010, 1540, 1260);
    octx.lineTo(1540, 1920);
    octx.lineTo(-400, 1920);
    octx.closePath();
    octx.fill();
    octx.stroke();
  } else if (setId === 'bengal_river_ghat') {
    const sky = octx.createLinearGradient(0, -180, 0, 1050);
    sky.addColorStop(0, '#d97706');
    sky.addColorStop(0.45, '#fbbf24');
    sky.addColorStop(1, '#f5ecd7');
    octx.fillStyle = sky;
    octx.fillRect(0, 0, width, height);

    octx.fillStyle = '#1e293b';
    octx.beginPath();
    octx.moveTo(-420, 760);
    octx.lineTo(1520, 760);
    octx.lineTo(1520, 820);
    octx.lineTo(-420, 820);
    octx.closePath();
    octx.fill();

    octx.beginPath();
    octx.arc(210, 640, 120, 0, Math.PI * 2);
    octx.arc(320, 670, 92, 0, Math.PI * 2);
    octx.arc(105, 680, 84, 0, Math.PI * 2);
    octx.fill();
    octx.fillRect(195, 690, 32, 80);

    const water = octx.createLinearGradient(0, 770, 0, 1280);
    water.addColorStop(0, '#1e293b');
    water.addColorStop(0.45, '#334155');
    water.addColorStop(1, '#0f172a');
    octx.fillStyle = water;
    octx.fillRect(0, 770, width, height - 770);
  } else if (setId === 'terracotta_court') {
    const wall = octx.createLinearGradient(0, -200, 0, 1300);
    wall.addColorStop(0, '#f5ecd7');
    wall.addColorStop(1, '#e7d3ad');
    octx.fillStyle = wall;
    octx.fillRect(0, 0, width, height);

    octx.fillStyle = '#b45309';
    octx.strokeStyle = INK;
    octx.lineWidth = INK_W;
    octx.fillRect(0, 190, width, 56);
    octx.strokeRect(-10, 190, width + 20, 56);

    for (let dx = -24; dx <= width + 24; dx += 72) {
      octx.fillStyle = '#d97706';
      octx.beginPath();
      octx.moveTo(dx, 202);
      octx.lineTo(dx + 18, 218);
      octx.lineTo(dx, 234);
      octx.lineTo(dx - 18, 218);
      octx.closePath();
      octx.fill();
    }

    const archCenters = [220, 540, 860];
    archCenters.forEach((ax) => {
      octx.fillStyle = '#9a3412';
      octx.strokeStyle = INK;
      octx.lineWidth = INK_W;
      octx.beginPath();
      octx.moveTo(ax - 130, 1245);
      octx.lineTo(ax - 130, 510);
      octx.quadraticCurveTo(ax - 120, 390, ax, 355);
      octx.quadraticCurveTo(ax + 120, 390, ax + 130, 510);
      octx.lineTo(ax + 130, 1245);
      octx.closePath();
      octx.fill();
      octx.stroke();

      octx.fillStyle = '#1e293b';
      octx.beginPath();
      octx.moveTo(ax - 92, 1245);
      octx.lineTo(ax - 92, 535);
      octx.quadraticCurveTo(ax - 75, 430, ax, 404);
      octx.quadraticCurveTo(ax + 75, 430, ax + 92, 535);
      octx.lineTo(ax + 92, 1245);
      octx.closePath();
      octx.fill();
      octx.stroke();
    });
  } else if (setId === 'colonial_study') {
    const wall = octx.createLinearGradient(0, -200, 0, 1260);
    wall.addColorStop(0, '#f5ecd7');
    wall.addColorStop(1, '#e8dcc2');
    octx.fillStyle = wall;
    octx.fillRect(0, 0, width, height);

    octx.fillStyle = '#1e293b';
    octx.strokeStyle = INK;
    octx.lineWidth = INK_W;
    octx.fillRect(0, 890, width, 420);
    octx.strokeRect(-10, 890, width + 20, 420);

    const kx = 120;
    const ky = 220;
    const kw = 280;
    const kh = 470;
    octx.fillStyle = '#fef3c7';
    roundedRect(octx, kx, ky, kw, kh, 12);
    octx.fill();
    octx.stroke();

    [kx - 82, kx + kw - 8].forEach((sx) => {
      octx.fillStyle = '#14532d';
      octx.strokeStyle = INK;
      octx.lineWidth = 4;
      roundedRect(octx, sx, ky, 90, kh, 8);
      octx.fill();
      octx.stroke();
      octx.strokeStyle = '#166534';
      for (let ly = ky + 24; ly < ky + kh - 18; ly += 22) {
        octx.beginPath();
        octx.moveTo(sx + 10, ly);
        octx.lineTo(sx + 80, ly + 6);
        octx.stroke();
      }
    });

    const bx = 560;
    const by = 230;
    const bw = 380;
    const bh = 460;
    octx.fillStyle = '#451a03';
    octx.strokeStyle = INK;
    octx.lineWidth = INK_W;
    roundedRect(octx, bx, by, bw, bh, 12);
    octx.fill();
    octx.stroke();

    const bookColors = ['#be123c', '#d97706', '#1e293b', '#b45309', '#f5ecd7'];
    for (let shelf = 0; shelf < 3; shelf++) {
      const sy = by + 132 + shelf * 145;
      octx.fillStyle = '#78350f';
      octx.fillRect(bx + 12, sy, bw - 24, 16);
      for (let b = 0; b < 9; b++) {
        const bkx = bx + 22 + b * 38;
        const bkh = 78 + ((b + shelf) % 3) * 14;
        octx.fillStyle = bookColors[(b + shelf) % bookColors.length];
        octx.fillRect(bkx, sy - bkh, 30, bkh);
        octx.strokeStyle = INK;
        octx.lineWidth = 2.5;
        octx.strokeRect(bkx, sy - bkh, 30, bkh);
      }
    }
  } else if (setId === 'parchment_map_table') {
    const mapGrad = octx.createLinearGradient(0, -100, 0, 1400);
    mapGrad.addColorStop(0, '#f5ecd7');
    mapGrad.addColorStop(0.7, '#ead8b4');
    mapGrad.addColorStop(1, '#dcc496');
    octx.fillStyle = mapGrad;
    octx.fillRect(0, 0, width, height);

    if (showGrid) {
      octx.strokeStyle = 'rgba(120, 53, 15, 0.06)';
      octx.lineWidth = 2;
      for (let gx = 0; gx <= width; gx += 120) {
        octx.beginPath();
        octx.moveTo(gx, 0);
        octx.lineTo(gx, height);
        octx.stroke();
      }
      for (let gy = 0; gy <= height; gy += 120) {
        octx.beginPath();
        octx.moveTo(0, gy);
        octx.lineTo(width, gy);
        octx.stroke();
      }
    }

    octx.fillStyle = 'rgba(30, 41, 59, 0.88)';
    octx.strokeStyle = '#78350f';
    octx.lineWidth = 5;
    octx.beginPath();
    octx.moveTo(-400, 740);
    octx.quadraticCurveTo(180, 780, 320, 690);
    octx.quadraticCurveTo(460, 650, 610, 695);
    octx.quadraticCurveTo(790, 740, 1480, 680);
    octx.lineTo(1480, 1360);
    octx.lineTo(-400, 1360);
    octx.closePath();
    octx.fill();
    octx.stroke();

    octx.strokeStyle = 'rgba(120, 53, 15, 0.35)';
    octx.lineWidth = 2.5;
    octx.beginPath();
    octx.moveTo(-400, 728);
    octx.quadraticCurveTo(180, 768, 320, 678);
    octx.quadraticCurveTo(460, 638, 610, 683);
    octx.quadraticCurveTo(790, 728, 1480, 668);
    octx.stroke();

    octx.strokeStyle = 'rgba(120, 53, 15, 0.42)';
    octx.lineWidth = 10;
    octx.lineCap = 'round';
    octx.beginPath();
    octx.moveTo(160, 290);
    octx.quadraticCurveTo(420, 380, 560, 495);
    octx.quadraticCurveTo(640, 575, 690, 700);
    octx.stroke();
    octx.beginPath();
    octx.moveTo(410, 385);
    octx.quadraticCurveTo(400, 520, 380, 685);
    octx.stroke();

    const vig = octx.createRadialGradient(540, 620, 240, 540, 620, 960);
    vig.addColorStop(0, 'rgba(245, 236, 215, 0)');
    vig.addColorStop(1, 'rgba(120, 53, 15, 0.22)');
    octx.fillStyle = vig;
    octx.fillRect(0, 0, width, height);
  } else {
    const isNight = setId === 'room_night';
    const wallGrad = octx.createLinearGradient(0, -200, 0, 1400);
    if (isNight) {
      wallGrad.addColorStop(0, '#172033');
      wallGrad.addColorStop(1, '#263149');
    } else if (setId === 'desk_office') {
      wallGrad.addColorStop(0, '#f4ebd9');
      wallGrad.addColorStop(1, '#e7d7bd');
    } else {
      wallGrad.addColorStop(0, '#fef6e4');
      wallGrad.addColorStop(1, '#f3e3c9');
    }
    octx.fillStyle = wallGrad;
    octx.fillRect(0, 0, width, height);

    const wx = 170;
    const wy = 240;
    const ww = 310;
    const wh = 340;
    octx.fillStyle = isNight ? '#0f172a' : '#bae6fd';
    octx.strokeStyle = INK;
    octx.lineWidth = INK_W;
    roundedRect(octx, wx, wy, ww, wh, 16);
    octx.fill();
    octx.stroke();

    octx.save();
    octx.fillStyle = isNight ? 'rgba(251, 191, 36, 0.14)' : 'rgba(255, 251, 235, 0.28)';
    octx.beginPath();
    octx.moveTo(wx + ww, wy + 20);
    octx.lineTo(wx + ww + 340, wy + 520);
    octx.lineTo(wx + 90, wy + 580);
    octx.lineTo(wx, wy + wh);
    octx.closePath();
    octx.fill();
    octx.restore();

    if (setId === 'desk_office') {
      octx.fillStyle = '#ffffff';
      octx.strokeStyle = INK;
      octx.lineWidth = INK_W;
      roundedRect(octx, 560, 440, 290, 185, 12);
      octx.fill();
      octx.stroke();
      octx.fillStyle = '#f59e0b';
      octx.fillRect(592, 540, 42, 58);
      octx.fillStyle = '#0ea5e9';
      octx.fillRect(654, 505, 42, 93);
      octx.fillStyle = '#ef4444';
      octx.fillRect(716, 472, 42, 126);
    }
  }

  if (isBengalStageSet(setId)) {
    const grain = getCachedFullGrainCanvas(width, height);
    if (grain) octx.drawImage(grain, 0, 0);
  }

  cachedBackdropByKey.set(key, off);
  return off;
}

function renderStageBackground(
  ctx: CanvasRenderingContext2D,
  setId: StoryStageSetId,
  cam: CameraPose,
  tSec: number,
  localT = 0,
  mapOverlay?: StoryMapOverlaySpec,
  dimPinLabels = false,
): void {
  ctx.save();
  // Layer 3A: Back Wall / Sky (0.28x parallax)
  ctx.save();
  applyCameraTransform(ctx, { ...cam, focusX: 540 + cam.panDeltaX * 0.28 });

  const staticBackdrop = getOrCreateStaticBackdropCanvas(
    setId,
    STORY_WIDTH,
    STORY_HEIGHT,
    mapOverlay?.showGrid !== false,
  );

  if (setId === 'open_sky') {
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-500, -300, 2080, 1900);
    if (staticBackdrop) ctx.drawImage(staticBackdrop, 0, 0);

    // Warm sun glow
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    ctx.beginPath();
    ctx.arc(880, 240, 74 + Math.sin(tSec * 2) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawDriftingClouds(ctx, tSec, false);
  } else if (setId === 'bengal_river_ghat') {
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-500, -300, 2080, 1800);
    if (staticBackdrop) ctx.drawImage(staticBackdrop, 0, 0);

    // Sun disc
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(600, 420, 92 + Math.sin(tSec * 1.8) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Animated golden ripples
    for (let i = 0; i < 12; i++) {
      const ry = 815 + i * 28;
      const rx = 260 + ((i * 117 + tSec * (22 + (i % 3) * 8)) % 920) - 180;
      const rw = 90 + (i % 4) * 42;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(251, 191, 36, 0.45)' : 'rgba(245, 236, 215, 0.3)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + rw, ry);
      ctx.stroke();
    }

    // Gently bobbing wooden nouka boat gliding across center-right river band
    const boatX = 600 + Math.sin(tSec * 0.35) * 140;
    drawBengalNoukaBoat(ctx, boatX, 965, tSec);
  } else if (setId === 'terracotta_court') {
    ctx.fillStyle = '#f5ecd7';
    ctx.fillRect(-500, -300, 2080, 1800);
    if (staticBackdrop) ctx.drawImage(staticBackdrop, 0, 0);

    // Fluttering cloth pennant banners (alta crimson + brass gold)
    [380, 700].forEach((px, idx) => {
      const wave = Math.sin(tSec * 2.8 + idx * 1.4) * 14;
      ctx.fillStyle = idx === 0 ? '#be123c' : '#d97706';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px - 26, 246);
      ctx.lineTo(px + 26, 246);
      ctx.quadraticCurveTo(px + 28 + wave, 360, px + wave, 455);
      ctx.lineTo(px - 18 + wave * 0.6, 395);
      ctx.quadraticCurveTo(px - 28, 330, px - 26, 246);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // Warm floating sunlit dust motes
    for (let m = 0; m < 16; m++) {
      const mx = 110 + ((m * 143 + Math.sin(tSec * 0.7 + m) * 28) % 900);
      const my = 280 + ((m * 97 - tSec * 14 + 900) % 680);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.beginPath();
      ctx.arc(mx, my, 3 + (m % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (setId === 'colonial_study') {
    ctx.fillStyle = '#f5ecd7';
    ctx.fillRect(-500, -300, 2080, 1800);
    if (staticBackdrop) ctx.drawImage(staticBackdrop, 0, 0);
  } else if (setId === 'parchment_map_table') {
    ctx.fillStyle = '#ead8b4';
    ctx.fillRect(-500, -300, 2080, 1900);

    // Optional Vox map focus pan/zoom
    ctx.save();
    if (mapOverlay?.panTo || mapOverlay?.zoom) {
      const mEase = easeInOutCubic(clamp01(localT / 1.1));
      const mZoom = lerp(1, mapOverlay.zoom ?? 1.06, mEase);
      const targetPx = mapOverlay.panTo ? mapNormToPx(mapOverlay.panTo) : [540, 560];
      const fx = lerp(540, targetPx[0], mEase);
      const fy = lerp(560, targetPx[1], mEase);
      ctx.translate(540, 560);
      ctx.scale(mZoom, mZoom);
      ctx.translate(-fx, -fy);
    }

    if (staticBackdrop) ctx.drawImage(staticBackdrop, 0, 0);

    // Animated Ganga / Padma / Hooghly flow dashes
    ctx.save();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.setLineDash([18, 12]);
    ctx.lineDashOffset = -tSec * 36;
    ctx.beginPath();
    ctx.moveTo(160, 290);
    ctx.quadraticCurveTo(420, 380, 560, 495);
    ctx.quadraticCurveTo(640, 575, 690, 700);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(410, 385);
    ctx.quadraticCurveTo(400, 520, 380, 685);
    ctx.stroke();
    ctx.restore();

    // Animated trade routes + pulsing Bengal ports
    drawVoxAnimatedMapLayers(ctx, mapOverlay, localT, tSec, dimPinLabels);
    ctx.restore();
  } else {
    const isNight = setId === 'room_night';
    ctx.fillStyle = isNight ? '#172033' : '#f4ebd9';
    ctx.fillRect(-500, -300, 2080, 1800);
    if (staticBackdrop) ctx.drawImage(staticBackdrop, 0, 0);

    const wx = 170;
    const wy = 240;
    const ww = 310;
    const wh = 340;
    ctx.save();
    roundedRect(ctx, wx, wy, ww, wh, 16);
    ctx.clip();
    if (isNight) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(wx + 225, wy + 82, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(wx + 240, wy + 72, 30, 0, Math.PI * 2);
      ctx.fill();
      [
        [60, 70],
        [135, 130],
        [95, 220],
        [255, 210],
      ].forEach(([sx, sy], i) => {
        ctx.fillStyle = '#f8fafc';
        ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(tSec * 2 + i));
        ctx.beginPath();
        ctx.arc(wx + sx, wy + sy, 4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    } else {
      const cOff = (tSec * 14) % 360;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(wx + cOff - 30, wy + 120, 32, 0, Math.PI * 2);
      ctx.arc(wx + cOff + 5, wy + 112, 38, 0, Math.PI * 2);
      ctx.arc(wx + cOff + 38, wy + 122, 28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.5, wy);
    ctx.lineTo(wx + ww * 0.5, wy + wh);
    ctx.moveTo(wx, wy + wh * 0.5);
    ctx.lineTo(wx + ww, wy + wh * 0.5);
    ctx.stroke();

    drawTickingClock(ctx, 845, 340, 62, tSec);
    if (setId === 'room_day' || setId === 'desk_office') {
      drawSpinningFan(ctx, 560, 145, tSec);
    }
  }
  ctx.restore();

  // Layer 3B: Midground floor & props (0.65x parallax)
  ctx.save();
  applyCameraTransform(ctx, { ...cam, focusX: 540 + cam.panDeltaX * 0.65 });
  if (setId === 'open_sky') {
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    ctx.fillRect(-500, 1255, 2080, 700);
    ctx.beginPath();
    ctx.moveTo(-500, 1255);
    ctx.lineTo(1580, 1255);
    ctx.stroke();
  } else if (setId === 'bengal_river_ghat') {
    // Brick terracotta ghat steps descending toward river
    const stepColors = ['#9a3412', '#b45309', '#c26d27', '#d6b48c'];
    stepColors.forEach((col, idx) => {
      const sy = 1090 + idx * 44;
      ctx.fillStyle = col;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillRect(-500, sy, 2080, 48);
      ctx.strokeRect(-500, sy, 2080, 48);
    });
    ctx.fillStyle = '#d6b48c';
    ctx.fillRect(-500, 1255, 2080, 700);
  } else if (setId === 'terracotta_court') {
    ctx.fillStyle = '#d9b991';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    ctx.fillRect(-500, 1245, 2080, 700);
    ctx.beginPath();
    ctx.moveTo(-500, 1245);
    ctx.lineTo(1580, 1245);
    ctx.stroke();

    // Carved low sandstone balustrade wall
    ctx.fillStyle = '#b45309';
    roundedRect(ctx, 180, 1135, 720, 48, 10);
    ctx.fill();
    ctx.stroke();
  } else if (setId === 'colonial_study') {
    ctx.fillStyle = '#c09c72';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    ctx.fillRect(-500, 1245, 2080, 700);

    // Teak study desk + stacked manuscripts + glowing brass desk lamp
    ctx.fillStyle = '#78350f';
    roundedRect(ctx, 200, 1085, 680, 44, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#451a03';
    ctx.fillRect(240, 1129, 28, 125);
    ctx.fillRect(812, 1129, 28, 125);

    // Stacked parchment manuscripts tied with alta crimson ribbon
    for (let m = 0; m < 3; m++) {
      ctx.fillStyle = '#f5ecd7';
      roundedRect(ctx, 470, 1068 - m * 16, 130, 16, 4);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#be123c';
    ctx.fillRect(528, 1036, 14, 48);

    // Brass desk lamp + warm glow cone
    ctx.save();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.2)';
    ctx.beginPath();
    ctx.moveTo(325, 995);
    ctx.lineTo(445, 1085);
    ctx.lineTo(255, 1085);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(295, 1085);
    ctx.lineTo(318, 995);
    ctx.lineTo(348, 995);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(308, 995);
    ctx.lineTo(372, 995);
    ctx.lineTo(356, 955);
    ctx.lineTo(324, 955);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (setId === 'parchment_map_table') {
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    ctx.fillRect(-500, 1245, 2080, 700);
    ctx.beginPath();
    ctx.moveTo(-500, 1245);
    ctx.lineTo(1580, 1245);
    ctx.stroke();
  } else {
    const isNight = setId === 'room_night';
    ctx.fillStyle = isNight ? '#1e293b' : '#d6b48c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    ctx.fillRect(-500, 1245, 2080, 700);
    ctx.beginPath();
    ctx.moveTo(-500, 1245);
    ctx.lineTo(1580, 1245);
    ctx.stroke();

    // Shared desk/table in midground
    ctx.fillStyle = isNight ? '#475569' : '#c08457';
    roundedRect(ctx, 210, 1085, 660, 46, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isNight ? '#334155' : '#9c6644';
    ctx.fillRect(250, 1131, 28, 130);
    ctx.strokeRect(250, 1131, 28, 130);
    ctx.fillRect(802, 1131, 28, 130);
    ctx.strokeRect(802, 1131, 28, 130);

    // Living steaming mug on desk
    drawSteamingMug(ctx, 540, 1085, tSec);

    // Warm desk lamp on night set
    if (isNight) {
      ctx.save();
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = INK_W;
      ctx.beginPath();
      ctx.moveTo(280, 1085);
      ctx.lineTo(310, 995);
      ctx.lineTo(345, 995);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(298, 995);
      ctx.lineTo(368, 995);
      ctx.lineTo(350, 955);
      ctx.lineTo(316, 955);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
  ctx.restore();
}

function renderStageForeground(
  ctx: CanvasRenderingContext2D,
  setId: StoryStageSetId,
  cam: CameraPose,
  tSec: number,
): void {
  // Layer 3C: Subtle foreground framing silhouettes (1.18x parallax)
  ctx.save();
  applyCameraTransform(ctx, { ...cam, focusX: 540 + cam.panDeltaX * 1.18 });
  const sway = Math.sin(tSec * 1.6) * 8;
  ctx.fillStyle =
    setId === 'open_sky'
      ? '#15803d'
      : isBengalStageSet(setId)
        ? '#451a03'
        : '#1e293b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = INK_W;
  ctx.globalAlpha = 0.88;

  // Left subtle plant frond silhouette
  ctx.beginPath();
  ctx.moveTo(-120, 1580);
  ctx.quadraticCurveTo(35 + sway, 1380, 115 + sway, 1455);
  ctx.quadraticCurveTo(10, 1540, -120, 1660);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right foreground rim leaf/object
  ctx.beginPath();
  ctx.moveTo(1200, 1580);
  ctx.quadraticCurveTo(1045 - sway, 1390, 968 - sway, 1470);
  ctx.quadraticCurveTo(1070, 1550, 1200, 1660);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Layer 2: Alive Articulated 2D Puppet Rigs
// ---------------------------------------------------------------------------

interface ResolvedArmAngles {
  frontShoulder: number;
  frontElbow: number;
  backShoulder: number;
  backElbow: number;
  headTilt: number;
  bodyLean: number;
}

function gestureAngles(gesture: PuppetGesture): ResolvedArmAngles {
  switch (gesture) {
    case 'point':
      return {
        frontShoulder: 0.52,
        frontElbow: 1.02,
        backShoulder: 0.08,
        backElbow: 0.22,
        headTilt: 0.06,
        bodyLean: 0.05,
      };
    case 'offer':
      return {
        frontShoulder: 0.42,
        frontElbow: 0.96,
        backShoulder: 0.52,
        backElbow: 0.92,
        headTilt: 0.04,
        bodyLean: 0.04,
      };
    case 'shock':
      return {
        frontShoulder: 0.72,
        frontElbow: 1.82,
        backShoulder: 0.85,
        backElbow: 1.68,
        headTilt: -0.09,
        bodyLean: -0.07,
      };
    case 'crossed':
      return {
        frontShoulder: 0.24,
        frontElbow: 1.28,
        backShoulder: -0.18,
        backElbow: -1.18,
        headTilt: -0.05,
        bodyLean: -0.03,
      };
    case 'facepalm':
      return {
        frontShoulder: 0.95,
        frontElbow: 2.08,
        backShoulder: 0.1,
        backElbow: 0.25,
        headTilt: 0.14,
        bodyLean: 0.04,
      };
    case 'idle':
    default:
      return {
        frontShoulder: 0.12,
        frontElbow: 0.28,
        backShoulder: 0.16,
        backElbow: 0.24,
        headTilt: 0,
        bodyLean: 0,
      };
  }
}

function interpolatePose(
  prev: StoryCharacterBeatState,
  curr: StoryCharacterBeatState,
  localT: number,
  tSec: number,
  seed: number,
): ResolvedArmAngles {
  const fromA = gestureAngles(prev.gesture ?? 'idle');
  const toA = gestureAngles(curr.gesture ?? 'idle');
  const spring = backOut(clamp01(localT / 0.38));
  const sway = Math.sin(tSec * 2.2 + seed) * 0.045;
  const talkEnergy = curr.speaking ? Math.sin(tSec * 12 + seed) * 0.08 : 0;

  return {
    frontShoulder: lerp(fromA.frontShoulder, toA.frontShoulder, spring) + sway + talkEnergy,
    frontElbow: lerp(fromA.frontElbow, toA.frontElbow, spring) - sway * 0.6,
    backShoulder: lerp(fromA.backShoulder, toA.backShoulder, spring) - sway,
    backElbow: lerp(fromA.backElbow, toA.backElbow, spring) + sway * 0.5,
    headTilt: lerp(fromA.headTilt, toA.headTilt, spring) + (curr.speaking ? Math.sin(tSec * 7.5) * 0.035 : 0),
    bodyLean: lerp(fromA.bodyLean, toA.bodyLean, spring),
  };
}

function drawPuppetFx(
  ctx: CanvasRenderingContext2D,
  fx: PuppetFxType,
  tSec: number,
  localT: number,
): void {
  if (fx === 'none') return;
  const pop = backOut(clamp01(localT / 0.3));
  ctx.save();
  ctx.scale(pop, pop);

  if (fx === 'sweat') {
    const dropY = Math.sin(tSec * 5) * 4;
    ctx.translate(76, -86 + dropY);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(16, 4, 0, 18);
    ctx.quadraticCurveTo(-16, 4, 0, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (fx === 'tear') {
    const drip = (tSec * 26) % 24;
    ctx.translate(36, -12 + drip * 0.4);
    ctx.fillStyle = '#60a5fa';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (fx === 'sparkle') {
    const spin = Math.sin(tSec * 4) * 0.25;
    const pulse = 0.85 + Math.sin(tSec * 7) * 0.18;
    ctx.translate(-82, -96);
    ctx.rotate(spin);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.lineTo(Math.cos(a + Math.PI / 4) * 7, Math.sin(a + Math.PI / 4) * 7);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (fx === 'angry_mark') {
    const throb = 0.9 + Math.sin(tSec * 10) * 0.14;
    ctx.translate(64, -84);
    ctx.scale(throb, throb);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(6, 4);
      ctx.quadraticCurveTo(10, 10, 18, 8);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawPuppetCharacter(
  ctx: CanvasRenderingContext2D,
  char: StoryCharacterSpec,
  prevState: StoryCharacterBeatState,
  currState: StoryCharacterBeatState,
  localT: number,
  tSec: number,
  blurred: boolean,
  lookTiltRad = 0,
): void {
  const seed = hashSeed(char.id);
  const scale = char.scale ?? 1.0;
  const facing = char.facing ?? 1;
  const mood = currState.mood ?? 'neutral';
  const speaking = Boolean(currState.speaking);
  const gesture = currState.gesture ?? 'idle';
  const isIdle = !speaking && gesture === 'idle';
  const breathBob = Math.sin(tSec * 2.2 + seed) * (isIdle ? 2.2 : 4.2);
  const pose = interpolatePose(prevState, currState, localT, tSec, seed);

  // Subtle damped squash-and-stretch (±6% over 0.25s with backOut) when gesture changes
  const gestureChanged = (prevState.gesture ?? 'idle') !== gesture;
  let popScaleX = 1;
  let popScaleY = 1;
  if (gestureChanged && localT < 0.26) {
    const p = clamp01(localT / 0.25);
    const pulse = Math.sin(p * Math.PI) * (backOut(p) * 0.9 - 0.35);
    const delta = Math.max(-0.06, Math.min(0.06, pulse * 0.08));
    popScaleY = 1 + delta;
    popScaleX = 1 / popScaleY;
  }

  // Auto eye-blink every 2.6 - 4.0s deterministically per puppet
  const blinkCycle = 2.6 + (seed % 140) * 0.01;
  const blinkPhase = (tSec + seed * 0.37) % blinkCycle;
  const isBlinking = blinkPhase > blinkCycle - 0.14;

  ctx.save();
  if (blurred) {
    ctx.filter = 'blur(4px)';
    ctx.globalAlpha = 0.82;
  }

  ctx.translate(char.baseX, char.baseY);
  ctx.scale(scale * facing * popScaleX, scale * popScaleY);

  // Ground ambient + dual foot contact shadows
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 76, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-26, -1, 22, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(26, -1, 22, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  const pants = char.pantsColor ?? '#334155';
  drawCapsuleLimb(ctx, -22, -135, -26, -10, 26, pants);
  drawCapsuleLimb(ctx, 22, -135, 26, -10, 26, pants);

  // Upper body group (leans & breathes)
  ctx.save();
  ctx.translate(0, -130 + breathBob);
  ctx.rotate(pose.bodyLean);

  const drawArticulatedArm = (
    shX: number,
    shY: number,
    shoulderAngle: number,
    elbowAngle: number,
    isFront: boolean,
  ): void => {
    const upperLen = 62;
    const foreLen = 58;
    const elX = shX + Math.sin(shoulderAngle) * upperLen;
    const elY = shY + Math.cos(shoulderAngle) * upperLen;
    const foreAng = shoulderAngle + elbowAngle;
    const hdX = elX + Math.sin(foreAng) * foreLen;
    const hdY = elY + Math.cos(foreAng) * foreLen;
    const cuffX = lerp(elX, hdX, 0.3);
    const cuffY = lerp(elY, hdY, 0.3);
    const sleeveThick = isFront ? 24 : 22;
    const foreThick = isFront ? 17 : 16;

    // 1. Clean forearm + hand segment (skin tone, torso stroke width)
    drawCapsuleLimb(ctx, cuffX, cuffY, hdX, hdY, foreThick, char.skinColor);

    ctx.save();
    ctx.fillStyle = char.skinColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    ctx.beginPath();
    ctx.arc(hdX, hdY, isFront ? 15.5 : 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 2. Continuous shirtColor sleeve covering shoulder -> elbow -> cuff (no pale tube elbow)
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = INK;
    ctx.lineWidth = sleeveThick + INK_W * 2;
    ctx.beginPath();
    ctx.moveTo(shX, shY);
    ctx.lineTo(elX, elY);
    ctx.lineTo(cuffX, cuffY);
    ctx.stroke();

    // Solid rounded shoulder cap anchored inside torso silhouette (eliminates shoulder gap/ring)
    if (isFront) {
      ctx.fillStyle = char.shirtColor;
      ctx.beginPath();
      ctx.arc(shX, shY, sleeveThick * 0.5 + INK_W + 1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = char.shirtColor;
    ctx.lineWidth = sleeveThick;
    ctx.beginPath();
    ctx.moveTo(shX, shY);
    ctx.lineTo(elX, elY);
    ctx.lineTo(cuffX, cuffY);
    ctx.stroke();

    // Anime-lite 2-tone cel shadow crescent & thin sunlit rim along sleeve
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.lineWidth = sleeveThick * 0.32;
    ctx.beginPath();
    ctx.moveTo(shX - 2, shY + 3);
    ctx.lineTo(elX - 2, elY + 3);
    ctx.lineTo(cuffX - 2, cuffY + 3);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 251, 235, 0.36)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(shX + 3, shY - 4);
    ctx.lineTo(elX + 3, elY - 4);
    ctx.lineTo(cuffX + 3, cuffY - 4);
    ctx.stroke();

    // Subtle outer shoulder cap seam matching torso stroke width
    if (isFront) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = INK_W;
      ctx.beginPath();
      ctx.arc(shX, shY, sleeveThick * 0.5 + 1.5, Math.PI * 0.9, Math.PI * 1.55);
      ctx.stroke();
    }
    ctx.restore();
  };

  // Back arm (anchored behind far torso shoulder)
  drawArticulatedArm(44, -124, pose.backShoulder, pose.backElbow, false);

  // Torso (bold flat cartoon sweater/jacket/kurta/saree + 2-tone cel shading)
  ctx.fillStyle = char.shirtColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = INK_W;
  roundedRect(ctx, -56, -152, 112, 162, 34);
  ctx.fill();

  ctx.save();
  roundedRect(ctx, -56, -152, 112, 162, 34);
  ctx.clip();
  // Hard 2-tone shadow crescent along back/bottom edge
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.beginPath();
  ctx.ellipse(-28, -56, 48, 92, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-58, -14, 116, 28);
  // Thin sunlit rim edge on facing/upper contour
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.34)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(22, -148);
  ctx.quadraticCurveTo(54, -144, 52, -48);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = INK_W;
  roundedRect(ctx, -56, -152, 112, 162, 34);
  ctx.stroke();

  // Attire trim & heritage details (backwards-compatible default 'plain')
  const attire = char.attire ?? 'plain';
  if (attire === 'kurta') {
    // Crisp standing collar + embroidered central placket + hem trim
    ctx.fillStyle = char.accentColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    roundedRect(ctx, -18, -154, 36, 16, 6);
    ctx.fill();
    ctx.stroke();
    roundedRect(ctx, -8, -138, 16, 56, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    [-126, -112, -98].forEach((by) => {
      ctx.beginPath();
      ctx.arc(0, by, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-48, -6, 96, 8);
  } else if (attire === 'saree') {
    // Diagonal pleated saree pallu drape + crimson/gold border trim
    ctx.save();
    roundedRect(ctx, -56, -152, 112, 162, 34);
    ctx.clip();
    ctx.fillStyle = char.accentColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-48, -152);
    ctx.lineTo(-10, -152);
    ctx.lineTo(58, -18);
    ctx.lineTo(58, 12);
    ctx.lineTo(14, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold-and-crimson border edge (par)
    ctx.strokeStyle = '#be123c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-44, -152);
    ctx.lineTo(22, 12);
    ctx.stroke();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-36, -152);
    ctx.lineTo(30, 12);
    ctx.stroke();
    ctx.restore();
    // Re-stroke torso outline cleanly
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    roundedRect(ctx, -56, -152, 112, 162, 34);
    ctx.stroke();
  } else if (attire === 'shawl') {
    // Cozy folded uttariya shawl across shoulders + striped border
    ctx.fillStyle = char.accentColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-54, -138);
    ctx.quadraticCurveTo(0, -108, 54, -138);
    ctx.lineTo(54, -104);
    ctx.quadraticCurveTo(0, -76, -54, -104);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    roundedRect(ctx, 18, -110, 26, 98, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#be123c';
    ctx.fillRect(20, -28, 22, 8);
  } else {
    // Default clean collar / accent stripe
    ctx.fillStyle = char.accentColor;
    ctx.beginPath();
    ctx.moveTo(-26, -152);
    ctx.lineTo(26, -152);
    ctx.lineTo(0, -118);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Neck + Head
  ctx.save();
  ctx.translate(0, -162);
  ctx.rotate(pose.headTilt + lookTiltRad);

  // Neck
  ctx.fillStyle = char.skinColor;
  ctx.fillRect(-15, -18, 30, 32);
  ctx.strokeRect(-15, -18, 30, 32);

  // Back hair for bob/bun
  if (char.hairStyle === 'bob') {
    ctx.fillStyle = char.hairColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    roundedRect(ctx, -74, -138, 148, 128, 56);
    ctx.fill();
    ctx.stroke();
  } else if (char.hairStyle === 'bun') {
    ctx.fillStyle = char.hairColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    // Soft rounded back hair silhouette cradling the nape
    ctx.beginPath();
    ctx.ellipse(-6, -86, 68, 72, 0, Math.PI * 0.65, Math.PI * 2.15);
    ctx.fill();
    ctx.stroke();
    // Plush rounded chignon bun + warm floral/gold band
    ctx.beginPath();
    ctx.arc(-50, -112, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(-40, -110, 22, Math.PI * 0.68, Math.PI * 1.48);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
  }

  // Head oval with anime-lite 2-tone cel shadow crescent & thin sunlit rim edge
  ctx.fillStyle = char.skinColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = INK_W;
  ctx.beginPath();
  ctx.ellipse(0, -76, 62, 68, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, -76, 62, 68, 0, 0, Math.PI * 2);
  ctx.clip();
  // Hard cel-shadow crescent on lower-back cheek/jaw
  ctx.fillStyle = 'rgba(120, 53, 15, 0.14)';
  ctx.beginPath();
  ctx.ellipse(-28, -56, 46, 58, 0.25, 0, Math.PI * 2);
  ctx.fill();
  // Thin sunlit rim along front-upper face contour
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.42)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(-3, -78, 59, 65, 0, -Math.PI * 0.45, Math.PI * 0.28);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = INK_W;
  ctx.beginPath();
  ctx.ellipse(0, -76, 62, 68, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Warm cheek blush
  ctx.fillStyle = mood === 'angry' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(244, 114, 182, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-26, -54, 12, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(34, -54, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair front crown
  ctx.fillStyle = char.hairColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = INK_W;
  if (char.hairStyle === 'cap') {
    ctx.beginPath();
    ctx.arc(0, -104, 62, Math.PI, 0);
    ctx.lineTo(86, -104);
    ctx.lineTo(62, -92);
    ctx.lineTo(-62, -92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (char.hairStyle === 'bun') {
    // Soft rounded parted bangs curving smoothly around temples (no flat cap visor)
    ctx.beginPath();
    ctx.arc(0, -90, 64, Math.PI * 1.04, Math.PI * 1.96);
    ctx.quadraticCurveTo(36, -104, 8, -124);
    ctx.quadraticCurveTo(-24, -106, -64, -82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, -98, 64, Math.PI * 0.98, Math.PI * 2.02);
    ctx.quadraticCurveTo(22, -112, -26, -104);
    ctx.quadraticCurveTo(-50, -100, -64, -96);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Eyes (shifted toward facing front)
  const eyePositions = [-14, 24];
  eyePositions.forEach((ex) => {
    const ey = -78;
    if (isBlinking) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - 11, ey);
      ctx.lineTo(ex + 11, ey);
      ctx.stroke();
    } else {
      const eyeScaleY = mood === 'shocked' ? 1.24 : mood === 'smug' ? 0.72 : 1.0;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 12, 14 * eyeScaleY, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pupil
      const pupilR = mood === 'shocked' ? 4.4 : 6.4;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + 3, ey + (mood === 'sad' ? 2 : 0), pupilR, 0, Math.PI * 2);
      ctx.fill();

      // 2 crisp white anime specular shine dots
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + 5.2, ey - 3.6, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 0.6, ey + 2.8, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sharp anime-lite eyebrows per mood + slight speaking bounce
    const speakBrowBounce = speaking ? -Math.abs(Math.sin(tSec * 13.5 + seed)) * 3.8 : Math.sin(tSec * 2.2 + seed) * 0.8;
    const moodBrowOffset =
      mood === 'shocked'
        ? -5.5
        : mood === 'happy'
          ? -2.5
          : mood === 'angry'
            ? 2.5
            : mood === 'sad'
              ? 1.5
              : 0;
    const browY = ey + speakBrowBounce + moodBrowOffset;
    ctx.strokeStyle = INK;
    ctx.lineWidth = mood === 'angry' || mood === 'smug' ? 4.8 : 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (mood === 'angry') {
      const tilt = ex < 0 ? 10 : -10;
      ctx.moveTo(ex - 13, browY - 21 - tilt * 0.55);
      ctx.lineTo(ex + 13, browY - 21 + tilt * 0.55);
    } else if (mood === 'shocked') {
      ctx.moveTo(ex - 12, browY - 19);
      ctx.lineTo(ex + 1, browY - 29);
      ctx.lineTo(ex + 12, browY - 20);
    } else if (mood === 'sad') {
      const tilt = ex < 0 ? -6 : 6;
      ctx.moveTo(ex - 12, browY - 18 - tilt * 0.5);
      ctx.lineTo(ex + 12, browY - 18 + tilt * 0.5);
    } else if (mood === 'smug') {
      if (ex > 0) {
        ctx.moveTo(ex - 12, browY - 26);
        ctx.lineTo(ex + 13, browY - 19);
      } else {
        ctx.moveTo(ex - 11, browY - 18);
        ctx.lineTo(ex + 11, browY - 21);
      }
    } else {
      ctx.moveTo(ex - 10, browY - 20);
      ctx.lineTo(ex + 10, browY - 20);
    }
    ctx.stroke();
  });

  // Glasses optional
  if (char.glasses) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    roundedRect(ctx, -30, -94, 32, 30, 8);
    ctx.stroke();
    roundedRect(ctx, 8, -94, 32, 30, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, -80);
    ctx.lineTo(8, -80);
    ctx.stroke();
  }

  // Mouth (animated phoneme lip-sync when speaking, else mood expression)
  const mx = 6;
  const my = -38;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  if (speaking) {
    // 3-shape phoneme lip-sync cycling cleanly: closed -> medium oval -> wide open
    const step = Math.floor(tSec * 12.5 + seed * 0.7) % 4;
    const shapeIdx = step === 3 ? 1 : step; // 0: closed, 1: medium, 2: wide, 3: medium
    if (shapeIdx === 0) {
      ctx.beginPath();
      ctx.moveTo(mx - 10, my);
      ctx.lineTo(mx + 11, my);
      ctx.stroke();
    } else if (shapeIdx === 1) {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(mx, my, 12, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(mx, my + 1, 14.5, 13.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.ellipse(mx, my + 6.5, 8, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mood === 'happy' || mood === 'smug') {
    ctx.beginPath();
    ctx.arc(mx, my - 4, mood === 'smug' ? 12 : 15, 0.15, Math.PI - 0.35);
    ctx.stroke();
  } else if (mood === 'shocked') {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(mx, my + 2, 10, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'sad' || mood === 'angry') {
    ctx.beginPath();
    ctx.arc(mx, my + 12, 13, Math.PI + 0.35, Math.PI * 2 - 0.35);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(mx - 10, my);
    ctx.lineTo(mx + 12, my);
    ctx.stroke();
  }

  // Pop-in emotion FX
  drawPuppetFx(ctx, currState.fx ?? 'none', tSec, localT);

  ctx.restore(); // end head

  // Front arm (anchored inside solid rounded shoulder cap on torso)
  drawArticulatedArm(-26, -118, pose.frontShoulder, pose.frontElbow, true);

  ctx.restore(); // end upper body
  ctx.restore(); // end puppet
}

// ---------------------------------------------------------------------------
// Layer 4: Thought Bubbles & Animated Props (spring `backOut`)
// ---------------------------------------------------------------------------

function wrapSimpleLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

interface PropBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function computeActivePropBounds(
  prop: StoryPropSpec,
  localT: number,
  durationSec: number,
): PropBox {
  const spring = Math.max(0.25, backOut(clamp01(localT / 0.35)));
  const travel = easeInOutCubic(localT / Math.max(0.4, durationSec * 0.72));
  const isChart = prop.kind === 'chart';
  const px = isChart ? 540 : prop.toX !== undefined ? lerp(prop.fromX, prop.toX, travel) : prop.fromX;
  let py = isChart
    ? 635
    : prop.toY !== undefined
      ? lerp(prop.fromY, prop.toY, travel)
      : prop.fromY;

  if (prop.kind === 'falling_item') {
    py += easeInOutCubic(localT / Math.max(0.5, durationSec * 0.8)) * 180;
  }

  const s = (isChart ? Math.min(640 / 310, (prop.scale ?? 1.0) * 1.42) : prop.scale ?? 1.0) * spring;
  let halfW = 110 * s;
  let halfH = 110 * s;
  if (prop.kind === 'scroll') {
    halfW = 152 * s;
    halfH = 116 * s;
  } else if (prop.kind === 'chart') {
    halfW = 155 * s;
    halfH = 135 * s;
  } else if (prop.kind === 'note') {
    halfW = 118 * s;
    halfH = 124 * s;
  } else if (prop.kind === 'envelope') {
    halfW = 100 * s;
    halfH = 66 * s;
  } else if (prop.kind === 'warning_x') {
    halfW = 66 * s;
    halfH = 66 * s;
  } else if (prop.kind === 'falling_item') {
    halfW = 48 * s;
    halfH = 48 * s;
  }

  const clampedPx = isChart
    ? px
    : Math.max(40 + halfW, Math.min(STORY_WIDTH - 40 - halfW, px));
  const clampedPy = isChart
    ? py
    : Math.max(110 + halfH, Math.min(STORY_CAPTION_BOTTOM_MAX - 25 - halfH, py));

  return {
    left: clampedPx - halfW,
    top: clampedPy - halfH,
    right: clampedPx + halfW,
    bottom: clampedPy + halfH,
  };
}

function drawThoughtBubble(
  ctx: CanvasRenderingContext2D,
  char: StoryCharacterSpec,
  text: string,
  localT: number,
  tSec: number,
  propBounds?: PropBox,
): void {
  const scale = backOut(clamp01(localT / 0.36));
  const sqP = clamp01(localT / 0.25);
  const sqDelta = localT < 0.26 ? Math.sin(sqP * Math.PI) * (backOut(sqP) * 0.9 - 0.35) * 0.06 : 0;
  const floatY = Math.sin(tSec * 2.8) * 5;
  const w = 290;
  const h = 132;
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const minCenterX = 40 + halfW;
  const maxCenterX = STORY_WIDTH - 40 - halfW;
  const minCenterY = 110 + halfH;
  const maxCenterY = STORY_CAPTION_BOTTOM_MAX - 40 - halfH;

  const charScale = char.scale ?? 1.0;
  const headTopY = char.baseY - 454 * charScale;
  let bx = Math.max(minCenterX, Math.min(maxCenterX, char.baseX + (char.facing ?? 1) * 45));
  let by = Math.max(minCenterY, Math.min(maxCenterY, headTopY - 125)) + floatY;

  // Automatically avoid overlap with active prop box (at least 24px clearance)
  if (propBounds) {
    const clearance = 24;
    const overlapsH = bx + halfW > propBounds.left - clearance && bx - halfW < propBounds.right + clearance;
    const overlapsV = by + halfH > propBounds.top - clearance && by - halfH < propBounds.bottom + clearance;
    if (overlapsH && overlapsV) {
      const shiftedUpY = propBounds.top - clearance - halfH;
      if (shiftedUpY >= minCenterY) {
        by = shiftedUpY;
      } else {
        const propCenterX = (propBounds.left + propBounds.right) * 0.5;
        const pushLeft = char.baseX <= propCenterX;
        const altX = pushLeft
          ? propBounds.left - clearance - halfW
          : propBounds.right + clearance + halfW;
        if (altX >= minCenterX && altX <= maxCenterX) {
          bx = altX;
        } else {
          bx = Math.max(minCenterX, Math.min(maxCenterX, altX));
          by = Math.max(minCenterY, shiftedUpY);
        }
      }
    }
  }

  bx = Math.max(minCenterX, Math.min(maxCenterX, bx));
  by = Math.max(minCenterY, Math.min(maxCenterY, by));

  const headTargetX = char.baseX + (char.facing ?? 1) * 18;
  const headTargetY = headTopY - 12;
  const dxDot = Math.max(-75, Math.min(75, headTargetX - bx));
  const dyDot = Math.max(halfH + 14, Math.min(130, headTargetY - by));

  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(scale * (1 - sqDelta), scale * (1 + sqDelta));

  // Leading thought cloud dots
  ctx.fillStyle = '#fffdf7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(dxDot * 0.72, dyDot * 0.86, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(dxDot * 0.42, halfH + (dyDot - halfH) * 0.4, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fluffy scalloped cloud bubble
  ctx.fillStyle = '#fffdf7';
  roundedRect(ctx, -w * 0.5, -h * 0.5, w, h, 46);
  ctx.fill();
  ctx.stroke();

  // Text inside bubble
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = wrapSimpleLines(ctx, text, w - 42, 2);
  const startY = lines.length === 2 ? -18 : 0;
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, 0, startY + idx * 34);
  });
  ctx.restore();
}

function drawAnimatedProp(
  ctx: CanvasRenderingContext2D,
  prop: StoryPropSpec,
  localT: number,
  durationSec: number,
  tSec: number,
  bengalTheme = false,
): void {
  const spring = backOut(clamp01(localT / 0.35));
  const sqP = clamp01(localT / 0.25);
  const sqDelta = localT < 0.26 ? Math.sin(sqP * Math.PI) * (backOut(sqP) * 0.9 - 0.35) * 0.06 : 0;
  const travel = easeInOutCubic(localT / Math.max(0.4, durationSec * 0.72));
  const isChart = prop.kind === 'chart';

  const rawPx = isChart ? 540 : prop.toX !== undefined ? lerp(prop.fromX, prop.toX, travel) : prop.fromX;
  const rawPy = isChart
    ? 635 + Math.sin(tSec * 3.1) * 4
    : (prop.toY !== undefined ? lerp(prop.fromY, prop.toY, travel) : prop.fromY) +
      Math.sin(tSec * 3.1) * 5;
  const chartScale = isChart ? Math.min(640 / 310, (prop.scale ?? 1.0) * 1.42) : prop.scale ?? 1.0;
  const baseScale = chartScale * spring;
  const propHalfW = (prop.kind === 'scroll' ? 152 : prop.kind === 'note' ? 118 : 110) * chartScale;
  const propHalfH = (prop.kind === 'scroll' ? 116 : prop.kind === 'note' ? 124 : 110) * chartScale;
  const px = isChart
    ? rawPx
    : Math.max(40 + propHalfW, Math.min(STORY_WIDTH - 40 - propHalfW, rawPx));
  const py = isChart
    ? rawPy
    : Math.max(110 + propHalfH, Math.min(STORY_CAPTION_BOTTOM_MAX - 25 - propHalfH, rawPy));

  ctx.save();
  ctx.translate(px, py);
  ctx.scale(baseScale * (1 - sqDelta), baseScale * (1 + sqDelta));

  if (prop.kind === 'note') {
    ctx.rotate(-0.08 + Math.sin(tSec * 2.5) * 0.03);
    ctx.fillStyle = '#fef9c3';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    roundedRect(ctx, -108, -114, 216, 228, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    roundedRect(ctx, -88, -94, 176, 38, 8);
    ctx.fill();

    const noteLabel = prop.label ?? 'NOTE';
    let labelSize = 23;
    ctx.font = `700 ${labelSize}px "JetBrains Mono", monospace`;
    while (labelSize > 14 && ctx.measureText(noteLabel).width > 158) {
      labelSize -= 1;
      ctx.font = `700 ${labelSize}px "JetBrains Mono", monospace`;
    }
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(noteLabel, 0, -74);

    const noteSublabel = prop.sublabel ?? '';
    let subSize = 36;
    ctx.font = `800 ${subSize}px "Barlow Condensed", sans-serif`;
    while (subSize > 18 && ctx.measureText(noteSublabel).width > 180) {
      subSize -= 1;
      ctx.font = `800 ${subSize}px "Barlow Condensed", sans-serif`;
    }
    ctx.fillStyle = '#dc2626';
    ctx.fillText(noteSublabel, 0, 8);

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-72, 58);
    ctx.lineTo(72, 58);
    ctx.moveTo(-72, 80);
    ctx.lineTo(36, 80);
    ctx.stroke();
  } else if (prop.kind === 'scroll') {
    // Unrolling aged parchment decree with brass/wood rollers & crimson wax seal
    const unroll = easeOutCubic(clamp01(localT / 0.48));
    const halfH = 44 + unroll * 68;
    ctx.rotate(-0.03 + Math.sin(tSec * 2.1) * 0.015);

    ctx.fillStyle = '#f5ecd7';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = INK_W;
    roundedRect(ctx, -126, -halfH, 252, halfH * 2, 10);
    ctx.fill();
    ctx.stroke();

    // Top & bottom turned wooden/brass scroll rollers
    [-halfH, halfH].forEach((ry) => {
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      roundedRect(ctx, -144, ry - 12, 288, 24, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#d97706';
      roundedRect(ctx, -152, ry - 8, 16, 16, 4);
      ctx.fill();
      ctx.stroke();
      roundedRect(ctx, 136, ry - 8, 16, 16, 4);
      ctx.fill();
      ctx.stroke();
    });

    if (unroll > 0.35) {
      const scrollTitle = String(prop.label ?? 'ROYAL DECREE');
      let titleSize = 26;
      ctx.font = `800 ${titleSize}px "Barlow Condensed", "Plus Jakarta Sans", sans-serif`;
      while (titleSize > 15 && ctx.measureText(scrollTitle).width > 224) {
        titleSize -= 1;
        ctx.font = `800 ${titleSize}px "Barlow Condensed", "Plus Jakarta Sans", sans-serif`;
      }
      ctx.fillStyle = '#451a03';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(scrollTitle, 0, -28);

      if (prop.sublabel) {
        const scrollSub = String(prop.sublabel);
        let subSize = 20;
        ctx.font = `700 ${subSize}px "Plus Jakarta Sans", sans-serif`;
        while (subSize > 12 && ctx.measureText(scrollSub).width > 224) {
          subSize -= 1;
          ctx.font = `700 ${subSize}px "Plus Jakarta Sans", sans-serif`;
        }
        ctx.fillStyle = '#be123c';
        ctx.fillText(scrollSub, 0, 8);
      }

      // Crimson wax seal stamped in lower right
      const sealPop = backOut(clamp01((localT - 0.22) / 0.28));
      if (sealPop > 0.05) {
        ctx.save();
        ctx.translate(76, 48);
        ctx.scale(sealPop, sealPop);
        ctx.fillStyle = '#be123c';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  } else if (prop.kind === 'envelope') {
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    roundedRect(ctx, -96, -62, 192, 124, 14);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-94, -58);
    ctx.lineTo(0, 10);
    ctx.lineTo(94, -58);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 8, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (prop.kind === 'chart') {
    ctx.fillStyle = bengalTheme ? '#f5ecd7' : '#ffffff';
    ctx.strokeStyle = bengalTheme ? '#451a03' : INK;
    ctx.lineWidth = INK_W;
    roundedRect(ctx, -155, -135, 310, 270, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = bengalTheme ? '#1e1b18' : INK;
    const headerText = prop.label ?? 'COST BREAKDOWN';
    const maxHeaderW = 238;
    let headerSize = 20;
    ctx.font = `700 ${headerSize}px "Plus Jakarta Sans", sans-serif`;
    while (headerSize > 14 && ctx.measureText(headerText).width > maxHeaderW) {
      headerSize -= 1;
      ctx.font = `700 ${headerSize}px "Plus Jakarta Sans", sans-serif`;
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(headerText, -126, -110);

    const heritagePalette = ['#1e293b', '#d97706', '#be123c'];
    const bars = Array.isArray(prop.bars) ? prop.bars.slice(0, 3) : [];
    const maxRawVal = Math.max(...bars.map((item) => Math.max(0, Number(item?.value) || 0)), 0);
    bars.forEach((b, idx) => {
      const yRow = -58 + idx * 62;
      const grow = easeOutCubic((localT - idx * 0.14) / 0.55);
      const barLabel = String(b?.label ?? '');
      let barLabelSize = 20;
      ctx.font = `600 ${barLabelSize}px "Plus Jakarta Sans", sans-serif`;
      while (barLabelSize > 14 && ctx.measureText(barLabel).width > 248) {
        barLabelSize -= 1;
        ctx.font = `600 ${barLabelSize}px "Plus Jakarta Sans", sans-serif`;
      }
      ctx.fillStyle = bengalTheme ? '#451a03' : '#334155';
      ctx.fillText(barLabel, -126, yRow);

      const rawVal = Math.max(0, Number(b?.value) || 0);
      const normPct =
        maxRawVal > 0 && maxRawVal <= 1
          ? rawVal * 100
          : maxRawVal > 100
            ? (rawVal / maxRawVal) * 100
            : Math.min(100, rawVal);

      ctx.fillStyle = bengalTheme ? '#e4d1aa' : '#e2e8f0';
      roundedRect(ctx, -126, yRow + 26, 252, 22, 11);
      ctx.fill();
      ctx.fillStyle = bengalTheme ? (b.color || heritagePalette[idx % heritagePalette.length]) : b.color;
      roundedRect(ctx, -126, yRow + 26, Math.max(22, 252 * (normPct / 100) * grow), 22, 11);
      ctx.fill();
      ctx.strokeStyle = bengalTheme ? '#451a03' : INK;
      ctx.lineWidth = 3;
      ctx.stroke();
    });
  } else if (prop.kind === 'warning_x') {
    const pulse = 1 + Math.sin(tSec * 8) * 0.06;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-24, -24);
    ctx.lineTo(24, 24);
    ctx.moveTo(24, -24);
    ctx.lineTo(-24, 24);
    ctx.stroke();
  } else if (prop.kind === 'falling_item') {
    const fallDrop = easeInOutCubic(localT / Math.max(0.5, durationSec * 0.8)) * 180;
    ctx.translate(0, fallDrop);
    const flipAngle = localT * 4.2;
    const cosFlip = Math.cos(flipAngle);
    const absScaleX = Math.max(0.14, Math.abs(cosFlip));
    const isBackFace = cosFlip < 0;

    ctx.save();
    ctx.scale(absScaleX, 1);
    ctx.fillStyle = isBackFace ? '#f59e0b' : '#fbbf24';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = isBackFace ? '#fef3c7' : '#d97706';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 35, 0, Math.PI * 2);
    ctx.stroke();

    if (absScaleX > 0.24) {
      ctx.fillStyle = INK;
      ctx.font = '800 36px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(prop.label ?? '$', 0, 2);
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawYearBadge(
  ctx: CanvasRenderingContext2D,
  yearBadge: string,
  localT: number,
): void {
  const pop = backOut(clamp01(localT / 0.3));
  const sweep = easeOutCubic(clamp01((localT - 0.08) / 0.38));
  ctx.save();
  // Top-left safe zone (left=44, top=120, size=192x68 -> clears right-side Dhaka map label)
  ctx.translate(44 + 96, 120 + 34);
  ctx.scale(pop, pop);

  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 4;
  roundedRect(ctx, -96, -34, 192, 68, 34);
  ctx.fill();
  ctx.stroke();

  // Animated brass/amber marker highlighter sweep under yearBadge
  if (sweep > 0.01) {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.36)';
    roundedRect(ctx, -70, 8, 140 * sweep, 10, 5);
    ctx.fill();
  }

  let badgeSize = 34;
  ctx.font = `800 ${badgeSize}px "JetBrains Mono", monospace`;
  while (badgeSize > 18 && ctx.measureText(yearBadge).width > 164) {
    badgeSize -= 1;
    ctx.font = `800 ${badgeSize}px "JetBrains Mono", monospace`;
  }
  ctx.fillStyle = '#f5ecd7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(yearBadge, 0, 1);
  ctx.restore();
}

function drawMapHighlightBanner(
  ctx: CanvasRenderingContext2D,
  highlightLabel: string,
  localT: number,
  hasYearBadge = false,
): void {
  const pop = backOut(clamp01(localT / 0.32));
  const sweep = easeOutCubic(clamp01((localT - 0.1) / 0.42));
  const startX = hasYearBadge ? 252 : 44;
  const maxBannerW = STORY_WIDTH - 44 - startX;
  ctx.save();
  ctx.font = '800 28px "Barlow Condensed", "Plus Jakarta Sans", sans-serif';
  const textW = ctx.measureText(highlightLabel).width;
  const pillW = Math.min(maxBannerW, Math.min(640, textW + 52));
  const pillH = 64;

  ctx.translate(startX + pillW / 2, 120 + 34);
  ctx.scale(pop, pop);

  ctx.fillStyle = '#f5ecd7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  roundedRect(ctx, -pillW / 2, -pillH / 2, pillW, pillH, 16);
  ctx.fill();
  ctx.stroke();

  // Animated brass/amber marker highlighter sweep under highlightLabel
  if (sweep > 0.01) {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.52)';
    const barW = Math.min(pillW - 28, textW + 12) * sweep;
    roundedRect(ctx, -barW / 2, 6, barW, 13, 5);
    ctx.fill();
  }

  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(highlightLabel, 0, 0, pillW - 32);
  ctx.restore();
}

function drawAnimeShockSpeedLines(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  localT: number,
  tSec: number,
): void {
  const fade = localT < 0.9 ? 1 - clamp01((localT - 0.45) / 0.45) * 0.45 : 0.55;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.48)';
  ctx.lineCap = 'round';
  const rays = 14;
  for (let i = 0; i < rays; i++) {
    const angle = (i / rays) * Math.PI * 2 + 0.14 * Math.sin(tSec * 9 + i);
    const r0 = 135 + (i % 3) * 26;
    const r1 = 360 + (i % 2) * 85;
    ctx.lineWidth = i % 2 === 0 ? 5.5 : 3.5;
    ctx.globalAlpha = fade * (i % 2 === 0 ? 0.72 : 0.45);
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * r0, Math.sin(angle) * r0);
    ctx.lineTo(Math.cos(angle) * r1, Math.sin(angle) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Layer 5: Word-by-Word Dark-Pill Captions (MarginV=315 Safe Zone)
// ---------------------------------------------------------------------------

function drawWordByWordPillCaption(
  ctx: CanvasRenderingContext2D,
  captions: StoryCaptionLine[],
  tSec: number,
): void {
  const active = captions.find((c) => tSec >= c.t && tSec < c.t + c.dur);
  if (!active) return;

  const words = active.text.split(/\s+/).filter(Boolean);
  if (!words.length) return;

  const localT = tSec - active.t;
  const wordIndex = Math.min(
    words.length - 1,
    Math.floor((localT / Math.max(0.2, active.dur)) * words.length),
  );
  const fade = Math.min(easeOutCubic(localT / 0.14), clamp01((active.dur - localT) / 0.14));

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.font = '800 42px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const maxLineW = 840;
  const spaceW = ctx.measureText(' ').width + 4;
  // Build wrapped rows tracking original word index
  const rows: Array<Array<{ word: string; idx: number; w: number }>> = [[]];
  let currentRowW = 0;

  words.forEach((word, idx) => {
    const w = ctx.measureText(word).width;
    const needed = rows[rows.length - 1].length > 0 ? w + spaceW : w;
    if (currentRowW + needed > maxLineW && rows[rows.length - 1].length > 0 && rows.length < 3) {
      rows.push([{ word, idx, w }]);
      currentRowW = w;
    } else {
      rows[rows.length - 1].push({ word, idx, w });
      currentRowW += needed;
    }
  });

  const rowWidths = rows.map((r) =>
    r.reduce((acc, item, i) => acc + item.w + (i > 0 ? spaceW : 0), 0),
  );
  const pillW = Math.min(920, Math.max(360, Math.max(...rowWidths) + 72));
  const lineH = 56;
  const padY = 24;
  const pillH = rows.length * lineH + padY * 2;
  const pillX = (STORY_WIDTH - pillW) * 0.5;
  const pillY = STORY_CAPTION_BOTTOM_MAX - 24 - pillH; // strictly clears MarginV=315

  ctx.fillStyle = 'rgba(15, 20, 30, 0.86)';
  roundedRect(ctx, pillX, pillY, pillW, pillH, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  rows.forEach((row, rIdx) => {
    const rW = rowWidths[rIdx];
    let wx = STORY_WIDTH * 0.5 - rW * 0.5;
    const wy = pillY + padY + rIdx * lineH + lineH * 0.5;
    row.forEach((item, wIdx) => {
      const isSpoken = item.idx === wordIndex;
      const isPast = item.idx < wordIndex;
      if (isSpoken) {
        // Subtle warm glow plate behind active word
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        roundedRect(ctx, wx - 8, wy - 24, item.w + 16, 48, 10);
        ctx.fill();
      }
      ctx.fillStyle = isSpoken ? '#f59e0b' : isPast ? '#ffffff' : 'rgba(248, 250, 252, 0.72)';
      ctx.fillText(item.word, wx, wy);
      wx += item.w + (wIdx < row.length - 1 ? spaceW : 0);
    });
  });

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Layer 6: Cliffhanger Blur End-Card
// ---------------------------------------------------------------------------

function drawCliffhangerEndCard(
  ctx: CanvasRenderingContext2D,
  endCard: StoryEndCardSpec,
  tSec: number,
  sourceCanvas: HTMLCanvasElement,
): void {
  if (tSec < endCard.startSec) return;
  const localT = tSec - endCard.startSec;
  const fade = easeOutCubic(localT / 0.35);

  ctx.save();
  // Capture & blur the underlying final frame
  const snap = document.createElement('canvas');
  snap.width = STORY_WIDTH;
  snap.height = STORY_HEIGHT;
  const sctx = snap.getContext('2d');
  if (sctx) {
    sctx.drawImage(sourceCanvas, 0, 0);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.filter = 'blur(12px)';
    ctx.drawImage(snap, -20, -20, STORY_WIDTH + 40, STORY_HEIGHT + 40);
    ctx.restore();
  }

  // Dark editorial blur scrim
  ctx.fillStyle = `rgba(11, 17, 32, ${0.68 * fade})`;
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);

  // Teaser question centered cleanly above caption safe zone
  const qScale = 0.92 + 0.08 * backOut(clamp01(localT / 0.42));
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(STORY_WIDTH * 0.5, 760);
  ctx.scale(qScale, qScale);

  ctx.font = '800 72px "Barlow Condensed", "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const qLines = wrapSimpleLines(ctx, endCard.question, 840, 3);
  const startY = -((qLines.length - 1) * 82) * 0.5;
  qLines.forEach((line, idx) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.strokeText(line, 0, startY + idx * 82);
    ctx.fillText(line, 0, startY + idx * 82);
  });

  if (endCard.subtitle) {
    ctx.font = '600 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(endCard.subtitle, 0, startY + qLines.length * 82 + 24);
  }
  ctx.restore();

  // Staggered fade-in CTA pills (`Like`, `Share`, `Follow`)
  const pills = endCard.ctaPills?.length ? endCard.ctaPills : ['Like', 'Share', 'Follow'];
  const pillColors = ['#f59e0b', '#22d3ee', '#fb7185'];
  const totalW = pills.length * 220 + (pills.length - 1) * 24;
  const startX = (STORY_WIDTH - totalW) * 0.5;

  pills.forEach((label, idx) => {
    const delay = 0.25 + idx * 0.18;
    const pProgress = clamp01((localT - delay) / 0.34);
    if (pProgress <= 0) return;
    const pop = backOut(pProgress);
    const px = startX + idx * 244 + 110;
    const py = 1040;

    ctx.save();
    ctx.globalAlpha = clamp01(pProgress * 1.4);
    ctx.translate(px, py);
    ctx.scale(pop, pop);

    ctx.fillStyle = pillColors[idx % pillColors.length];
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    roundedRect(ctx, -110, -40, 220, 80, 40);
    ctx.fill();
    ctx.stroke();

    ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#0b1120';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase(), 0, 2);
    ctx.restore();
  });

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Public 6-Layer Story Entry Point
// ---------------------------------------------------------------------------

export function getActiveStoryShot(
  story: StoryReelSpec,
  tSec: number,
): { shot: StoryShotSpec; prevShot: StoryShotSpec; index: number; localT: number } {
  const shots = story.shots;
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    if (tSec >= s.startSec && tSec < s.startSec + s.durationSec) {
      return {
        shot: s,
        prevShot: i > 0 ? shots[i - 1] : s,
        index: i,
        localT: Math.max(0, tSec - s.startSec),
      };
    }
  }
  const lastIdx = Math.max(0, shots.length - 1);
  const last = shots[lastIdx];
  return {
    shot: last,
    prevShot: lastIdx > 0 ? shots[lastIdx - 1] : last,
    index: lastIdx,
    localT: Math.max(0, tSec - last.startSec),
  };
}

export function renderStoryStageFrame(
  ctx: CanvasRenderingContext2D,
  story: StoryReelSpec,
  captions: StoryCaptionLine[],
  tSec: number,
  durationSec: number,
  opts: { burnInCaptions?: boolean; showSafeZoneOverlay?: boolean } = {},
): void {
  const { burnInCaptions = true, showSafeZoneOverlay = false } = opts;
  const clampedT = Math.max(0, Math.min(durationSec, tSec));

  if (ctx.canvas.width !== STORY_WIDTH || ctx.canvas.height !== STORY_HEIGHT) {
    ctx.canvas.width = STORY_WIDTH;
    ctx.canvas.height = STORY_HEIGHT;
  }

  const { shot, prevShot, index, localT } = getActiveStoryShot(story, clampedT);
  const cam = computeSmoothCamera(story, clampedT, index, localT);
  const activeStageSet = shot.stageSet ?? story.stageSet;
  const bengalTheme = isBengalStageSet(activeStageSet);
  const isChartPropActive = shot.prop?.kind === 'chart';

  // Layer 3A + 3B: Parallax stage set background & midground
  renderStageBackground(ctx, activeStageSet, cam, clampedT, localT, shot.mapOverlay, isChartPropActive);

  // Full-stage translucent dark scrim over backdrop/map when chart prop is active
  if (isChartPropActive) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
    ctx.restore();
  }

  // Identify active speaker so idle listeners tilt subtly toward them
  const speakerChar = story.characters.find((c) => shot.characters[c.id]?.speaking);

  // Determine close-up focus character (for DOF background blur)
  const isCloseUp = shot.camera === 'left_closeup' || shot.camera === 'right_closeup';
  const inferredFocusId =
    shot.focusCharId ??
    (shot.camera === 'left_closeup'
      ? story.characters[0]?.id
      : shot.camera === 'right_closeup'
        ? story.characters[1]?.id
        : undefined);

  // World-space camera transform for Layer 2 (puppets) & Layer 4 (props + thought bubbles)
  ctx.save();
  applyCameraTransform(ctx, cam);

  // Sort characters so blurred background characters draw behind sharp focused character
  const orderedChars = [...story.characters].sort((a, b) => {
    const aFocus = a.id === inferredFocusId ? 1 : 0;
    const bFocus = b.id === inferredFocusId ? 1 : 0;
    return aFocus - bFocus;
  });

  // Anime-lite radial speed lines behind focal/shocked character when shocked or warning_x active
  const shockedChar = orderedChars.find((c) => shot.characters[c.id]?.mood === 'shocked');
  const hasShockImpact = Boolean(shockedChar || shot.prop?.kind === 'warning_x');
  if (hasShockImpact) {
    const focalChar =
      shockedChar ??
      orderedChars.find((c) => c.id === inferredFocusId) ??
      orderedChars[0];
    if (focalChar) {
      drawAnimeShockSpeedLines(
        ctx,
        focalChar.baseX,
        focalChar.baseY - 270 * (focalChar.scale ?? 1),
        localT,
        clampedT,
      );
    }
  }

  orderedChars.forEach((char) => {
    const currState = shot.characters[char.id] ?? {};
    const prevState = prevShot.characters[char.id] ?? currState;
    const blurred = Boolean(isCloseUp && inferredFocusId && char.id !== inferredFocusId);
    const lookTiltRad =
      !currState.speaking && speakerChar && speakerChar.id !== char.id
        ? Math.sign(speakerChar.baseX - char.baseX) * (char.facing ?? 1) * 0.055
        : 0;
    drawPuppetCharacter(ctx, char, prevState, currState, localT, clampedT, blurred, lookTiltRad);
  });

  // Layer 4A: Animated Props
  const activePropBounds = shot.prop
    ? computeActivePropBounds(shot.prop, localT, shot.durationSec)
    : undefined;
  if (shot.prop) {
    drawAnimatedProp(ctx, shot.prop, localT, shot.durationSec, clampedT, bengalTheme);
  }

  // Layer 4B: Thought Bubbles (spring backOut pop-in above character, avoiding active prop box)
  orderedChars.forEach((char) => {
    const currState = shot.characters[char.id];
    if (currState?.thought) {
      drawThoughtBubble(ctx, char, currState.thought, localT, clampedT, activePropBounds);
    }
  });

  ctx.restore(); // end world camera

  // Layer 3C: Foreground framing parallax
  renderStageForeground(ctx, activeStageSet, cam, clampedT);

  // Cached procedural parchment paper grain overlay (~4% opacity) for non-static passes if needed
  if (bengalTheme && activeStageSet !== 'parchment_map_table') {
    // Grain already baked into static backdrop cache for all Bengal sets
  } else if (bengalTheme) {
    renderParchmentGrainOverlay(ctx);
  }

  // Optional Vox highlight header banner + top-left heritage brass/ink year pill
  if (shot.yearBadge) {
    drawYearBadge(ctx, shot.yearBadge, localT);
  }
  if (shot.mapOverlay?.highlightLabel) {
    drawMapHighlightBanner(ctx, shot.mapOverlay.highlightLabel, localT, Boolean(shot.yearBadge));
  }

  // Subtle 100ms white/gold anime impact flash on shot entry when shocked or warning_x triggers
  if (hasShockImpact && localT >= 0 && localT < 0.1) {
    const flashAlpha = (1 - localT / 0.1) * 0.34;
    ctx.save();
    ctx.fillStyle = `rgba(254, 240, 138, ${flashAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
    ctx.restore();
  }

  // Layer 6: Cliffhanger Blur End-Card (draws over scene when reached)
  const isEndCardActive = Boolean(story.endCard && clampedT >= story.endCard.startSec);
  if (isEndCardActive && story.endCard) {
    drawCliffhangerEndCard(ctx, story.endCard, clampedT, ctx.canvas);
  }

  // Layer 5: Word-by-word Dark-Pill Captions (hidden during blurred cliffhanger end-card)
  if (burnInCaptions && !isEndCardActive) {
    drawWordByWordPillCaption(ctx, captions, clampedT);
  }

  if (showSafeZoneOverlay) {
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(0, STORY_CAPTION_BOTTOM_MAX);
    ctx.lineTo(STORY_WIDTH, STORY_CAPTION_BOTTOM_MAX);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
    ctx.fillRect(0, STORY_CAPTION_BOTTOM_MAX, STORY_WIDTH, STORY_MARGIN_V);
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('MARGINV=315 SAFE LINE (1605px)', STORY_WIDTH - 24, STORY_CAPTION_BOTTOM_MAX + 34);
    ctx.restore();
  }
}
