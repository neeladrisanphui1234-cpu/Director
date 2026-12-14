import type { Faction, FactionTheme } from './types';

/**
 * Faction flag engine. Flags are drawn as sine-rippled cloth that is always
 * anchored to a physical mount (pole, ship mast, tank whip antenna, hull rail)
 * — never as a corner sticker. All colors derive from the live FactionTheme.
 */

export type FlagMount = 'pole' | 'mast' | 'turret' | 'hull';

export interface FlagOptions {
  mount?: FlagMount;
  /** Explicit faction side ('blue' | 'red') so geometry stays distinct regardless of theme preset id. */
  side?: Faction;
  /** Draw the staff (pole/antenna) the cloth hangs from. Default true. */
  staff?: boolean;
  /** Height of the staff above the anchor (pole/mast/turret). */
  staffHeight?: number;
  /** Wind strength 0..2 (ripple amplitude + droop). */
  wind?: number;
  /** Flip so the cloth streams to the left. */
  flip?: boolean;
  alpha?: number;
}

const INK = '#090d16';

export function shadeHex(hex: string, amt: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const ch = (v: number) =>
    Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function withAlpha(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function inferFlagSide(theme: FactionTheme, side?: Faction): Faction {
  if (side) return side;
  const h = theme.primary.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = Number.parseInt(full, 16);
  if (!Number.isNaN(n)) {
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    if (r > b + 35 && r > g + 25) return 'red';
    if (b >= r || g >= r) return 'blue';
  }
  return 'red';
}

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/** Paint distinct faction flag geometry (never relies on theme.id === 'blue'). */
function paintFlagDesign(
  ctx: CanvasRenderingContext2D,
  theme: FactionTheme,
  w: number,
  h: number,
  side?: Faction
) {
  const resolved = inferFlagSide(theme, side);
  if (resolved === 'blue') {
    // Horizontal tri-band with crisp white center stripe + fimbriated hoist chevron + 5-point star
    const bands = [theme.primary, '#f4f7fb', theme.shadow];
    const bh = h / 3;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = bands[i];
      ctx.fillRect(0, i * bh, w, bh + 0.6);
    }
    // Thin white fimbriation border behind chevron
    ctx.fillStyle = '#f4f7fb';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.48, h * 0.5);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Dark hoist chevron
    ctx.fillStyle = theme.shadow;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.06);
    ctx.lineTo(w * 0.42, h * 0.5);
    ctx.lineTo(0, h * 0.94);
    ctx.closePath();
    ctx.fill();

    // Crisp 5-point star centered in the chevron
    ctx.fillStyle = theme.armorHighlight;
    drawFivePointStar(ctx, w * 0.16, h * 0.5, h * 0.17, h * 0.072);
  } else {
    // Bold crimson/primary main field, dark lower bar + highlight fimbriation + emblem ring & 4-point core
    ctx.fillStyle = theme.primary;
    ctx.fillRect(0, 0, w, h);

    const barH = h * 0.26;
    const barY = h - barH;
    const fimbH = Math.max(2, h * 0.06);
    ctx.fillStyle = theme.highlight;
    ctx.fillRect(0, barY - fimbH, w, fimbH + 0.5);
    ctx.fillStyle = theme.shadow;
    ctx.fillRect(0, barY, w, barH + 0.5);

    const cx = w * 0.5;
    const cy = h * 0.4;
    ctx.fillStyle = theme.armorHighlight;
    ctx.beginPath();
    ctx.arc(cx, cy, h * 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.primary;
    ctx.beginPath();
    ctx.arc(cx, cy, h * 0.17, 0, Math.PI * 2);
    ctx.fill();

    // 4-point diamond/star core
    ctx.fillStyle = theme.highlight;
    ctx.beginPath();
    const outerR = h * 0.13;
    const innerR = h * 0.045;
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? outerR : innerR;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Draw a rippling flag whose hoist edge sits at (x, y) (top-left of the cloth
 * when not flipped). The cloth is sliced into vertical strips offset by a sine
 * wave so the design (clipped per strip) visibly waves with shading.
 */
export function drawWavingFlag(
  ctx: CanvasRenderingContext2D,
  theme: FactionTheme,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  opts: FlagOptions = {},
): void {
  const wind = opts.wind ?? 1;
  const dir = opts.flip ? -1 : 1;
  const strips = Math.max(10, Math.round(w / 4));
  const sw = w / strips;
  const amp = h * 0.09 * wind;
  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  for (let i = 0; i < strips; i++) {
    const u = i / strips;
    const phase = u * 6.0 - t * 5.2;
    const dy = Math.sin(phase) * amp * (0.25 + u) + u * h * 0.05 * wind;
    const slope = Math.cos(phase);
    ctx.save();
    ctx.beginPath();
    ctx.rect(i * sw, dy, sw + 0.6, h);
    ctx.clip();
    ctx.translate(0, dy);
    paintFlagDesign(ctx, theme, w, h, opts.side);
    ctx.fillStyle = slope > 0 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(i * sw, 0, sw + 0.6, h);
    ctx.restore();
  }
  // Outline top/bottom edges following the ripple (uniform stroke, no stretch).
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  for (const edge of [0, h]) {
    ctx.beginPath();
    for (let i = 0; i <= strips; i++) {
      const u = i / strips;
      const dy = Math.sin(u * 6.0 - t * 5.2) * amp * (0.25 + u) + u * h * 0.05 * wind;
      if (i === 0) ctx.moveTo(i * sw, dy + edge);
      else ctx.lineTo(i * sw, dy + edge);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Staff + flag as a mounted unit. (x, y) is the base of the staff on the
 * mount (pole foot, mast step, turret roof or hull rail).
 */
export function drawMountedFlag(
  ctx: CanvasRenderingContext2D,
  theme: FactionTheme,
  x: number,
  baseY: number,
  flagW: number,
  t: number,
  opts: FlagOptions = {},
): void {
  const mount = opts.mount ?? 'pole';
  const staffH =
    opts.staffHeight ?? (mount === 'pole' ? flagW * 3.2 : mount === 'mast' ? flagW * 2.6 : flagW * 2);
  const flagH = flagW * 0.62;
  const dir = opts.flip ? -1 : 1;
  const topY = baseY - staffH;
  if (opts.staff !== false) {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    ctx.lineWidth = mount === 'pole' ? 6 : 4;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, topY);
    ctx.stroke();
    ctx.strokeStyle = mount === 'pole' ? '#c9ced8' : theme.armorHighlight;
    ctx.lineWidth = mount === 'pole' ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, topY);
    ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(x, topY - 3, mount === 'pole' ? 5 : 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  drawWavingFlag(ctx, theme, x + dir * 1.5, topY + 2, flagW, flagH, t, opts);
}

/** Tank turret / hull whip-antenna flag (small, fast-rippling). */
export function drawTurretFlag(
  ctx: CanvasRenderingContext2D,
  theme: FactionTheme,
  x: number,
  roofY: number,
  scale: number,
  t: number,
  flip = false,
  side?: Faction,
) {
  drawMountedFlag(ctx, theme, x, roofY, 34 * scale, t, {
    mount: 'turret',
    staffHeight: 62 * scale,
    flip,
    wind: 1.3,
    side,
  });
}

/** Ship masthead flag. */
export function drawMastFlag(
  ctx: CanvasRenderingContext2D,
  theme: FactionTheme,
  x: number,
  deckY: number,
  scale: number,
  t: number,
  flip = false,
  side?: Faction,
) {
  drawMountedFlag(ctx, theme, x, deckY, 46 * scale, t, {
    mount: 'mast',
    staffHeight: 120 * scale,
    flip,
    wind: 1.1,
    side,
  });
}

/** Fill an arbitrary path (aircraft tail fin, hull stripe, plaque) with the flag design. */
export function fillPathWithFlag(
  ctx: CanvasRenderingContext2D,
  theme: FactionTheme,
  path: Path2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  side?: Faction,
) {
  ctx.save();
  ctx.clip(path);
  ctx.translate(bx, by);
  paintFlagDesign(ctx, theme, bw, bh, side);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke(path);
  ctx.restore();
}
