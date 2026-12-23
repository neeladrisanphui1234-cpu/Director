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

export type StoryStageSetId = 'room_day' | 'room_night' | 'desk_office' | 'open_sky';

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
  | 'falling_item';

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

export interface StoryShotSpec {
  id: string;
  startSec: number;
  durationSec: number;
  camera: StoryCameraTarget;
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

  // Subtle living handheld drift so no camera hold ever feels dead
  const driftX = Math.sin(tSec * 0.85) * 8;
  const driftY = Math.cos(tSec * 0.65) * 6;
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

function renderStageBackground(
  ctx: CanvasRenderingContext2D,
  setId: StoryStageSetId,
  cam: CameraPose,
  tSec: number,
): void {
  ctx.save();
  // Layer 3A: Back Wall / Sky (0.28x parallax)
  ctx.save();
  applyCameraTransform(ctx, { ...cam, focusX: 540 + cam.panDeltaX * 0.28 });

  if (setId === 'open_sky') {
    const sky = ctx.createLinearGradient(0, -100, 0, 1450);
    sky.addColorStop(0, '#38bdf8');
    sky.addColorStop(0.55, '#bae6fd');
    sky.addColorStop(1, '#fef3c7');
    ctx.fillStyle = sky;
    ctx.fillRect(-500, -300, 2080, 1900);

    // Warm sun glow
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    ctx.beginPath();
    ctx.arc(880, 240, 74 + Math.sin(tSec * 2) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawDriftingClouds(ctx, tSec, false);

    // Soft distant hills
    ctx.fillStyle = '#86efac';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    ctx.beginPath();
    ctx.moveTo(-400, 1260);
    ctx.quadraticCurveTo(180, 1020, 620, 1180);
    ctx.quadraticCurveTo(1040, 1010, 1540, 1260);
    ctx.lineTo(1540, 1700);
    ctx.lineTo(-400, 1700);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const isNight = setId === 'room_night';
    const wallGrad = ctx.createLinearGradient(0, -200, 0, 1400);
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
    ctx.fillStyle = wallGrad;
    ctx.fillRect(-500, -300, 2080, 1800);

    // Window frame
    const wx = 170;
    const wy = 240;
    const ww = 310;
    const wh = 340;
    ctx.fillStyle = isNight ? '#0f172a' : '#bae6fd';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    roundedRect(ctx, wx, wy, ww, wh, 16);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    roundedRect(ctx, wx, wy, ww, wh, 16);
    ctx.clip();
    if (isNight) {
      // Twinkling stars & crescent moon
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
      // Soft animated clouds visible through window
      const cOff = (tSec * 14) % 360;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(wx + cOff - 30, wy + 120, 32, 0, Math.PI * 2);
      ctx.arc(wx + cOff + 5, wy + 112, 38, 0, Math.PI * 2);
      ctx.arc(wx + cOff + 38, wy + 122, 28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Window mullions
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.5, wy);
    ctx.lineTo(wx + ww * 0.5, wy + wh);
    ctx.moveTo(wx, wy + wh * 0.5);
    ctx.lineTo(wx + ww, wy + wh * 0.5);
    ctx.stroke();

    // Warm window light beam / night lamp cone
    ctx.save();
    ctx.fillStyle = isNight ? 'rgba(251, 191, 36, 0.14)' : 'rgba(255, 251, 235, 0.28)';
    ctx.beginPath();
    ctx.moveTo(wx + ww, wy + 20);
    ctx.lineTo(wx + ww + 340, wy + 520);
    ctx.lineTo(wx + 90, wy + 580);
    ctx.lineTo(wx, wy + wh);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Ticking wall clock & spinning fan
    drawTickingClock(ctx, 845, 340, 62, tSec);
    if (setId === 'room_day' || setId === 'desk_office') {
      drawSpinningFan(ctx, 560, 145, tSec);
    }

    // Whiteboard / shelf accent in office
    if (setId === 'desk_office') {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = INK_W;
      roundedRect(ctx, 560, 440, 290, 185, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(592, 540, 42, 58);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(654, 505, 42, 93);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(716, 472, 42, 126);
    }
  }
  ctx.restore();

  // Layer 3B: Midground floor & desk surface (0.65x parallax)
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
  ctx.fillStyle = setId === 'open_sky' ? '#15803d' : '#1e293b';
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
        frontShoulder: -1.15,
        frontElbow: -0.25,
        backShoulder: 0.45,
        backElbow: 0.55,
        headTilt: 0.06,
        bodyLean: 0.06,
      };
    case 'offer':
      return {
        frontShoulder: -0.78,
        frontElbow: -0.55,
        backShoulder: -0.55,
        backElbow: -0.6,
        headTilt: 0.04,
        bodyLean: 0.05,
      };
    case 'shock':
      return {
        frontShoulder: -2.05,
        frontElbow: -1.25,
        backShoulder: -2.15,
        backElbow: 1.25,
        headTilt: -0.09,
        bodyLean: -0.08,
      };
    case 'crossed':
      return {
        frontShoulder: 0.52,
        frontElbow: -1.75,
        backShoulder: -0.45,
        backElbow: 1.65,
        headTilt: -0.05,
        bodyLean: -0.03,
      };
    case 'facepalm':
      return {
        frontShoulder: -2.35,
        frontElbow: -1.75,
        backShoulder: 0.35,
        backElbow: 0.45,
        headTilt: 0.14,
        bodyLean: 0.04,
      };
    case 'idle':
    default:
      return {
        frontShoulder: 0.34,
        frontElbow: -0.36,
        backShoulder: -0.26,
        backElbow: -0.28,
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
): void {
  const seed = hashSeed(char.id);
  const scale = char.scale ?? 1.0;
  const facing = char.facing ?? 1;
  const breathBob = Math.sin(tSec * 2.2 + seed) * 5;
  const pose = interpolatePose(prevState, currState, localT, tSec, seed);
  const mood = currState.mood ?? 'neutral';
  const speaking = Boolean(currState.speaking);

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
  ctx.scale(scale * facing, scale);

  // Contact shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 74, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  const pants = char.pantsColor ?? '#334155';
  drawCapsuleLimb(ctx, -22, -135, -26, -10, 26, pants);
  drawCapsuleLimb(ctx, 22, -135, 26, -10, 26, pants);

  // Upper body group (leans & breathes)
  ctx.save();
  ctx.translate(0, -130 + breathBob);
  ctx.rotate(pose.bodyLean);

  // Back arm (behind torso)
  const shBackX = -42;
  const shBackY = -128;
  const elBackX = shBackX + Math.sin(pose.backShoulder) * 68;
  const elBackY = shBackY + Math.cos(pose.backShoulder) * 68;
  const hdBackX = elBackX + Math.sin(pose.backShoulder + pose.backElbow) * 60;
  const hdBackY = elBackY + Math.cos(pose.backShoulder + pose.backElbow) * 60;
  drawCapsuleLimb(ctx, shBackX, shBackY, elBackX, elBackY, 22, char.accentColor);
  drawCapsuleLimb(ctx, elBackX, elBackY, hdBackX, hdBackY, 20, char.accentColor);
  ctx.fillStyle = char.skinColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = INK_W;
  ctx.beginPath();
  ctx.arc(hdBackX, hdBackY, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Torso (bold flat cartoon sweater/jacket)
  ctx.fillStyle = char.shirtColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = INK_W;
  roundedRect(ctx, -56, -152, 112, 162, 34);
  ctx.fill();
  ctx.stroke();

  // Collar / accent stripe
  ctx.fillStyle = char.accentColor;
  ctx.beginPath();
  ctx.moveTo(-26, -152);
  ctx.lineTo(26, -152);
  ctx.lineTo(0, -118);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Neck + Head
  ctx.save();
  ctx.translate(0, -162);
  ctx.rotate(pose.headTilt);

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
    ctx.beginPath();
    ctx.arc(-44, -138, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Head oval
  ctx.fillStyle = char.skinColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = INK_W;
  ctx.beginPath();
  ctx.ellipse(0, -76, 62, 68, 0, 0, Math.PI * 2);
  ctx.fill();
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
      const pupilR = mood === 'shocked' ? 4.2 : 6.2;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + 3, ey + (mood === 'sad' ? 2 : 0), pupilR, 0, Math.PI * 2);
      ctx.fill();

      // Crisp eye sparkle highlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + 5, ey - 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eyebrows per mood
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (mood === 'angry') {
      const tilt = ex < 0 ? 7 : -7;
      ctx.moveTo(ex - 12, ey - 20 - tilt * 0.5);
      ctx.lineTo(ex + 12, ey - 20 + tilt * 0.5);
    } else if (mood === 'shocked') {
      ctx.arc(ex, ey - 22, 12, Math.PI * 1.15, Math.PI * 1.85);
    } else if (mood === 'sad') {
      const tilt = ex < 0 ? -6 : 6;
      ctx.moveTo(ex - 12, ey - 18 - tilt * 0.5);
      ctx.lineTo(ex + 12, ey - 18 + tilt * 0.5);
    } else if (mood === 'smug' && ex > 0) {
      ctx.moveTo(ex - 11, ey - 24);
      ctx.lineTo(ex + 11, ey - 21);
    } else {
      ctx.moveTo(ex - 10, ey - 20);
      ctx.lineTo(ex + 10, ey - 20);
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
    const ph = Math.abs(Math.sin(tSec * 22 + seed)) * 0.7 + Math.abs(Math.cos(tSec * 13)) * 0.3;
    const openH = 4 + ph * 14;
    const openW = 10 + (1 - ph * 0.35) * 8;
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(mx, my, openW, openH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Little tongue hint when wide open
    if (openH > 10) {
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.ellipse(mx, my + openH * 0.42, openW * 0.52, openH * 0.3, 0, 0, Math.PI * 2);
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

  // Front arm (in front of torso)
  const shFrontX = 34;
  const shFrontY = -126;
  const elFrontX = shFrontX + Math.sin(pose.frontShoulder) * 68;
  const elFrontY = shFrontY + Math.cos(pose.frontShoulder) * 68;
  const hdFrontX = elFrontX + Math.sin(pose.frontShoulder + pose.frontElbow) * 62;
  const hdFrontY = elFrontY + Math.cos(pose.frontShoulder + pose.frontElbow) * 62;
  drawCapsuleLimb(ctx, shFrontX, shFrontY, elFrontX, elFrontY, 24, char.shirtColor);
  drawCapsuleLimb(ctx, elFrontX, elFrontY, hdFrontX, hdFrontY, 22, char.shirtColor);
  ctx.fillStyle = char.skinColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = INK_W;
  ctx.beginPath();
  ctx.arc(hdFrontX, hdFrontY, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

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

function drawThoughtBubble(
  ctx: CanvasRenderingContext2D,
  char: StoryCharacterSpec,
  text: string,
  localT: number,
  tSec: number,
): void {
  const scale = backOut(clamp01(localT / 0.36));
  const floatY = Math.sin(tSec * 2.8) * 5;
  const bx = Math.max(210, Math.min(870, char.baseX + (char.facing ?? 1) * 45));
  const by = char.baseY - 468 + floatY;

  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(scale, scale);

  // Leading thought cloud dots
  ctx.fillStyle = '#fffdf7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-28, 102, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-14, 72, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fluffy scalloped cloud bubble
  const w = 290;
  const h = 132;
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
): void {
  const spring = backOut(clamp01(localT / 0.35));
  const travel = easeInOutCubic(localT / Math.max(0.4, durationSec * 0.72));
  const px = prop.toX !== undefined ? lerp(prop.fromX, prop.toX, travel) : prop.fromX;
  const py =
    (prop.toY !== undefined ? lerp(prop.fromY, prop.toY, travel) : prop.fromY) +
    Math.sin(tSec * 3.1) * 5;
  const baseScale = (prop.scale ?? 1.0) * spring;

  ctx.save();
  ctx.translate(px, py);
  ctx.scale(baseScale, baseScale);

  if (prop.kind === 'note') {
    ctx.rotate(-0.08 + Math.sin(tSec * 2.5) * 0.03);
    ctx.fillStyle = '#fef9c3';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    roundedRect(ctx, -84, -104, 168, 208, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    roundedRect(ctx, -64, -84, 128, 36, 8);
    ctx.fill();

    ctx.fillStyle = INK;
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(prop.label ?? 'INVOICE', 0, -65);
    ctx.font = '800 38px "Barlow Condensed", sans-serif';
    ctx.fillStyle = '#dc2626';
    ctx.fillText(prop.sublabel ?? '$45.00', 0, 12);

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-54, 54);
    ctx.lineTo(54, 54);
    ctx.moveTo(-54, 74);
    ctx.lineTo(24, 74);
    ctx.stroke();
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
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    roundedRect(ctx, -155, -135, 310, 270, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(prop.label ?? 'COST BREAKDOWN', -126, -112);

    const bars = prop.bars ?? [
      { label: 'Materials', value: 18, color: '#38bdf8' },
      { label: 'Ink', value: 24, color: '#f59e0b' },
      { label: 'Rush Fee', value: 92, color: '#ef4444' },
    ];
    bars.slice(0, 3).forEach((b, idx) => {
      const yRow = -58 + idx * 62;
      const grow = easeOutCubic((localT - idx * 0.14) / 0.55);
      ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#334155';
      ctx.fillText(b.label, -126, yRow);

      ctx.fillStyle = '#e2e8f0';
      roundedRect(ctx, -126, yRow + 26, 252, 22, 11);
      ctx.fill();
      ctx.fillStyle = b.color;
      roundedRect(ctx, -126, yRow + 26, Math.max(22, 252 * (b.value / 100) * grow), 22, 11);
      ctx.fill();
      ctx.strokeStyle = INK;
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
    ctx.rotate(localT * 3.8);
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '800 38px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(prop.label ?? '$', 0, 2);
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

  // Layer 3A + 3B: Parallax stage set background & midground
  renderStageBackground(ctx, story.stageSet, cam, clampedT);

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

  orderedChars.forEach((char) => {
    const currState = shot.characters[char.id] ?? {};
    const prevState = prevShot.characters[char.id] ?? currState;
    const blurred = Boolean(isCloseUp && inferredFocusId && char.id !== inferredFocusId);
    drawPuppetCharacter(ctx, char, prevState, currState, localT, clampedT, blurred);
  });

  // Layer 4A: Animated Props
  if (shot.prop) {
    drawAnimatedProp(ctx, shot.prop, localT, shot.durationSec, clampedT);
  }

  // Layer 4B: Thought Bubbles (spring backOut pop-in above character)
  orderedChars.forEach((char) => {
    const currState = shot.characters[char.id];
    if (currState?.thought) {
      drawThoughtBubble(ctx, char, currState.thought, localT, clampedT);
    }
  });

  ctx.restore(); // end world camera

  // Layer 3C: Foreground framing parallax
  renderStageForeground(ctx, story.stageSet, cam, clampedT);

  // Layer 6: Cliffhanger Blur End-Card (draws over scene when reached)
  if (story.endCard && clampedT >= story.endCard.startSec) {
    drawCliffhangerEndCard(ctx, story.endCard, clampedT, ctx.canvas);
  }

  // Layer 5: Word-by-word Dark-Pill Captions (always cleanly inside MarginV=315 safe zone)
  if (burnInCaptions) {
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
