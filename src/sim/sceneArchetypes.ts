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
  const g = c.createLinearGradient(0, 0, 0, SCENE_H);
  g.addColorStop(0, L.top);
  g.addColorStop(horizon, L.bot);
  g.addColorStop(1, L.ground);
  c.fillStyle = g;
  c.fillRect(0, 0, SCENE_W, SCENE_H);
  if (p.light === 'night' || p.light === 'deep' || p.light === 'thermal') {
    c.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 70; i++) {
      const x = (i * 197) % SCENE_W;
      const y = (i * 331) % (SCENE_H * 0.5);
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
      c.globalAlpha = 0.25 + tw * 0.5;
      c.fillRect(x, y, 2, 2);
    }
    c.globalAlpha = 1;
  }
}

function glowAt(c: C, x: number, y: number, r: number, color: string, a = 0.6) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, withAlpha(color, a));
  g.addColorStop(1, withAlpha(color, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function clouds(s: S, y: number, n = 5, alpha = 0.18) {
  const { c, t } = s;
  c.fillStyle = `rgba(255,255,255,${alpha})`;
  for (let i = 0; i < n; i++) {
    const x = ((i * 310 + t * (12 + i * 4)) % (SCENE_W + 400)) - 200;
    const yy = y + ((i * 97) % 260);
    c.beginPath();
    c.ellipse(x, yy, 150, 30, 0, 0, Math.PI * 2);
    c.ellipse(x + 70, yy - 18, 90, 26, 0, 0, Math.PI * 2);
    c.fill();
  }
}

function mountains(s: S, base: number, color: string, amp: number, seed: number, snow = false) {
  const { c } = s;
  c.beginPath();
  c.moveTo(0, base);
  const pts: number[][] = [];
  for (let x = 0; x <= SCENE_W + 90; x += 90) {
    const h = amp * (0.55 + 0.45 * Math.abs(Math.sin(x * 0.0071 + seed) * Math.cos(x * 0.0033 + seed * 2)));
    pts.push([x, base - h]);
    c.lineTo(x, base - h);
  }
  c.lineTo(SCENE_W + 90, base);
  c.closePath();
  fs(c, color, 3);
  if (snow) {
    c.fillStyle = 'rgba(245,250,255,0.85)';
    pts.forEach(([x, y]) => {
      c.beginPath();
      c.moveTo(x - 36, y + 34);
      c.lineTo(x, y);
      c.lineTo(x + 36, y + 34);
      c.lineTo(x + 12, y + 26);
      c.lineTo(x, y + 38);
      c.lineTo(x - 14, y + 26);
      c.closePath();
      c.fill();
    });
  }
}

function sea(s: S, y: number, top: string, bot: string, amp = 8) {
  const { c, t } = s;
  const g = c.createLinearGradient(0, y, 0, SCENE_H);
  g.addColorStop(0, top);
  g.addColorStop(1, bot);
  c.fillStyle = g;
  c.fillRect(0, y, SCENE_W, SCENE_H - y);
  c.strokeStyle = 'rgba(255,255,255,0.22)';
  c.lineWidth = 2;
  for (let k = 0; k < 6; k++) {
    c.beginPath();
    for (let x = 0; x <= SCENE_W; x += 24) {
      const yy = y + 28 + k * 46 + Math.sin(x * 0.02 + t * 1.6 + k) * amp;
      if (x === 0) c.moveTo(x, yy);
      else c.lineTo(x, yy);
    }
    c.stroke();
  }
}

/** YouTube Shorts safe-zone caption block (y = 1280–1420, clear of bottom bar & right buttons). */
function caption(s: S) {
  const { c, p, b, r } = s;
  const x = 64;
  const y = 1280;
  const w = 856; // stays <= 920px so right-side Like/Comment/Share buttons stay clear
  const h = 140;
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

  c.font = '800 66px "Barlow Condensed", sans-serif';
  c.lineWidth = 8;
  c.strokeStyle = INK;
  c.strokeText(p.title, x + 24, y + 68, w - 48);
  c.fillStyle = '#f5c542';
  c.fillText(p.title, x + 24, y + 68, w - 48);

  c.font = '700 28px "JetBrains Mono", monospace';
  c.lineWidth = 5;
  c.strokeStyle = INK;
  c.strokeText(p.subtitle, x + 24, y + 116, w - 48);
  c.fillStyle = '#f1f5f9';
  c.fillText(p.subtitle, x + 24, y + 116, w - 48);
  c.restore();
}

function drawBeatOneHook(s: S, realT: number, hookLabel: string) {
  const { c } = s;
  if (realT >= 2.0) return;
  const alpha = realT > 1.55 ? Math.max(0, 1 - (realT - 1.55) / 0.45) : 1;
  const enter = clamp01(realT / 0.55);
  const pulse = 0.5 + 0.5 * Math.sin(realT * 14);
  const burstFade = Math.max(0.22, 1 - realT / 1.9);

  c.save();
  c.globalAlpha = alpha;

  // Bright warm amber/crimson central focal burst
  glowAt(c, CX, 820, 420, '#f59e0b', 0.34 * burstFade);
  glowAt(c, CX, 820, 220, '#ef4444', 0.28 * burstFade);

  // Snapping amber/red tactical lock brackets
  const rad = 250 - ease(enter) * 85;
  const color = pulse > 0.45 ? '#f5c542' : '#ef4444';
  brackets(c, CX, 820, rad, color, 6);

  // Bold hook badge inside top mobile safe core (y = 240, clear of right UI)
  c.font = '800 38px "Barlow Condensed", sans-serif';
  const text = hookLabel.toUpperCase();
  const tw = Math.min(720, Math.max(280, c.measureText(text).width + 64));
  const bx = CX - tw / 2;
  const by = 216;
  c.fillStyle = 'rgba(9, 13, 22, 0.86)';
  c.strokeStyle = '#ef4444';
  c.lineWidth = 4;
  c.beginPath();
  c.roundRect(bx, by, tw, 64, 10);
  c.fill();
  c.stroke();

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 6;
  c.strokeStyle = INK;
  c.strokeText(text, CX, by + 34, tw - 32);
  c.fillStyle = '#f5c542';
  c.fillText(text, CX, by + 34, tw - 32);

  c.restore();
}

function vignette(c: C, a = 0.55) {
  const g = c.createRadialGradient(CX, CY, 380, CX, CY, 1250);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, SCENE_W, SCENE_H);
}

// ───────────────────────── unit silhouettes (faction-skinned) ─────────────────────────

/** Pass 1-grade 5th-gen delta-wing fighter: vapor trails, dual Mach shock diamonds, gold canopy glint, missile hardpoints & flare pod. */
function jet(s: S, th: FactionTheme, x: number, y: number, k: number, flip = false, burn = 1) {
  const { c, t } = s;
  const side = sideOf(s, th);
  const flicker = 0.85 + 0.25 * Math.sin(t * 26);
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);

  // 1. Wingtip aerodynamic vapor trails
  for (const tipY of [-30, 30]) {
    const trailLen = 84 + Math.sin(t * 16 + tipY) * 14;
    const vGrad = c.createLinearGradient(-44, tipY, -44 - trailLen, tipY);
    vGrad.addColorStop(0, 'rgba(226, 232, 240, 0.55)');
    vGrad.addColorStop(0.55, 'rgba(226, 232, 240, 0.18)');
    vGrad.addColorStop(1, 'rgba(226, 232, 240, 0)');
    c.strokeStyle = vGrad;
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(-42, tipY);
    c.lineTo(-42 - trailLen, tipY + Math.sin(t * 10) * 2.5);
    c.stroke();
  }

  // 2. Dual afterburner plumes + Mach shock diamonds
  if (burn > 0) {
    for (const nozzleY of [-4.5, 4.5]) {
      const plumeLen = 54 * burn * flicker;
      const g = c.createLinearGradient(-46, nozzleY, -46 - plumeLen, nozzleY);
      g.addColorStop(0, '#fff6c8');
      g.addColorStop(0.45, 'rgba(251, 146, 60, 0.9)');
      g.addColorStop(1, 'rgba(251, 146, 60, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-46, nozzleY - 3.8);
      c.lineTo(-46 - plumeLen, nozzleY);
      c.lineTo(-46, nozzleY + 3.8);
      c.closePath();
      c.fill();

      c.fillStyle = 'rgba(56, 189, 248, 0.9)';
      c.beginPath();
      c.moveTo(-46, nozzleY - 2.2);
      c.lineTo(-46 - plumeLen * 0.68, nozzleY);
      c.lineTo(-46, nozzleY + 2.2);
      c.closePath();
      c.fill();

      for (let d = 0; d < 3; d++) {
        const dx = -52 - d * (11.5 * flicker);
        const dw = 4.6 - d * 0.9;
        const dh = 2.2 - d * 0.4;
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
  poly(c, [[-22, -4], [-44, -30], [-28, -30], [16, -5]], th.armorShadow, 2.4);

  // 4. Vertical tail fin with faction flag livery
  const fin = new Path2D();
  fin.moveTo(-24, -8);
  fin.lineTo(-48, -44);
  fin.lineTo(-60, -44);
  fin.lineTo(-52, -8);
  fin.closePath();
  fillPathWithFlag(c, th, fin, -60, -44, 36, 36, side);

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
  c.lineWidth = 2.8;
  c.lineJoin = 'round';
  c.stroke(body);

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

  // 6. Near swept delta wing + AIM-9/AMRAAM hardpoints + wingtip rail
  poly(c, [[-20, 4], [-42, 30], [-26, 30], [16, 5]], th.armorHighlight, 2.8);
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
  c.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(12, -12);
  c.lineTo(24, -10.8);
  c.stroke();

  c.restore();
}

function tank(s: S, th: FactionTheme, x: number, y: number, k: number, flip = false, gun = 0, flag = true) {
  const { c, t } = s;
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);
  rrect(c, -86, 6, 172, 34, 17, '#262b34', 3);
  c.fillStyle = '#3d4552';
  for (let i = -66; i <= 66; i += 22) {
    c.beginPath();
    c.arc(i, 24, 9, 0, Math.PI * 2);
    c.fill();
  }
  poly(c, [[-82, 6], [-70, -16], [74, -16], [88, 6]], th.armor, 3);
  poly(c, [[-40, -16], [-30, -44], [34, -44], [46, -16]], th.armorHighlight, 3);
  c.save();
  c.translate(10, -32);
  c.rotate(gun);
  rrect(c, 24, -5, 104, 9, 3, shadeHex(th.armor, -0.45), 2.5);
  rrect(c, 120, -7, 14, 13, 3, '#20252e', 2);
  c.restore();
  c.fillStyle = th.visor;
  c.fillRect(-14, -40, 20, 5);
  c.restore();
  // Turret flag drawn in upright world/screen coordinates after c.restore() to avoid double-flip distortion
  if (flag) {
    const dir = flip ? -1 : 1;
    drawTurretFlag(c, th, x - dir * 26 * k, y - 44 * k, k, t, flip, sideOf(s, th));
  }
}

function ship(s: S, th: FactionTheme, x: number, y: number, k: number, flip = false) {
  const { c, t } = s;
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);
  poly(c, [[-170, -22], [150, -22], [196, -50], [180, -10], [120, 22], [-150, 22]], th.armor, 3.5);
  c.fillStyle = th.primary;
  c.fillRect(-160, -8, 300, 6);
  poly(c, [[-70, -22], [-52, -68], [48, -68], [70, -22]], th.armorHighlight, 3);
  poly(c, [[-30, -68], [-20, -96], [28, -96], [38, -68]], th.armor, 3);
  c.fillStyle = th.visor;
  for (let i = -52; i < 50; i += 18) c.fillRect(i, -58, 10, 6);
  c.restore();
  // mast flag drawn upright in screen space so the cloth never mirrors
  const mx = x + (flip ? -1 : 1) * 4 * k;
  drawMastFlag(c, th, mx, y - 96 * k, k, t, flip, sideOf(s, th));
}

function soldier(s: S, th: FactionTheme, x: number, y: number, k: number, ph: number, carry: 'rifle' | 'flag' | 'none' = 'rifle', flip = false) {
  const { c, t } = s;
  const side = sideOf(s, th);
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);
  const sw = Math.sin(t * 7 + ph) * 12;
  c.lineCap = 'round';
  c.strokeStyle = INK;
  c.lineWidth = 12;
  for (const d of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, -30);
    c.lineTo(d * sw, 0);
    c.stroke();
  }
  c.strokeStyle = shadeHex(th.armor, -0.25);
  c.lineWidth = 7;
  for (const d of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, -30);
    c.lineTo(d * sw, 0);
    c.stroke();
  }
  rrect(c, -14, -78, 28, 52, 9, th.armor, 3);
  c.fillStyle = th.primary;
  c.fillRect(-14, -58, 28, 6);
  c.beginPath();
  c.arc(0, -90, 13, 0, Math.PI * 2);
  fs(c, th.armorHighlight, 3);
  c.fillStyle = th.visor;
  c.fillRect(0, -93, 12, 5);
  if (carry === 'rifle') {
    rrect(c, -6, -64, 52, 7, 3, '#20252e', 2);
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
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);
  const sw = Math.sin(t * 5.2 + ph) * 10;
  c.lineCap = 'round';
  c.strokeStyle = INK;
  c.lineWidth = 11;
  for (const d of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, -28);
    c.lineTo(d * sw, 0);
    c.stroke();
  }
  c.strokeStyle = pants;
  c.lineWidth = 6.5;
  for (const d of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, -28);
    c.lineTo(d * sw, 0);
    c.stroke();
  }
  if (style === 'pack') {
    rrect(c, -22, -74, 14, 34, 4, '#6b5344', 2.5);
  }
  rrect(c, -13, -76, 26, 48, 8, coat, 3);
  if (style === 'suit') {
    c.fillStyle = '#f8fafc';
    poly(c, [[-5, -74], [5, -74], [0, -56]], '#f8fafc', 1.5);
    c.fillStyle = '#dc2626';
    c.fillRect(-1.5, -70, 3, 16);
    rrect(c, 10, -34, 18, 14, 3, '#422006', 2);
  } else if (style === 'medic') {
    c.fillStyle = '#dc2626';
    c.fillRect(-6, -63, 12, 4);
    c.fillRect(-2, -67, 4, 12);
  }
  // Natural head & hair silhouette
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
    const g = c.createLinearGradient(-30, 0, -90 - Math.sin(t * 50) * 10, 0);
    g.addColorStop(0, '#fff2b0');
    g.addColorStop(1, 'rgba(255,100,20,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-30, -6);
    c.lineTo(-95, 0);
    c.lineTo(-30, 6);
    c.fill();
  }
  poly(c, [[-30, -9], [-18, -9], [-24, -22], [-34, -22]], '#cfd5df', 2);
  poly(c, [[-30, 9], [-18, 9], [-24, 22], [-34, 22]], '#cfd5df', 2);
  c.beginPath();
  c.roundRect(-34, -8, 62, 16, 5);
  fs(c, body, 2.5);
  poly(c, [[28, -8], [52, 0], [28, 8]], '#e4e8ef', 2.5);
  c.restore();
}

function satellite(s: S, th: FactionTheme, x: number, y: number, k: number, rot: number) {
  const { c, t } = s;
  const side = sideOf(s, th);
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(k, k);
  for (const d of [-1, 1]) {
    c.save();
    c.translate(d * 70, 0);
    rrect(c, -44, -18, 88, 36, 3, '#1b2a4a', 2.5);
    c.strokeStyle = 'rgba(120,180,255,0.55)';
    c.lineWidth = 1.5;
    for (let i = -22; i <= 22; i += 22) {
      c.beginPath();
      c.moveTo(i, -18);
      c.lineTo(i, 18);
      c.stroke();
    }
    c.restore();
  }
  rrect(c, -28, -26, 56, 52, 8, th.armor, 3);
  const hullBadge = new Path2D();
  hullBadge.rect(-22, -11, 44, 22);
  fillPathWithFlag(c, th, hullBadge, -22, -11, 44, 22, side);
  c.fillStyle = th.visor;
  c.beginPath();
  c.arc(0, -34, 8 + Math.sin(t * 3) * 1, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function building(c: C, x: number, y: number, w: number, h: number, color: string, lit: string, litChance: number, seed = 0) {
  rrect(c, x, y - h, w, h, 3, color, 2.5);
  for (let wy = y - h + 14; wy < y - 14; wy += 24) {
    for (let wx = x + 10; wx < x + w - 12; wx += 20) {
      const on = ((wx * 13 + wy * 7 + seed) % 100) / 100 < litChance;
      c.fillStyle = on ? lit : 'rgba(0,0,0,0.35)';
      c.fillRect(wx, wy, 10, 12);
    }
  }
}

function skyline(s: S, base: number, litChance: number, tint: string) {
  const { c } = s;
  let x = -20;
  let i = 0;
  while (x < SCENE_W) {
    const w = 70 + ((i * 37) % 60);
    const h = 160 + ((i * 83) % 260);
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

// ───────────────────────── 1. AIR / ORBITAL ─────────────────────────

function airOrbital(s: S) {
  const { c, t, u, b, r, p } = s;
  backdrop(s, 0.7);
  switch (p.variant) {
    case 'AWACS_SWEEP': {
      clouds(s, 1180, 4, 0.1);
      // airframe
      c.save();
      c.translate(CX, CY + 60);
      c.scale(2.3, 2.3);
      poly(c, [[-120, 0], [-100, -16], [90, -14], [130, 2], [90, 12], [-110, 12]], b.armorHighlight, 2);
      poly(c, [[-30, 6], [30, 6], [-20, 50], [-60, 50]], b.armor, 2);
      poly(c, [[-112, -4], [-98, -50], [-84, -50], [-86, -4]], b.primary, 2);
      rrect(c, -10, -34, 18, 20, 2, '#2a3140', 2);
      c.restore();
      // rotodome
      const dx = CX - 4;
      const dy = CY + 60 - 84;
      c.beginPath();
      c.ellipse(dx, dy, 96, 22, 0, 0, Math.PI * 2);
      fs(c, '#d9dee8', 3);
      c.strokeStyle = 'rgba(60,70,90,0.6)';
      c.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const xx = dx + ((i / 6 + t * 0.5) % 1) * 190 - 95;
        c.beginPath();
        c.moveTo(xx, dy - 20);
        c.lineTo(xx, dy + 20);
        c.stroke();
      }
      // sweep wedge
      const ang = -0.35 + Math.sin(t * 1.6) * 0.5;
      c.save();
      c.translate(dx, dy);
      c.rotate(ang);
      const g = c.createLinearGradient(0, 0, 560, 0);
      g.addColorStop(0, withAlpha(b.tracer, 0.5));
      g.addColorStop(1, withAlpha(b.tracer, 0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(560, -70);
      c.lineTo(560, 70);
      c.fill();
      c.restore();
      for (let i = 0; i < 3; i++) {
        const bx = 760 + i * 70;
        const by = 420 + i * 90 + Math.sin(t + i) * 10;
        jet(s, r, bx, by, 0.5, true, 0.6);
        brackets(c, bx, by, 46, r.tracer, 3);
      }
      break;
    }
    case 'STEALTH_BAY_OPEN': {
      const open = ease(clamp01(u * 1.6));
      c.save();
      c.translate(CX, CY);
      const wing = new Path2D();
      wing.moveTo(0, -330);
      wing.lineTo(380, 170);
      wing.lineTo(210, 150);
      wing.lineTo(110, 230);
      wing.lineTo(-110, 230);
      wing.lineTo(-210, 150);
      wing.lineTo(-380, 170);
      wing.closePath();
      c.fillStyle = shadeHex(b.armor, -0.55);
      c.fill(wing);
      c.strokeStyle = INK;
      c.lineWidth = 4;
      c.lineJoin = 'round';
      c.stroke(wing);
      c.strokeStyle = withAlpha(b.highlight, 0.35);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, -300);
      c.lineTo(250, 150);
      c.moveTo(0, -300);
      c.lineTo(-250, 150);
      c.stroke();
      const bw = 70 * open;
      rrect(c, -bw, -40, bw * 2, 190, 6, '#ff9a3a', 3);
      glowAt(c, 0, 55, 220 * open + 1, '#ffb15a', 0.55 * open);
      if (open > 0.4) {
        missile(c, 0, 20 + (open - 0.4) * 520 * u, Math.PI / 2, 1.1, r.primary, t, false);
      }
      c.restore();
      // mid-air flag livery patches on each wing
      for (const d of [-1, 1]) {
        const patch = new Path2D();
        patch.moveTo(CX + d * 250, CY + 120);
        patch.lineTo(CX + d * 330, CY + 150);
        patch.lineTo(CX + d * 300, CY + 100);
        patch.closePath();
        fillPathWithFlag(c, b, patch, CX + 250 * d - (d < 0 ? 80 : 0), CY + 100, 80, 50);
      }
      break;
    }
    case 'CARRIER_CATAPULT': {
      sea(s, 1080, shadeHex(b.shadow, -0.3), '#06121e', 6);
      const deckY = 1010;
      poly(c, [[60, deckY], [1020, deckY], [980, deckY + 70], [100, deckY + 70]], '#4b5360', 4);
      c.strokeStyle = '#e9edf3';
      c.lineWidth = 3;
      c.setLineDash([26, 18]);
      c.beginPath();
      c.moveTo(270, deckY + 20);
      c.lineTo(980, deckY + 20);
      c.stroke();
      c.setLineDash([]);
      // Island positioned aft on the left so the bow catapult track is completely clear
      poly(c, [[90, deckY], [110, deckY - 100], [235, deckY - 100], [255, deckY]], b.armorHighlight, 3);
      drawMastFlag(c, b, 155, deckY - 100, 1.1, t, false, 'blue');
      const launch = Math.pow(u, 1.7);
      const jx = 290 + launch * 650;
      const lift = Math.max(0, u - 0.55) * 2.2 * 110;
      const climbAngle = Math.max(0, u - 0.55) * -0.24;
      for (let i = 0; i < 6; i++) {
        c.fillStyle = `rgba(255,255,255,${0.35 - i * 0.05})`;
        c.beginPath();
        c.arc(jx - 80 - i * 34, deckY - 4 - i * 2, 20 + i * 6, 0, Math.PI * 2);
        c.fill();
      }
      c.save();
      c.translate(jx, deckY - 38 - lift);
      c.rotate(climbAngle);
      jet(s, b, 0, 0, 1.25, false, 1.4);
      c.restore();
      break;
    }
    case 'DOGFIGHT_FLARES': {
      clouds(s, 1100, 4, 0.14);
      const ax = 380 + Math.sin(t * 0.8) * 30;
      const bx = 700 - Math.sin(t * 0.8) * 30;
      c.save();
      c.translate(0, 0);
      jet(s, r, bx, 700 + Math.sin(t * 1.3) * 18, 1.35, true, 1);
      jet(s, b, ax, 1000 + Math.sin(t * 1.1) * 18, 1.35, false, 1);
      c.restore();
      for (let i = 0; i < 9; i++) {
        const k = ((t * 0.9 + i * 0.11) % 1);
        const fx = bx + 50 + k * 120 + (i % 3) * 20;
        const fy = 720 + k * 340 + Math.sin(i) * 20;
        glowAt(c, fx, fy, 38 * (1 - k) + 6, '#ffd070', 0.9 * (1 - k));
        c.strokeStyle = `rgba(255,255,255,${0.4 * (1 - k)})`;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(fx, fy);
        c.lineTo(fx - 70 * k, fy - 90 * k);
        c.stroke();
      }
      const mk = clamp01(u * 1.4);
      missile(c, 460 + mk * 220, 960 - mk * 160, -0.5, 0.9, '#e4e8ef', t);
      break;
    }
    case 'HYPERSONIC_DROP': {
      clouds(s, 1300, 5, 0.2);
      jet(s, b, 250, 420, 0.7, false, 0.4);
      const k = ease(clamp01(u * 1.2));
      const gx = 420 + k * 380;
      const gy = 520 + k * 640;
      const ang = Math.atan2(640, 380);
      for (let i = 0; i < 14; i++) {
        const q = i / 14;
        glowAt(c, gx - Math.cos(ang) * q * 260, gy - Math.sin(ang) * q * 260, 70 * (1 - q) + 10, '#ff7a30', 0.5 * (1 - q));
      }
      c.save();
      c.translate(gx, gy);
      c.rotate(ang);
      c.scale(1.6, 1.6);
      poly(c, [[60, 0], [-20, -16], [-50, -34], [-46, 0], [-50, 34], [-20, 16]], r.armor, 3);
      c.fillStyle = r.primary;
      c.fillRect(-30, -3, 50, 6);
      c.restore();
      break;
    }
    case 'DRONE_HIVE_RELEASE': {
      c.save();
      c.translate(300, 560);
      c.scale(2.2, 2.2);
      poly(c, [[-130, 0], [-110, -22], [80, -24], [150, 4], [90, 20], [-120, 20]], b.armorHighlight, 2.5);
      // Tail fin painted directly with faction flag livery (no mid-air floating flag)
      const tailFin = new Path2D();
      tailFin.moveTo(-120, -2);
      tailFin.lineTo(-108, -64);
      tailFin.lineTo(-90, -64);
      tailFin.lineTo(-94, -2);
      tailFin.closePath();
      fillPathWithFlag(c, b, tailFin, -120, -64, 30, 62, 'blue');
      poly(c, [[20, 16], [-60, 60], [-70, 16]], b.armor, 2.5);
      c.restore();
      for (let i = 0; i < 28; i++) {
        const row = i % 7;
        const col = Math.floor(i / 7);
        const spread = ease(clamp01(u * 1.3));
        const hx = 560 + spread * (col * 90) + Math.sin(t * 3 + i) * 5;
        const hy = 640 + spread * (row * 110 - 80) + Math.cos(t * 2.4 + i) * 5;
        c.save();
        c.translate(hx, hy);
        c.strokeStyle = INK;
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(-16, -16);
        c.lineTo(16, 16);
        c.moveTo(16, -16);
        c.lineTo(-16, 16);
        c.stroke();
        c.strokeStyle = b.highlight;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = b.primary;
        c.beginPath();
        c.arc(0, 0, 7, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      break;
    }
    case 'SEAD_RADAR_LOCK': {
      mountains(s, 1500, shadeHex(r.shadow, -0.5), 260, 1.3);
      // radar dish
      const dx = 780;
      const dy = 1330;
      rrect(c, dx - 50, dy, 100, 50, 6, '#3a4250', 3);
      c.save();
      c.translate(dx, dy - 8);
      c.rotate(-0.7 + Math.sin(t * 2.2) * 0.4);
      c.beginPath();
      c.ellipse(0, -50, 22, 90, 0, 0, Math.PI * 2);
      fs(c, r.armorHighlight, 3);
      c.restore();
      drawMountedFlag(c, r, dx + 70, dy + 50, 44, t, { mount: 'pole', staffHeight: 140, side: 'red' });
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.7 + i / 4) % 1;
        ring(c, dx, dy - 60, 40 + k * 340, r.tracer, 0.7 * (1 - k), 3);
      }
      const jx = 320 + u * 80;
      const jy = 520;
      jet(s, b, jx, jy, 1.2, false, 0.8);
      const m = clamp01((u - 0.3) * 1.5);
      missile(c, jx + 90 + m * (dx - jx - 160), jy + 20 + m * (dy - 80 - jy), 0.55, 0.8, '#f0b34a', t);
      brackets(c, dx, dy - 60, 70 + (1 - m) * 40, '#ff4d4d', 4);
      break;
    }
    default: {
      // ASAT_ORBIT_ALIGN — hull insignias on satellites (no floating flags in vacuum of space)
      glowAt(c, CX, 1700, 900, b.highlight, 0.35);
      c.beginPath();
      c.arc(CX, 2150, 1000, 0, Math.PI * 2);
      const eg = c.createRadialGradient(CX, 1500, 100, CX, 2150, 1000);
      eg.addColorStop(0, '#2b6fb0');
      eg.addColorStop(1, '#0a2347');
      c.fillStyle = eg;
      c.fill();
      c.strokeStyle = 'rgba(140,200,255,0.8)';
      c.lineWidth = 6;
      c.stroke();
      c.setLineDash([14, 14]);
      c.strokeStyle = 'rgba(255,255,255,0.35)';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(CX, 1000, 420, 220, 0, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      const a1 = -Math.PI * 0.9 + u * 1.2;
      satellite(s, r, CX + Math.cos(Math.PI * 1.15) * 420, 1000 + Math.sin(Math.PI * 1.15) * 220, 1.0, 0.2);
      satellite(s, b, CX + Math.cos(a1) * 420, 1000 + Math.sin(a1) * 220, 1.0, -0.2);
      brackets(c, CX + Math.cos(Math.PI * 1.15) * 420, 1000 + Math.sin(Math.PI * 1.15) * 220, 90, '#ff5050');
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
      const wy = 980;
      sea(s, wy, '#0e5a86', '#031625', 6);
      const rise = ease(clamp01(u * 1.5));
      const top = wy + 90 - rise * 260;
      // hull below
      c.beginPath();
      c.ellipse(CX, wy + 230, 330, 70, 0, 0, Math.PI * 2);
      c.fillStyle = withAlpha(shadeHex(b.armor, -0.3), 0.85);
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.stroke();
      rrect(c, CX - 40, wy + 120, 90, 110, 12, withAlpha(b.armor, 0.9), 3);
      // scope
      c.strokeStyle = INK;
      c.lineWidth = 16;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(CX, wy + 130);
      c.lineTo(CX, top);
      c.lineTo(CX + 36, top);
      c.stroke();
      c.strokeStyle = b.armorHighlight;
      c.lineWidth = 8;
      c.stroke();
      ring(c, CX, wy + 6, 30 + Math.sin(t * 3) * 6, '#ffffff', 0.6, 3);
      ring(c, CX, wy + 6, 70 + Math.sin(t * 3) * 10, '#ffffff', 0.3, 2);
      // far enemy ship through the scope
      ship(s, r, 800, wy - 22, 0.5, true);
      brackets(c, 800, wy - 40, 70, r.tracer, 3);
      break;
    }
    case 'SONAR_PING_CONTACT': {
      backdrop(s, 0.5);
      c.fillStyle = 'rgba(0,30,60,0.35)';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      const sx = 260;
      const sy = 900;
      sub(s, b, sx, sy, 1.2, false);
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.5 + i / 4) % 1;
        c.strokeStyle = withAlpha(b.tracer, 0.8 * (1 - k));
        c.lineWidth = 4;
        c.beginPath();
        c.arc(sx + 80, sy, 40 + k * 640, -0.7, 0.7);
        c.stroke();
      }
      const contact = clamp01((u - 0.2) * 3);
      sub(s, r, 800, 1010, 0.9, true, 0.35 + 0.65 * contact);
      if (contact > 0) brackets(c, 800, 1010, 120 - contact * 20, r.tracer, 4);
      break;
    }
    case 'TORPEDO_FLOOD_FIRE': {
      backdrop(s, 0.5);
      c.fillStyle = '#10161f';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      rrect(c, 100, 700, 880, 300, 30, '#1c2431', 5);
      // Static stenciled bulkhead insignia inside torpedo room (no waving flag underwater inside compartment)
      const plaque = new Path2D();
      plaque.roundRect(130, 636, 120, 56, 6);
      fillPathWithFlag(c, b, plaque, 130, 636, 120, 56, 'blue');
      const fill = clamp01(u * 2.2);
      c.save();
      c.beginPath();
      c.roundRect(130, 730, 820, 240, 20);
      c.clip();
      c.fillStyle = withAlpha('#2ea3e0', 0.85);
      c.fillRect(130, 970 - fill * 240, 820, fill * 240);
      c.restore();
      rrect(c, 120, 800, 90, 100, 6, '#3a4452', 3);
      const tx = 200 + Math.max(0, u - 0.5) * 2 * 760;
      c.save();
      c.translate(tx, 850);
      rrect(c, 0, -26, 230, 52, 22, b.armorHighlight, 3.5);
      c.fillStyle = b.primary;
      c.fillRect(90, -26, 18, 52);
      poly(c, [[230, -16], [262, 0], [230, 16]], '#e4e8ef', 3);
      c.restore();
      rrect(c, 900, 760, 60, 180, 8, shadeHex(r.armor, -0.2), 4);
      break;
    }
    case 'COASTAL_BATTERY_HATCH': {
      backdrop(s, 0.55);
      sea(s, 1180, '#1f6f96', '#06263b', 5);
      ship(s, r, 800, 1150, 0.45, true);
      mountains(s, 1260, '#4a4f58', 360, 2.2);
      const open = ease(clamp01(u * 1.8));
      c.fillStyle = '#1a1f27';
      c.fillRect(260, 840, 480, 200);
      c.strokeStyle = INK;
      c.lineWidth = 4;
      c.strokeRect(260, 840, 480, 200);
      rrect(c, 250, 800 - open * 90, 500, 60, 8, '#5a626f', 4);
      c.save();
      c.translate(500, 960);
      c.rotate(-0.28 * open);
      rrect(c, -20, -30, 130, 60, 10, b.armor, 3.5);
      rrect(c, 100, -12, 360 * open, 24, 6, b.armorHighlight, 3);
      c.restore();
      drawMountedFlag(c, b, 830, 900, 70, t, { mount: 'pole', staffHeight: 200 });
      break;
    }
    case 'CIWS_SPIN_UP': {
      backdrop(s, 0.6);
      sea(s, 1260, '#2a678a', '#0a2336', 5);
      poly(c, [[60, 1220], [1020, 1220], [1020, 1290], [60, 1290]], b.armor, 4);
      const ex = CX;
      rrect(c, ex - 90, 1000, 180, 220, 14, b.armorHighlight, 4);
      c.beginPath();
      c.arc(ex, 1000, 100, Math.PI, 0);
      fs(c, '#e6e9ef', 4);
      const spin = t * (4 + u * 30);
      c.save();
      c.translate(ex + 20, 960);
      c.rotate(-0.3);
      for (let i = 0; i < 6; i++) {
        const a = spin + (i * Math.PI) / 3;
        c.fillStyle = '#20252e';
        c.fillRect(0, Math.sin(a) * 22 - 4, 150, 8);
      }
      c.restore();
      drawMastFlag(c, b, 160, 1220, 1.3, t);
      const mk = clamp01(u * 1.2);
      missile(c, 940 - mk * 200, 420 + mk * 330, 2.6, 0.9, r.primary, t);
      if (u > 0.4) {
        c.strokeStyle = withAlpha('#ffe08a', 0.9);
        c.lineWidth = 3;
        c.setLineDash([22, 16]);
        c.lineDashOffset = -t * 300;
        c.beginPath();
        c.moveTo(ex + 160, 930);
        c.lineTo(940 - mk * 200, 420 + mk * 330);
        c.stroke();
        c.setLineDash([]);
      }
      break;
    }
    case 'MINEFIELD_DRIFT': {
      backdrop(s, 0.5);
      sea(s, 800, '#1b6a8e', '#041a2b', 9);
      for (let i = 0; i < 7; i++) {
        const mx = 150 + i * 130 + Math.sin(t * 0.8 + i) * 18;
        const my = 900 + ((i * 97) % 380) + Math.sin(t * 1.6 + i) * 10;
        c.strokeStyle = 'rgba(40,50,60,0.8)';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(mx, my);
        c.lineTo(mx + 10, my + 260);
        c.stroke();
        c.beginPath();
        c.arc(mx, my, 34, 0, Math.PI * 2);
        fs(c, shadeHex(r.armor, -0.2), 3.5);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          c.beginPath();
          c.moveTo(mx + Math.cos(a) * 34, my + Math.sin(a) * 34);
          c.lineTo(mx + Math.cos(a) * 48, my + Math.sin(a) * 48);
          c.strokeStyle = INK;
          c.lineWidth = 6;
          c.stroke();
        }
        c.fillStyle = r.tracer;
        c.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i));
        c.beginPath();
        c.arc(mx, my - 36, 5, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
      }
      ship(s, b, 300 + u * 300, 790, 0.55, false);
      break;
    }
    case 'TANKER_BLOCKADE_HALT': {
      backdrop(s, 0.55);
      sea(s, 1080, '#2a7da3', '#08273a', 7);
      c.save();
      c.translate(780, 1060);
      c.scale(-1, 1);
      poly(c, [[-250, -30], [240, -30], [290, -4], [230, 34], [-240, 34]], shadeHex(r.armor, -0.15), 4);
      c.fillStyle = r.primary;
      c.fillRect(-240, -6, 480, 10);
      for (let i = -190; i < 170; i += 70) rrect(c, i, -52, 52, 24, 6, '#aab2bf', 2.5);
      rrect(c, -230, -96, 70, 66, 6, r.armorHighlight, 3);
      c.restore();
      drawMastFlag(c, r, 780 + 170, 1030, 0.9, t);
      ship(s, b, 270 + Math.max(0, 1 - u * 2) * 120, 1130, 0.75, false);
      const halt = clamp01(u * 2);
      c.strokeStyle = withAlpha('#ffd24a', 0.4 + 0.5 * halt);
      c.lineWidth = 5;
      c.setLineDash([24, 14]);
      c.lineDashOffset = -t * 60;
      c.beginPath();
      c.moveTo(CX, 780);
      c.lineTo(CX, 1380);
      c.stroke();
      c.setLineDash([]);
      break;
    }
    default: {
      // AMPHIBIOUS_APPROACH
      backdrop(s, 0.5);
      sea(s, 1000, '#2c86ad', '#0a3550', 8);
      c.beginPath();
      c.moveTo(560, 1000);
      c.lineTo(SCENE_W, 960);
      c.lineTo(SCENE_W, 1280);
      c.lineTo(480, 1280);
      c.closePath();
      fs(c, '#c9b184', 3);
      const lx = 120 + ease(u) * 360;
      c.save();
      c.translate(lx, 1110);
      poly(c, [[-170, -26], [140, -26], [190, 0], [150, 44], [-170, 44]], b.armor, 4);
      c.fillStyle = b.primary;
      c.fillRect(-160, -4, 300, 8);
      poly(c, [[140, -26], [200, 14], [150, 14]], '#3a424e', 3);
      c.restore();
      for (let i = 0; i < 5; i++) soldier(s, b, lx - 120 + i * 44, 1086, 0.62, i, i === 2 ? 'flag' : 'rifle');
      drawMountedFlag(c, r, 920, 1000, 60, t, { mount: 'pole', staffHeight: 210, flip: true });
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.6 + i * 0.33) % 1;
        c.fillStyle = `rgba(255,255,255,${0.6 * (1 - k)})`;
        c.beginPath();
        c.arc(lx - 190 - k * 80, 1150 + i * 12, 14 + k * 20, 0, Math.PI * 2);
        c.fill();
      }
      break;
    }
  }
}

function sub(s: S, th: FactionTheme, x: number, y: number, k: number, flip: boolean, alpha = 1) {
  const { c } = s;
  c.save();
  c.globalAlpha = alpha;
  c.translate(x, y);
  c.scale(flip ? -k : k, k);
  c.beginPath();
  c.ellipse(0, 0, 210, 40, 0, 0, Math.PI * 2);
  fs(c, th.armor, 3.5);
  rrect(c, -30, -64, 80, 48, 10, th.armorHighlight, 3.5);
  c.fillStyle = th.primary;
  c.fillRect(-150, -6, 280, 10);
  poly(c, [[-190, 0], [-230, -34], [-214, -34], [-170, -6]], th.armor, 3);
  poly(c, [[-190, 0], [-230, 34], [-214, 34], [-170, 6]], th.armor, 3);
  c.restore();
}

// ───────────────────────── 3. ARMOR / MOUNTAIN ─────────────────────────

function armor(s: S) {
  const { c, t, u, b, r, p } = s;
  switch (p.variant) {
    case 'AUTOLOADER_CHAMBER': {
      backdrop(s, 0.6);
      c.fillStyle = '#12161d';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      c.beginPath();
      c.ellipse(CX, 920, 440, 330, 0, 0, Math.PI * 2);
      fs(c, shadeHex(b.armor, -0.2), 6);
      c.beginPath();
      c.ellipse(CX, 920, 380, 280, 0, 0, Math.PI * 2);
      fs(c, '#1c222c', 4);
      glowAt(c, CX, 920, 340, '#ff9a3a', 0.25);
      // carousel
      for (let i = 0; i < 8; i++) {
        const a = t * 0.6 + (i * Math.PI) / 4;
        const sx = CX - 120 + Math.cos(a) * 140;
        const sy = 920 + Math.sin(a) * 140;
        rrect(c, sx - 14, sy - 50, 28, 100, 8, i === 0 ? r.primary : '#8b6a3a', 3);
        poly(c, [[sx - 14, sy - 50], [sx, sy - 76], [sx + 14, sy - 50]], '#d8a24a', 2);
      }
      const ram = ease(clamp01(u * 1.5));
      rrect(c, 520 + ram * 120, 890, 220, 60, 10, '#9aa3b2', 4);
      rrect(c, 400 + ram * 220, 905, 140, 30, 6, '#d8a24a', 3);
      rrect(c, 700, 880, 200, 80, 6, '#262c36', 4);
      drawMountedFlag(c, b, 800, 600, 62, t, { mount: 'turret', staffHeight: 130 });
      break;
    }
    case 'LASER_PAINT_TANK': {
      backdrop(s, 0.5);
      c.fillStyle = 'rgba(255,120,40,0.08)';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      mountains(s, 1360, '#1a0c1f', 220, 3);
      glowAt(c, 700, 1100, 360, '#ff7a30', 0.35);
      tank(s, r, 700, 1200, 1.7, true, 0.1, true);
      const dx = 220;
      const dy = 420;
      c.save();
      c.translate(dx, dy);
      rrect(c, -50, -20, 100, 40, 12, b.armorHighlight, 3);
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(-60, -22);
      c.lineTo(60, 22);
      c.moveTo(-60, 22);
      c.lineTo(60, -22);
      c.stroke();
      c.restore();
      const pulse = 0.6 + 0.4 * Math.sin(t * 16);
      c.strokeStyle = withAlpha('#ff3030', 0.8);
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(dx, dy + 20);
      c.lineTo(690, 1150);
      c.stroke();
      glowAt(c, 690, 1150, 40 + pulse * 20, '#ff3030', 0.95);
      brackets(c, 690, 1150, 90, '#ff4d4d', 4);
      break;
    }
    case 'MLRS_POD_ELEVATE': {
      backdrop(s, 0.6);
      mountains(s, 1450, '#38414a', 260, 0.7);
      c.fillStyle = shadeHex(LIGHTS[p.light].ground, 0.1);
      c.fillRect(0, 1380, SCENE_W, 400);
      c.save();
      c.translate(CX, 1330);
      c.scale(2, 2);
      rrect(c, -150, 0, 300, 28, 12, '#262b34', 3);
      for (let i = -110; i <= 110; i += 44) {
        c.beginPath();
        c.arc(i, 30, 15, 0, Math.PI * 2);
        fs(c, '#363d49', 3);
      }
      rrect(c, -150, -30, 300, 32, 8, b.armor, 3);
      rrect(c, 70, -76, 74, 46, 8, b.armorHighlight, 3);
      c.fillStyle = b.visor;
      c.fillRect(112, -66, 26, 14);
      c.save();
      c.translate(-60, -30);
      c.rotate(-ease(clamp01(u * 1.4)) * 0.95);
      rrect(c, -10, -40, 170, 52, 8, b.armor, 3.5);
      // 3x2 launch-tube array across the pod face
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 2; j++) {
          const tx = 148 - i * 16;
          const ty = -26 + j * 24;
          c.fillStyle = '#0f172a';
          c.beginPath();
          c.arc(tx, ty, 6.5, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = b.armorHighlight;
          c.lineWidth = 1.6;
          c.stroke();
        }
      }
      c.restore();
      c.restore();
      drawMountedFlag(c, b, CX + 280, 1290, 38, t, { mount: 'turret', staffHeight: 170, side: 'blue' });
      break;
    }
    case 'FROZEN_RIDGE_AMBUSH': {
      backdrop(s, 0.6);
      mountains(s, 1100, '#7c8da4', 480, 4.2, true);
      mountains(s, 1300, '#a9b8cb', 320, 1.1, true);
      c.fillStyle = '#e8eff7';
      c.fillRect(0, 1300, SCENE_W, 500);
      for (let i = 0; i < 4; i++) tank(s, r, 160 + i * 100, 1360 - i * 6, 0.45, false, 0, i === 0);
      for (let i = 0; i < 4; i++) soldier(s, b, 640 + i * 60, 1250 + (i % 2) * 14, 0.78, i, i === 1 ? 'flag' : 'rifle', true);
      for (let i = 0; i < 90; i++) {
        c.fillStyle = 'rgba(255,255,255,0.8)';
        c.fillRect((i * 73 + t * 40) % SCENE_W, (i * 131 + t * 110) % 1500, 3, 3);
      }
      break;
    }
    case 'SAM_DISH_LOCK': {
      backdrop(s, 0.6);
      mountains(s, 1420, '#3b4550', 340, 2.7, true);
      c.save();
      c.translate(CX, 1300);
      c.scale(1.9, 1.9);
      rrect(c, -150, 0, 300, 30, 12, '#262b34', 3);
      rrect(c, -130, -34, 260, 36, 8, r.armor, 3);
      c.save();
      c.translate(-20, -34);
      c.rotate(-ease(clamp01(u * 1.3)) * 1.05);
      for (let i = 0; i < 2; i++) {
        rrect(c, 0, -22 + i * 24, 170, 18, 6, '#d6dbe3', 3);
        poly(c, [[170, -22 + i * 24], [196, -13 + i * 24], [170, -4 + i * 24]], r.primary, 2.5);
      }
      c.restore();
      rrect(c, 70, -76, 60, 42, 8, r.armorHighlight, 3);
      c.restore();
      c.save();
      c.translate(280, 1180);
      c.rotate(Math.sin(t * 2.4) * 0.5 + u * 1.2);
      c.beginPath();
      c.ellipse(0, -60, 20, 80, 0, 0, Math.PI * 2);
      fs(c, r.armorHighlight, 3);
      c.restore();
      rrect(c, 268, 1180, 24, 80, 4, '#3a4250', 3);
      drawMountedFlag(c, r, 840, 1260, 44, t, { mount: 'pole', staffHeight: 170, flip: true, side: 'red' });
      brackets(c, 740, 560, 90 + (1 - u) * 60, '#ff4d4d');
      jet(s, b, 740, 560, 0.7, true, 0.6);
      break;
    }
    case 'BRIDGE_CHARGE_ARM': {
      backdrop(s, 0.6);
      sea(s, 1300, '#2d6b80', '#082433', 5);
      c.fillStyle = '#7b828c';
      for (const x of [260, 540, 820]) {
        c.fillRect(x - 28, 1100, 56, 260);
        c.strokeStyle = INK;
        c.lineWidth = 3;
        c.strokeRect(x - 28, 1100, 56, 260);
      }
      rrect(c, 60, 1060, 960, 50, 6, '#a0a7b3', 4);
      c.strokeStyle = INK;
      c.lineWidth = 3;
      for (let x = 100; x < 1000; x += 60) {
        c.beginPath();
        c.moveTo(x, 1060);
        c.lineTo(x + 30, 1010);
        c.lineTo(x + 60, 1060);
        c.stroke();
      }
      const armed = clamp01(u * 3);
      [260, 540, 820].forEach((x, i) => {
        rrect(c, x - 18, 1190, 36, 50, 5, '#8a2a2a', 3);
        const on = armed > i / 3 && Math.sin(t * 8 + i) > 0;
        c.fillStyle = on ? '#ff4040' : '#401010';
        c.beginPath();
        c.arc(x, 1180, 7, 0, Math.PI * 2);
        c.fill();
        if (on) glowAt(c, x, 1180, 60, '#ff4040', 0.6);
      });
      tank(s, r, 880, 1032, 0.45, true, 0, true);
      tank(s, b, 190, 1032, 0.45, false, 0.05, true);
      break;
    }
    case 'BUNKER_BUSTER_DROP': {
      backdrop(s, 0.4);
      c.fillStyle = '#6b5a45';
      c.fillRect(0, 700, SCENE_W, 1000);
      for (let i = 0; i < 4; i++) {
        c.fillStyle = ['#7a6650', '#5a4a39', '#4d4034', '#3a3128'][i];
        c.fillRect(0, 700 + i * 150, SCENE_W, 150);
      }
      c.fillStyle = '#2b3038';
      c.fillRect(CX - 220, 1220, 440, 200);
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.strokeRect(CX - 220, 1220, 440, 200);
      // Flat static wall stencil plaque inside sealed bunker (no wind indoors)
      const plaque = new Path2D();
      plaque.roundRect(CX - 55, 1270, 110, 68, 4);
      fillPathWithFlag(c, r, plaque, CX - 55, 1270, 110, 68, 'red');
      const by = 180 + ease(clamp01(u * 1.15)) * 1040;
      c.strokeStyle = 'rgba(255,200,120,0.35)';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(CX, 160);
      c.lineTo(CX, by - 30);
      c.stroke();
      c.save();
      c.translate(CX, by);
      c.rotate(Math.PI / 2);
      rrect(c, -80, -22, 160, 44, 18, '#6c7684', 4);
      poly(c, [[80, -22], [130, 0], [80, 22]], '#4a5260', 3);
      c.fillStyle = b.primary;
      c.fillRect(-30, -22, 20, 44);
      c.restore();
      drawMountedFlag(c, r, 800, 700, 50, t, { mount: 'pole', staffHeight: 190, side: 'red' });
      if (by > 1180) glowAt(c, CX, 1300, 260, '#ffa040', clamp01((by - 1180) / 40));
      break;
    }
    default: {
      // CONVOY_BLACKOUT_HALT
      backdrop(s, 0.6);
      mountains(s, 1250, '#10151f', 380, 5.5);
      c.fillStyle = '#0a0e15';
      c.fillRect(0, 1250, SCENE_W, 500);
      c.fillStyle = '#1a1f2a';
      c.fillRect(0, 1360, SCENE_W, 120);
      for (let i = 0; i < 4; i++) {
        const x = 130 + i * 250;
        const lightsOn = u < 0.2 + i * 0.2;
        c.save();
        c.translate(x, 1380);
        rrect(c, -90, -60, 180, 70, 8, b.armor, 3.5);
        rrect(c, 40, -100, 70, 50, 8, b.armorHighlight, 3);
        c.fillStyle = '#12161d';
        c.beginPath();
        c.arc(-50, 14, 22, 0, Math.PI * 2);
        c.arc(60, 14, 22, 0, Math.PI * 2);
        c.fill();
        c.restore();
        if (lightsOn) {
          const g = c.createLinearGradient(x + 110, 1340, x + 330, 1340);
          g.addColorStop(0, 'rgba(255,240,180,0.7)');
          g.addColorStop(1, 'rgba(255,240,180,0)');
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(x + 110, 1330);
          c.lineTo(x + 330, 1290);
          c.lineTo(x + 330, 1400);
          c.lineTo(x + 110, 1350);
          c.fill();
        }
        drawMountedFlag(c, b, x - 70, 1320, 36, t, { mount: 'turret', staffHeight: 110 });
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
      backdrop(s, 0.8);
      skyline(s, 1850, 0.5, '#0b1220');
      clouds(s, 1000, 5, 0.08);
      const fall = Math.sin(t * 2) * 8;
      c.save();
      c.translate(CX + fall, 760 + u * 100);
      c.rotate(0.15);
      c.lineCap = 'round';
      c.strokeStyle = INK;
      c.lineWidth = 22;
      for (const [x1, y1] of [[-60, -70], [60, -70], [-40, 90], [40, 90]]) {
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(x1, y1);
        c.stroke();
      }
      c.strokeStyle = b.armor;
      c.lineWidth = 14;
      for (const [x1, y1] of [[-60, -70], [60, -70], [-40, 90], [40, 90]]) {
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(x1, y1);
        c.stroke();
      }
      rrect(c, -34, -56, 68, 110, 22, b.armorHighlight, 4);
      c.beginPath();
      c.arc(0, -78, 24, 0, Math.PI * 2);
      fs(c, b.armor, 3.5);
      c.fillStyle = b.visor;
      c.fillRect(-16, -84, 32, 10);
      rrect(c, -30, -30, 60, 20, 6, b.primary, 2);
      c.restore();
      const blink = Math.sin(t * 9) > 0.4;
      if (blink) glowAt(c, CX + fall - 10, 700 + u * 100, 70, '#ff3030', 0.9);
      for (let i = 0; i < 18; i++) {
        c.strokeStyle = 'rgba(255,255,255,0.15)';
        c.lineWidth = 2;
        const x = (i * 61) % SCENE_W;
        const y = ((i * 157 + t * 900) % 1500);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x, y + 90);
        c.stroke();
      }
      break;
    }
    case 'SNIPER_WINDAGE_DIAL': {
      backdrop(s, 0.55);
      c.save();
      c.beginPath();
      c.arc(CX, 820, 400, 0, Math.PI * 2);
      c.clip();
      const g = c.createLinearGradient(0, 420, 0, 1220);
      g.addColorStop(0, '#9ec4dc');
      g.addColorStop(0.55, '#e6d6b0');
      g.addColorStop(0.56, '#6f7a4a');
      g.addColorStop(1, '#3d4a2c');
      c.fillStyle = g;
      c.fillRect(0, 400, SCENE_W, 900);
      drawMountedFlag(c, r, 700, 1080, 90, t, { mount: 'pole', staffHeight: 260, wind: 1.4 + Math.sin(u * 3) * 0.4 });
      c.restore();
      c.beginPath();
      c.arc(CX, 820, 400, 0, Math.PI * 2);
      c.strokeStyle = INK;
      c.lineWidth = 26;
      c.stroke();
      c.strokeStyle = '#0a0a0a';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(CX - 400, 820);
      c.lineTo(CX + 400, 820);
      c.moveTo(CX, 420);
      c.lineTo(CX, 1220);
      c.stroke();
      for (let i = -4; i <= 4; i++) {
        c.beginPath();
        c.moveTo(CX + i * 40, 810);
        c.lineTo(CX + i * 40, 830);
        c.stroke();
      }
      // windage dial
      c.save();
      c.translate(CX, 1380);
      c.beginPath();
      c.arc(0, 0, 100, 0, Math.PI * 2);
      fs(c, '#1d232d', 5);
      c.strokeStyle = '#d9dee8';
      c.lineWidth = 2;
      for (let i = 0; i < 24; i++) {
        c.beginPath();
        c.moveTo(Math.cos((i / 24) * 6.283) * 80, Math.sin((i / 24) * 6.283) * 80);
        c.lineTo(Math.cos((i / 24) * 6.283) * 94, Math.sin((i / 24) * 6.283) * 94);
        c.stroke();
      }
      c.rotate(-1.2 + u * 1.6);
      c.strokeStyle = b.primary;
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -78);
      c.stroke();
      c.restore();
      break;
    }
    case 'BREACH_COUNTDOWN': {
      backdrop(s, 0.5);
      c.fillStyle = '#2a2f3a';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      c.fillStyle = '#3b424f';
      c.fillRect(0, 1400, SCENE_W, 400);
      rrect(c, CX - 160, 560, 320, 840, 6, '#5a4a39', 5);
      rrect(c, CX - 30, 920, 60, 120, 4, '#8a2a2a', 3);
      const digit = Math.max(1, 3 - Math.floor(u * 3));
      c.fillStyle = Math.sin(t * 8) > 0 ? '#ff4040' : '#802020';
      c.font = '700 120px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillText(String(digit), CX, 520);
      c.textAlign = 'left';
      for (let i = 0; i < 3; i++) soldier(s, b, 180 + i * 56, 1400, 1.05, i * 1.3, 'rifle');
      soldier(s, b, 160, 1400, 1.05, 0, 'none');
      for (let i = 0; i < 3; i++) soldier(s, b, 900 - i * 56, 1400, 1.05, i, 'rifle', true);
      drawMountedFlag(c, r, 940, 560, 56, t, { mount: 'pole', staffHeight: 180, flip: true });
      break;
    }
    case 'TUNNEL_THERMAL_SWEEP': {
      backdrop(s, 0.5);
      c.fillStyle = '#12051f';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      for (let i = 0; i < 8; i++) {
        const k = i / 8;
        const w = 120 + (1 - k) * 760;
        const h = 160 + (1 - k) * 980;
        c.strokeStyle = `rgba(255,${90 + k * 100},${40},${0.15 + k * 0.4})`;
        c.lineWidth = 6;
        c.strokeRect(CX - w / 2, CY - h / 2, w, h);
      }
      glowAt(c, CX, CY, 360, '#ff7a30', 0.4);
      for (let i = 0; i < 3; i++) {
        const sx = 380 + i * 140 + Math.sin(t + i) * 10;
        const sy = 900 + i * 12;
        c.save();
        c.translate(sx, sy);
        c.scale(1 - i * 0.12, 1 - i * 0.12);
        glowAt(c, 0, -40, 140, '#fff3a0', 0.5);
        rrect(c, -22, -90, 44, 100, 18, '#ffe9a0', 2);
        c.beginPath();
        c.arc(0, -110, 20, 0, Math.PI * 2);
        c.fillStyle = '#fff6c8';
        c.fill();
        c.restore();
      }
      const sweepA = Math.sin(t * 1.8) * 0.4;
      c.save();
      c.translate(CX, 1500);
      c.rotate(sweepA);
      const gg = c.createLinearGradient(0, 0, 0, -700);
      gg.addColorStop(0, withAlpha(b.tracer, 0.5));
      gg.addColorStop(1, withAlpha(b.tracer, 0));
      c.fillStyle = gg;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-170, -700);
      c.lineTo(170, -700);
      c.fill();
      c.restore();
      soldier(s, b, CX, 1560, 1.3, 0, 'rifle');
      break;
    }
    case 'EW_SIGNAL_BLACKOUT': {
      backdrop(s, 0.6);
      skyline(s, 1500, 0.35, '#10192a');
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(CX, 1500);
      c.lineTo(CX - 60, 700);
      c.moveTo(CX, 1500);
      c.lineTo(CX + 60, 700);
      c.moveTo(CX - 30, 1100);
      c.lineTo(CX + 30, 1100);
      c.moveTo(CX - 44, 900);
      c.lineTo(CX + 44, 900);
      c.stroke();
      glowAt(c, CX, 690, 60, '#ff3030', 0.8);
      drawMountedFlag(c, b, CX, 700, 60, t, { mount: 'mast', staffHeight: 100 });
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.8 + i / 5) % 1;
        ring(c, 880, 1180, 30 + k * 420, r.tracer, 0.8 * (1 - k), 5);
      }
      rrect(c, 840, 1140, 80, 60, 8, shadeHex(r.armor, -0.2), 3.5);
      drawMountedFlag(c, r, 880, 1140, 40, t, { mount: 'turret', staffHeight: 120, flip: true });
      const bars = Math.max(0, 4 - Math.floor(u * 5));
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i < bars ? b.highlight : 'rgba(255,255,255,0.12)';
        c.fillRect(160 + i * 26, 500 - i * 22, 16, 22 + i * 22);
      }
      for (let i = 0; i < 6; i++) {
        c.fillStyle = `rgba(255,255,255,${0.04 + u * 0.12})`;
        c.fillRect(0, (i * 297 + t * 300) % SCENE_H, SCENE_W, 6);
      }
      break;
    }
    case 'MANPADS_SHOULDER_LOCK': {
      backdrop(s, 0.65);
      mountains(s, 1480, '#334046', 240, 6);
      soldier(s, b, 330, 1450, 2.2, 0, 'none');
      c.save();
      c.translate(360, 1250);
      c.rotate(-0.55);
      rrect(c, -40, -16, 340, 32, 10, shadeHex(b.armor, -0.3), 4);
      rrect(c, 250, -24, 54, 48, 8, '#20252e', 3);
      c.restore();
      drawMountedFlag(c, b, 270, 1250, 48, t, { mount: 'pole', staffHeight: 220 });
      const jx = 800 - u * 60;
      jet(s, r, jx, 560, 0.8, true, 0.6);
      const lock = clamp01(u * 1.8);
      brackets(c, jx, 560, 130 - lock * 60, lock > 0.95 ? '#ff4040' : '#ffd24a', 4);
      c.strokeStyle = withAlpha('#ffd24a', 0.45);
      c.setLineDash([16, 12]);
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(560, 1110);
      c.lineTo(jx, 560);
      c.stroke();
      c.setLineDash([]);
      break;
    }
    case 'BLACKHAWK_FAST_ROPE': {
      backdrop(s, 0.6);
      skyline(s, 1500, 0.4, '#1a2234');
      rrect(c, 140, 1260, 800, 240, 4, '#323a49', 4);
      drawMountedFlag(c, r, 820, 1260, 54, t, { mount: 'pole', staffHeight: 190, flip: true });
      const hx = CX - 80;
      const hy = 560 + Math.sin(t * 2) * 8;
      c.save();
      c.translate(hx, hy);
      c.scale(2, 2);
      poly(c, [[-80, 0], [-30, -26], [50, -22], [66, 6], [20, 26], [-70, 18]], b.armor, 3);
      poly(c, [[-80, 0], [-170, -12], [-170, 2], [-76, 14]], b.armor, 3);
      poly(c, [[-170, -12], [-180, -40], [-166, -40], [-158, -10]], b.primary, 2);
      poly(c, [[20, -20], [54, -18], [62, 0], [20, 4]], '#cfe7ff', 2);
      c.restore();
      const rot = Math.sin(t * 60);
      c.fillStyle = 'rgba(255,255,255,0.3)';
      c.fillRect(hx - 190 + rot * 4, hy - 80, 380, 8);
      for (let i = 0; i < 2; i++) {
        const rx = hx - 20 + i * 70;
        c.strokeStyle = '#d8d0b4';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(rx, hy + 20);
        c.lineTo(rx, 1260);
        c.stroke();
        const sy = hy + 60 + ((u * 1.2 + i * 0.4) % 1) * (1200 - hy - 60);
        soldier(s, b, rx, sy + 80, 0.7, i, 'none');
      }
      break;
    }
    default: {
      // spec ops fallback = border/war room handled elsewhere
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
      c.fillStyle = '#071b2c';
      c.fillRect(0, 1250, SCENE_W, 700);
      mountains(s, 1500, '#0b2740', 160, 8);
      const cut = u > 0.55;
      c.strokeStyle = INK;
      c.lineWidth = 22;
      c.lineCap = 'round';
      const seg = (x1: number, x2: number) => {
        c.beginPath();
        c.moveTo(x1, 1180);
        c.quadraticCurveTo((x1 + x2) / 2, 1230, x2, 1180);
        c.stroke();
      };
      seg(-20, cut ? 500 : 1100);
      if (cut) seg(580, 1100);
      c.strokeStyle = '#8a95a6';
      c.lineWidth = 12;
      if (true) {
        c.beginPath();
        c.moveTo(-20, 1180);
        c.quadraticCurveTo(250, 1230, cut ? 500 : 1100, 1180);
        c.stroke();
        if (cut) {
          c.beginPath();
          c.moveTo(580, 1180);
          c.quadraticCurveTo(840, 1230, 1100, 1180);
          c.stroke();
        }
      }
      for (let i = 0; i < 6; i++) {
        const k = (t * 0.5 + i / 6) % 1;
        const x = -20 + k * (cut ? 520 : 1120);
        glowAt(c, x, 1190, 26, cut ? r.tracer : b.tracer, 0.9);
      }
      const rx = cut ? 540 : 420 + u * 200;
      c.save();
      c.translate(rx, 1040);
      rrect(c, -80, -40, 160, 80, 20, r.armor, 4);
      rrect(c, -36, 30, 72, 22, 4, '#cfd5df', 3);
      c.restore();
      c.strokeStyle = INK;
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(rx, 1000);
      c.lineTo(rx, 700);
      c.stroke();
      drawMountedFlag(c, r, rx, 760, 50, t, { mount: 'mast', staffHeight: 110 });
      if (cut) sparks(c, 540, 1190, t, 14, '#ffe08a');
      c.strokeStyle = '#d0392f';
      c.lineWidth = 4;
      if (cut) {
        c.beginPath();
        c.moveTo(510, 1150);
        c.lineTo(570, 1210);
        c.moveTo(570, 1150);
        c.lineTo(510, 1210);
        c.stroke();
      }
      break;
    }
    case 'TICKER_FLASH_CRASH': {
      backdrop(s, 0.5);
      c.fillStyle = '#0a1220';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      drawMountedFlag(c, b, 120, 760, 66, t, { mount: 'pole', staffHeight: 210, side: 'blue' });
      drawMountedFlag(c, r, 960, 760, 66, t, { mount: 'pole', staffHeight: 210, flip: true, side: 'red' });
      c.strokeStyle = 'rgba(255,255,255,0.08)';
      c.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.moveTo(230, 560 + i * 84);
        c.lineTo(850, 560 + i * 84);
        c.stroke();
      }
      const N = 22;
      const shown = Math.floor(N * clamp01(u * 1.2 + 0.15));
      let prev = 640;
      for (let i = 0; i < shown; i++) {
        const crash = i > 12;
        const ny = crash ? prev + 54 + (i % 3) * 18 : prev + Math.sin(i * 1.7) * 34 - 6;
        const x = 250 + i * 27;
        const up = ny < prev;
        c.fillStyle = up ? '#2ee59d' : '#ff4d5e';
        c.strokeStyle = c.fillStyle;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x, Math.min(prev, ny) - 14);
        c.lineTo(x, Math.max(prev, ny) + 14);
        c.stroke();
        c.fillRect(x - 8, Math.min(prev, ny), 16, Math.abs(ny - prev) + 4);
        prev = ny;
      }
      c.fillStyle = '#ff4d5e';
      c.font = '700 92px "Barlow Condensed", sans-serif';
      c.textAlign = 'center';
      c.fillText(u > 0.5 ? '▼ −' + Math.floor(u * 38) + '%' : '▲ +0.4%', CX, 1140);
      c.textAlign = 'left';
      rrect(c, 88, 1190, 904, 48, 6, '#141d2f', 3);
      c.save();
      c.beginPath();
      c.rect(92, 1192, 896, 44);
      c.clip();
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.font = '600 26px "JetBrains Mono", monospace';
      const ticker = 'OIL 91.4 ▼  LNG 22.8 ▼  CHIPS 4012 ▼  GOLD 2411 ▲  ';
      const tw = c.measureText(ticker).width;
      const off = (t * 140) % tw;
      c.fillText(ticker + ticker, 96 - off, 1223);
      c.restore();
      break;
    }
    case 'GPS_SPOOF_DRIFT': {
      backdrop(s, 0.5);
      c.fillStyle = '#0c2236';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      c.strokeStyle = 'rgba(120,190,255,0.16)';
      c.lineWidth = 2;
      for (let i = 0; i <= 10; i++) {
        c.beginPath();
        c.moveTo(100 + i * 88, 400);
        c.lineTo(100 + i * 88, 1320);
        c.moveTo(100, 400 + i * 92);
        c.lineTo(980, 400 + i * 92);
        c.stroke();
      }
      satellite(s, b, 820, 330, 0.55, 0.3);
      satellite(s, r, 240, 360, 0.55, -0.3);
      c.setLineDash([16, 12]);
      c.strokeStyle = '#8fd0ff';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(180, 1200);
      c.lineTo(900, 600);
      c.stroke();
      c.setLineDash([]);
      const d = clamp01(u * 1.2);
      const tx = 180 + d * 720;
      const ty = 1200 - d * 600;
      const sx = tx + d * 150;
      const sy = ty + d * 200;
      c.strokeStyle = withAlpha(r.primary, 0.9);
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(180, 1200);
      c.lineTo(sx, sy);
      c.stroke();
      ship(s, b, sx, sy, 0.4, false);
      ring(c, tx, ty, 26, '#ffffff', 0.5 + 0.3 * Math.sin(t * 5), 3);
      break;
    }
    case 'AIR_RAID_SIREN_SPIN': {
      backdrop(s, 0.65);
      skyline(s, 1520, 0.45, '#2a2036');
      c.strokeStyle = INK;
      c.lineWidth = 16;
      c.beginPath();
      c.moveTo(CX, 1520);
      c.lineTo(CX, 880);
      c.stroke();
      c.strokeStyle = '#8c94a3';
      c.lineWidth = 8;
      c.stroke();
      c.save();
      c.translate(CX, 840);
      const a = t * 3;
      c.rotate(Math.sin(a) * 0.6);
      rrect(c, -90, -36, 180, 72, 20, r.armorHighlight, 4);
      poly(c, [[90, -36], [170, -64], [170, 64], [90, 36]], r.armor, 4);
      c.restore();
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.9 + i / 5) % 1;
        c.strokeStyle = withAlpha('#ffd24a', 0.7 * (1 - k));
        c.lineWidth = 5;
        c.beginPath();
        c.arc(CX, 840, 130 + k * 360, -0.8, 0.8);
        c.stroke();
        c.beginPath();
        c.arc(CX, 840, 130 + k * 360, Math.PI - 0.8, Math.PI + 0.8);
        c.stroke();
      }
      drawMountedFlag(c, b, CX + 220, 1520, 64, t, { mount: 'pole', staffHeight: 230, side: 'blue' });
      glowAt(c, CX, 840, 260, '#ff4040', 0.18 + 0.1 * Math.sin(t * 6));
      break;
    }
    default:
      backdrop(s, 0.6);
  }
}

// ───────────────────────── 6. MARCHING COLUMNS ─────────────────────────

function marching(s: S) {
  const { c, t, u, b, r, p } = s;
  backdrop(s, 0.62);
  mountains(s, 1020, shadeHex(LIGHTS[p.light].ground, -0.2), 220, 2.4);
  clouds(s, 360, 4, 0.2);
  c.fillStyle = shadeHex(LIGHTS[p.light].ground, 0.05);
  c.fillRect(0, 1020, SCENE_W, 900);
  // road raised clear of bottom Shorts safe-zone chrome
  poly(c, [[0, 1110], [SCENE_W, 1085], [SCENE_W, 1275], [0, 1310]], '#3b3f48', 3);
  if (p.variant === 'INFANTRY_BATTALION_MARCH') {
    // far opposing column
    for (let i = 0; i < 6; i++) soldier(s, r, 980 - i * 70 - ((t * 20) % 70), 1045, 0.5, i, i === 0 ? 'flag' : 'rifle', true);
    const rows = [
      { y: 1120, k: 0.82 },
      { y: 1195, k: 0.94 },
      { y: 1265, k: 1.05 },
    ];
    rows.forEach((row, ri) => {
      for (let i = 0; i < 5; i++) {
        const x = 140 + i * 190 + ((t * 40 + ri * 30) % 40) - 20 + Math.sin(u * 6) * 4;
        soldier(s, b, x, row.y, row.k, i + ri * 2, ri === 1 && i === 2 ? 'flag' : 'rifle');
      }
    });
  } else {
    for (let i = 0; i < 4; i++) {
      const k = 0.52 + i * 0.2;
      const x = ((u * 500 + 100 + i * 220) % 1300) - 100;
      const y = 1090 + i * 65;
      for (let d = 0; d < 6; d++) {
        c.fillStyle = `rgba(160,140,110,${0.22 - d * 0.03})`;
        c.beginPath();
        c.arc(x - 160 * k - d * 36, y + 20 - d * 4, 26 * k + d * 7, 0, Math.PI * 2);
        c.fill();
      }
      tank(s, b, x, y, k * 1.25, false, Math.sin(t + i) * 0.05, true);
    }
    for (let i = 0; i < 3; i++) tank(s, r, 880 - i * 120, 1020, 0.32, true, 0, i === 0);
  }
  drawMountedFlag(c, b, 90, 1070, 60, t, { mount: 'pole', staffHeight: 240, side: 'blue' });
  drawMountedFlag(c, r, 990, 1070, 60, t, { mount: 'pole', staffHeight: 240, flip: true, side: 'red' });
}

// ───────────────────────── 7. BORDER / FLAG ─────────────────────────

function borderFlag(s: S) {
  const { c, t, u, b, r, p } = s;
  backdrop(s, 0.6);
  c.fillStyle = shadeHex(LIGHTS[p.light].ground, 0.1);
  c.fillRect(0, 1200, SCENE_W, 720);
  c.strokeStyle = '#e9edf3';
  c.lineWidth = 6;
  c.setLineDash([30, 22]);
  c.lineDashOffset = -t * 20;
  c.beginPath();
  c.moveTo(CX, 400);
  c.lineTo(CX, 1700);
  c.stroke();
  c.setLineDash([]);
  drawMountedFlag(c, b, 250, 1250, 90, t, { mount: 'pole', staffHeight: 360 });
  drawMountedFlag(c, r, 830, 1250, 90, t, { mount: 'pole', staffHeight: 360, flip: true });
  if (p.variant === 'SILO_HATCH_UNSEAL') {
    const open = ease(clamp01(u * 1.5));
    c.fillStyle = '#141922';
    c.beginPath();
    c.ellipse(CX, 1250, 150, 36, 0, 0, Math.PI * 2);
    c.fill();
    rrect(c, CX - 150 + open * 220, 1218, 160, 20, 4, '#6a7280', 3);
    c.save();
    c.beginPath();
    c.rect(CX - 120, 700, 240, 548);
    c.clip();
    const my = 1250 - open * 400;
    rrect(c, CX - 44, my - 60, 88, 360, 30, '#d4d9e2', 4);
    poly(c, [[CX - 44, my - 60], [CX, my - 190], [CX + 44, my - 60]], r.primary, 4);
    c.fillStyle = r.primary;
    c.fillRect(CX - 44, my + 70, 88, 16);
    c.restore();
    for (let i = 0; i < 8; i++) {
      const k = (t * 0.5 + i / 8) % 1;
      c.fillStyle = `rgba(255,255,255,${0.5 * (1 - k)})`;
      c.beginPath();
      c.arc(CX + Math.sin(i * 2) * 60, 1230 - k * 360 * open, 30 + k * 50, 0, Math.PI * 2);
      c.fill();
    }
  }
}

// ───────────────────────── 8. WAR ROOM / PALACE ─────────────────────────

function warRoom(s: S) {
  const { c, t, u, b, r } = s;
  c.fillStyle = '#10141c';
  c.fillRect(0, 0, SCENE_W, SCENE_H);
  // blast door closing
  const close = ease(clamp01(u * 1.4));
  c.fillStyle = '#1b212c';
  c.fillRect(90, 380, 900, 980);
  // map table
  poly(c, [[170, 1100], [910, 1100], [980, 1260], [100, 1260]], '#2b3a2f', 4);
  glowAt(c, CX, 1130, 420, '#6fd69a', 0.2);
  c.strokeStyle = 'rgba(160,255,200,0.4)';
  c.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    c.beginPath();
    c.moveTo(190 + i * 90, 1100);
    c.lineTo(140 + i * 100, 1260);
    c.stroke();
  }
  c.setLineDash([14, 10]);
  c.lineDashOffset = -t * 40;
  c.strokeStyle = b.primary;
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(300, 1220);
  c.lineTo(520, 1150);
  c.lineTo(680, 1130);
  c.stroke();
  c.setLineDash([]);
  drawMountedFlag(c, b, 250, 1000, 70, t, { mount: 'pole', staffHeight: 330 });
  drawMountedFlag(c, r, 830, 1000, 70, t, { mount: 'pole', staffHeight: 330, flip: true });
  // wall screens
  for (let i = 0; i < 3; i++) {
    rrect(c, 230 + i * 240, 480, 210, 130, 6, '#0e2a3a', 4);
    c.strokeStyle = withAlpha(i === 1 ? r.tracer : b.tracer, 0.7);
    c.lineWidth = 3;
    c.beginPath();
    for (let x = 0; x < 190; x += 10) c.lineTo(240 + i * 240 + x, 545 + Math.sin(x * 0.2 + t * 3 + i) * 30);
    c.stroke();
  }
  // closing doors
  const dw = 450 * close;
  c.fillStyle = '#4a525e';
  c.fillRect(90, 380, dw, 980);
  c.fillRect(990 - dw, 380, dw, 980);
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.strokeRect(90, 380, dw, 980);
  c.strokeRect(990 - dw, 380, dw, 980);
  c.fillStyle = '#ffd24a';
  for (let i = 0; i < 12; i++) {
    c.fillRect(90, 400 + i * 80, dw, 20);
    c.fillRect(990 - dw, 400 + i * 80, dw, 20);
  }
  c.globalAlpha = 0.5;
  c.fillStyle = '#10141c';
  for (let i = 0; i < 12; i++) {
    c.fillRect(90, 420 + i * 80, dw, 20);
    c.fillRect(990 - dw, 420 + i * 80, dw, 20);
  }
  c.globalAlpha = 1;
}

// ───────────────────────── 9. INDUSTRY / CIVILIAN ─────────────────────────

function industry(s: S) {
  const { c, t, u, b, r, p } = s;
  backdrop(s, 0.65);
  c.fillStyle = LIGHTS[p.light].ground;
  c.fillRect(0, 1380, SCENE_W, 540);
  switch (p.variant) {
    case 'CLEANROOM_POWER_TRIP': {
      c.fillStyle = '#dfe6ee';
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      const dark = clamp01(u * 1.6);
      for (let i = 0; i < 6; i++) {
        const lit = i / 6 > dark;
        c.fillStyle = lit ? '#fffbe0' : '#555c68';
        c.fillRect(120 + i * 150, 320, 110, 30);
      }
      for (let i = 0; i < 3; i++) {
        const wx = 250 + i * 290;
        rrect(c, wx - 90, 760, 180, 340, 10, '#aeb8c6', 4);
        c.beginPath();
        c.arc(wx, 900, 62, 0, Math.PI * 2);
        fs(c, '#2a3140', 4);
        c.strokeStyle = b.tracer;
        c.lineWidth = 2;
        for (let k = 1; k < 4; k++) {
          c.beginPath();
          c.arc(wx, 900, k * 15, 0, Math.PI * 2);
          c.stroke();
        }
      }
      drawMountedFlag(c, r, 940, 1350, 56, t, { mount: 'pole', staffHeight: 220, flip: true });
      c.fillStyle = `rgba(0,0,10,${dark * 0.75})`;
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      break;
    }
    case 'LNG_VALVE_SHUTOFF': {
      c.beginPath();
      c.arc(300, 940, 190, 0, Math.PI * 2);
      fs(c, '#cfd6e0', 5);
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.beginPath();
      c.arc(250, 890, 70, 0, Math.PI * 2);
      c.fill();
      rrect(c, 440, 1020, 560, 60, 12, '#8a93a1', 5);
      c.save();
      c.translate(720, 960);
      c.rotate(u * 5);
      c.strokeStyle = INK;
      c.lineWidth = 22;
      for (let i = 0; i < 3; i++) {
        c.rotate(Math.PI / 3);
        c.beginPath();
        c.moveTo(-100, 0);
        c.lineTo(100, 0);
        c.stroke();
      }
      c.strokeStyle = r.primary;
      c.lineWidth = 12;
      for (let i = 0; i < 3; i++) {
        c.rotate(Math.PI / 3);
        c.beginPath();
        c.moveTo(-100, 0);
        c.lineTo(100, 0);
        c.stroke();
      }
      c.restore();
      rrect(c, 700, 970, 40, 60, 4, '#3a4250', 3);
      c.beginPath();
      c.arc(520, 640, 70, 0, Math.PI * 2);
      fs(c, '#e6eaf0', 4);
      c.strokeStyle = r.primary;
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(520, 640);
      c.lineTo(520 + Math.cos(2.8 - u * 2.6) * 56, 640 + Math.sin(2.8 - u * 2.6) * 56);
      c.stroke();
      drawMountedFlag(c, r, 940, 1380, 70, t, { mount: 'pole', staffHeight: 280, flip: true });
      drawMountedFlag(c, b, 120, 1380, 70, t, { mount: 'pole', staffHeight: 280 });
      break;
    }
    default: {
      // GRID_ARC_FLASH
      for (const x of [220, 540, 860]) {
        c.strokeStyle = INK;
        c.lineWidth = 12;
        c.beginPath();
        c.moveTo(x - 90, 1480);
        c.lineTo(x, 640);
        c.lineTo(x + 90, 1480);
        c.moveTo(x - 140, 760);
        c.lineTo(x + 140, 760);
        c.moveTo(x - 110, 900);
        c.lineTo(x + 110, 900);
        c.stroke();
        c.strokeStyle = '#8c94a3';
        c.lineWidth = 6;
        c.stroke();
      }
      c.strokeStyle = '#1a1f28';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(80, 780);
      c.quadraticCurveTo(380, 860, 540, 760);
      c.quadraticCurveTo(700, 860, 1000, 780);
      c.stroke();
      const flash = u > 0.35 ? Math.max(0, 1 - Math.abs(u - 0.45) * 8) : 0;
      if (flash > 0) {
        glowAt(c, 540, 780, 460 * flash + 40, '#cfe6ff', 0.95 * flash);
        c.strokeStyle = `rgba(255,255,255,${flash})`;
        c.lineWidth = 6;
        for (let k = 0; k < 4; k++) {
          c.beginPath();
          c.moveTo(540, 770);
          for (let j = 1; j <= 6; j++) c.lineTo(540 + (k - 1.5) * 50 * (j / 3) + Math.sin(t * 90 + j + k) * 26, 770 + j * 18);
          c.stroke();
        }
      }
      skyline(s, 1520, u > 0.5 ? 0.0 : 0.5, '#161c2a');
      drawMountedFlag(c, b, 150, 1540, 64, t, { mount: 'pole', staffHeight: 240 });
      drawMountedFlag(c, r, 930, 1540, 64, t, { mount: 'pole', staffHeight: 240, flip: true });
      break;
    }
  }
}

// ───────────────────────── 10. AFTERMATH / MAP ─────────────────────────

function aftermath(s: S) {
  const { c, t, u, b, r } = s;
  backdrop(s, 0.62);
  c.fillStyle = '#2b2f35';
  c.fillRect(0, 1320, SCENE_W, 600);
  let x = 40;
  let i = 0;
  while (x < SCENE_W) {
    const w = 90 + ((i * 41) % 60);
    const h = 120 + ((i * 67) % 240);
    poly(c, [[x, 1320], [x, 1320 - h], [x + w * 0.5, 1320 - h + 40 + ((i * 13) % 40)], [x + w, 1320 - h * 0.6], [x + w, 1320]], '#434a55', 3);
    x += w + 14;
    i++;
  }
  for (let k = 0; k < 5; k++) {
    for (let d = 0; d < 6; d++) {
      c.fillStyle = `rgba(60,60,64,${0.35 - d * 0.05})`;
      c.beginPath();
      c.arc(160 + k * 190 + Math.sin(t * 0.6 + d + k) * 20, 1180 - d * 80 - ((t * 20) % 40), 40 + d * 16, 0, Math.PI * 2);
      c.fill();
    }
  }
  const claim = ease(clamp01(u * 1.3));
  drawMountedFlag(c, b, 300, 1360, 90, t, { mount: 'pole', staffHeight: 340 * claim + 80 });
  drawMountedFlag(c, r, 800, 1360, 90, t, { mount: 'pole', staffHeight: 260, flip: true, alpha: 1 - claim * 0.55 });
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
    drawBeatOneHook(s, t, opts.hookLabel ?? p.title);
  }
  caption(s);
  c.restore();
}

// ═════════════════════════ PASS 3 — scenes 43–83 ═════════════════════════

function ground(s: S, y: number, k = 0) {
  s.c.fillStyle = shadeHex(LIGHTS[s.p.light].ground, k);
  s.c.fillRect(0, y, SCENE_W, SCENE_H - y);
}

function roadBand(s: S, y: number, h: number) {
  const { c, t } = s;
  c.fillStyle = '#383c45';
  c.fillRect(0, y, SCENE_W, h);
  c.strokeStyle = 'rgba(255,255,255,0.4)';
  c.lineWidth = 4;
  c.setLineDash([36, 28]);
  c.lineDashOffset = -t * 60;
  c.beginPath();
  c.moveTo(0, y + h / 2);
  c.lineTo(SCENE_W, y + h / 2);
  c.stroke();
  c.setLineDash([]);
}

function dust(c: C, x: number, y: number, k: number, n = 6) {
  for (let d = 0; d < n; d++) {
    c.fillStyle = `rgba(170,150,120,${0.24 - d * 0.035})`;
    c.beginPath();
    c.arc(x - d * 34 * k, y - d * 4, (22 + d * 7) * k, 0, Math.PI * 2);
    c.fill();
  }
}

function heli(s: S, th: FactionTheme, x: number, y: number, k: number, flip = false) {
  const { c, t } = s;
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);
  poly(c, [[-70, 0], [-26, -22], [44, -18], [60, 6], [18, 22], [-60, 14]], th.armor, 3);
  poly(c, [[-70, 0], [-140, -8], [-140, 2], [-66, 10]], th.armor, 3);
  poly(c, [[-140, -8], [-148, -34], [-136, -34], [-128, -8]], th.primary, 2);
  poly(c, [[16, -16], [46, -14], [54, 2], [16, 4]], '#cfe7ff', 2);
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(-10, -22);
  c.lineTo(-10, -34);
  c.stroke();
  c.fillStyle = 'rgba(230,236,245,0.55)';
  const sw = Math.cos(t * 50) * 120;
  c.fillRect(-10 - Math.abs(sw) - 20, -38, (Math.abs(sw) + 20) * 2, 5);
  c.restore();
}

function truck(s: S, th: FactionTheme, x: number, y: number, k: number, flip: boolean, cargo: 'gun' | 'fuel' | 'missile' | 'troops' | 'tank', ang = 0.4) {
  const { c, t } = s;
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);
  rrect(c, -120, -6, 250, 22, 8, '#262b34', 3);
  for (const wx of [-90, -50, 50, 100]) {
    c.beginPath();
    c.arc(wx, 20, 19, 0, Math.PI * 2);
    fs(c, '#1b1f27', 3);
    c.beginPath();
    c.arc(wx, 20, 8, 0, Math.PI * 2);
    fs(c, '#6b7482', 2);
  }
  poly(c, [[60, -6], [60, -62], [100, -62], [128, -24], [128, -6]], th.armorHighlight, 3);
  poly(c, [[74, -54], [98, -54], [114, -28], [74, -28]], '#cfe7ff', 2);
  rrect(c, -118, -16, 172, 14, 4, shadeHex(th.armor, -0.3), 3);
  if (cargo === 'fuel') {
    c.beginPath();
    c.roundRect(-112, -66, 160, 52, 26);
    fs(c, th.armor, 3.5);
    c.fillStyle = th.primary;
    c.fillRect(-60, -66, 14, 52);
  } else if (cargo === 'troops') {
    poly(c, [[-114, -16], [-114, -76], [-30, -84], [50, -76], [50, -16]], shadeHex(th.armor, -0.1), 3.5);
    c.fillStyle = th.primary;
    c.fillRect(-114, -48, 164, 6);
  } else if (cargo === 'gun') {
    rrect(c, -90, -40, 90, 28, 6, th.armor, 3);
    c.save();
    c.translate(-30, -34);
    c.rotate(-ang);
    rrect(c, -10, -8, 190, 14, 5, shadeHex(th.armor, -0.4), 3);
    c.restore();
  } else if (cargo === 'missile') {
    rrect(c, -110, -34, 150, 22, 6, th.armor, 3);
    c.save();
    c.translate(-100, -34);
    c.rotate(-ang);
    rrect(c, 0, -22, 220, 40, 14, '#d4d9e2', 3.5);
    poly(c, [[220, -22], [262, -2], [220, 18]], th.primary, 3);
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
  drawMountedFlag(c, th, x + dir * 92 * k, y - 62 * k, 30 * k, t, {
    mount: 'turret',
    staffHeight: 70 * k,
    flip,
    side: sideOf(s, th),
  });
}

function ifv(s: S, th: FactionTheme, x: number, y: number, k: number, flip = false) {
  const { c, t } = s;
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);
  poly(c, [[-100, 0], [-92, -34], [70, -34], [104, -8], [100, 14], [-96, 14]], th.armor, 3.5);
  poly(c, [[-30, -34], [-20, -62], [40, -62], [52, -34]], th.armorHighlight, 3.5);
  rrect(c, 34, -56, 100, 9, 3, shadeHex(th.armor, -0.45), 2.5);
  c.fillStyle = th.visor;
  c.fillRect(-60, -26, 14, 8);
  c.fillRect(-36, -26, 14, 8);
  for (const wx of [-70, -22, 26, 74]) {
    c.beginPath();
    c.arc(wx, 20, 20, 0, Math.PI * 2);
    fs(c, '#1b1f27', 3);
  }
  c.fillStyle = th.primary;
  c.fillRect(-96, -8, 192, 6);
  c.restore();
  drawTurretFlag(c, th, x + (flip ? 14 : -14) * k, y - 62 * k, k, t, flip, sideOf(s, th));
}

function officer(s: S, th: FactionTheme, x: number, y: number, k: number, arm: number, flip = false) {
  const { c } = s;
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);
  rrect(c, -46, -110, 92, 130, 22, th.armor, 4);
  c.fillStyle = th.primary;
  c.fillRect(-46, -70, 92, 12);
  c.fillStyle = '#f0f2f6';
  c.fillRect(-10, -108, 20, 20);
  c.beginPath();
  c.arc(0, -140, 28, 0, Math.PI * 2);
  fs(c, '#d9b896', 3.5);
  c.beginPath();
  c.arc(0, -150, 30, Math.PI, 0);
  fs(c, th.armorHighlight, 3.5);
  c.fillStyle = '#f2c14e';
  c.fillRect(-8, -168, 16, 8);
  // arm: raised (arm=1) or slammed (arm=0)
  c.save();
  c.translate(44, -86);
  c.rotate(-0.9 + (1 - arm) * 1.7);
  c.lineCap = 'round';
  c.strokeStyle = INK;
  c.lineWidth = 30;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(60, 0);
  c.stroke();
  c.strokeStyle = th.armor;
  c.lineWidth = 22;
  c.stroke();
  c.beginPath();
  c.arc(68, 0, 16, 0, Math.PI * 2);
  fs(c, '#d9b896', 3);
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
    const { c, u, b } = s;
    marchBase(s, 1000);
    for (let i = 0; i < 3; i++) {
      const k = 0.9 + i * 0.35;
      const x = ((u * 420 + 140 + i * 330) % 1300) - 110;
      dust(c, x - 120 * k, 1260 + i * 150 + 34 * k, k);
      ifv(s, b, x, 1230 + i * 150, k);
    }
  },
  ARTILLERY_BATTERY_MARCH(s) {
    const { u, b } = s;
    marchBase(s, 1000);
    for (let i = 0; i < 3; i++) {
      const k = 0.8 + i * 0.3;
      const x = ((u * 380 + 120 + i * 340) % 1300) - 110;
      dust(s.c, x - 130 * k, 1260 + i * 150 + 34 * k, k);
      truck(s, b, x, 1250 + i * 150, k, false, 'gun', 0.5);
    }
  },
  MOUNTAIN_TROOP_COLUMN(s) {
    const { c, u, b } = s;
    backdrop(s, 0.6);
    mountains(s, 1250, '#6f7f95', 560, 3.1, true);
    c.beginPath();
    c.moveTo(0, 1500);
    c.lineTo(400, 1150);
    c.lineTo(980, 800);
    c.lineTo(1080, 840);
    c.lineTo(520, 1260);
    c.lineTo(120, 1620);
    c.closePath();
    fs(c, '#d9e2ee', 3);
    for (let i = 0; i < 7; i++) {
      const q = (i / 7 + u * 0.12) % 1;
      soldier(s, b, 150 + q * 760, 1550 - q * 700, 0.5 + (1 - q) * 0.5, i, i === 3 ? 'flag' : 'rifle');
    }
  },
  PARATROOPER_PARADE_LOAD(s) {
    const { c, u, b } = s;
    backdrop(s, 0.6);
    ground(s, 1300, 0.05);
    c.save();
    c.translate(300, 1170);
    c.scale(2.3, 2.3);
    poly(c, [[-130, 0], [-110, -50], [80, -52], [150, -10], [150, 40], [-120, 40]], b.armorHighlight, 2.5);
    poly(c, [[-130, 0], [-124, -120], [-100, -120], [-90, -50]], b.primary, 2.5);
    poly(c, [[-130, 40], [-210, 78], [-100, 40]], '#3a424e', 2.5);
    c.restore();
    for (let i = 0; i < 6; i++) {
      const x = 760 - ((u * 3 + i * 0.9) % 6) * 110;
      if (x > 110) soldier(s, b, x, 1330, 1.0, i, 'rifle', true);
    }
    drawMountedFlag(c, b, 900, 1340, 70, s.t, { mount: 'pole', staffHeight: 300, side: 'blue' });
  },
  FLEET_SORTIE_LINE(s) {
    const { b } = s;
    backdrop(s, 0.5);
    sea(s, 900, '#2a7da3', '#08273a', 8);
    for (let i = 0; i < 3; i++) ship(s, b, 360 + i * 200 + Math.sin(s.t + i) * 4, 1000 + i * 170, 0.75 + i * 0.22, false);
  },
  SUB_SURFACE_TRANSIT(s) {
    const { c, t, b } = s;
    backdrop(s, 0.55);
    sea(s, 980, '#2a7da3', '#052032', 6);
    c.save();
    c.beginPath();
    c.rect(0, 0, SCENE_W, 1010 + Math.sin(t * 2) * 6);
    c.clip();
    sub(s, b, CX, 1090, 1.5, false);
    c.restore();
    c.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 8; i++) {
      c.beginPath();
      c.arc(CX - 320 - ((t * 120 + i * 60) % 420), 1010 + (i % 2) * 8, 14 + i, 0, Math.PI * 2);
      c.fill();
    }
    drawMastFlag(c, b, CX + 20, 1000 - 70, 0.9, t, false, 'blue');
    ship(s, b, 820, 960, 0.35, false);
  },
  FIGHTER_WING_FLYPAST(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.7);
    clouds(s, 1200, 5, 0.2);
    for (let i = 0; i < 5; i++) {
      const o = [0, -1, 1, -2, 2][i];
      const x = 560 + Math.abs(o) * -130;
      const y = 880 + o * 130;
      c.strokeStyle = 'rgba(255,255,255,0.45)';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(x - 80, y + 12);
      c.lineTo(x - 520, y + 12);
      c.stroke();
      jet(s, i === 0 ? r : b, x + Math.sin(t * 1.4 + i) * 6, y, 1.0, false, 0.8);
    }
  },
  HELO_ASSAULT_WAVE(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.7);
    mountains(s, 1300, '#4b5663', 280, 5);
    ground(s, 1300, 0.05);
    for (let i = 0; i < 3; i++) {
      const x = ((u * 500 + i * 380) % 1400) - 150;
      heli(s, b, x, 760 + i * 190 + Math.sin(t * 3 + i) * 8, 1.0 + i * 0.2);
      drawMountedFlag(c, b, x + 10, 740 + i * 190, 22 + i * 4, t, { mount: 'mast', staffHeight: 50, side: 'blue' });
    }
  },
  RAIL_ARMOR_DEPLOYMENT(s) {
    const { c, u, b } = s;
    backdrop(s, 0.6);
    mountains(s, 1050, '#55616f', 200, 7);
    ground(s, 1050, 0.03);
    c.fillStyle = '#2b2f37';
    c.fillRect(0, 1210, SCENE_W, 14);
    c.fillRect(0, 1230, SCENE_W, 8);
    for (let x = -40 + ((s.t * 120) % 60); x < SCENE_W; x += 60) c.fillRect(x, 1224, 30, 22);
    for (let i = 0; i < 3; i++) {
      const x = ((u * 300 + 140 + i * 400) % 1500) - 200;
      rrect(c, x - 180, 1150, 360, 56, 6, '#3a424e', 4);
      tank(s, b, x, 1150, 1.15, false, 0.05, true);
      c.fillStyle = '#1b1f27';
      for (const wx of [-120, -70, 70, 120]) {
        c.beginPath();
        c.arc(x + wx, 1216, 14, 0, Math.PI * 2);
        c.fill();
      }
    }
  },
  LOGISTICS_FUEL_CONVOY(s) {
    const { u, b } = s;
    marchBase(s, 1000);
    for (let i = 0; i < 3; i++) {
      const k = 0.85 + i * 0.3;
      const x = ((u * 400 + 110 + i * 360) % 1300) - 120;
      dust(s.c, x - 130 * k, 1260 + i * 150 + 36 * k, k);
      truck(s, b, x, 1250 + i * 150, k, false, i === 1 ? 'troops' : 'fuel');
    }
  },
  // ─── 53–64 border & mobilization ───
  BORDER_GATE_STANDOFF(s) {
    const { c, t, u, b, r } = s;
    borderBase(s);
    const lift = Math.sin(u * 3) * 0.1;
    rrect(c, 470, 1050, 24, 200, 4, '#d8dde6', 3);
    c.save();
    c.translate(482, 1070);
    c.rotate(-0.02 + lift);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? '#e9edf3' : '#d0392f';
      c.fillRect(i * 50 - 4, -10, 50, 20);
    }
    c.restore();
    for (let i = 0; i < 3; i++) soldier(s, b, 340 - i * 70, 1250, 1.1, i, 'rifle');
    for (let i = 0; i < 3; i++) soldier(s, r, 740 + i * 70, 1250, 1.1, i, 'rifle', true);
    tank(s, b, 190, 1180, 0.55, false, 0, false);
    tank(s, r, 890, 1180, 0.55, true, 0, false);
    glowAt(c, CX, 1100, 120, '#ffd24a', 0.2 + 0.1 * Math.sin(t * 5));
  },
  FLAG_RAISE_OUTPOST(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.6);
    mountains(s, 1200, '#5b6470', 300, 2);
    ground(s, 1200, 0.05);
    rrect(c, 130, 1060, 340, 190, 6, '#6a5a46', 4);
    poly(c, [[110, 1060], [300, 960], [490, 1060]], '#4a3e30', 4);
    const h = 90 + ease(clamp01(u * 1.3)) * 300;
    c.strokeStyle = INK;
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(700, 1250);
    c.lineTo(700, 800);
    c.stroke();
    c.strokeStyle = '#d4dae4';
    c.lineWidth = 6;
    c.stroke();
    drawWavingFlag(c, b, 704, 1250 - h - 20, 200, 124, t, { wind: 1.2, side: 'blue' });
    soldier(s, b, 590, 1260, 1.5, 0, 'none');
    c.strokeStyle = INK;
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(610, 1170);
    c.lineTo(670, 1150 - ease(clamp01(u * 2)) * 30);
    c.stroke();
  },
  BORDER_PATROL_CLASH(s) {
    const { c, t, b, r } = s;
    borderBase(s);
    for (let i = 0; i < 4; i++) soldier(s, b, 220 + i * 60 + Math.sin(t * 3 + i) * 6, 1260, 1.15, i, 'rifle');
    for (let i = 0; i < 4; i++) soldier(s, r, 860 - i * 60 - Math.sin(t * 3 + i) * 6, 1260, 1.15, i, 'rifle', true);
    for (let i = 0; i < 12; i++) {
      const k = (t * 1.6 + i * 0.13) % 1;
      c.fillStyle = withAlpha(i % 2 ? b.tracer : r.tracer, 1 - k);
      c.fillRect(i % 2 ? 480 + k * 60 : 600 - k * 60, 1120 + (i % 5) * 18, 18, 4);
    }
    sparks(c, CX, 1170, t, 16, '#ffe08a', 120);
  },
  RESERVIST_MOBILIZATION(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.6);
    ground(s, 1160, 0.04);
    roadBand(s, 1170, 120);
    for (let i = 0; i < 6; i++) {
      const x = 130 + i * 90 + ((u * 140 + i * 20) % 40);
      if (i > 3) {
        soldier(s, b, x, 1180, 1.05, i, 'none');
      } else {
        civilian(s, x, 1180, 1.05, i, 'pack', false, i);
      }
    }
    truck(s, b, 800, 1210, 1.2, true, 'troops');
    drawMountedFlag(c, b, 90, 1160, 60, t, { mount: 'pole', staffHeight: 260, side: 'blue' });
  },
  AIRSPACE_INTERCEPT_ESCORT(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.7);
    clouds(s, 1150, 5, 0.22);
    jet(s, r, 560, 900 + Math.sin(t) * 10, 2.0, false, 0.5);
    jet(s, b, 400 + Math.sin(t * 0.8) * 20, 720, 0.95, false, 0.9);
    jet(s, b, 460 + Math.sin(t * 0.8) * 20, 1120, 0.95, false, 0.9);
    brackets(c, 560, 900, 220, '#ffd24a', 4);
  },
  MARITIME_WATER_CANNON(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.55);
    sea(s, 1000, '#2a7da3', '#08273a', 9);
    ship(s, b, 250, 1100, 0.85, false);
    ship(s, r, 830, 1130, 0.65, true);
    for (let i = 0; i < 26; i++) {
      const k = (t * 1.2 + i / 26) % 1;
      const x = 420 + k * 330;
      const y = 1000 - Math.sin(k * Math.PI) * 190 + 40;
      c.fillStyle = `rgba(210,235,255,${0.8 - k * 0.5})`;
      c.beginPath();
      c.arc(x, y, 7 + k * 8, 0, Math.PI * 2);
      c.fill();
    }
  },
  MISSILE_PARADE_ERECT(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.6);
    skyline(s, 1140, 0.3, '#2a3347');
    ground(s, 1140, 0.04);
    roadBand(s, 1165, 130);
    const e = ease(clamp01(u * 1.4));
    for (let i = 0; i < 2; i++) truck(s, b, 330 + i * 450, 1205, 1.25, false, 'missile', 0.15 + e * 0.95);
    drawMountedFlag(c, b, 90, 1140, 60, t, { mount: 'pole', staffHeight: 250, side: 'blue' });
    drawMountedFlag(c, b, 990, 1140, 60, t, { mount: 'pole', staffHeight: 250, flip: true, side: 'blue' });
  },
  BRIDGE_PONTOON_CROSSING(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.58);
    mountains(s, 1060, shadeHex(LIGHTS[s.p.light].ground, -0.25), 240, 2.9);
    // Water channel drawn first so dirt never buries the river or pontoons
    sea(s, 1130, '#2a6a88', '#071f31', 6);
    // Left and right riverbanks only
    const bankCol = shadeHex(LIGHTS[s.p.light].ground, 0.08);
    poly(c, [[0, 1055], [140, 1075], [120, SCENE_H], [0, SCENE_H]], bankCol, 3);
    poly(c, [[940, 1075], [SCENE_W, 1055], [SCENE_W, SCENE_H], [960, SCENE_H]], bankCol, 3);
    // Floating pontoon span across the river
    const len = 240 + ease(clamp01(u * 1.4)) * 660;
    for (let x = 100; x < 100 + len; x += 100) {
      rrect(c, x, 1118, 96, 36, 6, '#5c6a4a', 3.5);
    }
    const tankX = Math.min(100 + len - 60, 180 + u * 540);
    tank(s, b, tankX, 1098, 0.62, false, 0, true);
    tank(s, r, 985, 1060, 0.42, true, 0, true);
    drawMastFlag(c, b, 68, 1060, 0.85, t, false, 'blue');
  },
  RADAR_BORDER_WALL(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.6);
    mountains(s, 1260, '#3a4452', 320, 4.6);
    for (let i = 0; i < 4; i++) {
      const x = 170 + i * 250;
      const col = i < 2 ? b : r;
      rrect(c, x - 18, 980 + (i % 2) * 40, 36, 240, 4, '#3a4250', 3);
      c.save();
      c.translate(x, 970 + (i % 2) * 40);
      c.rotate(Math.sin(t * 2 + i) * 0.7);
      c.beginPath();
      c.ellipse(0, -30, 14, 60, 0, 0, Math.PI * 2);
      fs(c, col.armorHighlight, 3);
      c.restore();
      ring(c, x, 930 + (i % 2) * 40, 50 + ((t * 80 + i * 40) % 160), col.tracer, 0.5, 3);
    }
    drawMountedFlag(c, b, 90, 1260, 50, t, { mount: 'pole', staffHeight: 200, side: 'blue' });
    drawMountedFlag(c, r, 990, 1260, 50, t, { mount: 'pole', staffHeight: 200, flip: true, side: 'red' });
  },
  DIPLOMATIC_EMBASSY_EVAC(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.6);
    ground(s, 1220, 0.04);
    rrect(c, 120, 820, 520, 400, 6, '#d5cdbd', 4);
    poly(c, [[100, 820], [380, 720], [660, 820]], '#9b8f7a', 4);
    for (let i = 0; i < 4; i++) rrect(c, 170 + i * 120, 885, 70, 105, 3, '#37506b', 3);
    drawMountedFlag(c, b, 380, 720, 100, t, { mount: 'pole', staffHeight: 150, side: 'blue' });
    for (let i = 0; i < 5; i++) civilian(s, 680 - i * 62, 1245, 0.9, i, 'suit', false, i);
    heli(s, b, 800 + u * 60, 590 - u * 110 + Math.sin(t * 3) * 6, 1.5, false);
  },
  NIGHT_CURFEW_BLACKOUT(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.7);
    skyline(s, 1220, Math.max(0, 0.5 - u * 0.5), '#0b121e');
    roadBand(s, 1180, 140);
    for (let i = 0; i < 2; i++) {
      const x = 320 + i * 340;
      soldier(s, i ? r : b, x, 1210, 1.1, i, 'rifle', !!i);
      const g = c.createLinearGradient(x, 1140, x + (i ? -330 : 330), 1140);
      g.addColorStop(0, 'rgba(255,245,200,0.55)');
      g.addColorStop(1, 'rgba(255,245,200,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x + (i ? -40 : 40), 1140);
      c.lineTo(x + (i ? -330 : 330), 1080 + Math.sin(t + i) * 40);
      c.lineTo(x + (i ? -330 : 330), 1200);
      c.fill();
    }
    drawMountedFlag(c, b, 90, 1220, 60, t, { mount: 'pole', staffHeight: 330, side: 'blue' });
  },
  DUAL_FLAG_SHOWDOWN(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.6);
    glowAt(c, CX, 860, 520, '#ffb347', 0.35);
    for (const [th, x, flip, side] of [[b, 130, false, 'blue'], [r, 950, true, 'red']] as const) {
      c.strokeStyle = INK;
      c.lineWidth = 16;
      c.beginPath();
      c.moveTo(x, 1260);
      c.lineTo(x, 480);
      c.stroke();
      c.strokeStyle = '#d4dae4';
      c.lineWidth = 8;
      c.stroke();
      drawWavingFlag(c, th, x + (flip ? 0 : 4), 495, 340, 212, t, { wind: 1.6, flip, side });
    }
    ground(s, 1260, 0.05);
    sparks(c, CX, 960, t, 20, '#ffd070', 260);
  },
  // ─── 65–68 war rooms & palaces ───
  WAR_ROOM_TABLE_SLAM(s) {
    const { c, t, b, r } = s;
    warBase(s);
    const slam = (Math.sin(t * 6) + 1) / 2;
    const hit = slam < 0.15 ? 1 - slam / 0.15 : 0;
    glowAt(c, CX, 1180, 420 + hit * 120, '#6fd69a', 0.3 + hit * 0.4);
    poly(c, [[160, 1160], [920, 1160], [1000, 1330], [80, 1330]], '#2b3a2f', 5);
    c.strokeStyle = withAlpha('#6fd69a', 0.5);
    c.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.moveTo(180 + i * 90, 1160);
      c.lineTo(110 + i * 100, 1330);
      c.stroke();
    }
    officer(s, b, 220, 1160, 1.35, slam > 0.5 ? 1 : 0.1, false);
    officer(s, r, 860, 1160, 1.35, slam > 0.5 ? 1 : 0.1, true);
    officer(s, b, 440, 1130, 1.1, 0.6, false);
    officer(s, r, 640, 1130, 1.1, 0.6, true);
    if (hit > 0) ring(c, CX, 1230, 80 + (1 - hit) * 360, '#9bffc8', hit, 5);
  },
  EMERGENCY_CABINET_HUDDLE(s) {
    const { c, t, b, r } = s;
    warBase(s);
    c.beginPath();
    c.ellipse(CX, 1200, 360, 120, 0, 0, Math.PI * 2);
    fs(c, '#3a2c20', 5);
    posterDoc(c, CX - 90, 1130, 180, 100);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + (i / 4) * Math.PI;
      const th = i % 2 ? r : b;
      officer(s, th, CX + Math.cos(a) * 400, 1160 + Math.sin(a) * 40 + 10, 1.0, 0.6, Math.cos(a) > 0);
    }
    c.fillStyle = '#f2f4f8';
    c.beginPath();
    c.arc(CX, 520, 70, 0, Math.PI * 2);
    fs(c, '#f2f4f8', 5);
    c.strokeStyle = '#d0392f';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(CX, 520);
    c.lineTo(CX + Math.cos(t * 2 - 1.57) * 54, 520 + Math.sin(t * 2 - 1.57) * 54);
    c.stroke();
  },
  RED_PHONE_HOTLINE(s) {
    const { c, t, u, b, r } = s;
    warBase(s);
    rrect(c, 160, 1180, 760, 160, 10, '#4a3626', 5);
    const sh = Math.sin(t * 40) * (u < 0.7 ? 5 : 0);
    c.save();
    c.translate(CX + sh, 1130);
    rrect(c, -130, 0, 260, 50, 12, '#a82a2a', 4);
    rrect(c, -160, -30, 320, 36, 18, '#c43232', 4);
    rrect(c, -80, 18, 160, 24, 6, '#222831', 3);
    c.restore();
    for (let i = 0; i < 4; i++) {
      const k = (t * 1.2 + i / 4) % 1;
      c.strokeStyle = withAlpha('#ff4d4d', 0.8 * (1 - k));
      c.lineWidth = 4;
      c.beginPath();
      c.arc(CX, 1090, 60 + k * 220, -2.4, -0.7);
      c.stroke();
    }
    glowAt(c, CX, 1100, 260, '#ff3030', 0.2 + 0.2 * Math.sin(t * 12));
    officer(s, b, 220, 1180, 1.2, u > 0.7 ? 1 : 0.2, false);
    drawMountedFlag(c, r, 940, 1180, 56, t, { mount: 'pole', staffHeight: 260, flip: true });
  },
  GENERAL_MAP_PIN_STRIKE(s) {
    const { c, t, u, b, r } = s;
    const d = ease(clamp01(u * 1.6));
    warBase(s);
    officer(s, b, 850, 1085, 1.25, 1 - d, true);
    poly(c, [[130, 1000], [950, 1000], [1020, 1360], [60, 1360]], '#33463a', 5);
    c.fillStyle = withAlpha(b.primary, 0.35);
    c.fillRect(150, 1030, 360, 300);
    c.fillStyle = withAlpha(r.primary, 0.35);
    c.fillRect(530, 1030, 400, 300);
    const py = 700 + d * 460;
    c.save();
    c.translate(660, py);
    c.beginPath();
    c.arc(0, -70, 26, 0, Math.PI * 2);
    fs(c, '#e84a4a', 4);
    c.strokeStyle = '#cfd5df';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(0, -44);
    c.lineTo(0, 0);
    c.stroke();
    c.restore();
    if (d > 0.95) for (let i = 0; i < 3; i++) ring(c, 660, 1170, ((t * 160 + i * 90) % 300), '#ff4040', 0.8, 4);
  },
  // ─── 69–71 industry & scramble ───
  SHELL_FACTORY_LINE(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.6);
    c.fillStyle = '#2a2f3a';
    c.fillRect(0, 0, SCENE_W, SCENE_H);
    c.fillStyle = '#394050';
    c.fillRect(0, 1180, SCENE_W, 30);
    for (let i = 0; i < 6; i++) {
      const x = ((t * 140 + i * 190) % 1200) - 60;
      rrect(c, x, 1100, 36, 80, 10, '#c79a3c', 3.5);
      poly(c, [[x, 1100], [x + 18, 1058], [x + 36, 1100]], '#d8dde6', 3);
      c.fillStyle = b.primary;
      c.fillRect(x, 1130, 36, 8);
    }
    c.strokeStyle = INK;
    c.lineWidth = 16;
    c.beginPath();
    c.moveTo(540, 500);
    c.lineTo(540, 760);
    c.lineTo(420 + Math.sin(t * 3) * 30, 960);
    c.stroke();
    c.strokeStyle = '#e3a72f';
    c.lineWidth = 9;
    c.stroke();
    sparks(c, 420 + Math.sin(t * 3) * 30, 980, t, 12, '#ffd070', 70);
    for (const x of [160, 920]) rrect(c, x - 50, 380, 100, 560, 4, '#1b2029', 4);
    drawMountedFlag(c, b, 130, 1500, 60, t, { mount: 'pole', staffHeight: 280 });
    drawMountedFlag(c, r, 950, 1500, 60, t, { mount: 'pole', staffHeight: 280, flip: true });
    glowAt(c, 420, 980, 160, '#ffa040', 0.35);
  },
  JET_HANGAR_SCRAMBLE(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.6);
    ground(s, 1360, 0.04);
    rrect(c, 60, 640, 960, 720, 8, '#4a5260', 5);
    c.fillStyle = '#1a1f27';
    c.fillRect(150, 780, 780, 580);
    glowAt(c, CX, 1000, 420, '#ffcf80', 0.2);
    jet(s, b, 300 + ease(u) * 480, 1300, 1.7, false, u > 0.4 ? 1 : 0.2);
    const a = t * 6;
    glowAt(c, 540, 700, 120, '#ff3030', 0.4 + 0.4 * Math.sin(a));
    soldier(s, b, 220, 1430, 0.9, 0, 'rifle');
    soldier(s, b, 860, 1430, 0.9, 2, 'rifle', true);
    drawMountedFlag(c, b, 960, 1360, 60, t, { mount: 'pole', staffHeight: 300 });
  },
  PORT_BLOCKADE_YARD(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.55);
    sea(s, 1100, '#2a7da3', '#08273a', 6);
    ground(s, 1380, 0.02);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = [b.primary, r.primary, '#c79a3c', '#4a6a8a'][i % 4];
      c.fillRect(60 + i * 62, 1250 + (i % 2) * -40, 56, 40 + (i % 2) * 40);
    }
    c.strokeStyle = INK;
    c.lineWidth = 14;
    c.beginPath();
    c.moveTo(620, 1380);
    c.lineTo(620, 740);
    c.lineTo(820, 740);
    c.lineTo(820, 1380);
    c.stroke();
    c.strokeStyle = '#d3a42c';
    c.lineWidth = 7;
    c.stroke();
    ship(s, r, 480 + u * 40, 1180, 0.8, false);
    ship(s, b, 900, 1190, 0.55, true);
    c.strokeStyle = '#ffd24a';
    c.setLineDash([22, 14]);
    c.lineWidth = 5;
    c.lineDashOffset = -t * 40;
    c.beginPath();
    c.moveTo(720, 1000);
    c.lineTo(720, 1350);
    c.stroke();
    c.setLineDash([]);
  },
  // ─── 72–74 media & cyber ───
  BREAKING_NEWS_BROADCAST(s) {
    const { c, t, b, r } = s;
    c.fillStyle = '#0d1420';
    c.fillRect(0, 0, SCENE_W, SCENE_H);
    rrect(c, 90, 420, 900, 1060, 18, '#10192a', 6);
    drawMountedFlag(c, b, 170, 1180, 60, t, { mount: 'pole', staffHeight: 330, side: 'blue' });
    drawMountedFlag(c, r, 910, 1180, 60, t, { mount: 'pole', staffHeight: 330, flip: true, side: 'red' });
    rrect(c, 300, 1080, 480, 160, 8, '#3a2c20', 4);
    c.beginPath();
    c.arc(CX, 900, 70, 0, Math.PI * 2);
    fs(c, '#d9b896', 4);
    rrect(c, CX - 110, 970, 220, 120, 26, '#27324a', 4);
    c.fillStyle = '#d0392f';
    c.fillRect(100, 1330, 880, 70);
    c.fillStyle = '#fff';
    c.font = '700 54px "Barlow Condensed", sans-serif';
    c.fillText('BREAKING NEWS', 130, 1384);
    c.fillStyle = '#f2c14e';
    c.fillRect(100, 1400, 880, 46);
    c.save();
    c.beginPath();
    c.rect(100, 1400, 880, 46);
    c.clip();
    c.fillStyle = '#10141c';
    c.font = '600 28px "JetBrains Mono", monospace';
    const msg = 'FORCES MOBILIZE · MARKETS FALL · TALKS COLLAPSE · ';
    const tw = Math.max(1, c.measureText(msg).width);
    const off = (t * 120) % tw;
    c.fillText(msg + msg + msg, 108 - off, 1433);
    c.restore();
    glowAt(c, CX, 700, 400, '#5aa7ff', 0.12);
  },
  SPY_RECON_LOCK(s) {
    const { c, t, u, b, r } = s;
    c.fillStyle = '#1a2a22';
    c.fillRect(0, 0, SCENE_W, SCENE_H);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 14; j++) {
      c.fillStyle = ((i * 7 + j * 13) % 5 === 0) ? '#2c4a34' : '#22382a';
      c.fillRect(i * 90, 300 + j * 90, 88, 88);
    }
    rrect(c, 420, 780, 240, 180, 6, '#5a5e66', 4);
    for (let i = 0; i < 3; i++) rrect(c, 450 + i * 60, 970, 44, 24, 3, shadeHex(r.armor, 0.1), 3);
    drawMountedFlag(c, r, 640, 780, 34, t, { mount: 'pole', staffHeight: 120 });
    const z = 240 - ease(clamp01(u * 1.5)) * 130;
    brackets(c, 540, 880, z, u > 0.7 ? '#ff4040' : '#ffd24a', 5);
    c.strokeStyle = withAlpha('#ffd24a', 0.6);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(540, 300);
    c.lineTo(540, 1400);
    c.moveTo(60, 880);
    c.lineTo(1020, 880);
    c.stroke();
    satellite(s, b, 160, 220, 0.45, 0.3);
  },
  CYBER_OPS_WALL(s) {
    const { c, t, u, b, r } = s;
    c.fillStyle = '#080c14';
    c.fillRect(0, 0, SCENE_W, SCENE_H);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x = 90 + i * 310;
      const y = 400 + j * 280;
      rrect(c, x, y, 290, 250, 6, '#0b2234', 4);
      c.strokeStyle = withAlpha(j && u > 0.5 ? r.tracer : b.tracer, 0.85);
      c.lineWidth = 3;
      c.beginPath();
      for (let k = 0; k < 270; k += 9) c.lineTo(x + 10 + k, y + 130 + Math.sin(k * 0.1 + t * 3 + i + j) * 60 * (j && u > 0.5 ? 1.8 : 0.8));
      c.stroke();
    }
    const leftScreen = new Path2D();
    leftScreen.rect(104, 412, 88, 50);
    fillPathWithFlag(c, b, leftScreen, 104, 412, 88, 50, 'blue');
    c.strokeStyle = '#cfd5df';
    c.lineWidth = 2;
    c.stroke(leftScreen);
    const rightScreen = new Path2D();
    rightScreen.rect(898, 412, 88, 50);
    fillPathWithFlag(c, r, rightScreen, 898, 412, 88, 50, 'red');
    c.stroke(rightScreen);
    glowAt(c, CX, 700, 520, u > 0.5 ? '#ff3030' : '#3a9bff', 0.18);
    for (let i = 0; i < 3; i++) {
      const x = 220 + i * 320;
      rrect(c, x - 56, 1140, 112, 140, 40, '#141a26', 4);
      c.beginPath();
      c.arc(x, 1110, 34, 0, Math.PI * 2);
      fs(c, '#141a26', 4);
    }
    rrect(c, 90, 1245, 900, 36, 6, '#1c2430', 4);
  },
  // ─── 75–77 medical & civilian ───
  FIELD_HOSPITAL_TENT(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.6);
    ground(s, 1180, 0.04);
    poly(c, [[160, 1220], [160, 880], [540, 670], [920, 880], [920, 1220]], '#e8e4d6', 5);
    c.fillStyle = '#d0392f';
    c.fillRect(515, 785, 50, 145);
    c.fillRect(465, 832, 150, 48);
    c.fillStyle = '#2a2018';
    c.fillRect(380, 990, 320, 230);
    for (let i = 0; i < 2; i++) rrect(c, 410 + i * 140, 1145, 110, 40, 6, '#cfd5df', 3);
    soldier(s, b, 295 + u * 80, 1260, 1.0, 0, 'none');
    civilian(s, 365 + u * 80, 1270, 1.0, 1, 'medic', false, 1);
    rrect(c, 315 + u * 80, 1200, 80, 14, 4, '#6a7a8a', 3);
    drawMountedFlag(c, b, 880, 1220, 60, t, { mount: 'pole', staffHeight: 340, side: 'blue' });
  },
  REFUGEE_HIGHWAY_EXODUS(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.6);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = `rgba(40,40,44,${0.4 - i * 0.05})`;
      c.beginPath();
      c.arc(800 + Math.sin(t + i) * 30, 740 - i * 70, 50 + i * 16, 0, Math.PI * 2);
      c.fill();
    }
    mountains(s, 990, '#4a5360', 180, 9);
    ground(s, 990, 0.02);
    roadBand(s, 1080, 175);
    for (let i = 0; i < 9; i++) {
      const x = ((u * 260 + i * 130) % 1260) - 90;
      const cy = 1140 + (i % 3) * 42;
      civilian(s, x, cy, 0.8 + (i % 3) * 0.1, i, i % 2 === 0 ? 'coat' : 'pack', false, i);
      rrect(c, x - 38, cy - 64, 24, 34, 4, '#6a5a46', 3);
    }
    drawMountedFlag(c, b, 90, 1080, 44, t, { mount: 'pole', staffHeight: 200, side: 'blue' });
  },
  AIRPORT_EVAC_CROWD(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.6);
    ground(s, 1180, 0.02);
    rrect(c, 80, 760, 920, 420, 8, '#c9d2dc', 4);
    for (let i = 0; i < 7; i++) rrect(c, 120 + i * 125, 810, 100, 160, 4, '#35506e', 3);
    rrect(c, 260, 1015, 560, 72, 6, '#0b1220', 4);
    c.save();
    c.beginPath();
    c.rect(268, 1018, 544, 66);
    c.clip();
    c.fillStyle = '#ffd24a';
    c.font = '600 28px "JetBrains Mono", monospace';
    c.textAlign = 'center';
    c.fillText('DEPARTURES  ·  CANCELLED', CX, 1060);
    c.restore();
    drawMountedFlag(c, b, 940, 760, 70, t, { mount: 'mast', staffHeight: 200, side: 'blue' });
    for (let i = 0; i < 10; i++) {
      civilian(
        s,
        145 + i * 86 + Math.sin(t * 2 + i) * 6,
        1200 + (i % 3) * 28,
        0.92 + (i % 3) * 0.08,
        i,
        i % 3 === 0 ? 'suit' : i % 3 === 1 ? 'pack' : 'coat',
        false,
        i
      );
    }
    jet(s, b, 300 + u * 500, 560, 0.8, false, 0.4);
  },
  // ─── 78–80 aftermath & ceasefire ───
  BURNING_WRECKAGE_DAWN(s) {
    const { c, t, b, r } = s;
    backdrop(s, 0.6);
    glowAt(c, 540, 1180, 640, '#ffb070', 0.5);
    mountains(s, 1280, '#2d2a33', 240, 6.1);
    ground(s, 1280, 0);
    for (const [x, y, k, th, f] of [[260, 1420, 1.5, r, false], [760, 1500, 1.2, r, true]] as const) {
      c.save();
      c.translate(x, y);
      c.rotate(f ? 0.14 : -0.1);
      c.translate(-x, -y);
      tank(s, th, x, y, k, f, 0.3, false);
      c.restore();
      for (let d = 0; d < 7; d++) {
        glowAt(c, x + Math.sin(t * 5 + d) * 14, y - 70 * k - d * 36, 46 - d * 4, d < 2 ? '#ffb040' : '#555', 0.6 - d * 0.07);
      }
    }
    drawMountedFlag(c, b, 540, 1320, 70, t, { mount: 'pole', staffHeight: 300, wind: 0.6, side: 'blue' });
  },
  CEASEFIRE_TABLE_SIGNING(s) {
    const { c, t, u, b, r } = s;
    c.fillStyle = '#1b1612';
    c.fillRect(0, 0, SCENE_W, SCENE_H);
    glowAt(c, CX, 960, 600, '#ffd9a0', 0.35);
    drawMountedFlag(c, b, 130, 1220, 80, t, { mount: 'pole', staffHeight: 440, side: 'blue' });
    drawMountedFlag(c, r, 950, 1220, 80, t, { mount: 'pole', staffHeight: 440, flip: true, side: 'red' });
    officer(s, b, 270, 1130, 1.5, 0.4, false);
    officer(s, r, 810, 1130, 1.5, 0.4, true);
    rrect(c, 180, 1150, 720, 200, 10, '#5a3f28', 5);
    posterDoc(c, 380, 1160, 320, 70);
    const px = 430 + u * 200;
    c.strokeStyle = '#1a1a1a';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(px, 1190);
    c.lineTo(px + 50, 1130);
    c.stroke();
  },
  VICTORY_OR_STALEMATE_MAP(s) {
    const { c, t, u, b, r } = s;
    c.fillStyle = '#10192a';
    c.fillRect(0, 0, SCENE_W, SCENE_H);
    const split = 540 + Math.sin(u * 2) * 120;
    c.beginPath();
    c.moveTo(120, 460);
    c.lineTo(960, 520);
    c.lineTo(940, 1320);
    c.lineTo(160, 1260);
    c.closePath();
    c.save();
    c.clip();
    c.fillStyle = withAlpha(b.primary, 0.6);
    c.fillRect(0, 0, split, SCENE_H);
    c.fillStyle = withAlpha(r.primary, 0.6);
    c.fillRect(split, 0, SCENE_W, SCENE_H);
    c.restore();
    c.strokeStyle = '#e9edf3';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(120, 460);
    c.lineTo(960, 520);
    c.lineTo(940, 1320);
    c.lineTo(160, 1260);
    c.closePath();
    c.stroke();
    c.setLineDash([22, 14]);
    c.lineDashOffset = -t * 40;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(split, 480);
    for (let y = 500; y <= 1300; y += 60) c.lineTo(split + Math.sin(y * 0.02 + t) * 26, y);
    c.stroke();
    c.setLineDash([]);
    drawMountedFlag(c, b, split - 260, 1000, 56, t, { mount: 'pole', staffHeight: 220, side: 'blue' });
    drawMountedFlag(c, r, split + 260, 1000, 56, t, { mount: 'pole', staffHeight: 220, flip: true, side: 'red' });
    if (u > 0.5) {
      c.save();
      c.translate(CX, 1450);
      c.rotate(-0.1);
      c.strokeStyle = '#ff5050';
      c.lineWidth = 8;
      c.strokeRect(-250, -50, 500, 100);
      c.fillStyle = '#ff5050';
      c.font = '700 80px "Barlow Condensed", sans-serif';
      c.textAlign = 'center';
      c.fillText('STALEMATE', 0, 26);
      c.textAlign = 'left';
      c.restore();
    }
  },
  // ─── 81–83 strategic & civic ───
  SANCTIONS_EMBARGO_STAMP(s) {
    const { c, t, u, b, r } = s;
    c.fillStyle = '#d7d2c4';
    c.fillRect(0, 0, SCENE_W, SCENE_H);
    posterDoc(c, 200, 500, 680, 900);
    const redSeal = new Path2D();
    redSeal.rect(260, 540, 160, 100);
    fillPathWithFlag(c, r, redSeal, 260, 540, 160, 100, 'red');
    c.strokeStyle = '#3b4250';
    c.lineWidth = 3;
    c.stroke(redSeal);
    const blueSeal = new Path2D();
    blueSeal.rect(660, 540, 160, 100);
    fillPathWithFlag(c, b, blueSeal, 660, 540, 160, 100, 'blue');
    c.stroke(blueSeal);
    const d = ease(clamp01((u - 0.2) * 3));
    const sy = 400 + d * 560;
    c.save();
    c.translate(CX, sy);
    c.rotate(-0.12);
    rrect(c, -90, -260, 180, 160, 14, '#5a3f28', 5);
    rrect(c, -150, -100, 300, 90, 10, '#2a2a30', 5);
    c.restore();
    if (d > 0.97) {
      c.save();
      c.translate(CX, 1060);
      c.rotate(-0.12);
      c.strokeStyle = '#c0261f';
      c.lineWidth = 12;
      c.strokeRect(-250, -70, 500, 140);
      c.fillStyle = '#c0261f';
      c.font = '700 96px "Barlow Condensed", sans-serif';
      c.textAlign = 'center';
      c.fillText('EMBARGO', 0, 32);
      c.textAlign = 'left';
      c.restore();
      ring(c, CX, 1060, 60 + ((t * 300) % 400), '#c0261f', 0.5, 5);
    }
  },
  NUCLEAR_FACILITY_CORE(s) {
    const { c, t, u, b } = s;
    backdrop(s, 0.65);
    ground(s, 1380, 0.02);
    for (const x of [200, 880]) {
      poly(c, [[x - 130, 1380], [x - 80, 800], [x + 80, 800], [x + 130, 1380]], '#c5ccd6', 4);
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.3 + i / 5) % 1;
        c.fillStyle = `rgba(255,255,255,${0.35 * (1 - k)})`;
        c.beginPath();
        c.arc(x + Math.sin(i) * 20, 780 - k * 260, 40 + k * 40, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.beginPath();
    c.arc(CX, 1380, 280, Math.PI, 0);
    fs(c, '#aeb8c6', 5);
    c.beginPath();
    c.arc(CX, 1260, 100, 0, Math.PI * 2);
    fs(c, '#122a2a', 5);
    glowAt(c, CX, 1260, 160 + Math.sin(t * 3) * 14, '#5affb0', 0.8);
    c.strokeStyle = '#d4dae4';
    c.lineWidth = 8;
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.moveTo(CX + i * 30, 1200 - Math.max(0, 1 - u) * 60);
      c.lineTo(CX + i * 30, 1330);
      c.stroke();
    }
    drawMountedFlag(c, b, 540, 1000, 70, t, { mount: 'mast', staffHeight: 180, flip: false, side: 'blue' });
    c.fillStyle = '#ffd24a';
    poly(c, [[CX - 40, 560], [CX + 40, 560], [CX, 640]], '#ffd24a', 4);
  },
  CAPITAL_FLAG_RALLY(s) {
    const { c, t, u, b, r } = s;
    backdrop(s, 0.65);
    ground(s, 1210, 0.04);
    rrect(c, 280, 860, 520, 400, 4, '#d9d2c1', 5);
    c.beginPath();
    c.arc(CX, 860, 150, Math.PI, 0);
    fs(c, '#c6bfae', 5);
    for (let i = 0; i < 6; i++) rrect(c, 310 + i * 80, 910, 36, 310, 3, '#ece6d6', 3);
    drawMountedFlag(c, b, CX, 715, 220, t, { mount: 'pole', staffHeight: 350, side: 'blue' });
    for (const x of [180, 900]) drawMountedFlag(c, b, x, 1255, 60, t, { mount: 'pole', staffHeight: 340, flip: x > 500, side: 'blue' });
    for (let i = 0; i < 12; i++) {
      const cx = 90 + i * 80;
      const cy = 1230 + (i % 2) * 35;
      if (i === 5) soldier(s, b, cx, cy, 0.96, i, 'flag');
      else civilian(s, cx, cy, 0.92, i, i % 2 === 0 ? 'coat' : 'suit', false, i);
    }
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.7 + i * 0.25) % 1;
      const fx = 220 + i * 210;
      const col = i % 2 ? r.highlight : b.highlight;
      for (let a = 0; a < 10; a++) {
        const ang = (a / 10) * Math.PI * 2;
        c.fillStyle = withAlpha(col, 1 - k);
        c.fillRect(fx + Math.cos(ang) * k * 120, 380 + Math.sin(ang) * k * 120 + k * 40, 6, 6);
      }
    }
    void u;
  },
};

function marchBase(s: S, horizon: number) {
  const { c, p } = s;
  backdrop(s, 0.62);
  mountains(s, horizon, shadeHex(LIGHTS[p.light].ground, -0.2), 220, 2.4);
  clouds(s, 340, 4, 0.2);
  ground(s, horizon, 0.03);
  roadBand(s, 1280, 420);
  c.fillStyle = 'rgba(0,0,0,0.08)';
  c.fillRect(0, horizon, SCENE_W, 40);
}

function borderBase(s: S) {
  const { c, t } = s;
  backdrop(s, 0.6);
  mountains(s, 1080, '#566070', 260, 3.8);
  ground(s, 1080, 0.05);
  c.strokeStyle = '#e9edf3';
  c.lineWidth = 6;
  c.setLineDash([30, 22]);
  c.lineDashOffset = -t * 20;
  c.beginPath();
  c.moveTo(CX, 1060);
  c.lineTo(CX, 1700);
  c.stroke();
  c.setLineDash([]);
  drawMountedFlag(c, s.b, 80, 1300, 54, t, { mount: 'pole', staffHeight: 330, side: 'blue' });
  drawMountedFlag(c, s.r, 1000, 1300, 54, t, { mount: 'pole', staffHeight: 330, flip: true, side: 'red' });
}

function warBase(s: S) {
  const { c, t } = s;
  c.fillStyle = '#10141c';
  c.fillRect(0, 0, SCENE_W, SCENE_H);
  const g = c.createLinearGradient(0, 300, 0, 1500);
  g.addColorStop(0, '#1a2230');
  g.addColorStop(1, '#0d1118');
  c.fillStyle = g;
  c.fillRect(60, 300, SCENE_W - 120, 1200);
  drawMountedFlag(c, s.b, 150, 920, 60, t, { mount: 'pole', staffHeight: 330, side: 'blue' });
  drawMountedFlag(c, s.r, 930, 920, 60, t, { mount: 'pole', staffHeight: 330, flip: true, side: 'red' });
}
