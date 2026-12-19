import type { MaterialDebrisStyle, VisualFilterMode } from './types';

const INK = '#090d16';

/** Shared canonical 9:16 ground baseline matching skyline horizons & EW_SIGNAL_BLACKOUT (jy = 1480). */
export const STAGE_GROUND_Y = 1480;

export interface GroundedDrawOptions {
  /** Vertical distance from the subject's draw origin down to its wheel/tread/boot contact point (in local units before scale). */
  footOffset?: number;
  /** Uniform scale applied around the grounded anchor. */
  scale?: number;
  /** Horizontally mirror around X. */
  flipX?: boolean;
  /** Optional contact shadow ellipse radii (in screen units, drawn directly on groundY). */
  shadowRx?: number;
  shadowRy?: number;
  shadowAlpha?: number;
}

/**
 * Draws a vehicle, actor, or prop anchored cleanly to `groundY` (default `STAGE_GROUND_Y = 1480`)
 * with optional grounded contact shadow and isolated save/restore transform state.
 */
export function drawGrounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  drawFn: (ctx: CanvasRenderingContext2D) => void,
  opts: GroundedDrawOptions = {},
): void {
  const scale = opts.scale ?? 1;
  const footOffset = opts.footOffset ?? 0;
  ctx.save();
  try {
    if (opts.shadowRx && opts.shadowRx > 0) {
      const ry = opts.shadowRy ?? Math.max(6, opts.shadowRx * 0.16);
      ctx.fillStyle = `rgba(6, 10, 16, ${opts.shadowAlpha ?? 0.5})`;
      ctx.beginPath();
      ctx.ellipse(x, groundY, opts.shadowRx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.translate(x, groundY - footOffset * scale);
    if (opts.flipX || scale !== 1) {
      ctx.scale(opts.flipX ? -scale : scale, scale);
    }
    drawFn(ctx);
  } finally {
    ctx.restore();
  }
}

export type ForegroundSilhouetteStyle =
  | 'sandbag'
  | 'barrier'
  | 'concrete_barrier'
  | 'antenna'
  | 'girder'
  | 'truss';

export interface SmartCameraRigOpts {
  /** Base focal zoom (defaults to 1.24; clamped cleanly to 1.20..1.32 when zoomed). */
  zoom?: number;
  /** Optional focal X in canvas coords (defaults to w * 0.5). */
  focusX?: number;
  /** Optional focal Y in canvas coords (defaults to h * 0.46). */
  focusY?: number;
  /** Base pan X offset in pixels (50% shorter travel applied automatically). */
  panX?: number;
  /** Base pan Y offset in pixels (50% shorter travel applied automatically). */
  panY?: number;
  /** Pan travel amplitude X across beat (50% shorter travel applied). */
  panTravelX?: number;
  /** Pan travel amplitude Y across beat (50% shorter travel applied). */
  panTravelY?: number;
  /** Impact recoil shake amplitude in px (decays cleanly within 0.25s). */
  shakeAmp?: number;
  /** Normalized beat progress timestamps (0..1) where real impacts/shots fire. */
  impactTimes?: number[];
  /** Explicit glitch flag (strictly false by default — zero random CRT flicker). */
  glitch?: boolean;
  /** Visual post filter applied by applyVisualFilterPass. */
  visualFilter?: VisualFilterMode;
}

export interface CelShadedShapeOpts {
  strokeColor?: string;
  lineWidth?: number;
  shadowColor?: string;
  highlightColor?: string;
  shadowShiftY?: number;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

/**
 * Analytic damped harmonic spring settling smoothly from 0 -> 1 over time `tSec`.
 * Deterministic for any export frame timestamp with zero integrator state drift.
 */
export function springDamped(tSec: number, omega = 12, zeta = 0.82): number {
  if (tSec <= 0) return 0;
  const w = Math.max(0.5, omega);
  const z = Math.max(0.15, zeta);
  const wt = w * tSec;
  if (z < 0.999) {
    const wd = Math.sqrt(1 - z * z);
    const decay = Math.exp(-z * wt);
    return 1 - decay * (Math.cos(wd * wt) + (z / wd) * Math.sin(wd * wt));
  }
  return 1 - Math.exp(-wt) * (1 + wt);
}

/**
 * Analytic damped sinusoidal recoil impulse starting at 0 for `dtSec <= 0`.
 */
export function springImpulse(
  dtSec: number,
  amp = 1,
  decayRate = 9.5,
  freqHz = 7.5,
): number {
  if (dtSec <= 0 || dtSec > 1.2) return 0;
  return amp * Math.exp(-decayRate * dtSec) * Math.sin(dtSec * Math.PI * 2 * freqHz);
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Tighter 9:16 Smart-2D Camera Rig:
 * - Focal crop zoom within 1.20–1.32 with damped spring settle
 * - 50% shorter pan travel so active units stay locked cleanly inside the 9:16 window
 * - Damped sinusoidal spring impulse only at explicit impactTimes (never random jitter)
 * - Glitch strictly disabled unless opts.glitch === true
 */
export function applyCameraRig(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  dur: number,
  opts: SmartCameraRigOpts = {},
): void {
  const safeDur = Math.max(0.5, dur);
  const u = clamp01(t / safeDur);
  const s = easeInOutCubic(u);
  const entryEase = smoothstep(t / 0.35);
  const entrySpring = springDamped(t, 10.5, 0.86);

  const rawZoom = opts.zoom ?? 1.24;
  const baseZoom = Math.max(1.2, Math.min(1.32, rawZoom));
  const zoom = Math.min(1.32, baseZoom + Math.sin(s * Math.PI) * 0.028 - (1 - entrySpring) * 0.02);

  const cx = opts.focusX ?? w * 0.5;
  const cy = opts.focusY ?? h * 0.48;

  // 50% shorter pan travel than wide camera pans
  const travelX = (opts.panTravelX ?? 24) * 0.5;
  const travelY = (opts.panTravelY ?? 14) * 0.5;
  const basePanX = (opts.panX ?? 0) * 0.5;
  const basePanY = (opts.panY ?? 0) * 0.5;

  let dx = basePanX + (s - 0.5) * travelX * entryEase + Math.sin(t * 0.72) * 1.8 * entryEase;
  let dy = basePanY + (s - 0.5) * travelY * entryEase + Math.cos(t * 0.58) * 1.4 * entryEase;
  let rot = Math.sin(t * 0.45) * 0.0014 * entryEase;

  const shakeAmp = opts.shakeAmp ?? 9;
  const impacts = opts.impactTimes ?? [];
  for (let i = 0; i < impacts.length; i++) {
    const dtSec = (u - impacts[i]) * safeDur;
    if (dtSec > 0 && dtSec < 0.32) {
      const sign = i % 2 === 0 ? 1 : -1;
      dx += springImpulse(dtSec, sign * shakeAmp, 10.5, 7.2);
      dy += springImpulse(dtSec, shakeAmp * 0.65, 11.0, 5.8);
      rot += springImpulse(dtSec, sign * 0.004, 11.5, 6.2);
    }
  }

  ctx.translate(w * 0.5 + dx, h * 0.48 + dy);
  if (rot !== 0) ctx.rotate(rot);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
}

const smartFilterScanPatternCache = new Map<string, CanvasPattern>();
const smartFilterVignetteCache = new Map<string, HTMLCanvasElement>();

function getSmartScanPattern(
  ctx: CanvasRenderingContext2D,
  key: string,
  step: number,
  bandH: number,
  color: string,
): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  const cached = smartFilterScanPatternCache.get(key);
  if (cached) return cached;
  const tile = document.createElement('canvas');
  tile.width = 4;
  tile.height = step;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  tctx.fillStyle = color;
  tctx.fillRect(0, 0, 4, bandH);
  const pat = ctx.createPattern(tile, 'repeat');
  if (!pat) return null;
  smartFilterScanPatternCache.set(key, pat);
  return pat;
}

function getSmartFilterVignette(
  key: string,
  w: number,
  h: number,
  buildGrad: (vctx: CanvasRenderingContext2D) => CanvasGradient,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const fullKey = `${key}|${w}x${h}`;
  const cached = smartFilterVignetteCache.get(fullKey);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const vctx = canvas.getContext('2d');
  if (!vctx) return null;
  vctx.fillStyle = buildGrad(vctx);
  vctx.fillRect(0, 0, w, h);
  if (smartFilterVignetteCache.size >= 8) {
    const oldest = smartFilterVignetteCache.keys().next().value;
    if (oldest !== undefined) smartFilterVignetteCache.delete(oldest);
  }
  smartFilterVignetteCache.set(fullKey, canvas);
  return canvas;
}

/**
 * Post-render visual filter & optional glitch pass.
 * Glitch defaults strictly to `false` so zero random flicker ever appears unless enabled.
 */
export function applyVisualFilterPass(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  visualFilter: VisualFilterMode = 'none',
  glitch = false,
): void {
  if (visualFilter !== 'none') {
    ctx.save();
    if (visualFilter === 'nvg_green') {
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#071b0d';
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'source-over';
      const offset = Math.floor((t * 36) % 6);
      const pat = getSmartScanPattern(ctx, 'nvg', 6, 2, 'rgba(4, 18, 8, 0.2)');
      if (pat) {
        ctx.save();
        ctx.translate(0, offset);
        ctx.fillStyle = pat;
        ctx.fillRect(0, -offset, w, h + 6);
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(4, 18, 8, 0.2)';
        for (let sy = offset; sy < h; sy += 6) {
          ctx.fillRect(0, sy, w, 2);
        }
      }

      const vigCanvas = getSmartFilterVignette('nvg', w, h, (vctx) => {
        const vig = vctx.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.34, w * 0.5, h * 0.48, Math.max(w, h) * 0.62);
        vig.addColorStop(0, 'rgba(6, 20, 10, 0)');
        vig.addColorStop(0.74, 'rgba(4, 14, 7, 0.42)');
        vig.addColorStop(1, 'rgba(2, 6, 4, 0.9)');
        return vig;
      });
      if (vigCanvas) ctx.drawImage(vigCanvas, 0, 0);
    } else if (visualFilter === 'thermal_flir') {
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#2b3a4f';
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = 'rgba(255, 190, 92, 0.12)';
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'source-over';
      const pat = getSmartScanPattern(ctx, 'flir', 8, 1.5, 'rgba(8, 12, 18, 0.22)');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.fillStyle = 'rgba(8, 12, 18, 0.22)';
        for (let sy = 0; sy < h; sy += 8) {
          ctx.fillRect(0, sy, w, 1.5);
        }
      }
    } else if (visualFilter === 'gritty_16mm') {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#ddd3be';
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = 'rgba(180, 142, 86, 0.09)';
      ctx.fillRect(0, 0, w, h);

      // Deterministic subtle 16mm gate flecks (never random)
      ctx.globalCompositeOperation = 'source-over';
      const stepFrame = Math.floor(t * 24);
      for (let i = 0; i < 14; i++) {
        const gx = hash01(i * 17 + stepFrame * 3.1) * w;
        const gy = hash01(i * 29 + stepFrame * 5.7) * h;
        const r = 1 + (i % 2) * 0.9;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,248,230,0.16)' : 'rgba(24,20,16,0.22)';
        ctx.beginPath();
        ctx.arc(gx, gy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      const vigCanvas = getSmartFilterVignette('16mm', w, h, (vctx) => {
        const vig = vctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.68);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(12, 9, 6, 0.46)');
        return vig;
      });
      if (vigCanvas) ctx.drawImage(vigCanvas, 0, 0);
    } else if (visualFilter === 'comic_contrast') {
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = 'rgba(255, 250, 235, 0.16)';
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(9, 13, 22, 0.85)';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
    } else if (visualFilter === 'desaturated_flashback') {
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = 'rgba(203, 213, 225, 0.18)';
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'source-over';
      const vigCanvas = getSmartFilterVignette('flashback', w, h, (vctx) => {
        const vig = vctx.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.28, w * 0.5, h * 0.48, Math.max(w, h) * 0.65);
        vig.addColorStop(0, 'rgba(15, 23, 42, 0)');
        vig.addColorStop(1, 'rgba(15, 23, 42, 0.52)');
        return vig;
      });
      if (vigCanvas) ctx.drawImage(vigCanvas, 0, 0);
    }
    ctx.restore();
  }

  // Strictly opt-in glitch effect (glitch: false by default)
  if (glitch) {
    const pulse = Math.sin(t * 28) * Math.cos(t * 17);
    if (pulse > 0.35) {
      ctx.save();
      const bandY = ((Math.floor(t * 24) * 197) % Math.max(200, h - 120)) + 40;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.fillRect(0, bandY, w, 8);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
      ctx.fillRect(14, bandY + 12, w - 28, 4);
      ctx.restore();
    }
  }
}

/**
 * Grounded elliptical contact shadow beneath vehicles, props, and soldiers.
 */
export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.48,
): void {
  ctx.save();
  ctx.fillStyle = `rgba(4, 7, 14, ${alpha * 0.45})`;
  ctx.beginPath();
  ctx.ellipse(x + 8, y + ry * 0.28, rx * 1.12, ry * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(4, 7, 14, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * 2-tone cel-shaded polygon with hard shadow band, crisp top rim catchlight, and bold ink outline.
 */
export function drawCelShadedShape(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<readonly [number, number]>,
  baseColor: string,
  opts: CelShadedShapeOpts = {},
): void {
  if (points.length < 3) return;
  const strokeColor = opts.strokeColor ?? INK;
  const lineWidth = opts.lineWidth ?? 3.2;
  const shadowColor = opts.shadowColor ?? 'rgba(6, 10, 18, 0.32)';
  const highlightColor = opts.highlightColor ?? 'rgba(255, 255, 255, 0.38)';

  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, py] of points) {
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }
  const midY = opts.shadowShiftY ?? minY + (maxY - minY) * 0.56;

  ctx.save();
  ctx.beginPath();
  points.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();

  // Base lit fill
  ctx.fillStyle = baseColor;
  ctx.fill();

  // Clipped lower shadow band for crisp 2-tone cel lighting
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shadowColor;
  ctx.fillRect(-4096, midY, 8192, Math.max(4, maxY - midY + 40));

  // Crisp top-edge specular highlight rim
  ctx.strokeStyle = highlightColor;
  ctx.lineWidth = Math.max(1.8, lineWidth * 0.72);
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1] + 2);
  ctx.lineTo(points[1][0], points[1][1] + 2);
  ctx.stroke();
  ctx.restore();

  if (lineWidth > 0) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Fast-moving dark foreground occlusion layer sweeping across the bottom/side edge
 * for instant 2.5D parallax depth (kept below y=0.84 so captions stay unobstructed).
 */
export function drawForegroundSilhouette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  style: ForegroundSilhouetteStyle,
): void {
  ctx.save();
  const baseY = Math.round(h * 0.88);
  const darkFill = '#070b12';
  const rimCol = 'rgba(148, 163, 184, 0.24)';

  if (style === 'girder' || style === 'truss') {
    const period = Math.round(w * 0.44);
    const shift = (t * 420) % period;
    ctx.fillStyle = '#060a11';
    for (let gx = -period + (period - shift); gx < w + period; gx += period) {
      // Sweeping foreground diagonal truss beam + dark vertical I-beam passing the lens
      ctx.beginPath();
      ctx.moveTo(gx, h);
      ctx.lineTo(gx + 34, h);
      ctx.lineTo(gx + 135, Math.round(h * 0.22));
      ctx.lineTo(gx + 96, Math.round(h * 0.22));
      ctx.closePath();
      ctx.fill();

      ctx.fillRect(gx - 18, Math.round(h * 0.76), 28, Math.round(h * 0.25));
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx + 135, Math.round(h * 0.22));
      ctx.lineTo(gx + 34, h);
      ctx.stroke();
    }
    ctx.fillStyle = darkFill;
    ctx.fillRect(0, Math.round(h * 0.94), w, Math.round(h * 0.07));
    ctx.restore();
    return;
  }

  if (style === 'sandbag') {
    const step = 128;
    const shift = (t * 175) % step;
    for (let sx = -step - shift; sx < w + step; sx += step) {
      const yOff = Math.sin(sx * 0.03) * 8;
      ctx.fillStyle = '#090d14';
      ctx.beginPath();
      ctx.roundRect(sx, baseY + 26 + yOff, 114, 52, 20);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(sx + 48, baseY - 4 + yOff, 108, 46, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(214, 187, 146, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + 60, baseY - 2 + yOff);
      ctx.lineTo(sx + 142, baseY - 2 + yOff);
      ctx.stroke();
    }
    ctx.fillStyle = '#05070c';
    ctx.fillRect(0, baseY + 62, w, h - (baseY + 62));
    ctx.restore();
    return;
  }

  if (style === 'barrier' || style === 'concrete_barrier') {
    const period = 290;
    const shift = (t * 250) % period;
    for (let bx = -period + (period - shift); bx < w + period; bx += period) {
      ctx.fillStyle = '#080c14';
      ctx.beginPath();
      ctx.moveTo(bx, h);
      ctx.lineTo(bx + 18, baseY - 18);
      ctx.lineTo(bx + 92, baseY - 18);
      ctx.lineTo(bx + 114, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rimCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx + 18, baseY - 17);
      ctx.lineTo(bx + 92, baseY - 17);
      ctx.stroke();
    }
    ctx.fillStyle = '#05070c';
    ctx.fillRect(0, baseY + 46, w, h - (baseY + 46));
    ctx.restore();
    return;
  }

  // 'antenna': dark foreground fender edge + swaying whip antenna & tactical corner bezel
  const sway = Math.sin(t * 6.5) * 14 + Math.cos(t * 11.2) * 5;
  ctx.fillStyle = '#060a10';
  ctx.beginPath();
  ctx.moveTo(0, h - 185);
  ctx.lineTo(w * 0.24, h - 92);
  ctx.lineTo(w * 0.38, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#0a0f18';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(Math.round(w * 0.08), h - 140);
  ctx.quadraticCurveTo(Math.round(w * 0.09 + sway * 0.45), h * 0.62, Math.round(w * 0.11 + sway), h * 0.24);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(Math.round(w * 0.08) + 2, h - 140);
  ctx.quadraticCurveTo(Math.round(w * 0.09 + sway * 0.45) + 2, h * 0.62, Math.round(w * 0.11 + sway) + 2, h * 0.24);
  ctx.stroke();
  ctx.restore();
}

/**
 * Deterministic material-specific impact debris bursts:
 * "sand_clods" | "concrete_chunks" | "glass_shards" | "steel_sparks" | "water_plume"
 */
export function spawnMaterialDebris(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number,
  debrisStyle: MaterialDebrisStyle = 'sand_clods',
): void {
  const p = clamp01(progress);
  if (p <= 0 || p >= 1) return;
  const fade = 1 - p * p;

  ctx.save();
  if (debrisStyle === 'water_plume') {
    const colH = Math.sin(p * Math.PI) * 245;
    const g = ctx.createLinearGradient(x, y, x, y - Math.max(24, colH));
    g.addColorStop(0, `rgba(240, 249, 255, ${0.9 * fade})`);
    g.addColorStop(0.65, `rgba(125, 211, 252, ${0.72 * fade})`);
    g.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y - colH * 0.52, 26 + p * 42, Math.max(16, colH * 0.6), 0, 0, Math.PI * 2);
    ctx.fill();

    // Cascading droplet arcs
    for (let i = 0; i < 16; i++) {
      const side = (hash01(i * 11.3) - 0.5) * 2;
      const vx = side * (45 + hash01(i * 5.1) * 140);
      const vy = -(180 + hash01(i * 7.9) * 220);
      const px = x + vx * p;
      const py = y + vy * p + 260 * p * p;
      ctx.fillStyle = `rgba(224, 242, 254, ${0.88 * fade})`;
      ctx.beginPath();
      ctx.arc(px, py, 2.5 + (i % 3) * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Expanding surface foam ring
    ctx.strokeStyle = `rgba(224, 242, 254, ${0.78 * fade})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 28 + p * 110, 8 + p * 26, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (debrisStyle === 'steel_sparks') {
    for (let i = 0; i < 18; i++) {
      const ang = -Math.PI * 0.92 + hash01(i * 13.7) * Math.PI * 0.84;
      const spd = 120 + hash01(i * 23.1) * 220;
      const px = x + Math.cos(ang) * spd * p;
      const py = y + Math.sin(ang) * spd * p + 170 * p * p;
      const tx = px - Math.cos(ang) * 18;
      const ty = py - Math.sin(ang) * 18;
      ctx.strokeStyle = i % 2 === 0 ? `rgba(254, 240, 138, ${0.95 * fade})` : `rgba(249, 115, 22, ${0.9 * fade})`;
      ctx.lineWidth = i % 3 === 0 ? 3.2 : 2.0;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(px, py);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (debrisStyle === 'glass_shards') {
    for (let i = 0; i < 14; i++) {
      const vx = (hash01(i * 19.3) - 0.5) * 250;
      const vy = -(120 + hash01(i * 31.1) * 190);
      const px = x + vx * p;
      const py = y + vy * p + 250 * p * p;
      const sz = 6 + (i % 4) * 3.5;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(p * (4 + (i % 5) * 1.4) + i);
      ctx.fillStyle = i % 2 === 0 ? `rgba(224, 242, 254, ${0.88 * fade})` : `rgba(125, 211, 252, ${0.78 * fade})`;
      ctx.strokeStyle = `rgba(15, 23, 42, ${0.65 * fade})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-sz, -sz * 0.3);
      ctx.lineTo(sz * 0.9, 0);
      ctx.lineTo(-sz * 0.2, sz * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // 'sand_clods' or 'concrete_chunks'
  const isConcrete = debrisStyle === 'concrete_chunks';
  const dustColor = isConcrete ? `rgba(148, 163, 184, ${0.42 * fade})` : `rgba(180, 135, 82, ${0.46 * fade})`;
  ctx.fillStyle = dustColor;
  ctx.beginPath();
  ctx.ellipse(x, y - p * 34, 34 + p * 68, 22 + p * 38, 0, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 14; i++) {
    const vx = (hash01(i * 17.9) - 0.5) * 230;
    const vy = -(135 + hash01(i * 29.3) * 210);
    const px = x + vx * p;
    const py = y + vy * p + 290 * p * p;
    const sz = 5 + (i % 4) * 3.2;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(p * (3.2 + i) * (i % 2 === 0 ? 1 : -1));
    ctx.fillStyle = isConcrete
      ? i % 2 === 0
        ? `rgba(100, 116, 139, ${0.94 * fade})`
        : `rgba(71, 85, 105, ${0.94 * fade})`
      : i % 2 === 0
        ? `rgba(146, 102, 58, ${0.94 * fade})`
        : `rgba(92, 62, 34, ${0.94 * fade})`;
    ctx.strokeStyle = `rgba(9, 13, 22, ${0.82 * fade})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-sz, -sz * 0.55);
    ctx.lineTo(sz * 0.75, -sz * 0.75);
    ctx.lineTo(sz, sz * 0.5);
    ctx.lineTo(-sz * 0.4, sz * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
