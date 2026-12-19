/**
 * WWII Historical Theater Pack — Modular Scene Module (`src/sim/scenes/ww2Theater.ts`)
 *
 * 4 cohesive 9:16 vertical tactical scenes wired directly to `public/assets/ww2/`
 * via `getWw2AssetImage()` (with crisp ink fallback silhouettes if an image is still loading):
 *   1. WW2_TANK_COLUMN_PUSH      — Heavy Tiger / Sherman / halftrack armor push + rifleman flank
 *   2. WW2_DOGFIGHT_BOMBER_ESCORT — Spitfire intercepting twin-engine bomber formation through flak
 *   3. WW2_PACIFIC_FLEET_LINE    — Wooden-deck carrier & dreadnought battleship line-of-battle
 *   4. WW2_NORMANDY_MG_NEST      — Crouching paratrooper SMG + tripod MG suppression through mud/smoke
 *
 * Follows 9:16 vertical safe zones (focal action y=192..1410, clear of right 15% x>918),
 * zero shadowBlur, and strict save()/restore() discipline.
 */

import { drawCleanMattePlate, getWw2AssetImage, type Ww2AssetKey } from '../rigLoader';
import { drawGrounded } from '../smart2d';

export const WW2_PALETTE = {
  ink: '#15191F',
  skyTop: '#232931',
  skyHorizon: '#5C6158',
  haze: '#8B8E7F',
  groundDark: '#262922',
  groundMid: '#3C4034',
  waterDeep: '#1B2834',
  waterMid: '#2D4152',
  waterFoam: '#A8BCC7',
  olive: '#565E44',
  flakOrange: '#D97B29',
  tracer: '#F5D66B',
  crimson: '#A82A2A',
} as const;

export interface Ww2SceneContext {
  c: CanvasRenderingContext2D;
  t: number;
  u: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function drawWw2Sprite(
  c: CanvasRenderingContext2D,
  key: Ww2AssetKey,
  cx: number,
  by: number,
  targetW: number,
  flipX = false,
  alpha = 1,
): boolean {
  const img = getWw2AssetImage(key);
  if (!img || !img.naturalWidth) return false;
  const h = (img.naturalHeight / img.naturalWidth) * targetW;
  c.save();
  c.globalAlpha = alpha;
  c.translate(cx, by);
  if (flipX) c.scale(-1, 1);
  c.drawImage(img, -targetW * 0.5, -h, targetW, h);
  c.restore();
  return true;
}

function drawGroundShadow(c: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, a = 0.42) {
  c.save();
  c.fillStyle = `rgba(10,12,16,${a})`;
  c.beginPath();
  c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawSmokePuff(c: CanvasRenderingContext2D, x: number, y: number, r: number, a = 0.35) {
  c.save();
  c.fillStyle = `rgba(28,32,36,${a})`;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = `rgba(92,96,88,${a * 0.55})`;
  c.beginPath();
  c.arc(x - r * 0.25, y - r * 0.22, r * 0.58, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawTankFallback(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  hullColor: string,
  turretColor: string,
  isHalftrack = false,
) {
  c.strokeStyle = WW2_PALETTE.ink;
  c.lineWidth = Math.max(3, w * 0.012);
  c.lineJoin = 'round';
  // Tracks / road wheels
  c.fillStyle = '#1b1f1b';
  c.beginPath();
  c.roundRect(-w * 0.48, -h * 0.34, w * 0.96, h * 0.34, h * 0.16);
  c.fill();
  c.stroke();
  c.fillStyle = '#363b33';
  const wheels = isHalftrack ? 4 : 6;
  for (let i = 0; i < wheels; i++) {
    const wx = -w * 0.36 + (i / (wheels - 1)) * w * 0.72;
    c.beginPath();
    c.arc(wx, -h * 0.17, h * 0.11, 0, Math.PI * 2);
    c.fill();
  }
  // Sloped armored hull
  c.fillStyle = hullColor;
  c.beginPath();
  c.moveTo(-w * 0.46, -h * 0.28);
  c.lineTo(-w * 0.38, -h * 0.62);
  c.lineTo(w * 0.34, -h * 0.62);
  c.lineTo(w * 0.47, -h * 0.32);
  c.closePath();
  c.fill();
  c.stroke();
  if (!isHalftrack) {
    // Main turret + cupola + barrel
    c.fillStyle = turretColor;
    c.beginPath();
    c.roundRect(-w * 0.22, -h * 0.95, w * 0.42, h * 0.36, h * 0.08);
    c.fill();
    c.stroke();
    c.fillStyle = '#2d3228';
    c.fillRect(w * 0.18, -h * 0.81, w * 0.42, h * 0.09);
    c.strokeRect(w * 0.18, -h * 0.81, w * 0.42, h * 0.09);
  } else {
    c.fillStyle = turretColor;
    c.fillRect(-w * 0.05, -h * 0.84, w * 0.24, h * 0.22);
    c.strokeRect(-w * 0.05, -h * 0.84, w * 0.24, h * 0.22);
  }
}

function drawSoldierFallback(c: CanvasRenderingContext2D, h: number, coat: string, crouching = false) {
  const s = h / 160;
  c.strokeStyle = WW2_PALETTE.ink;
  c.lineWidth = 3.5;
  c.fillStyle = coat;
  c.beginPath();
  if (crouching) {
    c.moveTo(-26 * s, 0);
    c.lineTo(-22 * s, -68 * s);
    c.lineTo(18 * s, -84 * s);
    c.lineTo(36 * s, -36 * s);
    c.lineTo(28 * s, 0);
    c.closePath();
  } else {
    c.moveTo(-22 * s, 0);
    c.lineTo(-18 * s, -118 * s);
    c.lineTo(20 * s, -118 * s);
    c.lineTo(26 * s, 0);
    c.lineTo(8 * s, 0);
    c.lineTo(2 * s, -58 * s);
    c.lineTo(-4 * s, -58 * s);
    c.lineTo(-8 * s, 0);
    c.closePath();
  }
  c.fill();
  c.stroke();
  const hy = crouching ? -102 * s : -136 * s;
  c.fillStyle = '#3b4232';
  c.beginPath();
  c.arc(2 * s, hy, 18 * s, Math.PI, 0);
  c.lineTo(22 * s, hy + 4 * s);
  c.lineTo(-18 * s, hy + 4 * s);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = '#191d1a';
  c.fillRect(10 * s, hy + 28 * s, 68 * s, 7 * s);
}

function drawPropPlaneFallback(c: CanvasRenderingContext2D, cx: number, cy: number, w: number, isBomber: boolean, alpha: number) {
  c.save();
  c.globalAlpha = alpha;
  c.translate(cx, cy);
  c.fillStyle = isBomber ? '#3a4245' : '#4a5443';
  c.strokeStyle = WW2_PALETTE.ink;
  c.lineWidth = 3.5;
  // Fuselage
  c.beginPath();
  c.ellipse(0, 0, w * 0.44, w * (isBomber ? 0.08 : 0.065), 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  // Tail fin
  c.beginPath();
  c.moveTo(-w * 0.36, -w * 0.03);
  c.lineTo(-w * 0.46, -w * 0.16);
  c.lineTo(-w * 0.28, -w * 0.05);
  c.closePath();
  c.fill();
  c.stroke();
  // Wing sweep
  c.fillStyle = isBomber ? '#505a5d' : '#5f6954';
  c.beginPath();
  c.moveTo(-w * 0.08, 0);
  c.lineTo(w * 0.14, -w * 0.02);
  c.lineTo(-w * 0.04, w * (isBomber ? 0.13 : 0.09));
  c.lineTo(-w * 0.2, w * (isBomber ? 0.11 : 0.07));
  c.closePath();
  c.fill();
  c.stroke();
  // Canopy glint
  c.fillStyle = '#9db7c4';
  c.beginPath();
  c.ellipse(w * 0.08, -w * 0.055, w * 0.09, w * 0.028, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

export const WW2_THEATER_SCENES = {
  WW2_TANK_COLUMN_PUSH(s: Ww2SceneContext) {
    const { c, t, u } = s;
    c.save();

    // Overcast war-torn European sky
    const sky = c.createLinearGradient(0, 0, 0, 1060);
    sky.addColorStop(0, WW2_PALETTE.skyTop);
    sky.addColorStop(0.65, WW2_PALETTE.skyHorizon);
    sky.addColorStop(1, WW2_PALETTE.haze);
    c.fillStyle = sky;
    c.fillRect(0, 0, 1080, 1920);

    // Distant horizon ridge silhouette
    drawCleanMattePlate(c, 'ww2', 1080, 1920, 0.88);
    c.fillStyle = '#333830';
    c.beginPath();
    c.moveTo(0, 1020);
    for (let x = 0; x <= 1080; x += 90) {
      const y = 940 + Math.sin(x * 0.008 + 1.2) * 38 + Math.cos(x * 0.021) * 18;
      c.lineTo(x, y);
    }
    c.lineTo(1080, 1920);
    c.lineTo(0, 1920);
    c.closePath();
    c.fill();

    // Distant rolling battlefield smoke plumes
    for (let i = 0; i < 6; i++) {
      const px = ((i * 210 + t * 14) % 1240) - 80;
      const py = 870 - (i % 3) * 45 - Math.sin(t * 0.7 + i) * 16;
      drawSmokePuff(c, px, py, 64 + (i % 3) * 28, 0.3);
    }

    // Muddy road & battlefield ground plane
    const gnd = c.createLinearGradient(0, 990, 0, 1920);
    gnd.addColorStop(0, WW2_PALETTE.groundMid);
    gnd.addColorStop(0.55, WW2_PALETTE.groundDark);
    gnd.addColorStop(1, WW2_PALETTE.ink);
    c.fillStyle = gnd;
    c.fillRect(0, 990, 1080, 930);

    // Perspective track ruts
    c.strokeStyle = 'rgba(18,20,16,0.55)';
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(0, 1215);
    c.lineTo(1080, 1245);
    c.moveTo(0, 1295);
    c.lineTo(1080, 1340);
    c.stroke();

    // Armored column advancing right-to-left or left-to-right within safe zone
    const scroll = (u * 130) % 260;
    const tigerX = 335 + scroll * 0.35;
    const shermanX = 760 - scroll * 0.18;
    const halftrackX = 185 + scroll * 0.25;

    // Far halftrack
    drawGroundShadow(c, halftrackX, 1096, 120, 18, 0.36);
    if (!drawWw2Sprite(c, 'halftrack', halftrackX, 1098, 250)) {
      drawGrounded(c, halftrackX, 1096, (g) => drawTankFallback(g, 220, 92, '#4d5440', '#5e654e', true));
    }

    // Lead Sherman pushing in middle-ground (flipped left to face Tiger)
    drawGroundShadow(c, shermanX, 1188, 175, 26, 0.48);
    if (!drawWw2Sprite(c, 'sherman', shermanX, 1190, 355, true)) {
      drawGrounded(c, shermanX, 1188, (g) => drawTankFallback(g, 300, 138, WW2_PALETTE.olive, '#687153'), { flipX: true });
    }

    // Hero Tiger heavy tank foreground left
    const bounce = Math.sin(t * 9.5) * 2.5;
    drawGroundShadow(c, tigerX, 1326, 225, 34, 0.56);
    if (!drawWw2Sprite(c, 'tiger', tigerX, 1326 + bounce, 470, false)) {
      drawGrounded(c, tigerX, 1326 + bounce, (g) => drawTankFallback(g, 390, 172, '#4B5042', '#5e6454'));
    }

    // Periodic cannon muzzle flash on Tiger barrel
    const fireCycle = (t * 0.75) % 1;
    if (fireCycle < 0.08) {
      const fx = tigerX + 242;
      const fy = 1208 + bounce;
      const r = (1 - fireCycle / 0.08) * 58;
      c.fillStyle = WW2_PALETTE.flakOrange;
      c.beginPath();
      c.ellipse(fx + r * 0.5, fy, r * 1.4, r * 0.48, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = WW2_PALETTE.tracer;
      c.beginPath();
      c.ellipse(fx + r * 0.25, fy, r * 0.7, r * 0.24, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Foreground infantry flank silhouette
    drawGroundShadow(c, 152, 1384, 48, 12, 0.5);
    if (!drawWw2Sprite(c, 'rifleman', 152, 1384, 155, false, 0.96)) {
      drawGrounded(c, 152, 1384, (g) => drawSoldierFallback(g, 190, '#49523c'));
    }

    // Rising embers / ash particles
    c.fillStyle = WW2_PALETTE.flakOrange;
    for (let i = 0; i < 20; i++) {
      const ex = ((i * 113 + t * (48 + (i % 5) * 14)) % 1120) - 20;
      const ey = 1390 - ((t * 60 + i * 71) % 760);
      c.globalAlpha = 0.25 + (i % 4) * 0.14;
      c.fillRect(ex, ey, 3, 3);
    }
    c.globalAlpha = 1;
    c.restore();
  },

  WW2_DOGFIGHT_BOMBER_ESCORT(s: Ww2SceneContext) {
    const { c, t, u } = s;
    c.save();

    const sky = c.createLinearGradient(0, 0, 0, 1920);
    sky.addColorStop(0, '#1D2733');
    sky.addColorStop(0.55, '#4A5A68');
    sky.addColorStop(1, '#8D9BA3');
    c.fillStyle = sky;
    c.fillRect(0, 0, 1080, 1920);

    // Cloud strata moving diagonally
    for (let i = 0; i < 7; i++) {
      const cx = ((i * 220 - t * (34 + (i % 3) * 18)) % 1400) + 1200;
      const wrapped = ((cx % 1440) + 1440) % 1440 - 180;
      const cy = 320 + i * 190;
      c.fillStyle = 'rgba(218,226,232,0.16)';
      c.beginPath();
      c.ellipse(wrapped, cy, 240 + (i % 3) * 70, 52 + (i % 2) * 24, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Flak bursts across safe zone
    for (let i = 0; i < 5; i++) {
      const p = (t * 0.9 + i * 0.37) % 1;
      const fx = 180 + ((i * 197) % 690);
      const fy = 420 + ((i * 231) % 720);
      const r = 18 + p * 54;
      c.fillStyle = `rgba(20,22,26,${(1 - p) * 0.72})`;
      c.beginPath();
      c.arc(fx, fy, r, 0, Math.PI * 2);
      c.fill();
      if (p < 0.16) {
        c.fillStyle = `rgba(245,190,90,${1 - p / 0.16})`;
        c.beginPath();
        c.arc(fx, fy, r * 0.42, 0, Math.PI * 2);
        c.fill();
      }
    }

    // High bomber formation (two twin-engine bombers)
    const bx1 = 560 + Math.sin(t * 0.8) * 32;
    const by1 = 620 + Math.cos(t * 1.1) * 18;
    if (!drawWw2Sprite(c, 'bomber', bx1, by1, 470, false, 0.92)) {
      drawPropPlaneFallback(c, bx1, by1 - 54, 410, true, 0.92);
    }
    const bx2 = 295 + Math.sin(t * 0.8 + 1) * 22;
    const by2 = 480 + Math.cos(t * 0.9) * 12;
    if (!drawWw2Sprite(c, 'bomber', bx2, by2, 290, false, 0.68)) {
      drawPropPlaneFallback(c, bx2, by2 - 36, 260, true, 0.68);
    }

    // Hero Spitfire diving escort in lower-left foreground
    const sx = 355 + u * 80 + Math.sin(t * 2.1) * 24;
    const sy = 1045 + Math.cos(t * 1.7) * 22;
    c.save();
    c.translate(sx, sy);
    c.rotate(-0.11 + Math.sin(t * 1.6) * 0.04);
    // White wingtip contrail
    c.strokeStyle = 'rgba(235,244,250,0.42)';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-210, -42);
    c.lineTo(-560, -28);
    c.stroke();
    if (!drawWw2Sprite(c, 'spitfire', 0, 58, 430, false, 1)) {
      drawPropPlaneFallback(c, 0, -20, 360, false, 1);
    }
    c.restore();

    // Tracer streaks slashing across the sky
    c.strokeStyle = WW2_PALETTE.tracer;
    c.lineWidth = 3.5;
    for (let i = 0; i < 6; i++) {
      const p = (t * 2.4 + i * 0.19) % 1;
      const x0 = 120 + p * 820;
      const y0 = 1080 - p * 460 + (i % 3) * 32;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x0 + 68, y0 - 38);
      c.stroke();
    }

    c.restore();
  },

  WW2_PACIFIC_FLEET_LINE(s: Ww2SceneContext) {
    const { c, t } = s;
    c.save();

    // Dawn Pacific sky
    const sky = c.createLinearGradient(0, 0, 0, 990);
    sky.addColorStop(0, '#202B36');
    sky.addColorStop(0.55, '#596A75');
    sky.addColorStop(1, '#B39E84');
    c.fillStyle = sky;
    c.fillRect(0, 0, 1080, 990);

    // Distant fleet horizon haze
    const sea = c.createLinearGradient(0, 990, 0, 1920);
    sea.addColorStop(0, WW2_PALETTE.waterMid);
    sea.addColorStop(0.45, WW2_PALETTE.waterDeep);
    sea.addColorStop(1, '#0F161E');
    c.fillStyle = sea;
    c.fillRect(0, 990, 1080, 930);

    // Carrier in mid-ground
    const bob1 = Math.sin(t * 1.1) * 5;
    if (!drawWw2Sprite(c, 'carrier', 595, 1085 + bob1, 510, false, 0.9)) {
      drawGrounded(c, 595, 1085 + bob1, (g) => {
        g.strokeStyle = WW2_PALETTE.ink;
        g.lineWidth = 3.5;
        g.fillStyle = '#3d4c59';
        g.beginPath();
        g.moveTo(-210, 0);
        g.lineTo(-240, -52);
        g.lineTo(240, -52);
        g.lineTo(215, 0);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = '#75634d';
        g.fillRect(-248, -62, 496, 12);
        g.fillStyle = '#4c5c69';
        g.fillRect(65, -138, 54, 78);
        g.strokeRect(65, -138, 54, 78);
      });
    }
    // White carrier wake line
    c.fillStyle = 'rgba(195,214,224,0.34)';
    c.fillRect(140, 1082 + bob1, 560, 8);

    // Hero battleship foreground
    const bob2 = Math.sin(t * 0.95 + 1.4) * 7;
    if (!drawWw2Sprite(c, 'battleship', 445, 1295 + bob2, 680, false, 1)) {
      drawGrounded(c, 445, 1295 + bob2, (g) => {
        g.strokeStyle = WW2_PALETTE.ink;
        g.lineWidth = 4;
        g.fillStyle = '#33404c';
        g.beginPath();
        g.moveTo(-290, 0);
        g.lineTo(-320, -68);
        g.lineTo(310, -68);
        g.lineTo(280, 0);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = '#4a5a68';
        g.fillRect(-130, -148, 220, 80);
        g.strokeRect(-130, -148, 220, 80);
        g.fillRect(-45, -230, 86, 84);
        g.strokeRect(-45, -230, 86, 84);
        // Main gun turrets & barrels
        g.fillRect(120, -104, 68, 36);
        g.fillRect(184, -96, 92, 10);
        g.fillRect(-215, -104, 68, 36);
        g.fillRect(-290, -96, 80, 10);
      });
    }

    // Ocean wave crests
    c.strokeStyle = 'rgba(168,188,199,0.28)';
    c.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const wy = 1130 + i * 54;
      const wx = ((i * 155 - t * (32 + (i % 4) * 10)) % 1280 + 1280) % 1280 - 120;
      c.beginPath();
      c.moveTo(wx, wy);
      c.lineTo(wx + 120 + (i % 3) * 45, wy);
      c.stroke();
    }

    // Overhead patrol Spitfire silhouette
    const fx = ((t * 190) % 1360) - 180;
    const fy = 460 + Math.sin(t * 2) * 12;
    if (!drawWw2Sprite(c, 'spitfire', fx, fy, 230, false, 0.85)) {
      drawPropPlaneFallback(c, fx, fy - 24, 195, false, 0.85);
    }

    c.restore();
  },

  WW2_NORMANDY_MG_NEST(s: Ww2SceneContext) {
    const { c, t } = s;
    c.save();

    // Stormy overcast sky
    const sky = c.createLinearGradient(0, 0, 0, 1020);
    sky.addColorStop(0, '#1D2226');
    sky.addColorStop(0.7, '#454C4A');
    sky.addColorStop(1, '#787E74');
    c.fillStyle = sky;
    c.fillRect(0, 0, 1080, 1920);

    // Sloped mud embankment
    drawCleanMattePlate(c, 'ww2', 1080, 1920, 0.88);
    c.fillStyle = '#2A2C25';
    c.fillRect(0, 1010, 1080, 910);

    // Sandbag parapet wall silhouette
    c.fillStyle = '#4B483A';
    c.strokeStyle = WW2_PALETTE.ink;
    c.lineWidth = 4;
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 9; i++) {
        const bx = 40 + i * 116 + row * 48;
        const by = 1150 + row * 44;
        c.beginPath();
        c.roundRect(bx, by, 108, 42, 16);
        c.fill();
        c.stroke();
      }
    }

    // Paratrooper SMG crouching behind cover
    drawGroundShadow(c, 260, 1340, 92, 22, 0.55);
    if (!drawWw2Sprite(c, 'paratrooper', 260, 1340, 290, false, 1)) {
      drawGrounded(c, 260, 1340, (g) => drawSoldierFallback(g, 240, '#4f5840', true));
    }

    // Tripod heavy MG foreground center-right
    drawGroundShadow(c, 610, 1352, 130, 24, 0.55);
    if (!drawWw2Sprite(c, 'tripodMg', 610, 1352, 370, false, 1)) {
      drawGrounded(c, 610, 1352, (g) => {
        g.strokeStyle = WW2_PALETTE.ink;
        g.lineWidth = 10;
        g.beginPath();
        g.moveTo(0, -148);
        g.lineTo(-96, 0);
        g.moveTo(0, -148);
        g.lineTo(18, 0);
        g.moveTo(0, -148);
        g.lineTo(96, 0);
        g.stroke();
        g.fillStyle = '#2c312e';
        g.lineWidth = 4;
        g.fillRect(-54, -174, 148, 30);
        g.strokeRect(-54, -174, 148, 30);
        g.fillRect(92, -165, 96, 12);
        g.strokeRect(92, -165, 96, 12);
      });
    }

    // Rapid staccato MG muzzle flash + tracer cone
    const burst = Math.sin(t * 42) > 0.15;
    if (burst) {
      const mx = 795;
      const my = 1196;
      c.fillStyle = WW2_PALETTE.flakOrange;
      c.beginPath();
      c.ellipse(mx + 26, my, 42, 16, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = WW2_PALETTE.tracer;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(mx, my);
      c.lineTo(1060, my - 22 + Math.sin(t * 53) * 18);
      c.stroke();
    }

    // Drifting smoke veil across upper frame
    for (let i = 0; i < 4; i++) {
      const sx = ((i * 290 + t * 28) % 1300) - 110;
      drawSmokePuff(c, sx, 840 - i * 45, 92, clamp01(0.24));
    }

    c.restore();
  },
} as const;
