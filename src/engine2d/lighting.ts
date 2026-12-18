import { createSeededRng } from './physics';
import type {
  AtmospherePreset,
  LightingSpec,
  ResolvedLayout,
  RimLightTone,
  ScenePaletteSpec,
} from './types';

export const DEFAULT_ENGINE_PALETTE: ScenePaletteSpec = {
  bgTop: '#05080F',
  bgBottom: '#0E1726',
  horizonFog: '#1A2D42',
  terrainFar: '#0C1420',
  terrainMid: '#121D2D',
  terrainFg: '#080D15',
  accentFriendly: '#2CE8F5',
  accentHostile: '#E23E3E',
  accentTelemetry: '#F5C542',
};

export function resolvePalette(partial?: Partial<ScenePaletteSpec>): ScenePaletteSpec {
  return {
    ...DEFAULT_ENGINE_PALETTE,
    ...(partial ?? {}),
  };
}

export function resolveKeyLightVector(keyAngleDeg = -128): { x: number; y: number } {
  const rad = (keyAngleDeg * Math.PI) / 180;
  return { x: Math.cos(rad), y: Math.sin(rad) };
}

/**
 * Draws atmospheric deep-sky gradient, optional stars/earth limb, and drifting horizon fog
 * inside visualStage (y <= 0.60 * height).
 */
export function drawAtmosphericBackdrop(
  ctx: CanvasRenderingContext2D,
  layout: ResolvedLayout,
  palette: ScenePaletteSpec,
  preset: AtmospherePreset,
  lighting: LightingSpec | undefined,
  tSec: number,
  seed: number,
  options?: { showStars?: boolean; showOrbitalGrid?: boolean; horizonBandRatio?: number },
): void {
  const { width, height, groundBaselineY } = layout.visualStage;
  const fogOpacity = lighting?.fogOpacity ?? 0.34;
  const keyVec = resolveKeyLightVector(lighting?.keyAngleDeg);

  ctx.save();

  // 1. Multi-stop atmospheric sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (preset === 'orbital') {
    skyGrad.addColorStop(0, '#020409');
    skyGrad.addColorStop(0.55, '#060D1A');
    skyGrad.addColorStop(1, '#0C1B30');
  } else if (preset === 'high_altitude') {
    skyGrad.addColorStop(0, palette.bgTop);
    skyGrad.addColorStop(0.62, '#101D2E');
    skyGrad.addColorStop(1, palette.bgBottom);
  } else if (preset === 'twilight') {
    skyGrad.addColorStop(0, '#070C17');
    skyGrad.addColorStop(0.58, '#132033');
    skyGrad.addColorStop(1, '#1E2D40');
  } else {
    skyGrad.addColorStop(0, palette.bgTop);
    skyGrad.addColorStop(0.68, '#09111D');
    skyGrad.addColorStop(1, palette.bgBottom);
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Subtle directional key-light upper scatter cone (no neon blur spam)
  const keyX = width * (0.5 + keyVec.x * 0.32);
  const keyY = height * Math.max(0.08, 0.34 + keyVec.y * 0.25);
  const keyScatter = ctx.createRadialGradient(keyX, keyY, 12, keyX, keyY, width * 0.72);
  keyScatter.addColorStop(0, 'rgba(130, 178, 224, 0.10)');
  keyScatter.addColorStop(0.55, 'rgba(46, 86, 130, 0.04)');
  keyScatter.addColorStop(1, 'rgba(10, 18, 32, 0)');
  ctx.fillStyle = keyScatter;
  ctx.fillRect(0, 0, width, height);

  // 3. Deterministic crisp starfield for orbital / high-altitude presets
  if (options?.showStars || preset === 'orbital' || preset === 'high_altitude') {
    const rng = createSeededRng(seed ^ 0x4a7c);
    const starCount = preset === 'orbital' ? 72 : 34;
    const skyCutoff = preset === 'orbital' ? height * 0.78 : groundBaselineY * 0.76;
    for (let i = 0; i < starCount; i++) {
      const sx = rng() * width;
      const sy = rng() * skyCutoff;
      const r = (0.7 + rng() * 1.1) * layout.unitScale;
      const twinkle = 0.32 + 0.35 * (0.5 + 0.5 * Math.sin(tSec * (1.2 + rng() * 1.6) + i));
      ctx.fillStyle = `rgba(218, 234, 250, ${twinkle.toFixed(3)})`;
      ctx.fillRect(sx, sy, r, r);
    }
  }

  // 4. Drifting layered horizon fog band near ground/limb baseline
  const horizonY = preset === 'orbital'
    ? height * (options?.horizonBandRatio ?? 0.74)
    : groundBaselineY;
  const fogSpan = height * (preset === 'orbital' ? 0.24 : 0.26);
  const driftX = Math.sin(tSec * 0.35) * width * 0.03;

  const fogGrad = ctx.createLinearGradient(0, horizonY - fogSpan * 0.7, 0, horizonY + fogSpan * 0.4);
  fogGrad.addColorStop(0, 'rgba(22, 42, 64, 0)');
  fogGrad.addColorStop(0.55, `rgba(38, 68, 98, ${(fogOpacity * 0.85).toFixed(3)})`);
  fogGrad.addColorStop(1, 'rgba(10, 18, 28, 0)');
  ctx.fillStyle = fogGrad;
  ctx.fillRect(-width * 0.05 + driftX, horizonY - fogSpan * 0.7, width * 1.1, fogSpan * 1.1);

  ctx.restore();
}

/**
 * Draws a soft multi-stop elliptical contact shadow strictly anchored at `groundY`.
 */
export function drawGroundedContactShadow(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  groundY: number,
  widthPx: number,
  opacity = 0.62,
): void {
  if (widthPx <= 2 || opacity <= 0) return;
  const rx = widthPx * 0.56;
  const ry = Math.max(3.5, widthPx * 0.11);

  ctx.save();
  ctx.translate(centerX, groundY);
  ctx.scale(1, ry / rx);
  const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
  grad.addColorStop(0, `rgba(2, 4, 8, ${opacity.toFixed(3)})`);
  grad.addColorStop(0.55, `rgba(4, 7, 13, ${(opacity * 0.58).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(4, 7, 13, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Strokes a crisp 1-1.6px directional key/rim highlight without blurred neon bloom.
 */
export function drawDirectionalRim(
  ctx: CanvasRenderingContext2D,
  tracePath: () => void,
  tone: RimLightTone = 'steel',
  keyAngleDeg = -128,
  lineWidth = 1.4,
): void {
  const key = resolveKeyLightVector(keyAngleDeg);
  const color =
    tone === 'warm'
      ? 'rgba(245, 197, 66, 0.72)'
      : tone === 'cool'
        ? 'rgba(44, 232, 245, 0.74)'
        : 'rgba(208, 224, 240, 0.62)';

  ctx.save();
  ctx.translate(key.x * 0.8, key.y * 0.8);
  ctx.beginPath();
  tracePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// Cached Film Grain & Radial Edge Vignette (Zero per-frame allocations)
// ============================================================================

const GRAIN_TILE_PX = 160;
let cachedGrainCanvas: HTMLCanvasElement | null = null;
const grainPatternMap = new WeakMap<CanvasRenderingContext2D, CanvasPattern | null>();
const vignetteCache = new Map<string, HTMLCanvasElement>();

function getGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  if (!cachedGrainCanvas) {
    const c = document.createElement('canvas');
    c.width = GRAIN_TILE_PX;
    c.height = GRAIN_TILE_PX;
    const gctx = c.getContext('2d');
    if (gctx) {
      const img = gctx.createImageData(GRAIN_TILE_PX, GRAIN_TILE_PX);
      const data = img.data;
      const rng = createSeededRng(0x9e3779b9);
      for (let i = 0; i < data.length; i += 4) {
        const lum = Math.floor((rng() * 0.5 + rng() * 0.5) * 255);
        data[i] = lum;
        data[i + 1] = lum;
        data[i + 2] = Math.min(255, lum + 8);
        data[i + 3] = 255;
      }
      gctx.putImageData(img, 0, 0);
    }
    cachedGrainCanvas = c;
  }
  if (!grainPatternMap.has(ctx)) {
    const pat = cachedGrainCanvas ? ctx.createPattern(cachedGrainCanvas, 'repeat') : null;
    grainPatternMap.set(ctx, pat);
  }
  return grainPatternMap.get(ctx) ?? null;
}

function getVignetteTile(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${width}x${height}`;
  const cached = vignetteCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const vctx = c.getContext('2d');
  if (vctx) {
    const cx = width * 0.5;
    const cy = height * 0.34;
    const outerR = Math.hypot(width * 0.58, height * 0.66);
    const grad = vctx.createRadialGradient(cx, cy, outerR * 0.34, cx, cy, outerR);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(0.68, 'rgba(4, 8, 15, 0.24)');
    grad.addColorStop(1, 'rgba(2, 4, 8, 0.72)');
    vctx.fillStyle = grad;
    vctx.fillRect(0, 0, width, height);
  }
  if (vignetteCache.size >= 6) {
    const oldest = vignetteCache.keys().next().value;
    if (oldest) vignetteCache.delete(oldest);
  }
  vignetteCache.set(key, c);
  return c;
}

/**
 * Applies deterministic radial vignette and subtle animated film grain without per-frame allocations.
 */
export function drawVignetteAndGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  lighting: LightingSpec | undefined,
  tSec: number,
): void {
  const vigAlpha = lighting?.vignetteOpacity ?? 0.52;
  const grainAlpha = lighting?.grainOpacity ?? 0.042;

  ctx.save();
  if (vigAlpha > 0) {
    const tile = getVignetteTile(width, height);
    if (tile) {
      ctx.globalAlpha = Math.max(0, Math.min(1, vigAlpha));
      ctx.drawImage(tile, 0, 0, width, height);
    }
  }

  if (grainAlpha > 0) {
    const pat = getGrainPattern(ctx);
    if (pat) {
      const frameIndex = Math.floor(tSec * 24);
      const ox = (frameIndex * 53) % GRAIN_TILE_PX;
      const oy = (frameIndex * 97) % GRAIN_TILE_PX;
      ctx.globalAlpha = Math.max(0, Math.min(0.14, grainAlpha));
      ctx.globalCompositeOperation = 'overlay';
      ctx.translate(-ox, -oy);
      ctx.fillStyle = pat;
      ctx.fillRect(ox, oy, width + GRAIN_TILE_PX, height + GRAIN_TILE_PX);
    }
  }
  ctx.restore();
}
