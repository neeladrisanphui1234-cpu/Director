import type { Faction, FactionTheme } from './types';
import {
  drawMastFlag,
  drawMountedFlag,
  drawTurretFlag,
  drawWavingFlag,
  fillPathWithFlag,
  shadeHex,
  withAlpha,
} from './factionFlags';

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
}

type C = CanvasRenderingContext2D;
interface S {
  c: C;
  t: number;
  u: number;
  b: FactionTheme;
  r: FactionTheme;
  p: SceneParams;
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

// ───────────────────────── shared primitives ─────────────────────────

function fs(c: C, fill: string, lw = 3) {
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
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

function backdrop(s: S, horizon = 0.62) {
  const { c, p, t } = s;
  const L = LIGHTS[p.light];
  const hy = SCENE_H * horizon;
  const g = c.createLinearGradient(0, 0, 0, SCENE_H);
  g.addColorStop(0, shadeHex(L.top, -0.18));
  g.addColorStop(Math.max(0.08, horizon * 0.42), L.top);
  g.addColorStop(Math.max(0.15, horizon - 0.14), L.bot);
  g.addColorStop(horizon, L.glow);
  g.addColorStop(Math.min(0.98, horizon + 0.08), L.ground);
  g.addColorStop(1, shadeHex(L.ground, -0.32));
  c.fillStyle = g;
  c.fillRect(0, 0, SCENE_W, SCENE_H);

  // Directional horizon atmospheric bloom
  const sunX = p.light === 'dawn' ? 240 : p.light === 'dusk' ? 840 : CX;
  glowAt(c, sunX, hy, 560, L.glow, p.light === 'night' || p.light === 'deep' ? 0.16 : 0.34);

  // Atmospheric horizon haze band
  const haze = c.createLinearGradient(0, hy - 220, 0, hy + 140);
  haze.addColorStop(0, 'rgba(255,255,255,0)');
  haze.addColorStop(0.55, withAlpha(L.glow, p.light === 'night' ? 0.08 : 0.22));
  haze.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = haze;
  c.fillRect(0, hy - 220, SCENE_W, 360);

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
}

function glowAt(c: C, x: number, y: number, r: number, color: string, a = 0.6) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, withAlpha(color, a));
  g.addColorStop(1, withAlpha(color, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function contactShadow(c: C, x: number, y: number, rx: number, ry: number, a = 0.45) {
  c.fillStyle = `rgba(0,0,0,${a})`;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

function muzzleFlash(c: C, x: number, y: number, ang: number, k: number, t: number, color = '#ffbe55') {
  const flick = 0.82 + 0.32 * Math.sin(t * 75);
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.scale(k * flick, k * flick);
  glowAt(c, 16, 0, 74, color, 0.72);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, -5);
  c.lineTo(44, -14);
  c.lineTo(28, -4);
  c.lineTo(64, 0);
  c.lineTo(28, 4);
  c.lineTo(44, 14);
  c.lineTo(0, 5);
  c.closePath();
  c.fill();
  c.fillStyle = '#fff9d6';
  c.beginPath();
  c.moveTo(0, -3);
  c.lineTo(36, 0);
  c.lineTo(0, 3);
  c.closePath();
  c.fill();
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
    c.arc(62, -16, 82, Math.PI * 1.15, Math.PI * 1.85);
    c.stroke();
    c.restore();
  }
}

function mountains(s: S, base: number, color: string, amp: number, seed: number, snow = false) {
  const { c, p } = s;
  const L = LIGHTS[p.light];

  // Distant parallax hazy silhouette ridge
  c.beginPath();
  c.moveTo(0, base);
  for (let x = 0; x <= SCENE_W + 100; x += 100) {
    const h = amp * 1.18 * (0.45 + 0.55 * Math.abs(Math.sin(x * 0.0054 + seed * 1.9) * Math.cos(x * 0.0029 + seed)));
    c.lineTo(x, base - h);
  }
  c.lineTo(SCENE_W + 100, base);
  c.closePath();
  c.fillStyle = withAlpha(shadeHex(color, 0.22), 0.45);
  c.fill();

  // Primary foreground mountain range with crisp ink & cel-shaded ridge facets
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
  mg.addColorStop(0, shadeHex(color, 0.14));
  mg.addColorStop(0.6, color);
  mg.addColorStop(1, shadeHex(color, -0.28));
  c.fillStyle = mg;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.2;
  c.lineJoin = 'round';
  c.stroke();

  // Faceted cel shadow slopes & rim highlights on peaks
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i];
    const [nx, ny] = pts[i + 1];
    if (py < pts[i - 1][1] && py <= ny) {
      c.fillStyle = 'rgba(6,10,18,0.28)';
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(nx, ny);
      c.lineTo(px + 28, base);
      c.lineTo(px - 10, base);
      c.closePath();
      c.fill();

      c.strokeStyle = withAlpha(L.glow, 0.36);
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(pts[i - 1][0], pts[i - 1][1]);
      c.lineTo(px, py);
      c.stroke();
    }
  }

  if (snow) {
    pts.forEach(([x, y], i) => {
      if (i === 0 || i === pts.length - 1) return;
      c.fillStyle = 'rgba(244,250,255,0.88)';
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

  // Foot-of-mountain atmospheric mist fade
  const mist = c.createLinearGradient(0, base - 70, 0, base + 12);
  mist.addColorStop(0, 'rgba(255,255,255,0)');
  mist.addColorStop(1, withAlpha(L.glow, p.light === 'night' ? 0.08 : 0.18));
  c.fillStyle = mist;
  c.fillRect(0, base - 70, SCENE_W, 82);
}

function sea(s: S, y: number, top: string, bot: string, amp = 8) {
  const { c, t, p } = s;
  const L = LIGHTS[p.light];
  const g = c.createLinearGradient(0, y, 0, SCENE_H);
  g.addColorStop(0, shadeHex(top, 0.14));
  g.addColorStop(0.24, top);
  g.addColorStop(0.68, bot);
  g.addColorStop(1, shadeHex(bot, -0.35));
  c.fillStyle = g;
  c.fillRect(0, y, SCENE_W, SCENE_H - y);

  // Horizon water glint band
  const sheen = c.createLinearGradient(0, y, 0, y + 90);
  sheen.addColorStop(0, withAlpha(L.glow, p.light === 'night' ? 0.18 : 0.34));
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = sheen;
  c.fillRect(0, y, SCENE_W, 90);

  // Dark swell troughs + bright animated wave crests
  for (let k = 0; k < 7; k++) {
    const wy = y + 24 + k * 48;
    const wAmp = amp * (0.65 + k * 0.12);
    c.strokeStyle = 'rgba(4,12,24,0.34)';
    c.lineWidth = 3.2;
    c.beginPath();
    for (let x = 0; x <= SCENE_W; x += 28) {
      const yy = wy + 6 + Math.sin(x * 0.018 + t * (1.4 + k * 0.15) + k * 1.4) * wAmp;
      if (x === 0) c.moveTo(x, yy);
      else c.lineTo(x, yy);
    }
    c.stroke();

    c.strokeStyle = withAlpha('#e6f4ff', 0.16 + (k % 2) * 0.12);
    c.lineWidth = 2.2;
    c.beginPath();
    for (let x = 0; x <= SCENE_W; x += 24) {
      const yy = wy + Math.sin(x * 0.02 + t * (1.6 + k * 0.12) + k) * wAmp;
      if (x === 0) c.moveTo(x, yy);
      else c.lineTo(x, yy);
    }
    c.stroke();

    // Sparkling specular crest glints
    for (let gIdx = 0; gIdx < 5; gIdx++) {
      const gx = ((gIdx * 237 + k * 93 + t * (18 + k * 6)) % (SCENE_W - 60)) + 30;
      const gy = wy + Math.sin(gx * 0.02 + t * 1.6 + k) * wAmp;
      c.fillStyle = withAlpha(L.glow, 0.25 + 0.2 * Math.sin(t * 4 + gIdx + k));
      c.fillRect(gx, gy - 1.5, 22 + k * 4, 2.5);
    }
  }
}

/** YouTube Shorts safe-zone caption block (y = 1280–1420, clear of bottom bar & right buttons). */
function caption(s: S) {
  const { c, p, b, r } = s;
  const hasTitle = p.title.trim().length > 0;
  const hasSub = p.subtitle.trim().length > 0;
  if (!hasTitle && !hasSub) return;

  const x = 64;
  const w = 856; // stays <= 920px so right-side Like/Comment/Share buttons stay clear
  const h = hasSub ? 140 : 104;
  const y = hasSub ? 1280 : 1300;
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

function drawBeatOneHook(s: S, realT: number) {
  const { c } = s;
  if (realT >= 2.0) return;
  const alpha = realT > 1.55 ? Math.max(0, 1 - (realT - 1.55) / 0.45) : 1;
  const burstFade = Math.max(0.18, 1 - realT / 1.9);

  c.save();
  c.globalAlpha = alpha;
  // Subtle opening focal bloom (no global brackets or duplicate top title pill)
  glowAt(c, CX, 820, 360, '#f59e0b', 0.16 * burstFade);
  c.restore();
}

function vignette(c: C, a = 0.55) {
  // Soft 9:16 edge framing vignette that keeps the central subject bright and clean
  const g = c.createRadialGradient(CX, CY, 490, CX, CY, 1280);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.58, 'rgba(4,8,16,0.06)');
  g.addColorStop(0.84, `rgba(4,8,16,${a * 0.55})`);
  g.addColorStop(1, `rgba(2,5,12,${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, SCENE_W, SCENE_H);
}

// ───────────────────────── unit silhouettes (faction-skinned) ─────────────────────────

/** Pass 1-grade 5th-gen delta-wing fighter: vapor trails, dual Mach shock diamonds, gold canopy glint, missile hardpoints & flare pod. */
function jet(s: S, th: FactionTheme, x: number, y: number, k: number, flip = false, burn = 1) {
  const { c, t } = s;
  const side = sideOf(s, th);
  const flicker = 0.85 + 0.25 * Math.sin(t * 28);
  const tremor = Math.sin(t * 52 + x * 0.05) * 0.7;
  c.save();
  c.translate(x, y + tremor);
  c.scale(flip ? -k : k, k);

  // 1. Wingtip aerodynamic condensation trails
  for (const tipY of [-30, 30]) {
    const trailLen = 96 + Math.sin(t * 18 + tipY) * 18;
    const vGrad = c.createLinearGradient(-44, tipY, -44 - trailLen, tipY);
    vGrad.addColorStop(0, 'rgba(235, 245, 255, 0.65)');
    vGrad.addColorStop(0.55, 'rgba(226, 232, 240, 0.22)');
    vGrad.addColorStop(1, 'rgba(226, 232, 240, 0)');
    c.strokeStyle = vGrad;
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(-42, tipY);
    c.quadraticCurveTo(-42 - trailLen * 0.5, tipY + Math.sin(t * 11 + tipY) * 2.5, -42 - trailLen, tipY + Math.cos(t * 9) * 3.5);
    c.stroke();
  }

  // 2. Dual afterburner plumes + light spill + Mach shock diamonds
  if (burn > 0) {
    glowAt(c, -60, 0, 56 * burn, '#fb923c', 0.36 * Math.min(1.2, burn));
    for (const nozzleY of [-4.5, 4.5]) {
      const plumeLen = 58 * burn * flicker;
      const g = c.createLinearGradient(-46, nozzleY, -46 - plumeLen, nozzleY);
      g.addColorStop(0, '#fff9d6');
      g.addColorStop(0.42, 'rgba(251, 146, 60, 0.92)');
      g.addColorStop(1, 'rgba(251, 146, 60, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-46, nozzleY - 4.2);
      c.lineTo(-46 - plumeLen, nozzleY);
      c.lineTo(-46, nozzleY + 4.2);
      c.closePath();
      c.fill();

      c.fillStyle = 'rgba(56, 189, 248, 0.92)';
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
        c.fillStyle = d === 0 ? '#ffffff' : '#fef08a';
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

  // 3. Far swept delta wing
  poly(c, [[-22, -4], [-44, -30], [-28, -30], [16, -5]], th.armorShadow, 2.5);

  // 4. Vertical tail fin with faction flag livery
  const fin = new Path2D();
  fin.moveTo(-24, -8);
  fin.lineTo(-48, -44);
  fin.lineTo(-60, -44);
  fin.lineTo(-52, -8);
  fin.closePath();
  fillPathWithFlag(c, th, fin, -60, -44, 36, 36, side);
  c.strokeStyle = INK;
  c.lineWidth = 2.4;
  c.stroke(fin);

  // 5. 5th-gen stealth chine fuselage + needle radome nose
  const body = new Path2D();
  body.moveTo(76, 1.5);
  body.lineTo(36, -6.5);
  body.lineTo(14, -9);
  body.lineTo(-28, -9.5);
  body.lineTo(-46, -6);
  body.lineTo(-46, 6);
  body.lineTo(-26, 8);
  body.lineTo(28, 7.5);
  body.closePath();
  c.fillStyle = th.armor;
  c.fill(body);
  c.strokeStyle = INK;
  c.lineWidth = 3;
  c.lineJoin = 'round';
  c.stroke(body);

  // Panel seam lines & top rim highlight
  c.strokeStyle = 'rgba(255,255,255,0.58)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-26, -8.5);
  c.lineTo(35, -5.8);
  c.lineTo(68, 0.5);
  c.stroke();
  c.strokeStyle = 'rgba(9,13,22,0.55)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(36, -6);
  c.lineTo(32, 7);
  c.moveTo(-8, -9);
  c.lineTo(-8, 7.5);
  c.stroke();

  // Twin engine nozzle shrouds + chine highlight + intake accent
  c.fillStyle = '#0f172a';
  c.fillRect(-48, -6.8, 5, 4.6);
  c.fillRect(-48, 2.2, 5, 4.6);
  c.fillStyle = th.armorHighlight;
  c.fillRect(-26, -7, 48, 2.8);
  c.fillStyle = th.primary;
  c.fillRect(-24, 0, 24, 3.8);
  c.strokeRect(-24, 0, 24, 3.8);

  // Belly countermeasure flare dispenser pod
  c.fillStyle = '#1e293b';
  c.fillRect(-26, 7.5, 16, 3.6);
  c.strokeRect(-26, 7.5, 16, 3.6);
  c.fillStyle = '#f59e0b';
  c.fillRect(-24, 8.3, 3, 2);
  c.fillRect(-19, 8.3, 3, 2);
  c.fillRect(-14, 8.3, 3, 2);

  // 6. Near swept delta wing + panel seam + AIM-9/AMRAAM hardpoints + wingtip rail
  poly(c, [[-20, 4], [-42, 30], [-26, 30], [16, 5]], th.armorHighlight, 2.8);
  c.strokeStyle = 'rgba(9,13,22,0.45)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(-34, 24);
  c.lineTo(-4, 6);
  c.stroke();
  c.fillStyle = '#334155';
  c.fillRect(-10, 10, 4, 5);
  c.fillRect(2, 8, 4, 4);
  c.fillStyle = '#f8fafc';
  c.lineWidth = 1.6;
  c.fillRect(-16, 13.5, 28, 3.6);
  c.strokeRect(-16, 13.5, 28, 3.6);
  c.fillStyle = '#1e293b';
  c.fillRect(-15, 11.5, 5, 7.5);
  c.fillStyle = th.tracer;
  c.fillRect(7, 13.5, 5, 3.6);
  c.fillStyle = '#e2e8f0';
  c.fillRect(-35, 28.5, 16, 2.8);
  c.strokeRect(-35, 28.5, 16, 2.8);

  // 7. Gold-tinted stealth cockpit canopy + specular glint
  const canopyGrad = c.createLinearGradient(6, -18, 36, -4);
  canopyGrad.addColorStop(0, '#92400e');
  canopyGrad.addColorStop(0.45, '#f59e0b');
  canopyGrad.addColorStop(0.8, '#fde047');
  canopyGrad.addColorStop(1, '#b45309');
  c.beginPath();
  c.moveTo(4, -7.5);
  c.quadraticCurveTo(20, -21, 38, -4.5);
  c.lineTo(10, -4.5);
  c.closePath();
  fs(c, '#f59e0b', 2.2);
  c.fillStyle = canopyGrad;
  c.fill();
  c.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(12, -12);
  c.lineTo(24, -10.8);
  c.stroke();

  c.restore();
}

function tank(s: S, th: FactionTheme, x: number, y: number, k: number, flip = false, gun = 0, flag = true) {
  const { c, t } = s;
  const vibe = Math.sin(t * 28 + x * 0.1) * 0.9;
  const wheelAng = t * 8.5;
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);

  // Grounded contact shadow beneath tracks
  contactShadow(c, 0, 39, 98, 12, 0.48);

  c.translate(0, vibe);

  // Armored track housing with animated tread link ticks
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

  // Spinning spoked roadwheels + drive sprockets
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

  // Sloped composite lower/upper glacis hull + reactive side skirts
  poly(c, [[-86, 8], [-74, -18], [76, -18], [92, 6], [82, 12], [-84, 12]], th.armor, 3.5);
  // Reactive armor skirt tiles & seam lines
  c.fillStyle = shadeHex(th.armor, -0.18);
  c.fillRect(-76, -1, 148, 12);
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.strokeRect(-76, -1, 148, 12);
  for (let sx = -52; sx <= 52; sx += 26) {
    c.beginPath();
    c.moveTo(sx, -1);
    c.lineTo(sx, 11);
    c.stroke();
  }
  // Faction stripe & glowing headlight
  c.fillStyle = th.primary;
  c.fillRect(-70, -14, 44, 6);
  c.fillStyle = '#fff5cc';
  c.fillRect(80, -8, 8, 5);

  // Main barrel (drawn behind turret cheek) with bore evacuator & muzzle brake
  c.save();
  c.translate(14, -32);
  c.rotate(gun);
  rrect(c, 22, -5.5, 108, 10, 3, shadeHex(th.armor, -0.4), 2.8);
  // Bore evacuator sleeve
  rrect(c, 58, -8, 28, 15, 4, shadeHex(th.armor, -0.22), 2.5);
  // Muzzle brake + top metallic rim glint
  rrect(c, 122, -7.5, 15, 14, 3, '#1a2029', 2.4);
  c.strokeStyle = 'rgba(255,255,255,0.45)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(26, -3.5);
  c.lineTo(118, -3.5);
  c.stroke();
  c.restore();

  // Angular Borderlands-inked turret with bustle rack, optics cupola & smoke launchers
  poly(c, [[-46, -18], [-34, -46], [36, -46], [52, -26], [46, -18]], th.armorHighlight, 3.5);
  // Turret shadow cheek & seam line
  poly(c, [[24, -44], [36, -46], [52, -26], [46, -18], [26, -18]], shadeHex(th.armor, -0.22), 2);
  // Rear bustle stowage rack & commander cupola
  rrect(c, -62, -39, 20, 16, 3, '#252c38', 2.4);
  rrect(c, -18, -54, 24, 9, 3, shadeHex(th.armor, -0.15), 2.4);
  // Glowing optics visor
  c.fillStyle = th.visor;
  c.fillRect(-10, -40, 22, 6);
  c.strokeStyle = INK;
  c.lineWidth = 1.6;
  c.strokeRect(-10, -40, 22, 6);
  // Directional top rim lighting along turret roof & hull brow
  c.strokeStyle = 'rgba(255,255,255,0.68)';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(-32, -44.5);
  c.lineTo(34, -44.5);
  c.moveTo(-72, -16.5);
  c.lineTo(74, -16.5);
  c.stroke();

  c.restore();
  // Turret flag drawn in upright world/screen coordinates after c.restore() to avoid double-flip distortion
  if (flag) {
    const dir = flip ? -1 : 1;
    drawTurretFlag(c, th, x - dir * 26 * k, y - 46 * k + vibe * k, k, t, flip, sideOf(s, th));
  }
}

function ship(s: S, th: FactionTheme, x: number, y: number, k: number, flip = false) {
  const { c, t } = s;
  const bob = Math.sin(t * 2.4 + x * 0.01) * 3;
  const pitch = Math.cos(t * 2.1 + x * 0.01) * 0.012;
  c.save();
  c.translate(x, y + bob);
  c.rotate(pitch);
  c.scale(flip ? -k : k, k);

  // Waterline hull shadow & stern wake foam
  contactShadow(c, 10, 26, 178, 12, 0.42);
  for (let w = 0; w < 5; w++) {
    const wf = (t * 0.9 + w * 0.2) % 1;
    c.fillStyle = `rgba(235,248,255,${0.52 * (1 - wf)})`;
    c.beginPath();
    c.ellipse(-168 - wf * 115, 19 + (w % 2) * 4, 24 + wf * 26, 5 + wf * 4, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Bow splash foam spray
  c.fillStyle = 'rgba(240,250,255,0.72)';
  c.beginPath();
  c.ellipse(174, 14, 22 + Math.sin(t * 9) * 4, 7, -0.25, 0, Math.PI * 2);
  c.fill();

  // Armored destroyer hull with dark red anti-fouling lower boot & hull panels
  poly(c, [[-174, -22], [156, -22], [202, -52], [182, -6], [130, 22], [-156, 22]], th.armor, 3.8);
  poly(c, [[-160, 12], [146, 12], [130, 22], [-156, 22]], '#4b1f24', 2.4);
  c.fillStyle = th.primary;
  c.fillRect(-162, -9, 312, 6);

  // Forward naval 5-inch deck gun turret + VLS cells
  rrect(c, 82, -34, 34, 14, 4, th.armorHighlight, 2.5);
  c.strokeStyle = INK;
  c.lineWidth = 4.5;
  c.beginPath();
  c.moveTo(114, -28);
  c.lineTo(148, -36);
  c.stroke();

  // Multi-tier stealth superstructure with panel seams & phased-array radar panels
  poly(c, [[-82, -22], [-64, -70], [46, -70], [72, -22]], th.armorHighlight, 3.2);
  poly(c, [[-34, -70], [-22, -100], [28, -100], [40, -70]], th.armor, 3);
  // Phased array SPY radar octagons
  rrect(c, -8, -62, 22, 16, 3, '#3c495c', 2);
  // Smoke funnel + radar mast
  poly(c, [[-64, -70], [-58, -94], [-38, -94], [-36, -70]], '#202733', 2.5);
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(2, -100);
  c.lineTo(2, -126);
  c.moveTo(-16, -114);
  c.lineTo(20, -114);
  c.stroke();

  // Illuminated bridge windows
  c.fillStyle = th.visor;
  for (let i = -54; i < 48; i += 17) c.fillRect(i, -58, 10, 6);

  // Directional top rim lighting
  c.strokeStyle = 'rgba(255,255,255,0.62)';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(-62, -68.5);
  c.lineTo(44, -68.5);
  c.moveTo(156, -23);
  c.lineTo(199, -50);
  c.stroke();

  c.restore();
  // mast flag drawn upright in screen space so the cloth never mirrors
  const mx = x + (flip ? -1 : 1) * 4 * k;
  drawMastFlag(c, th, mx, y + bob - 102 * k, k, t, flip, sideOf(s, th));
}

function soldier(s: S, th: FactionTheme, x: number, y: number, k: number, ph: number, carry: 'rifle' | 'flag' | 'none' = 'rifle', flip = false) {
  const { c, t } = s;
  const side = sideOf(s, th);
  const stride = Math.sin(t * 7.2 + ph);
  const sw = stride * 13;
  const bounce = Math.abs(stride) * 3.5;
  const breath = Math.sin(t * 3.2 + ph) * 1.4;
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);

  // Grounded contact shadow beneath boots
  contactShadow(c, 0, 2, 22, 6, 0.45);

  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Articulated two-segment legs (thigh + shin + combat boot)
  for (const d of [-1, 1]) {
    const lx = d * sw;
    const kneeX = lx * 0.55 + (d > 0 ? 4 : -2);
    const kneeY = -16 - (d * stride > 0 ? 3 : 0);
    const footY = d * stride > 0 ? -3 : 0;

    c.strokeStyle = INK;
    c.lineWidth = 13;
    c.beginPath();
    c.moveTo(d * 4, -32 - bounce);
    c.lineTo(kneeX, kneeY);
    c.lineTo(lx, footY);
    c.stroke();
    c.strokeStyle = d < 0 ? shadeHex(th.armor, -0.34) : shadeHex(th.armor, -0.18);
    c.lineWidth = 7.5;
    c.stroke();

    // Combat boot
    rrect(c, lx - 5, footY - 5, 13, 6, 2, '#141820', 2);
  }

  c.translate(0, -bounce);

  // Tactical backpack behind torso
  rrect(c, -21, -74 + breath, 12, 34, 4, shadeHex(th.armor, -0.35), 2.5);

  // Plate carrier torso + faction shoulder stripe & ammo pouches
  rrect(c, -15, -78 + breath, 30, 50, 9, th.armor, 3.2);
  rrect(c, -11, -72 + breath, 22, 26, 4, shadeHex(th.armor, -0.16), 2);
  c.fillStyle = th.primary;
  c.fillRect(-14, -56 + breath, 28, 6);
  // Belt & pouches
  c.fillStyle = '#181e28';
  c.fillRect(-15, -38 + breath, 30, 6);

  // Combat helmet with tactical visor & NVG mount
  c.beginPath();
  c.arc(1, -90 + breath, 13.5, 0, Math.PI * 2);
  fs(c, th.armorHighlight, 3);
  // Helmet shadow half
  c.fillStyle = 'rgba(0,0,0,0.22)';
  c.beginPath();
  c.arc(1, -90 + breath, 12, Math.PI * 0.65, Math.PI * 1.45);
  c.fill();
  // Glowing visor lens + rim highlight
  c.fillStyle = th.visor;
  c.fillRect(1, -94 + breath, 13, 5.5);
  c.strokeStyle = INK;
  c.lineWidth = 1.6;
  c.strokeRect(1, -94 + breath, 13, 5.5);
  c.strokeStyle = 'rgba(255,255,255,0.68)';
  c.lineWidth = 1.8;
  c.beginPath();
  c.arc(1, -90 + breath, 11.5, Math.PI * 1.15, Math.PI * 1.85);
  c.stroke();

  // Articulated arms & detailed assault rifle
  if (carry === 'rifle') {
    const aimBob = Math.sin(t * 4.5 + ph) * 0.04;
    c.save();
    c.translate(4, -64 + breath);
    c.rotate(aimBob);
    // Support arm
    c.strokeStyle = INK;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(-6, -4);
    c.lineTo(14, 4);
    c.lineTo(26, -1);
    c.stroke();
    c.strokeStyle = shadeHex(th.armor, 0.05);
    c.lineWidth = 5.5;
    c.stroke();
    // Rifle receiver, stock, curved magazine, barrel & optic
    rrect(c, -12, -5, 44, 8, 2.5, '#1e242e', 2.2);
    rrect(c, 32, -3.5, 22, 4.5, 1.5, '#12161d', 1.8);
    poly(c, [[10, 3], [16, 3], [19, 14], [12, 14]], '#2c3340', 1.8);
    rrect(c, 4, -10, 12, 5, 1.5, '#334155', 1.5);
    c.strokeStyle = 'rgba(255,255,255,0.42)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-8, -3.8);
    c.lineTo(28, -3.8);
    c.stroke();
    c.restore();
  } else {
    // Swinging arm when unarmed or flag-bearing
    c.strokeStyle = INK;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(0, -68 + breath);
    c.lineTo(carry === 'flag' ? 18 : -sw * 0.6, carry === 'flag' ? -56 + breath : -42 + breath);
    c.stroke();
    c.strokeStyle = th.armor;
    c.lineWidth = 5.5;
    c.stroke();
  }

  c.restore();
  if (carry === 'flag') {
    const dir = flip ? -1 : 1;
    drawMountedFlag(c, th, x + dir * 22 * k, y - 10 * k, 54 * k, t, { mount: 'pole', staffHeight: 190 * k, flip, side });
  }
}

/** Distinct non-helmeted civilian silhouette (no combat helmet or tactical visor). */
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
  const stride = Math.sin(t * 5.2 + ph);
  const sw = stride * 10;
  const bounce = Math.abs(stride) * 2.5;
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);

  // Grounded contact shadow
  contactShadow(c, 0, 2, 19, 5, 0.42);

  c.lineCap = 'round';
  c.strokeStyle = INK;
  c.lineWidth = 11;
  for (const d of [-1, 1]) {
    c.beginPath();
    c.moveTo(d * 3, -28 - bounce);
    c.lineTo(d * sw, 0);
    c.stroke();
  }
  c.strokeStyle = pants;
  c.lineWidth = 6.5;
  for (const d of [-1, 1]) {
    c.beginPath();
    c.moveTo(d * 3, -28 - bounce);
    c.lineTo(d * sw, 0);
    c.stroke();
  }

  c.translate(0, -bounce);
  if (style === 'pack') {
    rrect(c, -22, -74, 14, 34, 4, '#6b5344', 2.5);
  }
  rrect(c, -13, -76, 26, 48, 8, coat, 3);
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
  // Rim highlight on shoulder
  c.strokeStyle = 'rgba(255,255,255,0.45)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-11, -74.5);
  c.lineTo(11, -74.5);
  c.stroke();

  // Natural head & hair silhouette with rim glint
  c.beginPath();
  c.arc(0, -89, 12, 0, Math.PI * 2);
  fs(c, '#d9b896', 2.8);
  c.fillStyle = hair;
  c.beginPath();
  c.arc(-1, -93, 12.5, Math.PI * 0.92, Math.PI * 2.02);
  c.closePath();
  c.fill();
  c.restore();
}

function missile(c: C, x: number, y: number, ang: number, k: number, body: string, t: number, flame = true) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.scale(k, k);
  if (flame) {
    const flen = 98 + Math.sin(t * 58) * 16;
    glowAt(c, -46, 0, 54, '#ff8a2a', 0.58);
    const g = c.createLinearGradient(-30, 0, -30 - flen, 0);
    g.addColorStop(0, '#fff9d6');
    g.addColorStop(0.35, 'rgba(255,165,45,0.92)');
    g.addColorStop(1, 'rgba(255,80,20,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-30, -7.5);
    c.lineTo(-30 - flen, 0);
    c.lineTo(-30, 7.5);
    c.closePath();
    c.fill();
    // Bright shock diamond core
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(-30, -3);
    c.lineTo(-56, 0);
    c.lineTo(-30, 3);
    c.closePath();
    c.fill();
  }
  poly(c, [[-30, -9], [-16, -9], [-24, -24], [-35, -24]], '#cfd5df', 2.4);
  poly(c, [[-30, 9], [-16, 9], [-24, 24], [-35, 24]], '#cfd5df', 2.4);
  c.beginPath();
  c.roundRect(-34, -8.5, 62, 17, 5);
  fs(c, body, 2.8);
  poly(c, [[28, -8.5], [54, 0], [28, 8.5]], '#e8edf5', 2.6);
  // Crisp top specular rim along missile fuselage
  c.strokeStyle = 'rgba(255,255,255,0.72)';
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(-30, -6);
  c.lineTo(44, -2);
  c.stroke();
  c.restore();
}

function satellite(s: S, th: FactionTheme, x: number, y: number, k: number, rot: number) {
  const { c, t } = s;
  const side = sideOf(s, th);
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
  rrect(c, x, y - h, w, h, 3, color, 2.8);
  // Side architectural shadow strip & top rim highlight
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.fillRect(x + w * 0.72, y - h + 2, w * 0.28 - 2, h - 4);
  c.strokeStyle = 'rgba(255,255,255,0.2)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x + 2, y - h + 2);
  c.lineTo(x + w - 2, y - h + 2);
  c.stroke();
  // Rooftop antenna / HVAC unit
  if (seed % 3 === 0) {
    c.fillStyle = shadeHex(color, -0.2);
    c.fillRect(x + w * 0.22, y - h - 10, w * 0.34, 10);
  }
  if (seed % 5 === 0) {
    c.strokeStyle = INK;
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x + w * 0.5, y - h);
    c.lineTo(x + w * 0.5, y - h - 28);
    c.stroke();
  }
  for (let wy = y - h + 14; wy < y - 14; wy += 24) {
    for (let wx = x + 10; wx < x + w - 12; wx += 20) {
      const on = ((wx * 13 + wy * 7 + seed) % 100) / 100 < litChance;
      c.fillStyle = on ? lit : 'rgba(0,0,0,0.38)';
      c.fillRect(wx, wy, 10, 12);
    }
  }
}

function skyline(s: S, base: number, litChance: number, tint: string) {
  const { c } = s;
  // Distant background skyline silhouette layer for atmospheric depth
  let bx = -10;
  let bi = 0;
  while (bx < SCENE_W) {
    const bw = 64 + ((bi * 43) % 58);
    const bh = 180 + ((bi * 97) % 290);
    c.fillStyle = withAlpha(shadeHex(tint, 0.16), 0.52);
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
    building(c, x, base, w, h, tint, '#ffd98a', litChance, i * 11);
    x += w + 6;
    i++;
  }
}

function ring(c: C, x: number, y: number, r: number, color: string, a: number, lw = 3) {
  c.strokeStyle = withAlpha(color, Math.max(0, a));
  c.lineWidth = lw;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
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

const ease = (v: number) => v * v * (3 - 2 * v);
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
      const shake = open > 0.25 && open < 0.7 ? Math.sin(t * 70) * 3.5 : 0;

      c.save();
      c.translate(CX + shake, CY - 20 + Math.sin(t * 2.2) * 5);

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

      // Faceted B-2 / stealth flying wing silhouette with sawtooth trailing edge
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

      // Stealth RAM panel seams & leading-edge rim highlights
      c.strokeStyle = withAlpha(b.highlight, 0.55);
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
        // Orange interior bay floodlight ribs
        c.fillStyle = withAlpha('#ffb24a', 0.45 * open);
        for (let ry = -30; ry <= 120; ry += 36) c.fillRect(-bayW + 14, ry, (bayW - 14) * 2, 8);
      }
      // Swinging left & right bay doors
      const doorW = bayW * (1 - open * 0.78);
      rrect(c, -bayW - open * 28, -54, doorW + 16, 206, 4, shadeHex(b.armor, -0.35), 3);
      rrect(c, bayW + open * 28 - (doorW + 16), -54, doorW + 16, 206, 4, shadeHex(b.armor, -0.35), 3);

      // Released precision cruise missile igniting below bay
      if (drop > 0.02) {
        const my = 40 + ease(drop) * 430;
        const ignited = drop > 0.35;
        missile(c, 0, my, Math.PI / 2, 1.15, r.primary, t, ignited);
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
      clouds(s, 420, 4, 0.2);
      sea(s, 1080, shadeHex(b.shadow, -0.2), '#05111d', 7);

      const deckY = 1015;
      const launch = Math.pow(u, 1.65);
      const jx = 300 + launch * 640;
      const lift = Math.max(0, u - 0.56) * 2.3 * 125;
      const climbAngle = Math.max(0, u - 0.56) * -0.26;
      const shake = u < 0.72 ? Math.sin(t * 78) * (3.2 + launch * 3) : 0;

      c.save();
      c.translate(shake * 0.6, shake);

      // Carrier hull side & overhanging flight deck with perspective markings
      poly(c, [[40, deckY + 52], [1040, deckY + 52], [1000, deckY + 120], [80, deckY + 120]], '#252c38', 4);
      poly(c, [[30, deckY], [1050, deckY], [1020, deckY + 62], [60, deckY + 62]], '#3e4654', 4.5);
      // Deck rim highlight & yellow/white foul lines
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

      // Detailed carrier island aft-left with radar tower & bridge glazing
      poly(c, [[76, deckY], [96, deckY - 126], [238, deckY - 126], [262, deckY]], b.armorHighlight, 3.8);
      rrect(c, 114, deckY - 108, 96, 18, 3, '#102438', 2.5);
      c.fillStyle = b.visor;
      c.fillRect(118, deckY - 104, 88, 10);
      rrect(c, 146, deckY - 178, 34, 52, 4, b.armor, 3);
      // Spinning radar bar
      c.fillStyle = '#dfe6f0';
      c.fillRect(163 - Math.abs(Math.cos(t * 4)) * 34, deckY - 186, Math.abs(Math.cos(t * 4)) * 68 + 8, 7);
      drawMastFlag(c, b, 198, deckY - 126, 1.15, t, false, 'blue');

      // Raised Jet Blast Deflector (JBD) catching afterburner flame
      poly(c, [[236, deckY], [254, deckY - 34], [274, deckY - 34], [268, deckY]], '#262d38', 3);
      glowAt(c, jx - 76, deckY - 34 - lift, 115, '#ff8828', 0.55);

      // Swirling catapult steam plume along the track
      for (let i = 0; i < 9; i++) {
        const px = 265 + ((i * 74 + t * 140) % Math.max(80, jx - 240));
        const rSteam = 16 + (i % 3) * 10;
        c.fillStyle = `rgba(240,248,255,${0.34 - (i % 4) * 0.06})`;
        c.beginPath();
        c.arc(px, deckY - 4 - (i % 3) * 8, rSteam, 0, Math.PI * 2);
        c.fill();
      }
      // Deck contact shadow under jet before liftoff
      if (lift < 45) contactShadow(c, jx, deckY + 12, 86 * (1 - lift / 55), 11, 0.45 * (1 - lift / 55));

      c.save();
      c.translate(jx, deckY - 40 - lift);
      c.rotate(climbAngle);
      jet(s, b, 0, 0, 1.28, false, 1.5);
      c.restore();
      c.restore();
      break;
    }
    case 'DOGFIGHT_FLARES': {
      clouds(s, 420, 4, 0.16);
      clouds(s, 1080, 5, 0.2);
      const ax = 365 + Math.sin(t * 1.1) * 42;
      const ay = 985 + Math.cos(t * 1.4) * 26;
      const bx = 720 - Math.sin(t * 1.1) * 42;
      const by = 665 + Math.sin(t * 1.5) * 24;
      const flybyShake = Math.sin(t * 48) * 2.2;

      c.save();
      c.translate(flybyShake, -flybyShake * 0.6);

      // Chasing missile smoke ribbon
      const mk = clamp01(u * 1.35);
      const mx = 445 + mk * 245;
      const my = 945 - mk * 205;
      c.strokeStyle = 'rgba(235,242,250,0.45)';
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(435, 955);
      c.quadraticCurveTo(510, 885, mx, my);
      c.stroke();

      // Banking rival jets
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

      // Blazing magnesium countermeasure flare cascade with spiraling smoke tails & sparks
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

      missile(c, mx, my, -0.66, 0.96, '#e8edf5', t, true);
      c.restore();
      break;
    }
    case 'HYPERSONIC_DROP': {
      // High-stratosphere Earth limb curvature & plasma reentry heat
      c.beginPath();
      c.arc(CX, 2240, 1180, Math.PI * 1.15, Math.PI * 1.85);
      c.strokeStyle = 'rgba(110,195,255,0.55)';
      c.lineWidth = 10;
      c.stroke();
      clouds(s, 1180, 5, 0.16);

      // Launch carrier banking away at upper left
      c.save();
      c.translate(235 - u * 45, 425 - u * 25);
      c.rotate(-0.14);
      jet(s, b, 0, 0, 0.78, false, 0.7);
      c.restore();

      const k = ease(clamp01(u * 1.15));
      const gx = 370 + k * 425;
      const gy = 495 + k * 635;
      const ang = Math.atan2(635, 425);
      const machShake = Math.sin(t * 88) * (2.5 + k * 4.5);

      c.save();
      c.translate(machShake, machShake * 0.5);
      // Ionized orange-white hypersonic plasma trail & shock rings
      for (let i = 0; i < 16; i++) {
        const q = i / 16;
        const px = gx - Math.cos(ang) * q * 340;
        const py = gy - Math.sin(ang) * q * 340;
        glowAt(c, px, py, 82 * (1 - q) + 12, q < 0.25 ? '#fff1b8' : '#ff6a22', 0.58 * (1 - q));
      }

      // Mach bow-shock cone & sleek faceted hypersonic glide vehicle
      c.save();
      c.translate(gx, gy);
      c.rotate(ang);
      // Glowing Mach shockwave cone
      const coneG = c.createLinearGradient(76, 0, -140, 0);
      coneG.addColorStop(0, 'rgba(255,248,210,0.88)');
      coneG.addColorStop(0.4, 'rgba(255,120,40,0.42)');
      coneG.addColorStop(1, 'rgba(255,80,20,0)');
      c.strokeStyle = coneG;
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(-135, -88);
      c.quadraticCurveTo(65, -16, 86, 0);
      c.quadraticCurveTo(65, 16, -135, 88);
      c.stroke();

      c.scale(1.65, 1.65);
      poly(c, [[66, 0], [-18, -17], [-54, -36], [-44, 0], [-54, 36], [-18, 17]], r.armor, 3.2);
      poly(c, [[66, 0], [-18, -17], [-44, 0]], r.armorHighlight, 2);
      c.fillStyle = r.primary;
      c.fillRect(-32, -3.5, 54, 7);
      // White-hot leading nose glow
      glowAt(c, 58, 0, 32, '#fff5cc', 0.92);
      c.restore();

      sparks(c, gx - Math.cos(ang) * 45, gy - Math.sin(ang) * 45, t, 12, '#ffd070', 75);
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
        c.strokeStyle = b.highlight;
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
      clouds(s, 360, 4, 0.14);
      mountains(s, 1340, shadeHex(r.shadow, -0.42), 290, 1.3);
      ground(s, 1290, -0.15);

      // Enemy SAM radar bunker revetment with grounded shadow & rotating phased-array dish
      const dx = 785;
      const dy = 1205;
      contactShadow(c, dx, dy + 56, 98, 16, 0.5);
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
      drawMountedFlag(c, r, dx + 82, dy + 54, 46, t, { mount: 'pole', staffHeight: 155, side: 'red' });

      for (let i = 0; i < 4; i++) {
        const k = (t * 0.78 + i / 4) % 1;
        ring(c, dx, dy - 62, 42 + k * 340, r.tracer, 0.75 * (1 - k), 3.2);
      }

      // Wild Weasel Blue jet launching anti-radiation HARM missile
      const jx = 290 + u * 110;
      const jy = 500 + Math.sin(t * 1.8) * 10;
      jet(s, b, jx, jy, 1.26, false, 1.1);

      const m = clamp01((u - 0.22) * 1.4);
      if (m > 0) {
        const mx = jx + 86 + m * (dx - jx - 125);
        const my = jy + 26 + m * (dy - 80 - jy);
        // Corkscrew white smoke contrail behind HARM missile
        c.strokeStyle = 'rgba(240,245,255,0.55)';
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(jx + 82, jy + 26);
        c.lineTo(mx, my);
        c.stroke();
        missile(c, mx, my, Math.atan2(dy - 80 - jy, dx - jx - 125), 0.92, '#f5c542', t, true);
        if (m < 0.25) muzzleFlash(c, jx + 86, jy + 26, 0.55, 0.9, t, '#ffd066');
      }
      // Laser/radiation lock-on vector & snapping red brackets
      c.strokeStyle = withAlpha('#ff4242', 0.42);
      c.setLineDash([12, 10]);
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(jx + 60, jy + 14);
      c.lineTo(dx, dy - 62);
      c.stroke();
      c.setLineDash([]);
      brackets(c, dx, dy - 62, 74 + (1 - m) * 46, '#ff4545', 4.5);
      break;
    }
    default: {
      // ASAT_ORBIT_ALIGN — dramatic low-Earth orbit terminator, glowing limb & kinetic intercept
      glowAt(c, CX, 1580, 960, '#38bdf8', 0.42);
      c.beginPath();
      c.arc(CX, 2140, 1040, 0, Math.PI * 2);
      const eg = c.createRadialGradient(CX - 180, 1340, 120, CX, 2140, 1040);
      eg.addColorStop(0, '#3b82f6');
      eg.addColorStop(0.45, '#133b6e');
      eg.addColorStop(1, '#051024');
      c.fillStyle = eg;
      c.fill();
      // Glowing atmospheric limb halo
      c.strokeStyle = 'rgba(125,211,252,0.92)';
      c.lineWidth = 9;
      c.stroke();

      // Twinkling orbital city clusters on dark Earth curvature
      for (let i = 0; i < 24; i++) {
        const cx = 200 + ((i * 89) % 680);
        const cy = 1150 + ((i * 37) % 140);
        c.fillStyle = `rgba(255,214,120,${0.25 + 0.35 * Math.sin(t * 2 + i)})`;
        c.fillRect(cx, cy, 4, 3);
      }

      // Orbital trajectory ring with range ticks
      c.setLineDash([16, 12]);
      c.strokeStyle = 'rgba(186,230,253,0.45)';
      c.lineWidth = 2.4;
      c.beginPath();
      c.ellipse(CX, 930, 420, 215, -0.08, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);

      const targetX = CX + Math.cos(Math.PI * 1.15) * 420;
      const targetY = 930 + Math.sin(Math.PI * 1.15) * 215;
      const a1 = -Math.PI * 0.88 + ease(u) * 1.15;
      const huntX = CX + Math.cos(a1) * 420;
      const huntY = 930 + Math.sin(a1) * 215;

      // RCS thruster burst behind hunter satellite
      glowAt(c, huntX - 42, huntY + 12, 54, '#67e8f9', 0.65);
      satellite(s, r, targetX, targetY, 1.05, 0.22);
      satellite(s, b, huntX, huntY, 1.05, -0.2);

      // Intercept lock vector & pulsing red target brackets
      c.strokeStyle = withAlpha('#ff4d4d', 0.6);
      c.setLineDash([10, 8]);
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(huntX, huntY);
      c.lineTo(targetX, targetY);
      c.stroke();
      c.setLineDash([]);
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

      // Enemy surface warship on the misty horizon
      ship(s, r, 805, wy - 20, 0.56, true);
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
      const fireP = clamp01((u - 0.52) / 0.48);
      const launchShake = fireP > 0 && fireP < 0.35 ? Math.sin(t * 95) * (1 - fireP / 0.35) * 9 : 0;

      c.save();
      c.translate(launchShake, launchShake * 0.6);
      // Pressurized submarine torpedo compartment steel interior
      const bg = c.createLinearGradient(0, 0, 0, SCENE_H);
      bg.addColorStop(0, '#0a1019');
      bg.addColorStop(0.5, '#151e2c');
      bg.addColorStop(1, '#080c12');
      c.fillStyle = bg;
      c.fillRect(-20, -20, SCENE_W + 40, SCENE_H + 40);

      // Warning red battle-stations cabin glow
      glowAt(c, CX, 560, 420, '#ff3a2a', 0.18 + 0.12 * Math.sin(t * 8));

      // Heavy bolted steel torpedo tube housing
      rrect(c, 84, 680, 912, 340, 34, '#242f3f', 5.5);
      // Rivets along steel housing
      c.fillStyle = '#536278';
      for (let rx = 128; rx <= 952; rx += 54) {
        c.beginPath();
        c.arc(rx, 700, 5, 0, Math.PI * 2);
        c.arc(rx, 1000, 5, 0, Math.PI * 2);
        c.fill();
      }
      // Stenciled bulkhead faction plaque
      const plaque = new Path2D();
      plaque.roundRect(128, 608, 124, 58, 6);
      fillPathWithFlag(c, b, plaque, 128, 608, 124, 58, 'blue');
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.stroke(plaque);

      // Flooded cutaway bore with sloshing animated seawater & rising bubbles
      const fill = ease(clamp01(u * 2.1));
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

      // Heavyweight torpedo + pneumatic cavitation bubble burst on fire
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
      // Contra-rotating stern propeller fins
      rrect(c, -22, -22, 24, 44, 5, '#c89b32', 2.5);
      // Torpedo cylindrical body with top rim glint
      rrect(c, 0, -28, 240, 56, 24, b.armorHighlight, 3.8);
      c.fillStyle = b.primary;
      c.fillRect(92, -28, 22, 56);
      c.fillStyle = '#f5c542';
      c.fillRect(184, -28, 14, 56);
      poly(c, [[236, -18], [274, 0], [236, 18]], '#eef3fa', 3);
      c.strokeStyle = 'rgba(255,255,255,0.75)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(16, -20);
      c.lineTo(222, -20);
      c.stroke();
      c.restore();
      c.restore();

      // Breech block & outer muzzle door sliding open on fire
      rrect(c, 102, 792, 84, 116, 8, '#384354', 3.5);
      const hatchShift = ease(clamp01((u - 0.38) / 0.16)) * 120;
      rrect(c, 916, 754 - hatchShift, 62, 192, 8, shadeHex(b.armor, -0.18), 4);
      c.restore();
      break;
    }
    case 'COASTAL_BATTERY_HATCH': {
      backdrop(s, 0.55);
      clouds(s, 390, 4, 0.16);
      sea(s, 1150, '#1e6e96', '#052236', 6);
      ship(s, r, 825, 1125, 0.52, true);
      mountains(s, 1265, '#464d59', 360, 2.2);

      const open = ease(clamp01(u * 1.6));
      const machShake = open > 0.05 && open < 0.95 ? Math.sin(t * 62) * 3 : 0;

      c.save();
      c.translate(machShake, machShake * 0.5);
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
      drawMountedFlag(c, b, 835, 935, 68, t, { mount: 'pole', staffHeight: 210, side: 'blue' });
      c.restore();
      break;
    }
    case 'CIWS_SPIN_UP': {
      backdrop(s, 0.58);
      clouds(s, 420, 4, 0.18);
      sea(s, 1220, '#27678a', '#081f32', 6);

      const firing = u > 0.38;
      const recoilShake = firing ? Math.sin(t * 95) * 4.5 : 0;

      c.save();
      c.translate(recoilShake, recoilShake * 0.7);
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
      ship(s, b, 260 + u * 340, 772, 0.62, false);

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
      // AMPHIBIOUS_APPROACH — stormed beachhead, Czech hedgehogs, churning stern foam & lowering ramp
      backdrop(s, 0.5);
      clouds(s, 360, 4, 0.18);
      sea(s, 980, '#2a85ad', '#08314a', 8);

      // Sloping beachhead with wet shoreline & anti-tank Czech hedgehogs
      poly(c, [[520, 995], [SCENE_W, 950], [SCENE_W, 1320], [450, 1320]], '#c9b082', 3.5);
      poly(c, [[520, 995], [575, 990], [515, 1320], [450, 1320]], '#9e8860', 2);
      // Anti-tank Czech hedgehogs on beach
      for (const [hx, hy] of [[680, 1080], [790, 1125], [875, 1060]]) {
        contactShadow(c, hx, hy + 18, 28, 7, 0.4);
        c.strokeStyle = INK;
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
      drawMountedFlag(c, r, 935, 1005, 64, t, { mount: 'pole', staffHeight: 220, flip: true, side: 'red' });

      // Armored landing craft approaching beach with lowering bow ramp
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
      // Articulated lowering bow ramp
      c.save();
      c.translate(152, 22);
      c.rotate(rampDrop * 0.95);
      poly(c, [[0, 0], [-10, -52], [14, -48], [22, 0]], '#343c48', 3.5);
      c.restore();
      c.restore();

      for (let i = 0; i < 5; i++) {
        soldier(s, b, lx - 122 + i * 46, ly - 24, 0.66, i * 1.4, i === 2 ? 'flag' : 'rifle');
      }
      break;
    }
  }
}

function sub(s: S, th: FactionTheme, x: number, y: number, k: number, flip: boolean, alpha = 1) {
  const { c, t } = s;
  const bob = Math.sin(t * 1.8 + x * 0.01) * 4;
  c.save();
  c.globalAlpha = alpha;
  c.translate(x, y + bob);
  c.scale(flip ? -k : k, k);

  // Cavitation bubble trail behind stern propeller
  for (let i = 0; i < 7; i++) {
    const bf = (t * 0.8 + i / 7) % 1;
    c.fillStyle = `rgba(180,235,255,${0.48 * (1 - bf)})`;
    c.beginPath();
    c.arc(-225 - bf * 95, Math.sin(t * 5 + i) * 10 - bf * 14, 3 + bf * 5, 0, Math.PI * 2);
    c.fill();
  }

  // Stern hydroplanes & rudder
  poly(c, [[-190, 0], [-234, -36], [-216, -36], [-170, -6]], th.armor, 3.2);
  poly(c, [[-190, 0], [-234, 36], [-216, 36], [-170, 6]], th.armor, 3.2);

  // Teardrop pressure hull with shaded lower belly
  c.beginPath();
  c.ellipse(0, 0, 212, 42, 0, 0, Math.PI * 2);
  fs(c, th.armor, 3.8);
  c.save();
  c.clip();
  c.fillStyle = 'rgba(0,0,0,0.32)';
  c.fillRect(-220, 6, 440, 44);
  // Ballast panel seam lines
  c.strokeStyle = 'rgba(9,13,22,0.45)';
  c.lineWidth = 2;
  for (let px = -120; px <= 120; px += 60) {
    c.beginPath();
    c.moveTo(px, -42);
    c.lineTo(px, 42);
    c.stroke();
  }
  c.restore();

  // Sail / conning tower with dive plane & scope masts
  rrect(c, -32, -68, 84, 52, 12, th.armorHighlight, 3.5);
  rrect(c, 8, -48, 36, 8, 3, '#1e2736', 2);
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-4, -68);
  c.lineTo(-4, -92);
  c.moveTo(14, -68);
  c.lineTo(14, -84);
  c.stroke();

  c.fillStyle = th.primary;
  c.fillRect(-150, -6, 286, 9);

  // Directional top ocean rim highlight
  c.strokeStyle = 'rgba(140,225,255,0.68)';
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
      const lockClank = ram > 0.9 && u < 0.85 ? Math.sin(t * 110) * 5 * (1 - (u - 0.62) * 3) : 0;

      c.save();
      c.translate(lockClank, lockClank * 0.5);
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
      drawMountedFlag(c, b, 800, 585, 62, t, { mount: 'turret', staffHeight: 125, side: 'blue' });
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

      const elev = ease(clamp01(u * 1.35));
      const machShake = elev > 0.04 && elev < 0.96 ? Math.sin(t * 68) * 2.4 : 0;

      c.save();
      c.translate(CX + machShake, 1175 + machShake * 0.4);
      c.scale(1.9, 1.9);
      contactShadow(c, 0, 44, 168, 12, 0.5);

      // Heavy 8x8 armored MLRS chassis & tires
      rrect(c, -154, 0, 308, 28, 12, '#202630', 3.4);
      for (let i = -112; i <= 112; i += 45) {
        c.beginPath();
        c.arc(i, 30, 16, 0, Math.PI * 2);
        fs(c, '#181c24', 3);
        c.beginPath();
        c.arc(i, 30, 6.5, 0, Math.PI * 2);
        fs(c, '#606b7d', 2);
      }
      rrect(c, -152, -32, 304, 34, 8, b.armor, 3.4);
      rrect(c, 70, -78, 78, 48, 8, b.armorHighlight, 3.4);
      c.fillStyle = b.visor;
      c.fillRect(112, -68, 28, 15);
      // Stabilizer jack legs extended to ground
      rrect(c, -148, 18, 12, 24, 2, '#5a6475', 2);
      rrect(c, 136, 18, 12, 24, 2, '#5a6475', 2);

      // Elevating 12-tube rocket pod + hydraulic piston
      c.save();
      c.translate(-64, -32);
      c.strokeStyle = '#aeb8c6';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(78, 2);
      c.lineTo(Math.cos(-elev * 0.92) * 86, Math.sin(-elev * 0.92) * 86);
      c.stroke();

      c.rotate(-elev * 0.92);
      rrect(c, -14, -44, 178, 56, 8, b.armor, 3.8);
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
          c.strokeStyle = elev > 0.85 ? '#ff4a4a' : b.armorHighlight;
          c.lineWidth = 1.8;
          c.stroke();
        }
      }
      c.restore();
      c.restore();

      drawMountedFlag(c, b, CX + 275, 1135, 42, t, { mount: 'turret', staffHeight: 165, side: 'blue' });
      break;
    }
    case 'FROZEN_RIDGE_AMBUSH': {
      backdrop(s, 0.56);
      clouds(s, 360, 4, 0.22);
      mountains(s, 1020, '#6c7e96', 460, 4.2, true);
      mountains(s, 1185, '#99abc2', 310, 1.1, true);
      // Snow valley floor
      const sg = c.createLinearGradient(0, 1165, 0, SCENE_H);
      sg.addColorStop(0, '#eef4fb');
      sg.addColorStop(0.45, '#d2dfee');
      sg.addColorStop(1, '#9fb3ca');
      c.fillStyle = sg;
      c.fillRect(0, 1165, SCENE_W, 755);

      // Winding Red armored column down in the snow pass
      for (let i = 0; i < 4; i++) {
        const tx = 135 + i * 112 + u * 55;
        const ty = 1235 - i * 10;
        dust(c, tx - 45, ty + 16, 0.55, 4);
        tank(s, r, tx, ty, 0.5, false, 0, i === 0);
      }

      // Foreground rocky alpine ambush ridge overlooking valley
      poly(c, [[520, 1300], [595, 1170], [740, 1140], [920, 1165], [1080, 1130], [1080, 1340]], '#3c4959', 4);
      poly(c, [[595, 1170], [740, 1140], [920, 1165], [1080, 1130], [1080, 1152], [740, 1166]], '#eef5fc', 2);

      for (let i = 0; i < 4; i++) {
        soldier(s, b, 635 + i * 76, 1188 + (i % 2) * 14, 0.84, i * 1.1, i === 1 ? 'flag' : 'rifle', true);
      }

      // Driving diagonal alpine blizzard snow streaks
      c.strokeStyle = 'rgba(255,255,255,0.65)';
      c.lineWidth = 2;
      for (let i = 0; i < 72; i++) {
        const sx = (i * 89 + t * 185) % (SCENE_W + 60) - 30;
        const sy = (i * 143 + t * 220) % 1460;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx - 12, sy + 10);
        c.stroke();
      }
      break;
    }
    case 'SAM_DISH_LOCK': {
      backdrop(s, 0.58);
      clouds(s, 360, 4, 0.16);
      mountains(s, 1215, '#35404d', 340, 2.7, true);
      ground(s, 1205, -0.05);

      const elev = ease(clamp01(u * 1.3));
      // Grounded SAM TELAR launcher
      c.save();
      c.translate(CX + 50, 1190);
      c.scale(1.75, 1.75);
      contactShadow(c, 0, 38, 162, 12, 0.5);
      rrect(c, -150, 0, 300, 30, 12, '#1e232c', 3.4);
      rrect(c, -132, -34, 264, 36, 8, r.armor, 3.4);
      // Elevating twin long-range SAM canisters
      c.save();
      c.translate(-22, -34);
      c.rotate(-elev * 1.05);
      for (let i = 0; i < 2; i++) {
        rrect(c, 0, -24 + i * 26, 174, 20, 6, '#dce2eb', 3);
        poly(c, [[174, -24 + i * 26], [200, -14 + i * 26], [174, -4 + i * 26]], r.primary, 2.6);
      }
      c.restore();
      rrect(c, 72, -76, 62, 42, 8, r.armorHighlight, 3.4);
      c.fillStyle = r.visor;
      c.fillRect(102, -68, 24, 12);
      c.restore();

      // Rotating phased-array acquisition radar & crimson lock cone
      const rx = 250;
      const ry = 1130;
      contactShadow(c, rx, ry + 84, 56, 12, 0.45);
      rrect(c, rx - 14, ry, 28, 84, 4, '#363f4e', 3);
      c.save();
      c.translate(rx, ry);
      const radA = -0.35 + Math.sin(t * 2.5) * 0.35;
      c.rotate(radA);
      const rBeam = c.createLinearGradient(0, -56, 520, -480);
      rBeam.addColorStop(0, withAlpha(r.tracer, 0.38));
      rBeam.addColorStop(1, withAlpha(r.tracer, 0));
      c.fillStyle = rBeam;
      c.beginPath();
      c.moveTo(0, -56);
      c.lineTo(440, -520);
      c.lineTo(600, -340);
      c.closePath();
      c.fill();
      c.beginPath();
      c.ellipse(0, -58, 22, 82, 0, 0, Math.PI * 2);
      fs(c, r.armorHighlight, 3.4);
      c.restore();

      drawMountedFlag(c, r, 865, 1180, 46, t, { mount: 'pole', staffHeight: 175, flip: true, side: 'red' });
      const jx = 755 - u * 45;
      const jy = 535 + Math.sin(t * 1.8) * 12;
      jet(s, b, jx, jy, 0.78, true, 0.85);
      brackets(c, jx, jy, 92 + (1 - u) * 58, '#ff4545', 4.5);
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
      const shakeX = impact > 0 ? Math.sin(t * 105) * impact * 10 : 0;
      const shakeY = impact > 0 ? Math.cos(t * 120) * impact * 8 : 0;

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

      drawMountedFlag(c, r, 825, 660, 54, t, { mount: 'pole', staffHeight: 195, side: 'red' });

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
        truck(s, b, x, y, 0.72, false, i % 2 === 0 ? 'troops' : 'fuel');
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
      // Moonlight bloom & distant altitude horizon glow
      glowAt(c, 840, 260, 340, '#a8cbff', 0.22);
      // Distant glittering city skyline below
      skyline(s, 1840, 0.58, '#0b1324');
      glowAt(c, CX, 1780, 520, '#ffae52', 0.14);
      // Mid-altitude moonlit cloud deck rushing upward
      clouds(s, 960 - ((t * 46) % 240), 6, 0.14);
      clouds(s, 1340 - ((t * 78) % 280), 4, 0.1);

      const fallX = Math.sin(t * 2.4) * 14;
      const fallY = 720 + u * 115 + Math.cos(t * 3.1) * 8;
      const tilt = 0.16 + Math.sin(t * 2.1) * 0.04;
      const blink = Math.sin(t * 10) > 0.35;

      // High-speed slipstream wind streaks behind operator
      for (let i = 0; i < 24; i++) {
        const x = (i * 53 + 29) % SCENE_W;
        const speed = 780 + (i % 5) * 210;
        const len = 70 + (i % 4) * 38;
        const y = SCENE_H - ((i * 173 + t * speed) % (SCENE_H + 220));
        c.strokeStyle = i % 3 === 0 ? 'rgba(185,220,255,0.22)' : 'rgba(255,255,255,0.12)';
        c.lineWidth = i % 3 === 0 ? 2.5 : 1.6;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x, y + len);
        c.stroke();
      }

      // Detailed HALO operator silhouette with wingsuit webbing, O2 mask, straps, wrist altimeter
      c.save();
      c.translate(CX + fallX, fallY);
      c.rotate(tilt);

      // Wingsuit under-arm & leg membranes
      poly(c, [[-34, -52], [-108, -86], [-96, -24], [-34, 42]], shadeHex(b.armor, -0.35), 3.5);
      poly(c, [[34, -52], [108, -86], [96, -24], [34, 42]], shadeHex(b.armor, -0.35), 3.5);
      poly(c, [[-26, 46], [-62, 136], [62, 136], [26, 46]], shadeHex(b.armor, -0.4), 3.5);

      // Flapping harness straps
      for (const side of [-1, 1]) {
        const wave = Math.sin(t * 28 + side) * 14;
        c.strokeStyle = INK;
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(side * 24, -40);
        c.quadraticCurveTo(side * 40 + wave, -90, side * 30 - wave * 0.6, -134);
        c.stroke();
        c.strokeStyle = '#c8cfd9';
        c.lineWidth = 3;
        c.stroke();
      }

      // Articulated limbs (Borderlands heavy ink + armor fill + rim)
      const limbs: Array<[number, number, number, number]> = [
        [-26, -42, -96, -82],
        [26, -42, 96, -82],
        [-20, 48, -56, 134],
        [20, 48, 56, 134],
      ];
      c.lineCap = 'round';
      for (const [x0, y0, x1, y1] of limbs) {
        c.strokeStyle = INK;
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

      // Parachute main rig & torso armor pack
      rrect(c, -40, -64, 80, 126, 22, shadeHex(b.armor, -0.15), 4.5);
      rrect(c, -30, -50, 60, 96, 14, b.armorHighlight, 3);
      // Faction tactical patch & rig webbing
      rrect(c, -26, -24, 52, 22, 5, b.primary, 2.5);
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-36, 12);
      c.lineTo(36, 12);
      c.moveTo(-26, -50);
      c.lineTo(-26, 46);
      c.moveTo(26, -50);
      c.lineTo(26, 46);
      c.stroke();

      // Glowing wrist altimeter on left forearm
      rrect(c, -82, -78, 18, 12, 3, '#102418', 2);
      c.fillStyle = '#48ff98';
      c.fillRect(-79, -75, 12, 6);
      glowAt(c, -73, -72, 28, '#48ff98', 0.5);

      // Tactical helmet, NVG visor & oxygen regulator hose
      c.beginPath();
      c.arc(0, -88, 28, 0, Math.PI * 2);
      fs(c, b.armor, 4);
      // Helmet rim highlight
      c.strokeStyle = 'rgba(186,222,255,0.65)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, -88, 24, -Math.PI * 0.85, -Math.PI * 0.15);
      c.stroke();
      // Visor + O2 mask
      rrect(c, -18, -96, 36, 12, 4, b.visor, 2.5);
      poly(c, [[-10, -82], [10, -82], [7, -64], [-7, -64]], '#1c232e', 2.5);
      // Corrugated O2 hose curving to chest rig
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(4, -66);
      c.quadraticCurveTo(26, -50, 12, -28);
      c.stroke();
      c.strokeStyle = '#5e6b7c';
      c.lineWidth = 4.5;
      c.stroke();

      // Helmet IR strobe beacon
      rrect(c, -8, -118, 16, 8, 2, blink ? '#ff4444' : '#582020', 2);
      if (blink) {
        glowAt(c, 0, -114, 92, '#ff3535', 0.92);
      }
      c.restore();

      // Foreground fast cloud wisp passing camera for extreme altitude parallax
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

      // Stacked Blue breach team on left & right walls with grounded shadows
      for (let i = 0; i < 3; i++) {
        soldier(s, b, 150 + i * 68, 1365 - i * 18, 1.15 - i * 0.08, i * 0.6, 'rifle');
      }
      for (let i = 0; i < 3; i++) {
        soldier(s, b, 930 - i * 68, 1365 - i * 18, 1.15 - i * 0.08, i * 0.6 + 1, 'rifle', true);
      }
      // Wall-mounted steel sconce & bracket anchoring enemy flag cleanly to right corridor wall
      rrect(c, 954, 576, 22, 46, 4, '#434d5e', 3);
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(958, 599);
      c.lineTo(906, 560);
      c.stroke();
      drawMountedFlag(c, r, 906, 560, 54, t, { mount: 'pole', staffHeight: 165, flip: true });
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
      soldier(s, b, CX, 1256, 1.18, t * 0.4, 'rifle');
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

      drawMountedFlag(c, b, CX, 640, 60, t, { mount: 'mast', staffHeight: 96 });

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

      // Grounded Blue MANPADS specialist with detailed shoulder-fired launcher
      soldier(s, b, 310, 1435, 2.05, 0, 'none');
      c.save();
      c.translate(345, 1218);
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

      drawMountedFlag(c, b, 195, 1390, 52, t, { mount: 'pole', staffHeight: 225 });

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
      c.moveTo(575, 1072);
      c.lineTo(jx, jy);
      c.stroke();
      c.setLineDash([]);
      break;
    }
    case 'BLACKHAWK_FAST_ROPE': {
      backdrop(s, 0.62);
      // Night urban raid skyline
      skyline(s, 1480, 0.48, '#161f33');

      // Foreground target concrete rooftop with parapet, HVAC units & enemy flag
      rrect(c, 90, 1230, 900, 300, 6, '#2d3545', 5);
      rrect(c, 90, 1222, 900, 22, 4, '#434d60', 4);
      // Rooftop HVAC & skylight details
      rrect(c, 150, 1170, 110, 56, 5, '#4c566a', 3.5);
      rrect(c, 710, 1184, 78, 42, 4, '#3d4658', 3);
      drawMountedFlag(c, r, 865, 1226, 56, t, { mount: 'pole', staffHeight: 195, flip: true });

      const hx = CX - 50 + Math.sin(t * 1.3) * 14;
      const hy = 560 + Math.sin(t * 2.8) * 10;

      // Sweeping helicopter searchlight cone illuminating rooftop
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

      // Swirling rotor-wash dust on the rooftop
      for (let i = 0; i < 8; i++) {
        const k = (t * 0.9 + i / 8) % 1;
        const dir = i % 2 === 0 ? -1 : 1;
        c.fillStyle = `rgba(175,186,204,${0.28 * (1 - k)})`;
        c.beginPath();
        c.ellipse(hx + dir * (40 + k * 340), 1226 - k * 24, 46 + k * 60, 14 + k * 14, 0, 0, Math.PI * 2);
        c.fill();
      }

      // Braided fast-ropes & articulated Blue spec-ops sliding down
      for (let i = 0; i < 2; i++) {
        const rx = hx - 30 + i * 86;
        const sway = Math.sin(t * 4.5 + i * 1.8) * 9;
        c.strokeStyle = INK;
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
        soldier(s, b, sx, sy, 0.78, i + 0.5, 'rifle');
      }

      // Upgraded close-up tactical Blackhawk helicopter with spinning rotor blur & rim lighting
      heli(s, b, hx, hy, 1.85, false);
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
      const joltX = cut && cutAge < 0.16 ? Math.sin(t * 95) * 9 * (1 - cutAge / 0.16) : 0;
      const joltY = cut && cutAge < 0.16 ? Math.cos(t * 82) * 7 * (1 - cutAge / 0.16) : 0;

      c.save();
      c.translate(joltX, joltY);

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

      drawMountedFlag(c, r, rx, ry - 48, 52, t, { mount: 'mast', staffHeight: 112 });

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
      const shakeX = crashPhase > 0.1 ? Math.sin(t * 72) * 5 * (1 - crashPhase * 0.7) : 0;
      const shakeY = crashPhase > 0.1 ? Math.cos(t * 64) * 4 * (1 - crashPhase * 0.7) : 0;

      // Ambient crimson crash wash spilling across glass panel
      if (crashPhase > 0) {
        glowAt(c, CX, 840, 560, '#ff2640', 0.24 * crashPhase);
      }

      c.save();
      c.translate(shakeX, shakeY);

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

      drawMountedFlag(c, b, CX + 220, 1500, 64, t, { mount: 'pole', staffHeight: 230, side: 'blue' });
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
  const vibeY = isArmor ? Math.sin(t * 28) * 1.8 : 0;

  c.save();
  c.translate(0, vibeY);
  backdrop(s, 0.62);
  clouds(s, 330, 5, 0.18);
  mountains(s, 1015, shadeHex(LIGHTS[p.light].ground, -0.22), 235, 2.4, true);
  ground(s, 1015, 0);
  roadBand(s, 1090, 210);

  if (!isArmor) {
    // Distant opposing infantry flank
    for (let i = 0; i < 6; i++) {
      soldier(s, r, 990 - i * 74 - ((t * 22) % 74), 1042, 0.5, i, i === 0 ? 'flag' : 'rifle', true);
    }
    // Kick-up marching dust band
    for (let i = 0; i < 7; i++) {
      dust(c, 120 + i * 150 + ((t * 36) % 80), 1255, 0.55, 3);
    }
    // Layered marching battalion rows
    const rows = [
      { y: 1118, k: 0.82 },
      { y: 1192, k: 0.94 },
      { y: 1265, k: 1.06 },
    ];
    rows.forEach((row, ri) => {
      for (let i = 0; i < 5; i++) {
        const x = 140 + i * 192 + ((t * 42 + ri * 32) % 42) - 21 + Math.sin(u * 6) * 4;
        soldier(s, b, x, row.y, row.k, i + ri * 2, ri === 1 && i === 2 ? 'flag' : 'rifle');
      }
    });
  } else {
    // Far opposing armor ridge column
    for (let i = 0; i < 3; i++) {
      tank(s, r, 890 - i * 128, 1022, 0.34, true, 0, i === 0);
    }
    // Foreground heavy armor column rolling with exhaust & tread dust clouds
    for (let i = 0; i < 4; i++) {
      const k = 0.54 + i * 0.19;
      const x = ((u * 520 + 90 + i * 240) % 1340) - 120;
      const y = 1095 + i * 58;
      dust(c, x - 145 * k, y + 16 * k, k * 1.1, 6);
      tank(s, b, x, y, k * 1.22, false, Math.sin(t * 1.4 + i) * 0.05, true);
    }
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
  const rumbleX = isSilo && open > 0.05 ? Math.sin(t * 46) * 3.5 * open : 0;
  const rumbleY = isSilo && open > 0.05 ? Math.cos(t * 52) * 2.5 * open : 0;

  c.save();
  c.translate(rumbleX, rumbleY);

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
    // Reinforced concrete missile silo apron with hazard stripes
    poly(c, [[230, 1190], [850, 1190], [950, 1340], [130, 1340]], '#49515e', 4.5);
    // Hazard border chevrons
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 === 0 ? '#eab838' : '#1b2028';
      c.fillRect(250 + i * 72, 1318, 72, 16);
    }

    // Deep dark silo shaft mouth & warning beacon glow
    c.fillStyle = '#0c1018';
    c.beginPath();
    c.ellipse(CX, 1252, 164, 42, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 5;
    c.stroke();
    glowAt(c, CX, 1248, 220, '#ff7030', 0.32 * open);

    // Massive concrete-and-steel blast door sliding open on rails
    rrect(c, CX - 166 + open * 250, 1212, 194, 34, 6, '#646e7d', 4.5);
    c.fillStyle = 'rgba(255,255,255,0.22)';
    c.fillRect(CX - 156 + open * 250, 1216, 174, 7);

    // Warning beacons flanking silo collar
    const warnOn = Math.sin(t * 10) > 0;
    for (const bx of [CX - 210, CX + 210]) {
      rrect(c, bx - 12, 1210, 24, 36, 4, '#242b36', 3);
      c.fillStyle = warnOn ? '#ff9d2e' : '#6e3a10';
      c.beginPath();
      c.arc(bx, 1204, 10, 0, Math.PI * 2);
      c.fill();
      if (warnOn) glowAt(c, bx, 1204, 75, '#ff8a24', 0.72);
    }

    // Multi-stage ICBM rising smoothly out of clipped silo aperture
    c.save();
    c.beginPath();
    c.rect(CX - 140, 560, 280, 692);
    c.clip();
    const my = 1280 - open * 460;
    // Lower thruster glow
    if (open > 0.25) {
      glowAt(c, CX, my + 320, 130, '#ffae42', 0.78 * open);
    }
    // Missile fuselage with cel shading & stage rings
    rrect(c, CX - 48, my - 56, 96, 390, 22, '#cfd6e2', 4.5);
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.fillRect(CX + 12, my - 56, 36, 390);
    c.fillStyle = 'rgba(255,255,255,0.34)';
    c.fillRect(CX - 40, my - 46, 14, 370);
    // Pointed MIRV warhead fairing (single-nation `b` insignia)
    poly(c, [[CX - 48, my - 54], [CX, my - 210], [CX + 48, my - 54]], b.primary, 4.5);
    poly(c, [[CX - 44, my - 56], [CX, my - 200], [CX - 8, my - 56]], 'rgba(255,255,255,0.24)', 0);
    // Stage separation collars & markings
    c.fillStyle = '#202632';
    c.fillRect(CX - 48, my + 56, 96, 14);
    c.fillRect(CX - 48, my + 184, 96, 14);
    c.fillStyle = b.primary;
    c.fillRect(CX - 48, my + 82, 96, 22);
    c.restore();

    // Dense billowing cryogenic LOX steam & launch exhaust clouds
    for (let i = 0; i < 14; i++) {
      const k = (t * 0.62 + i / 14) % 1;
      const side = (i % 2 === 0 ? -1 : 1) * (34 + k * 140);
      c.fillStyle = `rgba(236,244,255,${0.56 * (1 - k) * (0.35 + open * 0.65)})`;
      c.beginPath();
      c.arc(CX + side + Math.sin(i * 2.1 + t) * 24, 1244 - k * 340 * open, 30 + k * 64, 0, Math.PI * 2);
      c.fill();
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
  const slam = u > 0.72 && u < 0.86 ? Math.sin(t * 90) * 7 * (1 - (u - 0.72) / 0.14) : 0;

  c.save();
  c.translate(slam, slam * 0.5);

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
      const jolt = flash > 0.15 ? Math.sin(t * 95) * 7 * flash : 0;

      c.save();
      c.translate(jolt, jolt * 0.6);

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
export function drawArchetype(
  kind: ArchetypeKind,
  c: CanvasRenderingContext2D,
  t: number,
  duration: number,
  themes: Themes,
  p: SceneParams,
  opts: SceneRenderOptions = {},
): void {
  const isBeatOne = Boolean(opts.isBeatOne);
  const baseOffset = isBeatOne ? clamp01(opts.progressOffset ?? 0.38) : 0;
  const rawU = clamp01(t / Math.max(0.001, duration));
  const u = isBeatOne ? clamp01(baseOffset + rawU * (1 - baseOffset)) : rawU;
  const effT = isBeatOne ? t + 1.25 : t;
  const s: S = { c, t: effT, u, b: themes.blue, r: themes.red, p };

  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';

  if (isBeatOne) {
    const pushK = clamp01(t / 1.8);
    const zoom = 1 + ease(pushK) * 0.065;
    c.save();
    c.translate(CX, CY);
    c.scale(zoom, zoom);
    c.translate(-CX, -CY);
    const drawer = PASS3[p.variant] ?? ARCHETYPE_DRAWERS[kind];
    drawer(s);
    c.restore();
  } else {
    const drawer = PASS3[p.variant] ?? ARCHETYPE_DRAWERS[kind];
    drawer(s);
  }

  vignette(c, p.light === 'day' ? 0.3 : 0.5);
  if (isBeatOne && t < 2.0) {
    drawBeatOneHook(s, t);
  }
  caption(s);
  c.restore();
}

// ═════════════════════════ PASS 3 — scenes 43–83 ═════════════════════════

function ground(s: S, y: number, k = 0) {
  const { c, p } = s;
  const base = shadeHex(LIGHTS[p.light].ground, k);
  const g = c.createLinearGradient(0, y, 0, SCENE_H);
  g.addColorStop(0, shadeHex(base, 0.14));
  g.addColorStop(0.28, base);
  g.addColorStop(1, shadeHex(base, -0.34));
  c.fillStyle = g;
  c.fillRect(0, y, SCENE_W, SCENE_H - y);
  // Subtle horizon atmospheric blend + ground contour stripes
  c.fillStyle = withAlpha(LIGHTS[p.light].glow, p.light === 'night' ? 0.06 : 0.14);
  c.fillRect(0, y, SCENE_W, 24);
  c.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 6; i++) {
    c.fillRect(0, y + 48 + i * 78, SCENE_W, 14 + i * 3);
  }
}

function roadBand(s: S, y: number, h: number) {
  const { c, t } = s;
  // Gravel shoulders
  c.fillStyle = 'rgba(20,18,16,0.38)';
  c.fillRect(0, y - 10, SCENE_W, h + 20);
  // Textured asphalt surface
  const rg = c.createLinearGradient(0, y, 0, y + h);
  rg.addColorStop(0, '#444a56');
  rg.addColorStop(0.5, '#313640');
  rg.addColorStop(1, '#232730');
  c.fillStyle = rg;
  c.fillRect(0, y, SCENE_W, h);
  // Tire track wear lanes
  c.fillStyle = 'rgba(0,0,0,0.16)';
  c.fillRect(0, y + h * 0.22, SCENE_W, h * 0.16);
  c.fillRect(0, y + h * 0.62, SCENE_W, h * 0.16);
  // Crisp outer edge lines
  c.fillStyle = 'rgba(235,240,248,0.34)';
  c.fillRect(0, y + 6, SCENE_W, 3);
  c.fillRect(0, y + h - 9, SCENE_W, 3);
  // Animated dashed centerline
  c.strokeStyle = 'rgba(255,214,102,0.65)';
  c.lineWidth = 4.5;
  c.setLineDash([42, 30]);
  c.lineDashOffset = -t * 72;
  c.beginPath();
  c.moveTo(0, y + h / 2);
  c.lineTo(SCENE_W, y + h / 2);
  c.stroke();
  c.setLineDash([]);
}

function dust(c: C, x: number, y: number, k: number, n = 6) {
  for (let d = 0; d < n; d++) {
    c.fillStyle = `rgba(175,154,122,${Math.max(0.03, 0.24 - d * 0.036)})`;
    c.beginPath();
    c.arc(x - d * 34 * k, y - d * 5, (20 + d * 7) * k, 0, Math.PI * 2);
    c.fill();
  }
}

function heli(s: S, th: FactionTheme, x: number, y: number, k: number, flip = false) {
  const { c, t } = s;
  const hover = Math.sin(t * 3.6 + x * 0.02) * 5;
  c.save();
  c.translate(x, y + hover);
  c.scale(flip ? -k : k, k);

  // Landing skids & struts
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(-34, 28);
  c.lineTo(38, 28);
  c.moveTo(-18, 16);
  c.lineTo(-22, 28);
  c.moveTo(18, 16);
  c.lineTo(22, 28);
  c.stroke();

  // Tail boom, stabilizer fin & spinning tail rotor blur disc
  poly(c, [[-68, -2], [-146, -10], [-146, 2], [-64, 12]], th.armor, 3.2);
  poly(c, [[-144, -10], [-154, -38], [-138, -38], [-128, -8]], th.primary, 2.5);
  c.fillStyle = 'rgba(225,238,250,0.42)';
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

  // Main gunship/utility fuselage with panel seams & rim highlight
  poly(c, [[-74, 0], [-30, -25], [46, -20], [64, 6], [22, 22], [-62, 16]], th.armor, 3.4);
  // Engine turbine cowling
  rrect(c, -40, -30, 56, 12, 5, th.armorHighlight, 2.5);
  // Stub weapon wing & rocket pod
  rrect(c, -18, 4, 34, 10, 4, shadeHex(th.armor, -0.25), 2.2);
  // Armored cockpit glazing + specular glint
  poly(c, [[16, -18], [46, -15], [56, 3], [16, 5]], '#b9e2ff', 2.4);
  c.strokeStyle = 'rgba(255,255,255,0.85)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(24, -13);
  c.lineTo(42, -11);
  c.stroke();
  // Nose FLIR chin turret & anti-collision beacon
  c.beginPath();
  c.arc(58, 12, 7, 0, Math.PI * 2);
  fs(c, '#1e2634', 2);
  if (Math.sin(t * 9) > 0.3) glowAt(c, -144, -38, 22, '#ff3b3b', 0.85);

  // Rotor mast + translucent high-speed main rotor blur disc
  c.strokeStyle = INK;
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(-10, -28);
  c.lineTo(-10, -42);
  c.stroke();
  c.fillStyle = 'rgba(225,238,250,0.28)';
  c.beginPath();
  c.ellipse(-10, -42, 148, 8, 0, 0, Math.PI * 2);
  c.fill();
  const sw = Math.cos(t * 58) * 144;
  c.fillStyle = 'rgba(255,255,255,0.72)';
  c.fillRect(-10 - Math.abs(sw) - 18, -44.5, (Math.abs(sw) + 18) * 2, 4.5);

  c.restore();
}

function truck(s: S, th: FactionTheme, x: number, y: number, k: number, flip: boolean, cargo: 'gun' | 'fuel' | 'missile' | 'troops' | 'tank', ang = 0.4) {
  const { c, t } = s;
  const vibe = Math.sin(t * 26 + x * 0.05) * 0.9;
  const wheelA = t * 9.5;
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);

  // Grounded contact shadow beneath wheels
  contactShadow(c, 5, 39, 134, 11, 0.48);

  c.translate(0, vibe);
  rrect(c, -122, -6, 254, 22, 8, '#20252e', 3.4);
  for (const wx of [-90, -50, 50, 100]) {
    c.beginPath();
    c.arc(wx, 20, 19.5, 0, Math.PI * 2);
    fs(c, '#161a22', 3);
    c.beginPath();
    c.arc(wx, 20, 8.5, 0, Math.PI * 2);
    fs(c, '#6b7482', 2);
    c.strokeStyle = '#1b2028';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(wx + Math.cos(wheelA) * 7, 20 + Math.sin(wheelA) * 7);
    c.lineTo(wx - Math.cos(wheelA) * 7, 20 - Math.sin(wheelA) * 7);
    c.stroke();
  }
  // Armored cab + windshield glare + headlight
  poly(c, [[60, -6], [60, -64], [102, -64], [130, -24], [130, -6]], th.armorHighlight, 3.4);
  poly(c, [[74, -55], [99, -55], [116, -28], [74, -28]], '#bce3ff', 2.2);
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
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(-92, -62);
    c.lineTo(24, -62);
    c.stroke();
  } else if (cargo === 'troops') {
    poly(c, [[-116, -16], [-116, -78], [-30, -86], [52, -78], [52, -16]], shadeHex(th.armor, -0.1), 3.5);
    c.fillStyle = th.primary;
    c.fillRect(-116, -48, 168, 6);
    c.strokeStyle = 'rgba(0,0,0,0.28)';
    c.lineWidth = 2;
    for (let rx = -84; rx <= 24; rx += 36) {
      c.beginPath();
      c.moveTo(rx, -78);
      c.lineTo(rx, -18);
      c.stroke();
    }
  } else if (cargo === 'gun') {
    rrect(c, -92, -42, 92, 30, 6, th.armor, 3.2);
    c.save();
    c.translate(-30, -34);
    c.rotate(-ang);
    rrect(c, -10, -8, 194, 15, 5, shadeHex(th.armor, -0.38), 3);
    c.restore();
  } else if (cargo === 'missile') {
    rrect(c, -112, -34, 152, 22, 6, th.armor, 3.2);
    c.save();
    c.translate(-100, -34);
    c.rotate(-ang);
    rrect(c, 0, -22, 222, 40, 14, '#d8dde6', 3.5);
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
  const dir = flip ? -1 : 1;
  drawMountedFlag(c, th, x + dir * 92 * k, y + vibe * k - 64 * k, 30 * k, t, {
    mount: 'turret',
    staffHeight: 70 * k,
    flip,
    side: sideOf(s, th),
  });
}

function ifv(s: S, th: FactionTheme, x: number, y: number, k: number, flip = false) {
  const { c, t } = s;
  const vibe = Math.sin(t * 30 + x * 0.08) * 0.85;
  const wheelA = t * 10;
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
  rrect(c, 34, -56, 104, 9, 3, shadeHex(th.armor, -0.45), 2.6);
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
  drawTurretFlag(c, th, x + (flip ? 14 : -14) * k, y + vibe * k - 64 * k, k, t, flip, sideOf(s, th));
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

const PASS3: Record<string, (s: S) => void> = {
  // ─── 43–52 marches ───
  MECH_IFV_CONVOY(s) {
    const { c, t, u, b } = s;
    const vibeY = Math.sin(t * 28) * 1.6;
    c.save();
    c.translate(0, vibeY);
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
    const { c, t, u, b } = s;
    const vibeY = Math.sin(t * 26) * 1.8;
    c.save();
    c.translate(0, vibeY);
    marchBase(s, 1000);
    for (let i = 0; i < 3; i++) {
      const k = 0.8 + i * 0.28;
      const x = ((u * 380 + 120 + i * 340) % 1340) - 130;
      const y = 1150 + i * 105;
      dust(c, x - 135 * k, y + 34 * k, k * 1.1, 6);
      truck(s, b, x, y, k, false, 'gun', 0.52);
    }
    drawMountedFlag(c, b, 94, 1085, 56, t, { mount: 'pole', staffHeight: 230, side: 'blue' });
    c.restore();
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
    // Ascending alpine troops with grounded contact shadows
    for (let i = 0; i < 7; i++) {
      const q = (i / 7 + u * 0.14) % 1;
      soldier(s, b, 145 + q * 770, 1545 - q * 700, 0.52 + (1 - q) * 0.52, i, i === 3 ? 'flag' : 'rifle');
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

    // Paratroopers marching left across tarmac and climbing UP the open rear cargo ramp into the lit hold
    const rampBottomX = ax + 345; // 710
    const rampTopX = ax + 215; // 580
    for (let i = 0; i < 6; i++) {
      const progress = (u * 0.42 + i / 6) % 1;
      const sx = 980 - progress * 440; // 980 -> 540
      let sy = 1272;
      let sc = 0.98;
      if (sx < rampBottomX) {
        const climb = clamp01((rampBottomX - sx) / (rampBottomX - rampTopX));
        sy = 1272 - climb * 118;
        sc = 0.98 - climb * 0.24;
      }
      if (sx > rampTopX - 24) {
        soldier(s, b, sx, sy, sc, i * 1.4, 'rifle', true);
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
    backdrop(s, 0.72);
    // Sunlit high-altitude cloud deck below
    clouds(s, 1180, 6, 0.22);
    glowAt(c, 860, 320, 380, '#ffe4b0', 0.24);

    // 5-ship friendly tactical wedge — ALL 5 fighters belong to faction `b` (never enemy `r` leading!)
    const offsets = [0, -1, 1, -2, 2];
    for (let i = 0; i < offsets.length; i++) {
      const o = offsets[i];
      const bob = Math.sin(t * 1.6 + i * 1.1) * 7;
      const x = 620 - Math.abs(o) * 145 + Math.cos(t * 1.1 + i) * 5;
      const y = 845 + o * 126 + bob;

      // Twin wingtip condensation trails & afterburner exhaust vapor ribbons
      const trailG = c.createLinearGradient(x - 65, y, x - 560, y);
      trailG.addColorStop(0, 'rgba(235,246,255,0.58)');
      trailG.addColorStop(1, 'rgba(235,246,255,0)');
      c.strokeStyle = trailG;
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(x - 74, y - 24);
      c.lineTo(x - 540, y - 24);
      c.moveTo(x - 74, y + 26);
      c.lineTo(x - 540, y + 26);
      c.stroke();

      // Twin afterburner exhaust bloom behind nozzles
      glowAt(c, x - 92, y + 4, 58, '#ffae42', 0.6);
      glowAt(c, x - 86, y + 4, 28, '#9ce4ff', 0.75);

      jet(s, b, x, y, 0.96 - Math.abs(o) * 0.04, false, 0.92);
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
      drawMountedFlag(c, b, x + 12, y - 16, 22 + i * 4, t, { mount: 'mast', staffHeight: 48, side: 'blue' });
    }
  },
  RAIL_ARMOR_DEPLOYMENT(s) {
    const { c, t, u, b } = s;
    const clack = Math.sin(t * 24) * 1.4;
    c.save();
    c.translate(0, clack);
    backdrop(s, 0.62);
    clouds(s, 340, 4, 0.16);
    mountains(s, 1050, '#505c6c', 220, 7.1, true);
    ground(s, 1050, 0.03);

    // Crushed gravel railway ballast bed
    poly(c, [[0, 1215], [SCENE_W, 1215], [SCENE_W, 1290], [0, 1290]], '#484542', 3);
    // Wooden/concrete rail sleepers scrolling past
    const tieOff = (t * 180) % 54;
    for (let x = -60 + tieOff; x < SCENE_W + 40; x += 54) {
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
    const vibeY = Math.sin(t * 24) * 1.4;
    c.save();
    c.translate(0, vibeY);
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
    // Concrete checkpoint guardhouse & amber strobe
    rrect(c, 422, 1015, 84, 225, 6, '#3b4352', 4);
    rrect(c, 434, 1038, 60, 56, 4, '#8db9dc', 3);
    const strobe = 0.5 + 0.5 * Math.sin(t * 8);
    c.fillStyle = strobe > 0.5 ? '#ffb830' : '#704a10';
    c.beginPath();
    c.arc(464, 1006, 9, 0, Math.PI * 2);
    c.fill();
    glowAt(c, 464, 1006, 95, '#ffbe40', 0.28 + strobe * 0.28);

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

    // Distant heavy armor backing both checkpoint lines
    tank(s, b, 175, 1165, 0.56, false, 0, false);
    tank(s, r, 905, 1165, 0.56, true, 0, false);
    // Facing infantry standoff squads
    for (let i = 0; i < 3; i++) soldier(s, b, 345 - i * 74, 1252, 1.08, i, 'rifle');
    for (let i = 0; i < 3; i++) soldier(s, r, 735 + i * 74, 1252, 1.08, i, 'rifle', true);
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
    // Subtle firefight camera micro-shake
    const jx = Math.sin(t * 68) * 2.4;
    const jy = Math.cos(t * 59) * 1.8;
    c.save();
    c.translate(jx, jy);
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
      soldier(s, b, bx, by, 1.12, i, 'rifle');
      soldier(s, r, rx, ry, 1.12, i, 'rifle', true);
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
    // Grounded reservists & newly kitted troops marching toward waiting troop truck
    for (let i = 0; i < 6; i++) {
      const x = 140 + i * 86 + ((u * 140 + i * 20) % 44);
      if (i > 3) {
        soldier(s, b, x, 1205, 1.04, i, 'none');
      } else {
        civilian(s, x, 1205, 1.04, i, 'pack', false, i);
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
    backdrop(s, 0.62);
    clouds(s, 340, 4, 0.16);
    skyline(s, 1135, 0.36, '#232c40');
    // Ceremonial avenue floodlight beams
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
    const e = ease(clamp01(u * 1.4));
    for (let i = 0; i < 2; i++) {
      truck(s, b, 330 + i * 440, 1205, 1.24, false, 'missile', 0.15 + e * 0.96);
    }
    drawMountedFlag(c, b, 92, 1140, 62, t, { mount: 'pole', staffHeight: 255, side: 'blue' });
    drawMountedFlag(c, b, 988, 1140, 62, t, { mount: 'pole', staffHeight: 255, flip: true, side: 'blue' });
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
    // Evacuating diplomatic personnel hurrying toward extraction zone
    for (let i = 0; i < 5; i++) {
      civilian(s, 680 - i * 62 + u * 45, 1245, 0.9, i, 'suit', false, i);
    }
    // Rotor-wash dust swirling beneath ascending evacuation chopper
    dust(c, 800 + u * 60, 1235, 1.0, 5);
    heli(s, b, 800 + u * 60, 585 - u * 110 + Math.sin(t * 3) * 6, 1.5, false);
  },
  NIGHT_CURFEW_BLACKOUT(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.74);
    skyline(s, 1215, Math.max(0, 0.52 - u * 0.52), '#0b1220');
    roadBand(s, 1180, 145);
    for (let i = 0; i < 2; i++) {
      const x = 315 + i * 350;
      // Sweeping volumetric tactical weapon-light beam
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
      soldier(s, i ? r : b, x, 1212, 1.12, i, 'rifle', !!i);
    }
    drawMountedFlag(c, b, 92, 1220, 60, t, { mount: 'pole', staffHeight: 330, side: 'blue' });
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
    const shakeX = hit > 0 ? Math.sin(t * 95) * hit * 11 : 0;
    const shakeY = hit > 0 ? Math.cos(t * 115) * hit * 9 : 0;

    c.save();
    c.translate(shakeX, shakeY);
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

    // Sculpted hotline telephone base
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
    const hoverShake = ringing ? Math.cos(t * 28) * 2.5 : 0;
    const handX = baseX - 10 + handLiftX * 0.95 + hoverShake;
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
    const strikePulse = d > 0.92 ? Math.max(0, 1 - (u - 0.65) * 4) : 0;
    const shakeX = strikePulse > 0 ? Math.sin(t * 85) * strikePulse * 7 : 0;
    const shakeY = strikePulse > 0 ? Math.cos(t * 95) * strikePulse * 6 : 0;

    c.save();
    c.translate(shakeX, shakeY);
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
    const rumble = u > 0.35 ? Math.sin(t * 48) * 2.2 : 0;
    c.save();
    c.translate(0, rumble);
    backdrop(s, 0.62);
    clouds(s, 360, 4, 0.16);
    ground(s, 1240, 0.03);
    // Wet tarmac apron with subtle light reflections
    const apron = c.createLinearGradient(0, 1240, 0, SCENE_H);
    apron.addColorStop(0, '#323946');
    apron.addColorStop(1, '#1b2029');
    c.fillStyle = apron;
    c.fillRect(0, 1240, SCENE_W, SCENE_H - 1240);

    // Hardened arched concrete aircraft shelter (HAS) with ribbed steel blast walls
    contactShadow(c, CX, 1254, 480, 28, 0.5);
    poly(c, [[52, 1245], [52, 760], [180, 610], [900, 610], [1028, 760], [1028, 1245]], '#4a5363', 5);
    c.fillStyle = 'rgba(255,255,255,0.14)';
    c.fillRect(180, 614, 720, 12);
    // Deep shadowed hangar interior bay
    rrect(c, 146, 756, 788, 488, 6, '#131822', 5);
    // Warm overhead hangar bay sodium lights spilling forward onto the jet
    for (const lx of [320, CX, 760]) {
      rrect(c, lx - 44, 770, 88, 14, 3, '#fff0c2', 2);
      glowAt(c, lx, 830, 220, '#ffcf7a', 0.24);
    }

    // Spinning crimson scramble klaxon beacon above shelter door
    const pulse = 0.5 + 0.5 * Math.sin(t * 10);
    rrect(c, CX - 22, 668, 44, 34, 8, pulse > 0.5 ? '#ff3c3c' : '#6c1e1e', 3);
    glowAt(c, CX, 685, 190, '#ff3030', 0.32 + 0.44 * pulse);

    // Afterburning Blue fighter scrambling rapidly out of the shelter
    const jx = 290 + ease(u) * 510;
    if (u > 0.35) {
      glowAt(c, jx - 170, 1185, 175, '#ff9830', 0.62);
    }
    contactShadow(c, jx, 1248, 180, 24, 0.55);
    jet(s, b, jx, 1180, 1.65, false, u > 0.35 ? 1 : 0.25);

    // Grounded shelter security guards
    soldier(s, b, 192, 1272, 0.96, 0, 'rifle');
    soldier(s, b, 888, 1272, 0.96, 2, 'rifle', true);
    drawMountedFlag(c, b, 955, 1250, 62, t, { mount: 'pole', staffHeight: 280, side: 'blue' });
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
    c.fillStyle = '#141820';
    c.beginPath();
    c.arc(anchorX - 23, 772, 4.4, 0, Math.PI * 2);
    c.arc(anchorX + 23, 772, 4.4, 0, Math.PI * 2);
    c.fill();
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
    c.fillText(msg + msg + msg, 90 - off, 1248);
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
    drawMountedFlag(c, r, 646, 774, 34, t, { mount: 'pole', staffHeight: 118, side: 'red' });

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
    const hitShake = u >= 0.35 && u < 0.48 ? Math.pow(1 - (u - 0.35) / 0.13, 1.8) : 0;
    const shakeX = hitShake > 0 ? Math.sin(t * 110) * hitShake * 10 : 0;
    const shakeY = hitShake > 0 ? Math.cos(t * 130) * hitShake * 9 : 0;

    c.save();
    c.translate(shakeX, shakeY);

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

    // Impact static snow & scan-line tear glitch at u > 0.88
    if (u > 0.88) {
      const gK = clamp01((u - 0.88) / 0.12);
      glowAt(c, CX, 910, 420 * gK, '#ff8c2b', 0.85 * gK);
      sparks(c, CX, 910, t * 2, 22, '#ffd166', 240);
      // Scan-line interference bands & white/dark static snow
      for (let i = 0; i < 65; i++) {
        const sy = 250 + ((i * 197 + Math.floor(t * 240) * 53) % 1160);
        const sx = ((i * 313 + Math.floor(t * 180) * 97) % 900);
        const sw = 40 + ((i * 47) % 190);
        c.fillStyle = i % 3 === 0 ? `rgba(255,255,255,${0.45 * gK})` : `rgba(12,18,28,${0.6 * gK})`;
        c.fillRect(sx, sy, sw, 4 + (i % 7));
      }
      c.fillStyle = `rgba(255,255,255,${0.28 * gK})`;
      c.fillRect(0, 820 + Math.sin(t * 90) * 180, SCENE_W, 44);
      c.fillStyle = '#ff4646';
      c.font = '800 54px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillText('NO SIGNAL', CX, 930);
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
    // Orbital starfield & luminous curved Earth limb
    const bg = c.createLinearGradient(0, 0, 0, SCENE_H);
    bg.addColorStop(0, '#02040a');
    bg.addColorStop(0.65, '#071226');
    bg.addColorStop(1, '#0e284d');
    c.fillStyle = bg;
    c.fillRect(0, 0, SCENE_W, SCENE_H);

    // Crisp twinkling stars
    for (let i = 0; i < 60; i++) {
      const sx = (i * 197 + 43) % SCENE_W;
      const sy = (i * 131 + 29) % 1260;
      const sa = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + i));
      c.fillStyle = `rgba(235,245,255,${sa})`;
      c.fillRect(sx, sy, 2.5, 2.5);
    }

    // Curved Earth atmosphere glow arc across bottom mid-frame
    glowAt(c, CX, 1850, 920, '#38bdf8', 0.42);
    c.beginPath();
    c.arc(CX, 2240, 1260, Math.PI * 1.15, Math.PI * 1.85);
    c.fillStyle = '#091a36';
    c.fill();
    c.strokeStyle = '#7dd3fc';
    c.lineWidth = 7;
    c.stroke();

    // Intercept geometry: blue kill-vehicle (left-lower) vs red MIRV warhead bus (upper-right)
    const impU = 0.66;
    const hitX = CX + 15;
    const hitY = 760;
    const kFly = clamp01(u / impU);

    const ekvX = lerp(180, hitX, ease(kFly));
    const ekvY = lerp(1070, hitY, ease(kFly));
    const mirvX = lerp(915, hitX, ease(kFly));
    const mirvY = lerp(490, hitY, ease(kFly));

    // Contrasting telemetry trajectory arcs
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
      // Blue EKV Kill Vehicle with pulsing RCS correction jets
      c.save();
      c.translate(ekvX, ekvY);
      c.rotate(Math.atan2(hitY - 1070, hitX - 180));
      rrect(c, -48, -18, 92, 36, 8, '#cbd5e1', 4);
      poly(c, [[44, -16], [76, 0], [44, 16]], b.primary, 3.5);
      // Side divert thruster puff
      if (Math.sin(t * 24) > 0) {
        glowAt(c, -8, -28, 26, '#7dd3fc', 0.85);
        poly(c, [[-14, -18], [-2, -18], [-8, -58]], '#e0f2fe', 0);
      }
      c.restore();

      // Red ICBM reentry warhead bus
      missile(c, mirvX, mirvY, Math.atan2(hitY - 490, hitX - 915), 1.05, r.primary, t, true);
    } else {
      // Kinetic collision explosion in vacuum (expanding geometric shock rings + glowing fragments)
      const post = clamp01((u - impU) / (1 - impU));
      glowAt(c, hitX, hitY, 340 * (1 - post * 0.45), '#ffffff', 0.92 * (1 - post * 0.4));
      glowAt(c, hitX, hitY, 440 * post + 90, '#38bdf8', 0.62 * (1 - post * 0.5));
      ring(c, hitX, hitY, 45 + post * 380, '#fde047', 0.9 * (1 - post * 0.5), 6);
      ring(c, hitX, hitY, 25 + post * 260, '#7dd3fc', 0.75 * (1 - post * 0.5), 4);
      sparks(c, hitX, hitY, t, 32, '#ffd166', 140 + post * 260);
      // Tumbling shredded fragments
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2 + 0.4;
        const dist = 60 + post * (220 + (i % 3) * 85);
        const fx = hitX + Math.cos(ang) * dist;
        const fy = hitY + Math.sin(ang) * dist;
        c.save();
        c.translate(fx, fy);
        c.rotate(t * 6 + i);
        rrect(c, -12, -5, 24, 10, 2, i % 2 === 0 ? b.primary : r.primary, 2.5);
        c.restore();
      }
    }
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
    backdrop(s, 0.66);
    clouds(s, 320, 6, 0.28);
    mountains(s, 1180, '#1e2736', 190, 2.2, false);
    ground(s, 1180, -0.1);

    // Wet stormy runway apron with edge strobes & wet puddle reflections
    roadBand(s, 1200, 320);
    for (let i = 0; i < 6; i++) {
      const lx = 110 + i * 175;
      const flash = Math.sin(t * 14 - i * 1.2) > 0.2;
      const col = i % 2 === 0 ? '#f59e0b' : '#ef4444';
      glowAt(c, lx, 1230, flash ? 65 : 22, col, flash ? 0.65 : 0.2);
      c.fillStyle = flash ? col : '#451a03';
      c.beginPath();
      c.arc(lx, 1230, 8, 0, Math.PI * 2);
      c.fill();
      // Wet asphalt reflection streak
      c.fillStyle = withAlpha(col, flash ? 0.28 : 0.08);
      c.fillRect(lx - 6, 1236, 12, 58);
    }

    // E-4B Airborne Command Post taking off nose-up across runway
    const rollK = ease(clamp01(u / 0.85));
    const jetX = lerp(240, 740, rollK);
    const liftK = ease(clamp01((u - 0.32) / 0.65));
    const jetY = lerp(1155, 765, liftK);
    const pitch = -liftK * 0.26;

    c.save();
    c.translate(jetX, jetY);
    c.rotate(pitch);

    // Ground shadow separating on liftoff
    contactShadow(c, -25, 110 + liftK * 240, 210 * (1 - liftK * 0.35), 22, 0.45 * (1 - liftK * 0.6));

    // Rear swept vertical tailfin with faction `b` emblem & cheatline
    poly(c, [[-195, -18], [-255, -148], [-192, -148], [-115, -22]], '#94a3b8', 4.5);
    poly(c, [[-238, -135], [-198, -135], [-168, -68], [-212, -68]], b.primary, 2.5);
    // Main jumbo fuselage + upper cockpit hump + dorsal SATCOM radome blister
    poly(
      c,
      [[-225, 10], [-210, -26], [-85, -42], [95, -52], [185, -36], [238, -2], [210, 22], [-185, 22]],
      '#cbd5e1',
      5,
    );
    // Iconic E-4B dorsal SATCOM radome blister
    poly(c, [[-45, -42], [12, -68], [68, -62], [88, -42]], '#e2e8f0', 3.5);
    // Faction cheatline stripe & cockpit windshield
    poly(c, [[-195, -4], [218, -8], [210, 6], [-195, 8]], b.primary, 2);
    poly(c, [[145, -36], [198, -22], [184, -12], [136, -24]], '#0f172a', 2.5);
    // Rim highlight along fuselage spine
    c.strokeStyle = 'rgba(255,255,255,0.8)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-185, -24);
    c.lineTo(175, -34);
    c.stroke();

    // Swept wing + 2 roaring turbofan pods + exhaust shock flames
    for (const ex of [38, -44]) {
      const ey = ex === 38 ? 28 : 22;
      glowAt(c, ex - 65, ey, 46, '#38bdf8', 0.55);
      poly(c, [[ex - 25, ey], [ex - 115 - Math.sin(t * 45) * 16, ey - 8], [ex - 115, ey + 10], [ex - 25, ey + 6]], '#fbbf24', 0);
      rrect(c, ex - 32, ey - 14, 64, 28, 8, '#475569', 3.5);
    }
    poly(c, [[-28, 6], [62, 6], [-135, 76], [-178, 68]], '#64748b', 4);
    // Wingtip condensation contrails
    c.strokeStyle = 'rgba(230,245,255,0.45)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-165, 70);
    c.lineTo(-390, 88);
    c.stroke();
    c.restore();

    drawMountedFlag(c, b, 130, 1210, 56, t, { mount: 'pole', staffHeight: 310, side: 'blue' });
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
    const { c, t, u } = s;
    backdrop(s, 0.66);
    clouds(s, 330, 5, 0.2);
    glowAt(c, CX, 960, 520, '#ff6b1a', 0.48 + 0.12 * Math.sin(t * 10));
    ground(s, 1190, -0.14);

    // Steel truss pipeline gantry & tall petrochemical cracking towers
    c.strokeStyle = INK;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(120, 975);
    c.lineTo(960, 975);
    c.stroke();
    c.strokeStyle = '#64748b';
    c.lineWidth = 5;
    c.stroke();

    for (const [tx, tw, th] of [[210, 44, 340], [420, 54, 420], [785, 48, 370]] as const) {
      rrect(c, tx, 1200 - th, tw, th, 4, '#334155', 4);
      // Orange fire rim highlight facing inferno
      c.strokeStyle = 'rgba(255,155,55,0.65)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(tx + tw - 2, 1200 - th + 6);
      c.lineTo(tx + tw - 2, 1195);
      c.stroke();
    }

    // Cylindrical crude oil storage tanks across foreground
    for (const [cx, cw, ch] of [[190, 210, 175], [470, 240, 195], [755, 195, 165]] as const) {
      contactShadow(c, cx + cw / 2, 1222, cw * 0.56, 18, 0.5);
      rrect(c, cx, 1210 - ch, cw, ch, 12, '#475569', 4.5);
      c.fillStyle = '#94a3b8';
      c.fillRect(cx + 12, 1210 - ch + 8, cw - 24, 14);
    }

    // Thick black rising smoke columns & bright roaring flames over ruptured tanks
    for (const [fx, fy, scale] of [[310, 1020, 0.85], [585, 995, 1.15], [840, 1040, 0.78]] as const) {
      // Rising black soot plumes
      for (let i = 0; i < 8; i++) {
        const sp = (t * 0.42 + i * 0.125) % 1;
        const px = fx + Math.sin(t * 1.4 + i + fx) * 38 + sp * 65;
        const py = fy - 45 - sp * 660;
        const rad = (44 + sp * 110) * scale;
        c.fillStyle = `rgba(14,17,24,${(1 - sp) * 0.82})`;
        c.beginPath();
        c.arc(px, py, rad, 0, Math.PI * 2);
        c.fill();
      }
      // Flickering flame tongues
      const flicker = 1 + Math.sin(t * 17 + fx) * 0.16;
      glowAt(c, fx, fy - 40, 180 * scale * flicker, '#ff7b00', 0.65);
      poly(
        c,
        [
          [fx - 68 * scale, fy + 10],
          [fx - 38 * scale, fy - 125 * scale * flicker],
          [fx, fy - 185 * scale * flicker * (0.9 + u * 0.15)],
          [fx + 42 * scale, fy - 115 * scale * flicker],
          [fx + 68 * scale, fy + 10],
        ],
        '#f97316',
        3,
      );
      poly(
        c,
        [
          [fx - 36 * scale, fy + 10],
          [fx, fy - 110 * scale * flicker],
          [fx + 36 * scale, fy + 10],
        ],
        '#fde047',
        0,
      );
    }
    sparks(c, 585, 920, t, 18, '#fbbf24', 180);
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

    // Non-helmeted civilians sheltering with bags & blankets along the platform
    const styles: Array<'coat' | 'pack' | 'suit'> = ['coat', 'pack', 'suit', 'coat', 'pack', 'coat', 'suit'];
    for (let i = 0; i < 7; i++) {
      const cx = 215 + i * 114;
      const cy = 1235 + (i % 2) * 38;
      civilian(s, cx, cy, 0.94, i * 0.8, styles[i], i % 2 === 1, i + 2);
      // Small carry-on suitcase beside sheltering civilians
      if (i % 2 === 0) {
        rrect(c, cx + 18, cy - 28, 26, 28, 4, '#78350f', 2.5);
      }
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
    truck(s, b, lerp(CX - 90, CX - 135, rollout), lerp(1165, 1235, rollout), lerp(0.84, 1.15, rollout), false, 'missile', 0.25 + rollout * 0.35);
    truck(s, b, lerp(CX + 125, CX + 175, rollout), lerp(1160, 1225, rollout), lerp(0.82, 1.12, rollout), true, 'missile', 0.22 + rollout * 0.35);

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
    drawMountedFlag(c, b, 130, 1220, 50, t, { mount: 'pole', staffHeight: 270, side: 'blue' });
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

    // Sniper & spotter team crouched at ruined sill (`b`) with optic glint
    soldier(s, b, 395, 1140, 1.18, 0.2, 'rifle', false);
    soldier(s, b, 585, 1145, 1.12, 1.8, 'none', false);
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

    // Ground crew loadmasters directing crates (`b`) + tactical cargo truck
    soldier(s, b, 535, 1245, 0.96, 0.5, 'none', true);
    soldier(s, b, 905, 1245, 0.96, 2.2, 'rifle', true);
    drawMountedFlag(c, b, 110, 1220, 52, t, { mount: 'pole', staffHeight: 280, side: 'blue' });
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
    soldier(s, b, 145, 1010, 0.94, 0, 'rifle', false);
    soldier(s, r, 935, 1010, 0.94, 1.5, 'rifle', true);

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
  const { c, t, b } = s;
  // Deep bunker shell
  c.fillStyle = '#090d14';
  c.fillRect(0, 0, SCENE_W, SCENE_H);

  // Command room back wall with dark steel upper paneling & dark wood lower wainscot
  const wallG = c.createLinearGradient(0, 260, 0, 1520);
  wallG.addColorStop(0, '#1a2333');
  wallG.addColorStop(0.58, '#111824');
  wallG.addColorStop(1, '#090c12');
  c.fillStyle = wallG;
  c.fillRect(52, 260, SCENE_W - 104, 1260);

  // Dark steel wall paneling grid & recessed seams
  for (let i = 0; i < 4; i++) {
    const px = 76 + i * 238;
    rrect(c, px, 315, 214, 460, 4, '#161f2e', 3);
    c.strokeStyle = 'rgba(180,205,240,0.08)';
    c.lineWidth = 2;
    c.strokeRect(px + 8, 323, 198, 444);
  }

  // Dark walnut wood wainscot paneling along lower wall + brushed steel chair rail
  c.fillStyle = '#1c1511';
  c.fillRect(52, 795, SCENE_W - 104, 340);
  for (let i = 0; i < 6; i++) {
    const wx = 72 + i * 158;
    rrect(c, wx, 818, 142, 240, 3, '#241a14', 2.5);
    c.strokeStyle = 'rgba(215,175,120,0.1)';
    c.lineWidth = 1.5;
    c.strokeRect(wx + 8, 826, 126, 224);
  }
  // Brushed steel horizontal trim rail
  c.fillStyle = '#364152';
  c.fillRect(52, 788, SCENE_W - 104, 12);
  c.fillStyle = 'rgba(255,255,255,0.16)';
  c.fillRect(52, 788, SCENE_W - 104, 3);

  // Subtle single-nation (faction b) illuminated command accent strip on top wall
  c.fillStyle = withAlpha(b.primary, 0.35);
  c.fillRect(360, 290, 360, 6);
  glowAt(c, CX, 294, 180, b.highlight, 0.16);

  // Overhead spotlight fixture bar & subtle volumetric spotlight beams
  rrect(c, 220, 264, 640, 20, 6, '#1c222d', 3);
  for (const sx of [320, CX, 760]) {
    c.fillStyle = '#fff1cc';
    c.beginPath();
    c.ellipse(sx, 284, 24, 6, 0, 0, Math.PI * 2);
    c.fill();
    const beamG = c.createLinearGradient(sx, 284, sx, 1140);
    beamG.addColorStop(0, 'rgba(255,232,185,0.16)');
    beamG.addColorStop(0.55, 'rgba(180,210,255,0.06)');
    beamG.addColorStop(1, 'rgba(180,210,255,0)');
    c.fillStyle = beamG;
    c.beginPath();
    c.moveTo(sx - 24, 284);
    c.lineTo(sx + 24, 284);
    c.lineTo(sx + 210, 1140);
    c.lineTo(sx - 210, 1140);
    c.closePath();
    c.fill();
  }

  // ONE nation's command room: faction b flag ONLY (with grounded shadow)
  c.fillStyle = 'rgba(0,0,0,0.48)';
  c.beginPath();
  c.ellipse(152, 956, 52, 13, 0, 0, Math.PI * 2);
  c.fill();
  drawMountedFlag(c, b, 152, 952, 62, t, { mount: 'pole', staffHeight: 345, side: 'blue' });

  // Ambient floating dust motes drifting through the overhead spotlight cones
  for (let i = 0; i < 24; i++) {
    const mx = 180 + ((i * 173 + t * (9 + (i % 4) * 3)) % 720);
    const my = 340 + ((i * 97 + Math.sin(t * 0.9 + i) * 28) % 690);
    const ma = 0.14 + 0.18 * (0.5 + 0.5 * Math.sin(t * 2.1 + i * 1.3));
    c.fillStyle = `rgba(255,238,200,${ma})`;
    c.beginPath();
    c.arc(mx, my, 1.4 + (i % 3) * 0.9, 0, Math.PI * 2);
    c.fill();
  }
}
