/**
 * MW4 Silhouette Cinema Pack — Modular Scene Module (`src/sim/scenes/mw4SilhouetteCinema.ts`)
 *
 * 5-shot continuous trailer grammar locked to cold slate-grey + crimson accents:
 *   1. AERIAL_SQUARE_SCALE       — High diagonal god-view over packed plaza & TELs
 *   2. MOTORCADE_STREET_TRACK    — Low bumper-height tracking shot with crowd motion blur
 *   3. GENERALS_BALCONY_SYMMETRY — Dead-center 3-tier symmetrical silhouettes
 *   4. PODIUM_SILHOUETTE_CLOSEUP — Tight low-angle rim-lit bust (0.4s silence drop)
 *   5. OTS_SQUARE_REVEAL         — Over-the-shoulder scale payoff over entire square
 *
 * Follows selective Warhammer 40k brutalist monumental scale for capital/parade beats,
 * 9:16 vertical safe zones (focal points inside y=192..1410, clear of right 15% x>918),
 * zero shadowBlur, and zero state leaks (strict save()/restore() discipline).
 */

export const MW4_PALETTE = {
  ink: '#15191F',
  deepShadow: '#0E1217',
  slateDark: '#262E38',
  slateMid: '#4A5562',
  slateLight: '#7D8A96',
  mist: '#B8C2CC',
  rimLight: '#E6EEF5',
  crimson: '#B92A2A',
  crimsonDark: '#781818',
  crimsonGlow: 'rgba(185, 42, 42, 0.24)',
} as const;

export const MW4_SAFE_ZONE = {
  topY: 192,
  bottomY: 1410,
  rightX: 918,
  w: 1080,
  h: 1920,
} as const;

export interface Mw4SceneContext {
  c: CanvasRenderingContext2D;
  t: number;
  u: number;
  progress?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);

function drawSlateSkyAndMist(c: CanvasRenderingContext2D, t: number, intensity = 1) {
  const sky = c.createLinearGradient(0, 0, 0, 1480);
  sky.addColorStop(0, '#1C222B');
  sky.addColorStop(0.42, '#3A4450');
  sky.addColorStop(0.78, '#586472');
  sky.addColorStop(1, '#20262F');
  c.fillStyle = sky;
  c.fillRect(-40, -40, 1160, 2000);

  // Drifting low-contrast mist bands
  c.save();
  for (let i = 0; i < 4; i++) {
    const y = 320 + i * 240 + Math.sin(t * 0.4 + i * 1.7) * 18;
    const xShift = ((t * (14 + i * 7)) % 520) - 260;
    const mg = c.createRadialGradient(540 + xShift, y, 40, 540 + xShift, y, 640);
    mg.addColorStop(0, `rgba(184, 194, 204, ${0.11 * intensity})`);
    mg.addColorStop(1, 'rgba(184, 194, 204, 0)');
    c.fillStyle = mg;
    c.fillRect(-40, y - 220, 1160, 440);
  }
  c.restore();
}

function drawVerticalBanner(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: number, phase = 0) {
  const sway = Math.sin(t * 2.1 + phase) * 5;
  c.save();
  c.fillStyle = MW4_PALETTE.crimsonDark;
  c.strokeStyle = MW4_PALETTE.ink;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + w, y);
  c.quadraticCurveTo(x + w + sway * 0.6, y + h * 0.55, x + w + sway, y + h);
  c.lineTo(x + sway, y + h - 14);
  c.quadraticCurveTo(x + sway * 0.5, y + h * 0.5, x, y);
  c.closePath();
  c.fill();
  c.stroke();

  // Subtle folded highlight
  c.fillStyle = MW4_PALETTE.crimson;
  c.beginPath();
  c.moveTo(x + w * 0.22, y + 6);
  c.lineTo(x + w * 0.56, y + 6);
  c.lineTo(x + w * 0.52 + sway * 0.85, y + h - 12);
  c.lineTo(x + w * 0.2 + sway * 0.85, y + h - 14);
  c.closePath();
  c.fill();
  c.restore();
}

function drawSearchlightCone(
  c: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  angle: number,
  length: number,
  spread: number,
  alpha: number,
) {
  c.save();
  c.translate(ox, oy);
  c.rotate(angle);
  const g = c.createLinearGradient(0, 0, 0, -length);
  g.addColorStop(0, `rgba(230, 238, 245, ${alpha})`);
  g.addColorStop(0.65, `rgba(184, 194, 204, ${alpha * 0.35})`);
  g.addColorStop(1, 'rgba(184, 194, 204, 0)');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-12, 0);
  c.lineTo(-spread, -length);
  c.lineTo(spread, -length);
  c.lineTo(12, 0);
  c.closePath();
  c.fill();
  c.restore();
}

function drawAtmosphericMotes(c: CanvasRenderingContext2D, t: number, count = 26) {
  c.save();
  for (let i = 0; i < count; i++) {
    const seed = i * 97.31;
    const x = ((seed * 13.7 + t * (16 + (i % 5) * 6)) % 1080);
    const y = ((seed * 7.3 - t * (12 + (i % 4) * 5)) % 1620 + 1620) % 1620;
    const r = 1.4 + (i % 3) * 1.1;
    const a = 0.14 + 0.14 * Math.sin(t * 2.3 + i);
    c.fillStyle = i % 7 === 0 ? `rgba(185, 42, 42, ${a})` : `rgba(230, 238, 245, ${a})`;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawCinemaVignette(c: CanvasRenderingContext2D, strength = 0.58) {
  const v = c.createRadialGradient(540, 760, 220, 540, 900, 1180);
  v.addColorStop(0, 'rgba(14, 18, 23, 0)');
  v.addColorStop(1, `rgba(14, 18, 23, ${strength})`);
  c.fillStyle = v;
  c.fillRect(0, 0, 1080, 1920);
}

/**
 * 1. AERIAL_SQUARE_SCALE — High diagonal god-view over packed plaza & rolling TELs
 */
export function drawAerialSquareScale(s: Mw4SceneContext): void {
  const { c, t, u } = s;
  const k = clamp01(u);
  const zoom = 1 + easeOutCubic(k) * 0.065;

  c.save();
  drawSlateSkyAndMist(c, t, 1.0);

  c.translate(540, 820);
  c.scale(zoom, zoom);
  c.translate(-540, -820);

  // Monumental brutalist citadel upper edge
  c.fillStyle = MW4_PALETTE.slateDark;
  c.strokeStyle = MW4_PALETTE.ink;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-20, 0);
  c.lineTo(1100, 0);
  c.lineTo(1100, 560);
  c.lineTo(-20, 760);
  c.closePath();
  c.fill();
  c.stroke();

  // Giant stepped central monolith tower
  c.fillStyle = MW4_PALETTE.slateMid;
  c.fillRect(290, 0, 320, 520);
  c.strokeRect(290, 0, 320, 520);
  c.fillStyle = MW4_PALETTE.slateDark;
  c.fillRect(350, 0, 200, 440);
  c.strokeRect(350, 0, 200, 440);

  // Twin vertical crimson banners
  drawVerticalBanner(c, 315, 195, 58, 250, t, 0.2);
  drawVerticalBanner(c, 535, 195, 58, 250, t, 1.4);

  // Packed plaza concrete plane
  c.fillStyle = '#606B78';
  c.beginPath();
  c.moveTo(-40, 620);
  c.lineTo(1120, 440);
  c.lineTo(1120, 1960);
  c.lineTo(-40, 1960);
  c.closePath();
  c.fill();

  // Diagonal boulevard road
  c.fillStyle = '#333C46';
  c.strokeStyle = MW4_PALETTE.ink;
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(-40, 780);
  c.lineTo(1120, 1340);
  c.lineTo(1120, 1660);
  c.lineTo(-40, 1080);
  c.closePath();
  c.fill();
  c.stroke();

  // Rolling TEL missile truck convoy along diagonal axis
  const travel = (t * 48) % 240;
  for (let i = 0; i < 6; i++) {
    const px = 40 + i * 195 + travel * 0.8;
    const py = 860 + i * 98 + travel * 0.4;
    c.save();
    c.translate(px, py);
    c.rotate(0.46);
    // Shadow
    c.fillStyle = 'rgba(14, 18, 23, 0.48)';
    c.fillRect(-52, 16, 128, 30);
    // Chassis
    c.fillStyle = MW4_PALETTE.slateDark;
    c.strokeStyle = MW4_PALETTE.ink;
    c.lineWidth = 3;
    c.fillRect(-60, -14, 128, 34);
    c.strokeRect(-60, -14, 128, 34);
    // Canister
    c.fillStyle = MW4_PALETTE.slateLight;
    c.fillRect(-44, -28, 96, 20);
    c.strokeRect(-44, -28, 96, 20);
    c.restore();
  }

  // Symmetrical infantry formation blocks
  c.fillStyle = MW4_PALETTE.ink;
  for (let b = 0; b < 5; b++) {
    const bx = 540 + b * 120 - (b % 2) * 180;
    const by = 660 + b * 75;
    for (let r = 0; r < 5; r++) {
      for (let col = 0; col < 10; col++) {
        c.fillRect(bx + col * 11, by + r * 11, 5, 8);
      }
    }
  }

  // Foreground watchtower silhouette with crimson banner
  c.fillStyle = MW4_PALETTE.slateDark;
  c.strokeStyle = MW4_PALETTE.ink;
  c.lineWidth = 5;
  c.fillRect(-20, 1260, 290, 700);
  c.strokeRect(-20, 1260, 290, 700);
  drawVerticalBanner(c, 160, 1300, 62, 260, t, 2.3);

  drawAtmosphericMotes(c, t, 24);
  drawCinemaVignette(c, 0.52);
  c.restore();
}

/**
 * 2. MOTORCADE_STREET_TRACK — Low bumper-height tracking shot + crowd motion blur
 */
export function drawMotorcadeStreetTrack(s: Mw4SceneContext): void {
  const { c, t, u } = s;
  const k = clamp01(u);
  const bumpY = Math.sin(t * 16) * 2.2;

  c.save();
  drawSlateSkyAndMist(c, t, 0.9);

  // Receding brutalist avenue walls
  const parallax = (t * 60) % 220;
  c.fillStyle = MW4_PALETTE.slateDark;
  c.strokeStyle = MW4_PALETTE.ink;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(660, 680);
  c.lineTo(660, 1080);
  c.lineTo(0, 1380);
  c.closePath();
  c.fill();
  c.stroke();

  for (let i = 0; i < 4; i++) {
    const px = 60 + i * 165 - parallax * 0.25;
    if (px < -40 || px > 620) continue;
    const h = 360 - i * 65;
    drawVerticalBanner(c, px, 220 + i * 95, Math.max(18, 52 - i * 9), h, t, i * 0.9);
  }

  // Wet asphalt road plane
  const road = c.createLinearGradient(0, 980, 0, 1920);
  road.addColorStop(0, '#2A313A');
  road.addColorStop(0.55, '#191E24');
  road.addColorStop(1, '#0F1318');
  c.fillStyle = road;
  c.fillRect(0, 980, 1080, 940);

  // Crimson reflection streaks on wet road
  c.fillStyle = 'rgba(185, 42, 42, 0.22)';
  c.fillRect(280, 1040, 260, 18);
  c.fillRect(360, 1180, 320, 14);

  // Hero armored sedan motorcade pushing toward lens
  c.save();
  const carScale = 0.96 + easeOutCubic(k) * 0.14;
  c.translate(390, 1090 + bumpY);
  c.scale(carScale, carScale);
  c.fillStyle = MW4_PALETTE.ink;
  c.strokeStyle = MW4_PALETTE.slateLight;
  c.lineWidth = 3;
  // Sedan hull
  c.beginPath();
  c.moveTo(-360, 40);
  c.lineTo(-340, -70);
  c.lineTo(-160, -145);
  c.lineTo(180, -135);
  c.lineTo(295, -55);
  c.lineTo(310, 60);
  c.lineTo(-350, 75);
  c.closePath();
  c.fill();
  c.stroke();

  // Headlight rim glow
  const hl = c.createRadialGradient(-300, 10, 10, -300, 10, 220);
  hl.addColorStop(0, 'rgba(230, 238, 245, 0.65)');
  hl.addColorStop(1, 'rgba(230, 238, 245, 0)');
  c.fillStyle = hl;
  c.beginPath();
  c.arc(-300, 10, 220, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // Escorting guard silhouettes striding right
  for (let i = 0; i < 3; i++) {
    const gx = 760 + i * 76 + Math.sin(t * 2 + i) * 6;
    const gy = 980 + Math.abs(Math.sin(t * 8 + i)) * 8;
    c.fillStyle = MW4_PALETTE.ink;
    c.strokeStyle = MW4_PALETTE.slateLight;
    c.lineWidth = 2;
    c.fillRect(gx - 22, gy - 110, 44, 150);
    c.beginPath();
    c.arc(gx, gy - 134, 22, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }

  // Foreground crowd silhouette motion-blur streaks
  c.fillStyle = 'rgba(14, 18, 23, 0.86)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 290 - t * 480) % 1460 + 1460) % 1460 - 190;
    c.beginPath();
    c.ellipse(cx, 1540 + (i % 2) * 35, 95, 210, -0.18, 0, Math.PI * 2);
    c.fill();
  }

  drawAtmosphericMotes(c, t, 20);
  drawCinemaVignette(c, 0.6);
  c.restore();
}

/**
 * 3. GENERALS_BALCONY_SYMMETRY — Dead-center 3-tier symmetrical power geometry
 */
export function drawGeneralsBalconySymmetry(s: Mw4SceneContext): void {
  const { c, t, u } = s;
  const k = clamp01(u);
  const zoom = 1 + easeOutCubic(k) * 0.055;

  c.save();
  drawSlateSkyAndMist(c, t, 1.0);

  c.translate(540, 860);
  c.scale(zoom, zoom);
  c.translate(-540, -860);

  // Sweeping searchlights behind balcony
  drawSearchlightCone(c, 220, 900, -0.28 + Math.sin(t * 0.7) * 0.14, 1100, 120, 0.14);
  drawSearchlightCone(c, 860, 900, 0.28 - Math.sin(t * 0.7) * 0.14, 1100, 120, 0.14);

  // Flanking brutalist stone pillars + crimson banners
  c.fillStyle = MW4_PALETTE.slateDark;
  c.strokeStyle = MW4_PALETTE.ink;
  c.lineWidth = 5;
  c.fillRect(-10, 0, 175, 1920);
  c.strokeRect(-10, 0, 175, 1920);
  c.fillRect(915, 0, 175, 1920);
  c.strokeRect(915, 0, 175, 1920);
  drawVerticalBanner(c, 18, 0, 108, 920, t, 0.3);
  drawVerticalBanner(c, 954, 0, 108, 920, t, 0.3);

  // 3 symmetrical stepped stone balconies + uniformed silhouettes
  const tiers = [
    { y: 690, count: 9, scale: 0.68, w: 680 },
    { y: 940, count: 7, scale: 0.86, w: 760 },
    { y: 1210, count: 5, scale: 1.08, w: 840 },
  ];

  tiers.forEach((tier, ti) => {
    // Officer silhouettes standing behind balustrade
    for (let i = 0; i < tier.count; i++) {
      const frac = tier.count === 1 ? 0.5 : i / (tier.count - 1);
      const px = 540 + (frac - 0.5) * (tier.w - 110);
      const py = tier.y;
      const sc = tier.scale;
      c.save();
      c.translate(px, py);
      c.scale(sc, sc);
      // Shoulders
      c.fillStyle = MW4_PALETTE.ink;
      c.strokeStyle = ti === 2 ? MW4_PALETTE.rimLight : MW4_PALETTE.slateLight;
      c.lineWidth = ti === 2 ? 2.4 : 1.5;
      c.beginPath();
      c.moveTo(-42, 0);
      c.lineTo(-38, -82);
      c.lineTo(0, -96);
      c.lineTo(38, -82);
      c.lineTo(42, 0);
      c.closePath();
      c.fill();
      c.stroke();
      // Peaked cap silhouette
      c.beginPath();
      c.arc(0, -122, 18, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(0, -138, 28, 10, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.restore();
    }

    // Carved stone balustrade
    c.fillStyle = MW4_PALETTE.slateMid;
    c.strokeStyle = MW4_PALETTE.ink;
    c.lineWidth = 4;
    c.fillRect(540 - tier.w / 2, tier.y - 6, tier.w, 120);
    c.strokeRect(540 - tier.w / 2, tier.y - 6, tier.w, 120);
    c.fillStyle = MW4_PALETTE.slateDark;
    c.fillRect(540 - tier.w / 2, tier.y + 114, tier.w, 160);
    c.strokeRect(540 - tier.w / 2, tier.y + 114, tier.w, 160);
  });

  drawAtmosphericMotes(c, t, 22);
  drawCinemaVignette(c, 0.56);
  c.restore();
}

/**
 * 4. PODIUM_SILHOUETTE_CLOSEUP — Tight backlit bust between 3 mics (0.4s silence drop)
 */
export function drawPodiumSilhouetteCloseup(s: Mw4SceneContext): void {
  const { c, t, u } = s;
  const k = clamp01(u);
  const zoom = 1 + easeOutCubic(k) * 0.08;
  const breathe = Math.sin(t * 1.4) * 3;

  c.save();
  drawSlateSkyAndMist(c, t, 1.2);

  // Subtle crimson tension pulse behind the fog
  const pulse = 0.22 + 0.08 * Math.sin(t * 3.1);
  const cg = c.createRadialGradient(540, 740, 60, 540, 740, 560);
  cg.addColorStop(0, `rgba(185, 42, 42, ${pulse})`);
  cg.addColorStop(1, 'rgba(185, 42, 42, 0)');
  c.fillStyle = cg;
  c.fillRect(0, 0, 1080, 1920);

  // Cold backlight halo
  const back = c.createRadialGradient(540, 690, 90, 540, 690, 440);
  back.addColorStop(0, 'rgba(230, 238, 245, 0.52)');
  back.addColorStop(1, 'rgba(230, 238, 245, 0)');
  c.fillStyle = back;
  c.beginPath();
  c.arc(540, 690, 440, 0, Math.PI * 2);
  c.fill();

  c.translate(540, 820 + breathe);
  c.scale(zoom, zoom);
  c.translate(-540, -820);

  // Commander bust silhouette with crisp white rim-light
  c.fillStyle = MW4_PALETTE.deepShadow;
  c.strokeStyle = MW4_PALETTE.rimLight;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(155, 1340);
  c.lineTo(185, 920);
  c.quadraticCurveTo(220, 790, 420, 755);
  c.lineTo(455, 700);
  c.lineTo(625, 700);
  c.lineTo(660, 755);
  c.quadraticCurveTo(860, 790, 895, 920);
  c.lineTo(925, 1340);
  c.closePath();
  c.fill();
  c.stroke();

  // Head & peaked cap
  c.beginPath();
  c.ellipse(540, 560, 112, 138, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.ellipse(540, 445, 185, 68, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  // 3 vintage microphones symmetrically framing chest
  const mics = [
    { x: 350, y: 1020, tilt: -0.14 },
    { x: 540, y: 1055, tilt: 0 },
    { x: 730, y: 1020, tilt: 0.14 },
  ];
  mics.forEach((m) => {
    c.save();
    c.translate(m.x, m.y);
    c.rotate(m.tilt);
    c.fillStyle = MW4_PALETTE.slateDark;
    c.strokeStyle = MW4_PALETTE.rimLight;
    c.lineWidth = 3;
    c.fillRect(-10, 60, 20, 320);
    c.strokeRect(-10, 60, 20, 320);
    c.fillStyle = MW4_PALETTE.slateLight;
    c.beginPath();
    c.roundRect(-42, -90, 84, 155, 36);
    c.fill();
    c.stroke();
    c.strokeStyle = MW4_PALETTE.ink;
    for (let gy = -60; gy <= 35; gy += 22) {
      c.beginPath();
      c.moveTo(-34, gy);
      c.lineTo(34, gy);
      c.stroke();
    }
    c.restore();
  });

  // Heavy brutalist stone podium base
  c.fillStyle = MW4_PALETTE.slateMid;
  c.strokeStyle = MW4_PALETTE.ink;
  c.lineWidth = 5;
  c.fillRect(140, 1320, 800, 600);
  c.strokeRect(140, 1320, 800, 600);

  drawAtmosphericMotes(c, t, 28);
  drawCinemaVignette(c, 0.66);
  c.restore();
}

/**
 * 5. OTS_SQUARE_REVEAL — Over-the-shoulder scale payoff looking down over packed square
 */
export function drawOtsSquareReveal(s: Mw4SceneContext): void {
  const { c, t, u } = s;
  const k = clamp01(u);
  const pull = 1.08 - easeOutCubic(k) * 0.08;

  c.save();
  drawSlateSkyAndMist(c, t, 1.0);

  c.translate(540, 880);
  c.scale(pull, pull);
  c.translate(-540, -880);

  // Far horizon towers & sweeping searchlights
  drawSearchlightCone(c, 190, 620, 0.35 + Math.sin(t * 0.6) * 0.1, 860, 95, 0.16);
  drawSearchlightCone(c, 890, 620, -0.35 - Math.sin(t * 0.6) * 0.1, 860, 95, 0.16);

  c.fillStyle = MW4_PALETTE.slateDark;
  c.strokeStyle = MW4_PALETTE.ink;
  c.lineWidth = 4;
  c.fillRect(0, 120, 260, 620);
  c.fillRect(820, 210, 260, 530);
  c.fillRect(260, 320, 560, 420);
  drawVerticalBanner(c, 70, 210, 58, 250, t, 0.5);
  drawVerticalBanner(c, 920, 290, 54, 220, t, 1.7);

  // Packed square far below
  c.fillStyle = '#505B68';
  c.fillRect(0, 680, 1080, 760);

  // Rolling TEL lane
  c.fillStyle = '#2B333C';
  c.beginPath();
  c.moveTo(0, 1080);
  c.lineTo(1080, 720);
  c.lineTo(1080, 920);
  c.lineTo(0, 1320);
  c.closePath();
  c.fill();

  const shift = (t * 42) % 210;
  for (let i = 0; i < 6; i++) {
    const px = 90 + i * 190 + shift * 0.65;
    const py = 1130 - i * 62 - shift * 0.22;
    c.save();
    c.translate(px, py);
    c.rotate(-0.32);
    c.fillStyle = MW4_PALETTE.slateDark;
    c.strokeStyle = MW4_PALETTE.ink;
    c.lineWidth = 2.5;
    c.fillRect(-44, -12, 92, 26);
    c.strokeRect(-44, -12, 92, 26);
    c.fillStyle = MW4_PALETTE.slateLight;
    c.fillRect(-34, -22, 68, 14);
    c.restore();
  }

  // Crowd blocks below
  c.fillStyle = MW4_PALETTE.ink;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 22; col++) {
      c.fillRect(420 + col * 28, 1140 + r * 26 - col * 3, 6, 12);
    }
  }

  // Stone balustrade foreground rail
  c.fillStyle = MW4_PALETTE.slateMid;
  c.strokeStyle = MW4_PALETTE.ink;
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(-20, 1260);
  c.lineTo(1100, 1540);
  c.lineTo(1100, 1940);
  c.lineTo(-20, 1940);
  c.closePath();
  c.fill();
  c.stroke();

  // Foreground over-the-shoulder commander silhouette (hand resting firmly on balustrade)
  c.fillStyle = MW4_PALETTE.deepShadow;
  c.strokeStyle = MW4_PALETTE.rimLight;
  c.lineWidth = 3.5;
  c.beginPath();
  c.moveTo(40, 1940);
  c.lineTo(80, 1120);
  c.quadraticCurveTo(100, 990, 265, 955);
  c.lineTo(385, 965);
  c.quadraticCurveTo(510, 1020, 560, 1180);
  c.lineTo(665, 1365);
  c.lineTo(595, 1410);
  c.lineTo(485, 1260);
  c.lineTo(495, 1940);
  c.closePath();
  c.fill();
  c.stroke();

  // Commander head / cap from behind
  c.beginPath();
  c.arc(295, 845, 78, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.ellipse(305, 775, 118, 42, -0.1, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  drawAtmosphericMotes(c, t, 26);
  drawCinemaVignette(c, 0.54);
  c.restore();
}

export const MW4_SILHOUETTE_SCENES = {
  AERIAL_SQUARE_SCALE: drawAerialSquareScale,
  MOTORCADE_STREET_TRACK: drawMotorcadeStreetTrack,
  GENERALS_BALCONY_SYMMETRY: drawGeneralsBalconySymmetry,
  PODIUM_SILHOUETTE_CLOSEUP: drawPodiumSilhouetteCloseup,
  OTS_SQUARE_REVEAL: drawOtsSquareReveal,
} as const;
