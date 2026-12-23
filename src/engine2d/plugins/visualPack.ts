/**
 * Zero-dependency visual upgrade plugin for src/engine2d/
 * Combines the core capabilities of roughjs (editorial ink/hachure),
 * simplex-noise (deterministic organic terrain & grain), and gsap (cinema easing)
 * as pure deterministic Canvas 2D helpers registered via adapter.ts.
 *
 * No npm install required — compiles under tsc --strict out of the box.
 */
import { registerExternalLayer, type ExternalLayerContext } from '../adapter';

// ---------------------------------------------------------------------------
// 1. Seeded Deterministic PRNG + 2D fBM Noise (simplex-noise inspired)
// ---------------------------------------------------------------------------
function hash2(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

export function noise2D(x: number, y: number, seed = 1337): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

export function fbm2D(x: number, y: number, octaves = 4, seed = 1337): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += noise2D(x * freq, y * freq, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return norm > 0 ? value / norm : 0;
}

// ---------------------------------------------------------------------------
// 2. Cinema Easing Curves (gsap-grade deterministic math)
// ---------------------------------------------------------------------------
export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

export const easing = {
  easeOutExpo(t: number): number {
    const x = clamp01(t);
    return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
  },
  easeInOutQuart(t: number): number {
    const x = clamp01(t);
    return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
  },
  easeOutBack(t: number, overshoot = 1.70158): number {
    const x = clamp01(t);
    const c3 = overshoot + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
  },
  springDamped(ageSec: number, freq = 16, damping = 7.5): number {
    if (ageSec <= 0) return 0;
    return Math.exp(-damping * ageSec) * Math.sin(freq * ageSec);
  },
} as const;

// ---------------------------------------------------------------------------
// 3. Editorial Ink / Hachure Primitives (roughjs inspired, deterministic)
// ---------------------------------------------------------------------------
export function drawSketchLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  options: { color?: string; width?: number; roughness?: number; seed?: number } = {},
): void {
  const { color = '#f5c542', width = 3, roughness = 1.8, seed = 42 } = options;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(4, Math.min(28, Math.round(dist / 22)));
  const nx = dist > 0 ? -(y1 - y0) / dist : 0;
  const ny = dist > 0 ? (x1 - x0) / dist : 0;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let pass = 0; pass < 2; pass++) {
    ctx.globalAlpha = pass === 0 ? 0.92 : 0.45;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const jitter = (hash2(i, pass, seed) - 0.5) * 2 * roughness * (1 - Math.abs(k - 0.5) * 0.4);
      const px = x0 + (x1 - x0) * k + nx * jitter;
      const py = y0 + (y1 - y0) * k + ny * jitter;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSketchArrow(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  progress: number,
  options: { color?: string; width?: number; headSize?: number; seed?: number } = {},
): void {
  const p = easing.easeOutExpo(progress);
  if (p <= 0.02) return;
  const { color = '#f5c542', width = 4, headSize = 16, seed = 77 } = options;
  const tx = x0 + (x1 - x0) * p;
  const ty = y0 + (y1 - y0) * p;
  drawSketchLine(ctx, x0, y0, tx, ty, { color, width, roughness: 1.4, seed });

  const ang = Math.atan2(y1 - y0, x1 - x0);
  const wing = 0.48;
  drawSketchLine(
    ctx,
    tx,
    ty,
    tx - Math.cos(ang - wing) * headSize,
    ty - Math.sin(ang - wing) * headSize,
    { color, width, roughness: 1.0, seed: seed + 11 },
  );
  drawSketchLine(
    ctx,
    tx,
    ty,
    tx - Math.cos(ang + wing) * headSize,
    ty - Math.sin(ang + wing) * headSize,
    { color, width, roughness: 1.0, seed: seed + 23 },
  );
}

export function drawHachureZone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  options: { color?: string; spacing?: number; seed?: number } = {},
): void {
  const { color = 'rgba(239, 68, 68, 0.38)', spacing = 14, seed = 19 } = options;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let d = -h; d < w + h; d += spacing) {
    drawSketchLine(ctx, x + d, y + h, x + d + h, y, {
      color,
      width: 1.6,
      roughness: 0.9,
      seed: seed + d,
    });
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 4. Organic Terrain Ridge + Grain Layer
// ---------------------------------------------------------------------------
export function drawOrganicRidge(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  width: number,
  height: number,
  options: { topColor?: string; bottomColor?: string; rimColor?: string; seed?: number; freq?: number } = {},
): void {
  const {
    topColor = '#334155',
    bottomColor = '#0f172a',
    rimColor = 'rgba(226, 232, 240, 0.25)',
    seed = 909,
    freq = 0.0055,
  } = options;
  const step = 12;
  const pts: Array<[number, number]> = [];
  for (let px = 0; px <= width + step; px += step) {
    const n = fbm2D(px * freq, 0.35, 4, seed);
    pts.push([x + px, baseY - n * height]);
  }
  const grad = ctx.createLinearGradient(0, baseY - height, 0, baseY + height * 0.45);
  grad.addColorStop(0, topColor);
  grad.addColorStop(1, bottomColor);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, baseY + height);
  for (const [px, py] of pts) ctx.lineTo(px, py);
  ctx.lineTo(x + width, baseY + height);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 5. Adapter Registration (plug directly into src/engine2d/adapter.ts)
// ---------------------------------------------------------------------------
function drawEditorialInkLayer(ctx: CanvasRenderingContext2D, { layout, tSec, layer }: ExternalLayerContext): void {
  const { x, y, width, height } = layout.visualStage;
  const params = (layer.params ?? {}) as Record<string, unknown>;
  const color = typeof params.color === 'string' ? params.color : '#f5c542';
  const progress = clamp01(tSec / Math.max(0.4, typeof params.durationSec === 'number' ? params.durationSec : 1.4));
  const x0 = x + width * (typeof params.x0 === 'number' ? params.x0 : 0.14);
  const y0 = y + height * (typeof params.y0 === 'number' ? params.y0 : 0.72);
  const x1 = x + width * (typeof params.x1 === 'number' ? params.x1 : 0.82);
  const y1 = y + height * (typeof params.y1 === 'number' ? params.y1 : 0.34);

  if (params.hachure === true) {
    drawHachureZone(ctx, x + width * 0.56, y + height * 0.24, width * 0.32, height * 0.34);
  }
  drawSketchArrow(ctx, x0, y0, x1, y1, progress, { color, width: 4.5, headSize: 18 });
}

function drawTerrainNoiseLayer(ctx: CanvasRenderingContext2D, { layout, layer }: ExternalLayerContext): void {
  const { x, y, width, height } = layout.visualStage;
  const params = (layer.params ?? {}) as Record<string, unknown>;
  const seed = typeof params.seed === 'number' ? params.seed : 404;

  drawOrganicRidge(ctx, x, y + height * 0.82, width, height * 0.38, {
    topColor: '#475569',
    bottomColor: '#1e293b',
    rimColor: 'rgba(148, 163, 184, 0.32)',
    seed,
    freq: 0.0042,
  });
  drawOrganicRidge(ctx, x, y + height * 0.96, width, height * 0.28, {
    topColor: '#1e293b',
    bottomColor: '#0b1018',
    rimColor: 'rgba(226, 232, 240, 0.20)',
    seed: seed + 131,
    freq: 0.0068,
  });
}

function drawKineticEaseLayer(ctx: CanvasRenderingContext2D, { layout, tSec, layer }: ExternalLayerContext): void {
  const { x, y, width, height } = layout.visualStage;
  const params = (layer.params ?? {}) as Record<string, unknown>;
  const dur = Math.max(0.5, typeof params.durationSec === 'number' ? params.durationSec : 2.0);
  const p = easing.easeInOutQuart((tSec % dur) / dur);
  const cx = x + width * 0.5;
  const cy = y + height * 0.5;
  const r = Math.min(width, height) * (0.12 + p * 0.26);

  ctx.save();
  ctx.strokeStyle = `rgba(245, 197, 66, ${(1 - p) * 0.55})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function registerVisualPackLayers(): () => void {
  const cleanups = [
    registerExternalLayer('vp:editorial-ink', drawEditorialInkLayer),
    registerExternalLayer('vp:terrain-noise', drawTerrainNoiseLayer),
    registerExternalLayer('vp:kinetic-ease', drawKineticEaseLayer),
  ];
  return () => {
    for (const fn of cleanups) fn();
  };
}
