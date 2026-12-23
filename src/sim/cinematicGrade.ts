/**
 * Tactical Cinematic Grade & Vector Telemetry FX (`src/sim/cinematicGrade.ts`)
 *
 * Strips cartoonish brightness/saturation from backgrounds and adds:
 *   - Atmospheric horizon haze bands between depth layers
 *   - Crushed slate-grey vignette for focused 9:16 mobile framing
 *   - Razor-sharp curved vector ballistic missile arcs, contrails, and target reticles
 *
 * Zero shadowBlur, 60fps safe, strict save()/restore() discipline.
 */

export const TACTICAL_PALETTE = {
  ink: '#0E1217',
  silhouetteDark: '#12161C',
  silhouetteMid: '#1E252F',
  silhouetteFar: '#2E3744',
  rimSteel: 'rgba(182, 198, 214, 0.52)',
  rimCrimson: 'rgba(218, 56, 56, 0.72)',
  rimCyan: 'rgba(56, 224, 245, 0.65)',
  arcCrimson: '#D93636',
  arcAmber: '#E8A838',
  arcCyan: '#2CE8F5',
} as const;

export function drawDarkSlateWash(
  c: CanvasRenderingContext2D,
  alpha = 0.52,
  w = 1080,
  h = 1920,
) {
  c.save();
  c.fillStyle = `rgba(12, 16, 22, ${alpha})`;
  c.fillRect(0, 0, w, h);
  c.restore();
}

export function drawAtmosphericHaze(
  c: CanvasRenderingContext2D,
  yTop: number,
  yBottom: number,
  color = 'rgba(24, 31, 40, 0.62)',
  w = 1080,
) {
  c.save();
  const g = c.createLinearGradient(0, yTop, 0, yBottom);
  g.addColorStop(0, 'rgba(24, 31, 40, 0)');
  g.addColorStop(0.55, color);
  g.addColorStop(1, 'rgba(24, 31, 40, 0)');
  c.fillStyle = g;
  c.fillRect(0, yTop, w, yBottom - yTop);
  c.restore();
}

export function drawTacticalVignette(
  c: CanvasRenderingContext2D,
  w = 1080,
  h = 1920,
  strength = 0.65,
) {
  c.save();
  const r = Math.max(w, h) * 0.72;
  const g = c.createRadialGradient(w * 0.46, h * 0.44, r * 0.25, w * 0.5, h * 0.5, r);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(6,8,12,${strength})`);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.restore();
}

export interface BallisticArcOpts {
  color?: string;
  progress: number; // 0..1
  lineWidth?: number;
  dashedPrediction?: boolean;
  showReticle?: boolean;
}

/**
 * Draws a razor-sharp quadratic Bezier missile trajectory with dashed future
 * prediction arc, solid glowing contrail behind the warhead, and target reticle.
 */
export function drawBallisticArc(
  c: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  opts: BallisticArcOpts,
) {
  const {
    color = TACTICAL_PALETTE.arcCrimson,
    progress,
    lineWidth = 4,
    dashedPrediction = true,
    showReticle = true,
  } = opts;
  const p = Math.max(0, Math.min(1, progress));

  c.save();

  // 1. Faint dashed predicted full trajectory
  if (dashedPrediction) {
    c.strokeStyle = 'rgba(220, 232, 244, 0.24)';
    c.lineWidth = Math.max(1.5, lineWidth * 0.45);
    c.setLineDash([10, 12]);
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(cx, cy, x1, y1);
    c.stroke();
    c.setLineDash([]);
  }

  // 2. Active solid glowing contrail up to progress `p`
  const steps = 28;
  const maxStep = Math.max(1, Math.round(steps * p));
  c.strokeStyle = color;
  c.lineWidth = lineWidth;
  c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i <= maxStep; i++) {
    const u = (i / steps);
    const inv = 1 - u;
    const x = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
    const y = inv * inv * y0 + 2 * inv * u * cy + u * u * y1;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();

  // 3. Hot white warhead head at tip
  const inv = 1 - p;
  const wx = inv * inv * x0 + 2 * inv * p * cx + p * p * x1;
  const wy = inv * inv * y0 + 2 * inv * p * cy + p * p * y1;
  c.fillStyle = color;
  c.beginPath();
  c.arc(wx, wy, lineWidth * 2.1, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#FFFFFF';
  c.beginPath();
  c.arc(wx, wy, lineWidth * 0.9, 0, Math.PI * 2);
  c.fill();

  // 4. Target impact reticle
  if (showReticle) {
    c.strokeStyle = color;
    c.lineWidth = 2.2;
    c.globalAlpha = 0.72;
    c.beginPath();
    c.arc(x1, y1, 22, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(x1 - 30, y1);
    c.lineTo(x1 - 12, y1);
    c.moveTo(x1 + 12, y1);
    c.lineTo(x1 + 30, y1);
    c.moveTo(x1, y1 - 30);
    c.lineTo(x1, y1 - 12);
    c.moveTo(x1, y1 + 12);
    c.lineTo(x1, y1 + 30);
    c.stroke();
  }

  c.restore();
}
