import type { Faction, FactionTheme } from './types';
import { NATO_FLAG_DESCRIPTOR, getCountryByThemeId, type FlagDescriptor } from './factionThemes';

/**
 * Faction flag engine. Flags are drawn as sine-rippled cloth that is always
 * anchored to a physical mount (pole, ship mast, tank whip antenna, hull rail)
 * — never as a corner sticker. All colors derive from the live FactionTheme,
 * and country themes ('country:ISO') automatically render their national flag.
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

function drawSunBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  rays = 12
): void {
  ctx.beginPath();
  for (let i = 0; i < rays * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / rays;
    const rad = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawCountryEmblem(
  ctx: CanvasRenderingContext2D,
  flag: FlagDescriptor,
  w: number,
  h: number
): void {
  const emblem = flag.emblem;
  if (!emblem || emblem === 'none') return;
  const col = flag.emblemColor ?? '#ffffff';
  const isCanton = flag.pattern === 'canton';
  const isChevron = flag.pattern === 'chevron';
  const cx = isCanton ? w * 0.22 : isChevron ? w * 0.16 : w * 0.5;
  const cy = isCanton ? h * 0.27 : h * 0.5;

  ctx.save();
  ctx.fillStyle = col;
  ctx.strokeStyle = col;

  switch (emblem) {
    case 'star': {
      const r = isCanton ? h * 0.14 : isChevron ? h * 0.16 : h * 0.22;
      drawFivePointStar(ctx, cx, cy, r, r * 0.42);
      break;
    }
    case 'stars_canton': {
      const boxW = isCanton ? w * 0.42 : w * 0.34;
      const boxH = isCanton ? h * 0.5 : h * 0.42;
      const sx = w * 0.05;
      const sy = h * 0.07;
      const r = Math.max(1.5, h * 0.052);
      const pts: Array<[number, number]> = [
        [0.24, 0.28],
        [0.54, 0.22],
        [0.78, 0.36],
        [0.34, 0.66],
        [0.64, 0.7],
      ];
      for (const [px, py] of pts) {
        drawFivePointStar(ctx, sx + boxW * px, sy + boxH * py, r, r * 0.42);
      }
      break;
    }
    case 'disc': {
      ctx.beginPath();
      ctx.arc(cx, cy, h * 0.26, 0, Math.PI * 2);
      ctx.fill();
      // Subtle Yin-Yang split hint when 3rd color exists (e.g. South Korea)
      if (flag.colors[2] && flag.colors[1] !== col) {
        ctx.fillStyle = flag.colors[1];
        ctx.beginPath();
        ctx.arc(cx, cy, h * 0.26, 0, Math.PI);
        ctx.fill();
      }
      break;
    }
    case 'crescent': {
      const r = isCanton ? h * 0.15 : h * 0.22;
      const cutColor = isCanton
        ? (flag.cantonColor ?? flag.colors[0])
        : flag.pattern === 'h3'
          ? flag.colors[1]
          : flag.pattern === 'v2'
            ? flag.colors[1]
            : flag.colors[0];
      const ox = isCanton ? w * 0.18 : w * 0.46;
      const oy = isCanton ? h * 0.27 : h * 0.5;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cutColor;
      ctx.beginPath();
      ctx.arc(ox + r * 0.32, oy, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      drawFivePointStar(ctx, ox + r * 0.88, oy, r * 0.42, r * 0.18);
      break;
    }
    case 'chakra': {
      const r = h * 0.145;
      ctx.lineWidth = Math.max(1.2, h * 0.025);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'shield': {
      const sw = h * 0.24;
      const sh = h * 0.28;
      ctx.beginPath();
      ctx.moveTo(cx - sw * 0.5, cy - sh * 0.5);
      ctx.lineTo(cx + sw * 0.5, cy - sh * 0.5);
      ctx.lineTo(cx + sw * 0.46, cy + sh * 0.1);
      ctx.lineTo(cx, cy + sh * 0.52);
      ctx.lineTo(cx - sw * 0.46, cy + sh * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(0.8, h * 0.015);
      ctx.stroke();
      break;
    }
    case 'diamond': {
      const rx = w * 0.34;
      const ry = h * 0.36;
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry);
      ctx.lineTo(cx + rx, cy);
      ctx.lineTo(cx, cy + ry);
      ctx.lineTo(cx - rx, cy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#002776';
      ctx.beginPath();
      ctx.arc(cx, cy, h * 0.17, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'maple': {
      const r = h * 0.22;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.32, cy - r * 0.28);
      ctx.lineTo(cx + r * 0.85, cy - r * 0.38);
      ctx.lineTo(cx + r * 0.48, cy + r * 0.18);
      ctx.lineTo(cx + r * 0.62, cy + r * 0.46);
      ctx.lineTo(cx + r * 0.1, cy + r * 0.4);
      ctx.lineTo(cx + r * 0.08, cy + r * 0.9);
      ctx.lineTo(cx - r * 0.08, cy + r * 0.9);
      ctx.lineTo(cx - r * 0.1, cy + r * 0.4);
      ctx.lineTo(cx - r * 0.62, cy + r * 0.46);
      ctx.lineTo(cx - r * 0.48, cy + r * 0.18);
      ctx.lineTo(cx - r * 0.85, cy - r * 0.38);
      ctx.lineTo(cx - r * 0.32, cy - r * 0.28);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'star6': {
      const r = h * 0.18;
      ctx.lineWidth = Math.max(1.3, h * 0.028);
      for (const rot of [0, Math.PI]) {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = -Math.PI / 2 + rot + (i * Math.PI * 2) / 3;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      break;
    }
    case 'sun': {
      const r = isCanton ? h * 0.15 : isChevron ? h * 0.16 : h * 0.21;
      drawSunBurst(ctx, cx, cy, r, r * 0.56, 12);
      break;
    }
    case 'eagle': {
      const r = h * 0.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.8);
      ctx.lineTo(cx + r * 0.95, cy - r * 0.2);
      ctx.lineTo(cx + r * 0.55, cy + r * 0.28);
      ctx.lineTo(cx + r * 0.28, cy + r * 0.85);
      ctx.lineTo(cx, cy + r * 0.5);
      ctx.lineTo(cx - r * 0.28, cy + r * 0.85);
      ctx.lineTo(cx - r * 0.55, cy + r * 0.28);
      ctx.lineTo(cx - r * 0.95, cy - r * 0.2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'nato_compass': {
      const ringR = h * 0.24;
      const starR = h * 0.34;
      const innerR = h * 0.085;
      ctx.lineWidth = Math.max(1.2, h * 0.032);
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // Cardinal guidelines
      ctx.lineWidth = Math.max(1.0, h * 0.025);
      ctx.beginPath();
      ctx.moveTo(cx - starR * 1.15, cy);
      ctx.lineTo(cx + starR * 1.15, cy);
      ctx.moveTo(cx, cy - starR * 1.15);
      ctx.lineTo(cx, cy + starR * 1.15);
      ctx.stroke();

      // 4-point compass star
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? starR : innerR;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

function paintCountryFlag(
  ctx: CanvasRenderingContext2D,
  flag: FlagDescriptor,
  w: number,
  h: number
): void {
  const [c1, c2, c3] = flag.colors;
  switch (flag.pattern) {
    case 'h3': {
      const bands = [c1, c2, c3 ?? c1];
      const bh = h / 3;
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = bands[i];
        ctx.fillRect(0, i * bh, w, bh + 0.6);
      }
      break;
    }
    case 'v3': {
      const bands = [c1, c2, c3 ?? c1];
      const bw = w / 3;
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = bands[i];
        ctx.fillRect(i * bw, 0, bw + 0.6, h);
      }
      break;
    }
    case 'h2': {
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w, h * 0.5 + 0.5);
      ctx.fillStyle = c2;
      ctx.fillRect(0, h * 0.5, w, h * 0.5 + 0.5);
      break;
    }
    case 'v2': {
      const hoistW = w * 0.34;
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, hoistW + 0.5, h);
      if (c3) {
        ctx.fillStyle = c2;
        ctx.fillRect(hoistW, 0, w - hoistW, h * 0.5 + 0.5);
        ctx.fillStyle = c3;
        ctx.fillRect(hoistW, h * 0.5, w - hoistW, h * 0.5 + 0.5);
      } else {
        ctx.fillStyle = c2;
        ctx.fillRect(hoistW, 0, w - hoistW, h);
      }
      break;
    }
    case 'canton': {
      const count = Math.max(1, flag.stripes ?? 7);
      const sh = h / count;
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = i % 2 === 0 ? c1 : c2;
        ctx.fillRect(0, i * sh, w, sh + 0.6);
      }
      const cw = w * 0.44;
      const ch = count === 2 ? h * 0.5 : h * 0.54;
      ctx.fillStyle = flag.cantonColor ?? c1;
      ctx.fillRect(0, 0, cw, ch);
      // Union/cross accent in canton when cantonColor matches UK navy & no crescent/sun
      if (flag.cantonColor === '#012169' && flag.emblem === 'stars_canton') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.2, ch * 0.14);
        ctx.beginPath();
        ctx.moveTo(0, ch * 0.5);
        ctx.lineTo(cw, ch * 0.5);
        ctx.moveTo(cw * 0.5, 0);
        ctx.lineTo(cw * 0.5, ch);
        ctx.stroke();
        ctx.strokeStyle = '#c8102e';
        ctx.lineWidth = Math.max(0.8, ch * 0.08);
        ctx.beginPath();
        ctx.moveTo(0, ch * 0.5);
        ctx.lineTo(cw, ch * 0.5);
        ctx.moveTo(cw * 0.5, 0);
        ctx.lineTo(cw * 0.5, ch);
        ctx.stroke();
      }
      break;
    }
    case 'nordic': {
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w, h);
      const cx = w * 0.36;
      const cy = h * 0.5;
      if (c3) {
        ctx.fillStyle = c3;
        ctx.fillRect(cx - h * 0.13, 0, h * 0.26, h);
        ctx.fillRect(0, cy - h * 0.13, w, h * 0.26);
      }
      ctx.fillStyle = c2;
      ctx.fillRect(cx - h * 0.085, 0, h * 0.17, h);
      ctx.fillRect(0, cy - h * 0.085, w, h * 0.17);
      break;
    }
    case 'cross': {
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w, h);
      if (c3) {
        ctx.fillStyle = c3;
        ctx.fillRect(w * 0.5, 0, w * 0.5, h * 0.5);
        ctx.fillRect(0, h * 0.5, w * 0.5, h * 0.5);
      }
      ctx.fillStyle = c2;
      const arm = h * 0.2;
      ctx.fillRect(w * 0.5 - arm * 0.5, h * 0.15, arm, h * 0.7);
      ctx.fillRect(w * 0.5 - h * 0.35, h * 0.5 - arm * 0.5, h * 0.7, arm);
      break;
    }
    case 'saltire': {
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = c3 ?? '#ffffff';
      ctx.lineWidth = h * 0.22;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();

      ctx.strokeStyle = c2;
      ctx.lineWidth = h * 0.12;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();

      // Add centered St. George cross for UK-style flags
      if (c1 === '#012169' && c2 === '#c8102e') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(w * 0.5 - h * 0.14, 0, h * 0.28, h);
        ctx.fillRect(0, h * 0.5 - h * 0.14, w, h * 0.28);
        ctx.fillStyle = c2;
        ctx.fillRect(w * 0.5 - h * 0.085, 0, h * 0.17, h);
        ctx.fillRect(0, h * 0.5 - h * 0.085, w, h * 0.17);
      }
      break;
    }
    case 'chevron': {
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w, h * 0.5 + 0.5);
      ctx.fillStyle = c2;
      ctx.fillRect(0, h * 0.5, w, h * 0.5 + 0.5);
      ctx.fillStyle = c3 ?? '#111827';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.44, h * 0.5);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'diagonal': {
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(w, 0);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      if (c3) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = h * 0.26;
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(w, 0);
        ctx.stroke();
        ctx.strokeStyle = c3;
        ctx.lineWidth = h * 0.18;
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(w, 0);
        ctx.stroke();
      }
      break;
    }
    case 'solid':
    default: {
      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w, h);
      break;
    }
  }
  drawCountryEmblem(ctx, flag, w, h);
}

/** Paint distinct faction flag geometry (uses national flag if theme.id is a country preset). */
function paintFlagDesign(
  ctx: CanvasRenderingContext2D,
  theme: FactionTheme,
  w: number,
  h: number,
  side?: Faction
) {
  if (theme.id === 'nato' || theme.name.toUpperCase() === 'NATO') {
    paintCountryFlag(ctx, NATO_FLAG_DESCRIPTOR, w, h);
    return;
  }
  const country = getCountryByThemeId(theme.id);
  if (country) {
    paintCountryFlag(ctx, country.flag, w, h);
    return;
  }

  const resolved = inferFlagSide(theme, side);
  if (resolved === 'blue') {
    // Horizontal tri-band with crisp white center stripe + fimbriated hoist chevron + 5-point star
    const bands = [theme.primary, '#f4f7fb', theme.shadow];
    const bh = h / 3;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = bands[i];
      ctx.fillRect(0, i * bh, w, bh + 0.6);
    }
    ctx.fillStyle = '#f4f7fb';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.48, h * 0.5);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = theme.shadow;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.06);
    ctx.lineTo(w * 0.42, h * 0.5);
    ctx.lineTo(0, h * 0.94);
    ctx.closePath();
    ctx.fill();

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

/** Draw a crisp, non-rippled rectangular flag badge (used by Vox editorial HUD & badges). */
export function drawStaticFlagRect(
  ctx: CanvasRenderingContext2D,
  theme: FactionTheme,
  x: number,
  y: number,
  w: number,
  h: number,
  side?: Faction
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  paintFlagDesign(ctx, theme, w, h, side);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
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
