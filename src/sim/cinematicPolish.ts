/**
 * Flagship Cinematic Polish Engine (`src/sim/cinematicPolish.ts`)
 *
 * Provides cohesive documentary-grade cinematography, cached offscreen grain/vignette/shafts,
 * multi-layer atmospheric horizons, grounded contact shadows, subtle gimbal breathing,
 * and crisp impact blooms — all with zero per-frame allocations and zero shadowBlur.
 */

import type { BeatGrade, StylePreset } from './types';

export const CINEMATIC_PALETTE = {
  shadowSlate: '#0A1220',
  midSlate: '#172233',
  skyTop: '#060B14',
  horizonMist: '#26384E',
  cyan: '#2CE8F5',
  crimson: '#E23E3E',
  amber: '#F5C542',
  rimSteel: 'rgba(208, 224, 240, 0.52)',
  rimCyan: 'rgba(44, 232, 245, 0.72)',
  rimCrimson: 'rgba(226, 62, 62, 0.72)',
  rimAmber: 'rgba(245, 197, 66, 0.72)',
} as const;

export interface CinematicGradeOpts {
  /** Global grade strength 0..1 (default 0.88). */
  intensity?: number;
  /** Warm amber/crimson threat highlight emphasis 0..1 (default 0.35). */
  threatWarmth?: number;
  /** Active visual style pack so NVG/FLIR/Neon stay crisp. */
  stylePreset?: StylePreset;
  /** Active beat grade override (NVG_GREEN, FLIR_WHOT, NOIR_BORDER, STANDARD). */
  beatGrade?: BeatGrade;
  /** Enable subtle volumetric light shafts & horizon haze behind HUD (default true). */
  lightShafts?: boolean;
  /** Animated film grain opacity (default 0.046). */
  grainAlpha?: number;
  /** Edge radial vignette strength 0..1 (default 0.54). */
  vignetteStrength?: number;
  /** Normalized horizon Y fraction (default 0.56). */
  horizonFrac?: number;
}

export interface LayeredHorizonOpts {
  skyTop?: string;
  skyMid?: string;
  horizonGlow?: string;
  groundTop?: string;
  groundBottom?: string;
  ridgeFar?: string;
  ridgeMid?: string;
  hazeColor?: string;
  accentColor?: string;
  accentAlpha?: number;
  ridgeAmplitude?: number;
  parallaxSpeed?: number;
  showSky?: boolean;
  showGround?: boolean;
  seed?: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) ? null : [r, g, b];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) ? null : [r, g, b];
  }
  return null;
}

function rgbaColor(color: string, alpha: number): string {
  const a = clamp01(alpha).toFixed(3);
  if (color.startsWith('#')) {
    const rgb = hexToRgb(color);
    if (rgb) return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
  }
  return color;
}

// ============================================================================
// Startup-Cached Offscreen Noise, Vignette, and Volumetric Light Shafts
// ============================================================================

const GRAIN_TILE_SIZE = 192;
let cachedGrainTile: HTMLCanvasElement | null = null;
const grainPatternCache = new WeakMap<CanvasRenderingContext2D, CanvasPattern>();

const MAX_POST_CACHE = 6;
const vignetteTileCache = new Map<string, HTMLCanvasElement>();
const shaftTileCache = new Map<string, HTMLCanvasElement>();

function setBoundedCache(
  cache: Map<string, HTMLCanvasElement>,
  key: string,
  canvas: HTMLCanvasElement,
): void {
  if (cache.size >= MAX_POST_CACHE) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) {
      const old = cache.get(oldest);
      if (old) {
        old.width = 0;
        old.height = 0;
      }
      cache.delete(oldest);
    }
  }
  cache.set(key, canvas);
}

function getCachedGrainTile(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedGrainTile) return cachedGrainTile;

  const canvas = document.createElement('canvas');
  canvas.width = GRAIN_TILE_SIZE;
  canvas.height = GRAIN_TILE_SIZE;
  const gctx = canvas.getContext('2d');
  if (!gctx) return null;

  // Seeded deterministic PRNG (Mulberry32) so 60fps preview & deterministic MP4 export match cleanly
  let seed = 0x5f3759df;
  const nextRand = (): number => {
    seed = (seed + 0x6d2b79f5) | 0;
    let z = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };

  if (typeof gctx.createImageData === 'function') {
    const img = gctx.createImageData(GRAIN_TILE_SIZE, GRAIN_TILE_SIZE);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      // Triangular distribution around neutral 128 for soft silver-halide film grain
      const grain = Math.round(128 + (nextRand() + nextRand() - 1) * 58);
      data[i] = grain;
      data[i + 1] = grain;
      data[i + 2] = Math.min(255, grain + 4);
      data[i + 3] = 255;
    }
    gctx.putImageData(img, 0, 0);
  } else {
    gctx.fillStyle = '#808084';
    gctx.fillRect(0, 0, GRAIN_TILE_SIZE, GRAIN_TILE_SIZE);
    for (let y = 0; y < GRAIN_TILE_SIZE; y += 2) {
      for (let x = 0; x < GRAIN_TILE_SIZE; x += 2) {
        const v = Math.round(108 + nextRand() * 44);
        gctx.fillStyle = `rgb(${v},${v},${v + 3})`;
        gctx.fillRect(x, y, 2, 2);
      }
    }
  }

  cachedGrainTile = canvas;
  return cachedGrainTile;
}

function getCachedVignetteTile(w: number, h: number, strengthBucket: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || w <= 0 || h <= 0) return null;
  const key = `${w}x${h}_${strengthBucket.toFixed(2)}`;
  const existing = vignetteTileCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const vctx = canvas.getContext('2d');
  if (!vctx) return null;

  const cx = w * 0.5;
  const cy = h * 0.47;
  const rInner = Math.min(w, h) * 0.34;
  const rOuter = Math.hypot(w * 0.54, h * 0.56);
  const g = vctx.createRadialGradient(cx, cy, rInner, cx, cy, rOuter);
  g.addColorStop(0, 'rgba(6, 10, 18, 0)');
  g.addColorStop(0.58, `rgba(8, 14, 24, ${(0.22 * strengthBucket).toFixed(3)})`);
  g.addColorStop(0.84, `rgba(7, 12, 22, ${(0.64 * strengthBucket).toFixed(3)})`);
  g.addColorStop(1, `rgba(4, 7, 14, ${(0.92 * strengthBucket).toFixed(3)})`);
  vctx.fillStyle = g;
  vctx.fillRect(0, 0, w, h);

  setBoundedCache(vignetteTileCache, key, canvas);
  return canvas;
}

function getCachedLightShaftsTile(w: number, h: number, horizonBucket: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || w <= 0 || h <= 0) return null;
  const key = `${w}x${h}_h${horizonBucket.toFixed(2)}`;
  const existing = shaftTileCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const sctx = canvas.getContext('2d');
  if (!sctx) return null;

  const hy = h * horizonBucket;

  // Soft horizon atmospheric scatter band
  const haze = sctx.createLinearGradient(0, hy - h * 0.14, 0, hy + h * 0.14);
  haze.addColorStop(0, 'rgba(32, 52, 76, 0)');
  haze.addColorStop(0.48, 'rgba(46, 74, 104, 0.20)');
  haze.addColorStop(1, 'rgba(10, 18, 32, 0)');
  sctx.fillStyle = haze;
  sctx.fillRect(0, hy - h * 0.14, w, h * 0.28);

  // Subtle diagonal volumetric light shafts descending from upper-left
  const shafts: ReadonlyArray<[number, number, number, number]> = [
    [w * 0.08, w * 0.28, w * 0.36, 0.11],
    [w * 0.32, w * 0.56, w * 0.44, 0.085],
    [w * 0.62, w * 0.78, w * 0.32, 0.065],
  ];
  for (const [topX, botX, spanW, alpha] of shafts) {
    const sg = sctx.createLinearGradient(topX, 0, botX, hy + h * 0.16);
    sg.addColorStop(0, `rgba(182, 212, 240, ${alpha})`);
    sg.addColorStop(0.55, `rgba(140, 182, 224, ${(alpha * 0.5).toFixed(3)})`);
    sg.addColorStop(1, 'rgba(10, 18, 32, 0)');
    sctx.fillStyle = sg;
    sctx.beginPath();
    sctx.moveTo(topX - spanW * 0.3, 0);
    sctx.lineTo(topX + spanW * 0.35, 0);
    sctx.lineTo(botX + spanW * 0.58, hy + h * 0.16);
    sctx.lineTo(botX - spanW * 0.45, hy + h * 0.16);
    sctx.closePath();
    sctx.fill();
  }

  setBoundedCache(shaftTileCache, key, canvas);
  return canvas;
}

// ============================================================================
// 1. Global Cinematography Pass
// ============================================================================

/**
 * Applies a documentary split-tone film grade, optional cached volumetric light shafts,
 * cached radial vignette, and cached 24fps-stepped animated film grain.
 * Designed to execute cleanly behind HUD badges and captions.
 */
export function applyCinematicGrade(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  opts: CinematicGradeOpts = {},
): void {
  if (w <= 0 || h <= 0) return;

  const intensity = clamp01(opts.intensity ?? 0.88);
  if (intensity <= 0.01) return;

  const isSpecialGrade = opts.beatGrade === 'NVG_GREEN' || opts.beatGrade === 'FLIR_WHOT';
  const isNeon = opts.stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlirStyle = opts.stylePreset === 'FLIR_RECON';
  const threatWarmth = clamp01(opts.threatWarmth ?? 0.34);
  const grainAlpha = clamp01(opts.grainAlpha ?? 0.044) * intensity;
  const vignetteStrength = clamp01(opts.vignetteStrength ?? 0.54);
  const horizonFrac = Math.max(0.32, Math.min(0.76, opts.horizonFrac ?? 0.56));
  const showShafts = opts.lightShafts ?? true;

  ctx.save();
  try {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.filter = 'none';
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';

    // A. Split-tone cool slate shadow grade (#0A1220) + restrained warm highlight lift
    if (!isSpecialGrade && !isNeon && !isFlirStyle) {
      const shadowGrade = ctx.createLinearGradient(0, 0, 0, h);
      shadowGrade.addColorStop(0, `rgba(10, 18, 32, ${(0.08 * intensity).toFixed(3)})`);
      shadowGrade.addColorStop(0.45, 'rgba(10, 18, 32, 0)');
      shadowGrade.addColorStop(1, `rgba(10, 18, 32, ${(0.22 * intensity).toFixed(3)})`);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = shadowGrade;
      ctx.fillRect(0, 0, w, h);

      if (threatWarmth > 0.02) {
        const hiGlow = ctx.createRadialGradient(
          w * 0.5,
          h * 0.44,
          Math.min(w, h) * 0.06,
          w * 0.5,
          h * 0.44,
          Math.max(w, h) * 0.46,
        );
        hiGlow.addColorStop(0, `rgba(245, 197, 66, ${(0.055 * threatWarmth * intensity).toFixed(3)})`);
        hiGlow.addColorStop(0.55, `rgba(226, 62, 62, ${(0.03 * threatWarmth * intensity).toFixed(3)})`);
        hiGlow.addColorStop(1, 'rgba(10, 18, 32, 0)');
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = hiGlow;
        ctx.fillRect(0, 0, w, h);
      }
    }

    // B. Cached subtle volumetric light shafts + horizon haze band
    if (showShafts && !isSpecialGrade) {
      const shaftTile = getCachedLightShaftsTile(w, h, Math.round(horizonFrac * 20) / 20);
      if (shaftTile) {
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = (0.72 + Math.sin(t * 0.65) * 0.14) * intensity;
        ctx.drawImage(shaftTile, 0, 0, w, h);
        ctx.globalAlpha = 1;
      }
    }

    // C. Cached radial edge vignette locking eye onto center action
    if (vignetteStrength > 0.02) {
      const bucket = Math.round(vignetteStrength * 10) / 10;
      const vigTile = getCachedVignetteTile(w, h, bucket);
      if (vigTile) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = intensity;
        ctx.drawImage(vigTile, 0, 0, w, h);
        ctx.globalAlpha = 1;
      }
    }

    // D. Cached 24fps-stepped animated film grain (zero per-frame ImageData allocations)
    if (grainAlpha > 0.005) {
      const tile = getCachedGrainTile();
      if (tile) {
        const frameTick = Math.floor(Math.max(0, t) * 24);
        const offX = (frameTick * 43) % GRAIN_TILE_SIZE;
        const offY = (frameTick * 71) % GRAIN_TILE_SIZE;
        let pattern = grainPatternCache.get(ctx);
        if (!pattern && typeof ctx.createPattern === 'function') {
          const created = ctx.createPattern(tile, 'repeat');
          if (created) {
            grainPatternCache.set(ctx, created);
            pattern = created;
          }
        }
        ctx.globalCompositeOperation = 'overlay';
        ctx.globalAlpha = grainAlpha;
        if (pattern) {
          ctx.translate(-offX, -offY);
          ctx.fillStyle = pattern;
          ctx.fillRect(offX, offY, w, h);
        } else {
          for (let gy = -offY; gy < h; gy += GRAIN_TILE_SIZE) {
            for (let gx = -offX; gx < w; gx += GRAIN_TILE_SIZE) {
              ctx.drawImage(tile, gx, gy);
            }
          }
        }
        ctx.globalAlpha = 1;
      }
    }
  } finally {
    ctx.restore();
  }
}

// ============================================================================
// 2. Shared Atmosphere, Grounding, Camera Breath & Impact Bloom Helpers
// ============================================================================

/**
 * Draws a 3-layer atmospheric perspective sky/horizon gradient with drifting haze bands
 * and two depth-separated terrain ridge silhouettes with directional rim highlights.
 */
export function drawLayeredHorizon(
  ctx: CanvasRenderingContext2D,
  horizonY: number,
  w: number,
  h: number,
  t: number,
  opts: LayeredHorizonOpts = {},
): void {
  const skyTop = opts.skyTop ?? '#060B14';
  const skyMid = opts.skyMid ?? '#111D2D';
  const horizonGlow = opts.horizonGlow ?? '#24364B';
  const groundTop = opts.groundTop ?? '#18222E';
  const groundBottom = opts.groundBottom ?? '#0A1019';
  const ridgeFar = opts.ridgeFar ?? '#162130';
  const ridgeMid = opts.ridgeMid ?? '#101824';
  const hazeColor = opts.hazeColor ?? 'rgba(130, 166, 204, 0.14)';
  const accentColor = opts.accentColor ?? CINEMATIC_PALETTE.cyan;
  const accentAlpha = clamp01(opts.accentAlpha ?? 0.08);
  const amp = opts.ridgeAmplitude ?? 130;
  const speed = opts.parallaxSpeed ?? 1;
  const showSky = opts.showSky ?? true;
  const showGround = opts.showGround ?? true;
  const seed = opts.seed ?? 1.3;

  ctx.save();
  try {
    // Layer 1: Multi-stop atmospheric sky gradient + subtle horizon light scatter
    if (showSky) {
      const skyG = ctx.createLinearGradient(0, 0, 0, horizonY + 30);
      skyG.addColorStop(0, skyTop);
      skyG.addColorStop(0.54, skyMid);
      skyG.addColorStop(0.88, horizonGlow);
      skyG.addColorStop(1, ridgeFar);
      ctx.fillStyle = skyG;
      ctx.fillRect(0, 0, w, horizonY + 30);

      if (accentAlpha > 0.005) {
        const glow = ctx.createRadialGradient(
          w * 0.5,
          horizonY - 20,
          w * 0.04,
          w * 0.5,
          horizonY,
          w * 0.68,
        );
        glow.addColorStop(0, rgbaColor(accentColor, accentAlpha));
        glow.addColorStop(1, 'rgba(10, 18, 32, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, Math.max(0, horizonY - w * 0.5), w, w * 0.65);
      }
    }

    // Layer 2: Far atmospheric ridge + drifting mist band 1
    const farShift = Math.sin(t * 0.18 * speed + seed) * 14;
    ctx.fillStyle = ridgeFar;
    ctx.beginPath();
    ctx.moveTo(-40, horizonY + 40);
    for (let x = -40; x <= w + 40; x += 64) {
      const nx = (x + farShift) * 0.0048 + seed * 3.1;
      const y =
        horizonY -
        amp * 0.42 -
        (Math.sin(nx) * 0.5 + Math.cos(nx * 2.1 + 1.2) * 0.3 + Math.sin(nx * 3.7) * 0.2) *
          amp *
          0.65;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w + 40, horizonY + 40);
    ctx.closePath();
    ctx.fill();

    const haze1Shift = ((t * 14 * speed) % (w * 0.5)) * 0.25;
    const haze1 = ctx.createLinearGradient(0, horizonY - amp * 0.72, 0, horizonY + 12);
    haze1.addColorStop(0, 'rgba(16, 26, 40, 0)');
    haze1.addColorStop(0.55, hazeColor);
    haze1.addColorStop(1, 'rgba(16, 26, 40, 0)');
    ctx.fillStyle = haze1;
    ctx.fillRect(-haze1Shift, horizonY - amp * 0.72, w + haze1Shift * 2, amp * 0.8);

    // Layer 3: Midground ridge with crisp 1.5px directional top rim + horizon mist band 2
    const midShift = Math.sin(t * 0.32 * speed + seed * 2) * 22;
    ctx.beginPath();
    ctx.moveTo(-40, horizonY + 45);
    const crestPts: Array<[number, number]> = [];
    for (let x = -40; x <= w + 40; x += 48) {
      const nx = (x + midShift) * 0.0072 + seed * 7.4;
      const y =
        horizonY -
        amp * 0.16 -
        (Math.sin(nx + 0.8) * 0.55 + Math.cos(nx * 1.9) * 0.28 + Math.sin(nx * 4.3) * 0.17) *
          amp *
          0.5;
      ctx.lineTo(x, y);
      crestPts.push([x, y]);
    }
    ctx.lineTo(w + 40, horizonY + 45);
    ctx.closePath();
    ctx.fillStyle = ridgeMid;
    ctx.fill();

    if (crestPts.length > 1) {
      ctx.strokeStyle = CINEMATIC_PALETTE.rimSteel;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(crestPts[0][0], crestPts[0][1]);
      for (let i = 1; i < crestPts.length; i++) {
        ctx.lineTo(crestPts[i][0], crestPts[i][1]);
      }
      ctx.stroke();
    }

    const haze2 = ctx.createLinearGradient(0, horizonY - 48, 0, horizonY + 64);
    haze2.addColorStop(0, 'rgba(10, 18, 32, 0)');
    haze2.addColorStop(0.5, rgbaColor(horizonGlow, 0.28));
    haze2.addColorStop(1, 'rgba(10, 18, 32, 0)');
    ctx.fillStyle = haze2;
    ctx.fillRect(0, horizonY - 48, w, 112);

    // Grounded terrain gradient down to bottom of viewport
    if (showGround && horizonY < h) {
      const gndG = ctx.createLinearGradient(0, horizonY, 0, h);
      gndG.addColorStop(0, groundTop);
      gndG.addColorStop(0.45, ridgeMid);
      gndG.addColorStop(1, groundBottom);
      ctx.fillStyle = gndG;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      ctx.fillStyle = 'rgba(205, 224, 245, 0.08)';
      ctx.fillRect(0, horizonY, w, 3);
    }
  } finally {
    ctx.restore();
  }
}

/**
 * Draws a soft multi-stop elliptical contact shadow anchored directly beneath
 * vehicles, towers, and soldiers on the ground plane (`y`). Zero shadowBlur.
 */
export function drawGroundedShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  opacity = 0.56,
): void {
  if (width <= 1 || opacity <= 0.01) return;
  const rx = width * 0.52;
  const ry = Math.max(4.5, width * 0.085);
  const a = clamp01(opacity);

  ctx.save();
  try {
    // Penumbra soft elliptical gradient
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx);
    g.addColorStop(0, `rgba(4, 7, 13, ${a.toFixed(3)})`);
    g.addColorStop(0.55, `rgba(6, 11, 20, ${(a * 0.62).toFixed(3)})`);
    g.addColorStop(1, 'rgba(6, 11, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
  } finally {
    ctx.restore();
  }
}

/**
 * Applies an ultra-subtle slow handheld/gimbal drift + micro-zoom so zero beats
 * look like a static slide. Deterministic for any timestamp `t`.
 * Caller must wrap the transformed pass in `ctx.save()` / `ctx.restore()`.
 */
export function drawCameraBreath(
  ctx: CanvasRenderingContext2D,
  t: number,
  intensity = 1,
  w = 1080,
  h = 1920,
): void {
  const k = Math.max(0, Math.min(2, intensity));
  if (k <= 0.001) return;
  const cx = w * 0.5;
  const cy = h * 0.48;
  const zoom = 1 + 0.008 * k + Math.sin(t * 0.42) * 0.005 * k;
  const dx = (Math.sin(t * 0.62) * 3.2 + Math.sin(t * 1.12 + 0.7) * 1.1) * k;
  const dy = (Math.cos(t * 0.48) * 2.4 + Math.cos(t * 0.94 + 0.3) * 0.8) * k;
  const roll = Math.sin(t * 0.38 + 0.5) * 0.0016 * k;

  ctx.translate(cx + dx, cy + dy);
  ctx.rotate(roll);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
}

/**
 * Draws a crisp multi-layered impact bloom + expanding shockwave ring + directional flash rays
 * for explosions, muzzle blasts, and intercepts at normalized progress `p` (0..1).
 */
export function drawImpactBloom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  p: number,
): void {
  const u = clamp01(p);
  if (radius <= 1 || u >= 0.995) return;

  const coreFade = Math.pow(1 - u, 1.55);
  const ringFade = Math.pow(1 - u, 1.25);
  const outerR = radius * (0.45 + u * 0.95);
  const ringR = radius * (0.28 + Math.pow(u, 0.72) * 1.12);

  ctx.save();
  try {
    // Outer atmospheric heat/flash bloom
    ctx.globalCompositeOperation = 'screen';
    const bloom = ctx.createRadialGradient(x, y, 0, x, y, outerR);
    bloom.addColorStop(0, `rgba(255, 252, 240, ${(0.92 * coreFade).toFixed(3)})`);
    bloom.addColorStop(0.28, rgbaColor(color, 0.76 * coreFade));
    bloom.addColorStop(0.68, rgbaColor(color, 0.24 * coreFade));
    bloom.addColorStop(1, rgbaColor(color, 0));
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(x, y, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Expanding crisp shockwave ring + secondary inner wave
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = rgbaColor(color, 0.85 * ringFade);
    ctx.lineWidth = Math.max(1.5, 4.8 * (1 - u * 0.72));
    ctx.beginPath();
    ctx.arc(x, y, ringR, 0, Math.PI * 2);
    ctx.stroke();

    if (u < 0.75) {
      ctx.strokeStyle = `rgba(255, 248, 225, ${(0.62 * (1 - u / 0.75)).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, 2.4 * (1 - u));
      ctx.beginPath();
      ctx.arc(x, y, ringR * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crisp directional spark rays during initial flash peak
    if (u < 0.48) {
      const rayP = u / 0.48;
      ctx.strokeStyle = `rgba(255, 246, 205, ${(0.78 * (1 - rayP)).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.4, 3.0 * (1 - rayP));
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4 + 0.21;
        const r0 = radius * (0.14 + rayP * 0.22);
        const r1 = radius * (0.42 + rayP * 0.68);
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0);
        ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1);
        ctx.stroke();
      }
    }
  } finally {
    ctx.restore();
  }
}

/**
 * Draws a crisp 1–2px directional rim highlight along a polyline edge.
 */
export function drawRimStroke(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<readonly [number, number]>,
  color: string = CINEMATIC_PALETTE.rimSteel,
  lineWidth = 1.8,
): void {
  if (pts.length < 2) return;
  ctx.save();
  try {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.stroke();
  } finally {
    ctx.restore();
  }
}
