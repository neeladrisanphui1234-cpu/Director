/**
 * Cold War & Nuclear Deterrence Pack (`src/sim/scenes/coldWarTheater.ts`)
 *
 * 4 cohesive 9:16 vertical tactical scenes wired directly to `public/assets/coldwar/`
 * via `getColdWarAssetImage()`:
 *   1. CW_B52_STRAT_ALERT     — 8-engine B-52 bomber + MiG-21 intercept escort against amber radar haze
 *   2. CW_T55_IRON_CURTAIN    — T-55 tank column + mobile radar truck + gas-mask soldier silhouette
 *   3. CW_ICBM_SILO_LAUNCH    — Open concrete ICBM missile silo hatch with warning strobe & mist
 *   4. CW_BUNKER_COMMAND_ROOM — Circular steel blast door + retro dual-screen radar console
 *
 * Follows 9:16 vertical safe zones (focal action y=192..1410, clear of right 15% x>918),
 * zero shadowBlur, and strict save()/restore() discipline.
 */

import { drawCleanMattePlate, getColdWarAssetImage, type ColdWarAssetKey } from '../rigLoader';
import { drawGrounded } from '../smart2d';
import {
  CINEMATIC_PALETTE,
  drawGroundedShadow,
  drawImpactBloom,
  drawLayeredHorizon,
  drawRimStroke,
} from '../cinematicPolish';

export interface ColdWarSceneContext {
  c: CanvasRenderingContext2D;
  t: number;
  u: number;
}

function drawCwSprite(
  c: CanvasRenderingContext2D,
  key: ColdWarAssetKey,
  cx: number,
  by: number,
  targetW: number,
  flipX = false,
  alpha = 1,
): boolean {
  const img = getColdWarAssetImage(key);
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

export const COLD_WAR_THEATER_SCENES = {
  CW_B52_STRAT_ALERT(s: ColdWarSceneContext) {
    const { c, t } = s;
    c.save();

    const sky = c.createLinearGradient(0, 0, 0, 1920);
    sky.addColorStop(0, '#14191F');
    sky.addColorStop(0.58, '#3B4248');
    sky.addColorStop(1, '#6E6655');
    c.fillStyle = sky;
    c.fillRect(0, 0, 1080, 1920);

    // High-altitude contrails behind B-52
    c.strokeStyle = 'rgba(220,226,230,0.34)';
    c.lineWidth = 7;
    const by = 690 + Math.sin(t * 0.9) * 14;
    c.beginPath();
    c.moveTo(0, by - 26);
    c.lineTo(490, by - 26);
    c.moveTo(0, by - 10);
    c.lineTo(490, by - 10);
    c.stroke();

    // Hero B-52 bomber dominating middle sky
    if (!drawCwSprite(c, 'b52', 525, by + 65, 680, false, 0.98)) {
      c.save();
      c.translate(525, by - 18);
      c.fillStyle = '#2c3238';
      c.strokeStyle = '#0c0f12';
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(0, 0, 250, 28, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(-210, -8);
      c.lineTo(-265, -96);
      c.lineTo(-165, -18);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#3f474f';
      c.beginPath();
      c.moveTo(-30, 0);
      c.lineTo(115, -6);
      c.lineTo(-155, 76);
      c.lineTo(-215, 64);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }

    // Fast MiG-21 intercepting from right foreground
    const mx = 740 - ((t * 140) % 260);
    const my = 1090 + Math.sin(t * 2.2) * 16;
    if (!drawCwSprite(c, 'mig21', mx, my, 420, true, 1)) {
      c.save();
      c.translate(mx, my - 46);
      c.fillStyle = '#5c6670';
      c.strokeStyle = '#0c0f12';
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(-175, 0);
      c.lineTo(155, -20);
      c.lineTo(155, 20);
      c.closePath();
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(45, -6);
      c.lineTo(145, -66);
      c.lineTo(155, -12);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }

    c.restore();
  },

  CW_T55_IRON_CURTAIN(s: ColdWarSceneContext) {
    const { c, t } = s;
    c.save();

    const sky = c.createLinearGradient(0, 0, 0, 1020);
    sky.addColorStop(0, '#1E2326');
    sky.addColorStop(0.7, '#4B504B');
    sky.addColorStop(1, '#797B6E');
    c.fillStyle = sky;
    c.fillRect(0, 0, 1080, 1920);

    c.fillStyle = '#2A2C27';
    drawCleanMattePlate(c, 'coldwar', 1080, 1920, 0.88);
    c.fillStyle = '#2A2C27';
    c.fillRect(0, 1010, 1080, 910);
    c.fillStyle = '#1f2220';
    c.fillRect(0, 1210, 1080, 210);

    // Mobile radar array truck in mid-ground
    drawGrounded(c, 705, 1185, () => {}, { shadowRx: 155, shadowRy: 22, shadowAlpha: 0.45 });
    if (!drawCwSprite(c, 'radarTruck', 705, 1185, 390, true, 0.92)) {
      drawGrounded(c, 705, 1185, (g) => {
        g.fillStyle = '#474f3e';
        g.strokeStyle = '#121512';
        g.lineWidth = 4;
        g.fillRect(-145, -110, 290, 74);
        g.strokeRect(-145, -110, 290, 74);
        g.strokeStyle = '#9aa396';
        g.lineWidth = 5;
        g.beginPath();
        g.arc(35, -155, 62, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
        for (const wx of [-95, 0, 95]) {
          g.fillStyle = '#161816';
          g.beginPath();
          g.arc(wx, -30, 30, 0, Math.PI * 2);
          g.fill();
        }
      }, { flipX: true });
    }

    // Hero T-55 main battle tank foreground left
    const bounce = Math.sin(t * 9) * 2.5;
    drawGrounded(c, 360, 1345, () => {}, { shadowRx: 215, shadowRy: 30, shadowAlpha: 0.56 });
    if (!drawCwSprite(c, 't55', 360, 1345 + bounce, 540, false, 1)) {
      drawGrounded(c, 360, 1345 + bounce, (g) => {
        g.strokeStyle = '#101310';
        g.lineWidth = 4.5;
        g.fillStyle = '#1b1e1a';
        g.beginPath();
        g.roundRect(-195, -62, 390, 62, 28);
        g.fill();
        g.stroke();
        g.fillStyle = '#4d5541';
        g.beginPath();
        g.moveTo(-185, -52);
        g.lineTo(-155, -108);
        g.lineTo(145, -108);
        g.lineTo(192, -56);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = '#5c664e';
        g.beginPath();
        g.ellipse(-10, -112, 92, 46, 0, Math.PI, 0);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = '#33392c';
        g.fillRect(68, -138, 175, 16);
        g.strokeRect(68, -138, 175, 16);
      });
    }

    // Gas-mask soldier silhouette on far left flank
    drawGrounded(c, 148, 1388, () => {}, { shadowRx: 44, shadowRy: 12, shadowAlpha: 0.5 });
    if (!drawCwSprite(c, 'gasmaskSoldier', 148, 1388, 165, false, 0.98)) {
      drawGrounded(c, 148, 1388, (g) => {
        g.fillStyle = '#3e4437';
        g.strokeStyle = '#0f120f';
        g.lineWidth = 3.5;
        g.fillRect(-24, -155, 48, 155);
        g.strokeRect(-24, -155, 48, 155);
        g.beginPath();
        g.arc(0, -176, 22, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      });
    }

    c.restore();
  },

  CW_ICBM_SILO_LAUNCH(s: ColdWarSceneContext) {
    const { c, t, u } = s;
    c.save();

    drawLayeredHorizon(c, 920, 1080, 1920, t, {
      skyTop: '#070B12',
      skyMid: '#151B22',
      horizonGlow: '#2A2226',
      groundTop: '#24292E',
      groundBottom: '#0C0F14',
      ridgeFar: '#161B21',
      ridgeMid: '#101419',
      accentColor: '#E23E3E',
      accentAlpha: 0.14,
      ridgeAmplitude: 110,
      seed: 6.4,
    });

    // Rotating red alert strobe wash (#E23E3E threat accent)
    drawCleanMattePlate(c, 'coldwar', 1080, 1920, 0.88);
    const strobe = 0.10 + 0.14 * (0.5 + 0.5 * Math.sin(t * 8));
    c.fillStyle = `rgba(226, 62, 62, ${strobe.toFixed(3)})`;
    c.fillRect(0, 0, 1080, 1920);

    // Rich multi-stop concrete apron with steel rim line
    const apronG = c.createLinearGradient(0, 920, 0, 1920);
    apronG.addColorStop(0, '#2B3139');
    apronG.addColorStop(0.35, '#1D2229');
    apronG.addColorStop(1, '#0B0E13');
    c.fillStyle = apronG;
    c.fillRect(0, 920, 1080, 1000);
    drawRimStroke(c, [[0, 921], [1080, 921]], CINEMATIC_PALETTE.rimSteel, 2);

    // Grounded contact shadow & open underground ICBM silo hatch
    drawGroundedShadow(c, 510, 1295, 520, 0.65);
    const rise = ((t * 0.45) % 1) * 180;
    if (!drawCwSprite(c, 'icbmSilo', 510, 1295, 650, false, 1)) {
      drawGrounded(c, 510, 1295, (g) => {
        g.fillStyle = '#0D1015';
        g.beginPath();
        g.ellipse(0, -110, 210, 64, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = CINEMATIC_PALETTE.rimCrimson;
        g.lineWidth = 2;
        g.stroke();
        // Slid-back heavy concrete blast lid with directional rim
        g.fillStyle = '#4B535D';
        g.strokeStyle = '#0D1014';
        g.lineWidth = 4.5;
        g.beginPath();
        g.roundRect(120, -155, 210, 82, 10);
        g.fill();
        g.stroke();
        drawRimStroke(g, [[128, -153], [322, -153]], CINEMATIC_PALETTE.rimSteel, 1.8);
        // Emerging ICBM nosecone & ignition plume
        g.fillStyle = 'rgba(245, 197, 66, 0.65)';
        g.beginPath();
        g.ellipse(0, -95, 118, 36, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#e2e8f0';
        g.beginPath();
        g.moveTo(-48, -95 - rise);
        g.lineTo(-42, -310 - rise);
        g.lineTo(0, -410 - rise);
        g.lineTo(42, -310 - rise);
        g.lineTo(48, -95 - rise);
        g.closePath();
        g.fill();
        g.stroke();
        drawRimStroke(g, [[-41, -308 - rise], [0, -408 - rise], [41, -308 - rise]], CINEMATIC_PALETTE.rimAmber, 1.8);
      });
    }
    drawImpactBloom(c, 510, 1185, 185, '#F5C542', (u * 1.4) % 0.85);

    // Cold liquid-oxygen vent mist drifting across silo rim
    for (let i = 0; i < 6; i++) {
      const vx = 260 + ((i * 110 + t * 42) % 580);
      const vy = 1090 + Math.sin(t * 1.4 + i) * 24;
      c.fillStyle = 'rgba(218,228,236,0.16)';
      c.beginPath();
      c.ellipse(vx, vy, 95, 34, 0, 0, Math.PI * 2);
      c.fill();
    }

    c.restore();
  },

  CW_BUNKER_COMMAND_ROOM(s: ColdWarSceneContext) {
    const { c, t } = s;
    c.save();

    // Concrete underground vault wall with bulkhead ribs & grounded floor slab
    const wall = c.createLinearGradient(0, 0, 0, 1280);
    wall.addColorStop(0, '#0D1218');
    wall.addColorStop(0.55, '#1B232D');
    wall.addColorStop(1, '#121820');
    c.fillStyle = wall;
    c.fillRect(0, 0, 1080, 1920);
    c.fillStyle = '#0F151C';
    for (const rx of [90, 290, 790, 990]) {
      c.fillRect(rx - 22, 0, 44, 1280);
      drawRimStroke(c, [[rx + 22, 0], [rx + 22, 1280]], 'rgba(208, 224, 240, 0.14)', 1.5);
    }
    const floor = c.createLinearGradient(0, 1260, 0, 1920);
    floor.addColorStop(0, '#222A34');
    floor.addColorStop(1, '#090D12');
    c.fillStyle = floor;
    c.fillRect(0, 1260, 1080, 660);
    drawRimStroke(c, [[0, 1261], [1080, 1261]], CINEMATIC_PALETTE.rimSteel, 1.5);

    // Massive steel circular nuclear bunker blast door centered behind console
    drawGroundedShadow(c, 540, 1072, 460, 0.56);
    if (!drawCwSprite(c, 'bunkerDoor', 505, 1070, 560, false, 0.88)) {
      c.save();
      c.translate(540, 790);
      c.fillStyle = '#333D47';
      c.strokeStyle = '#0d1014';
      c.lineWidth = 8;
      c.beginPath();
      c.arc(0, 0, 255, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.strokeStyle = CINEMATIC_PALETTE.rimSteel;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 251, Math.PI * 1.1, Math.PI * 1.9);
      c.stroke();
      c.fillStyle = '#47525E';
      c.beginPath();
      c.arc(0, 0, 190, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // Locking wheel & spokes (#E23E3E threat/warning wheel)
      c.strokeStyle = '#E23E3E';
      c.lineWidth = 10;
      c.beginPath();
      c.arc(0, 0, 78, 0, Math.PI * 2);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + t * 0.25;
        c.moveTo(0, 0);
        c.lineTo(Math.cos(a) * 78, Math.sin(a) * 78);
      }
      c.stroke();
      c.restore();
    }

    // Retro dual-screen radar command console foreground anchored with grounded shadow + rim light
    drawGroundedShadow(c, 540, 1392, 590, 0.64);
    if (!drawCwSprite(c, 'radarConsole', 515, 1385, 520, false, 1)) {
      drawGrounded(c, 540, 1390, (g) => {
        g.fillStyle = '#252E37';
        g.strokeStyle = '#0c0f12';
        g.lineWidth = 5;
        g.beginPath();
        g.roundRect(-270, -295, 540, 295, 12);
        g.fill();
        g.stroke();
        drawRimStroke(g, [[-262, -293], [262, -293]], CINEMATIC_PALETTE.rimCyan, 1.8);
        // Dual phosphor/telemetry CRT displays (#2CE8F5 cyan radar sweep)
        for (const sx of [-125, 125]) {
          g.fillStyle = '#081822';
          g.beginPath();
          g.roundRect(sx - 96, -260, 192, 136, 10);
          g.fill();
          g.strokeStyle = '#2CE8F5';
          g.lineWidth = 2.5;
          g.beginPath();
          g.arc(sx, -192, 48, 0, Math.PI * 2);
          g.moveTo(sx, -192);
          const ang = t * 2.2 + (sx > 0 ? 1.4 : 0);
          g.lineTo(sx + Math.cos(ang) * 48, -192 + Math.sin(ang) * 48);
          g.stroke();
        }
        // Sloped indicator button deck
        g.fillStyle = '#182028';
        g.fillRect(-245, -106, 490, 68);
        for (let i = 0; i < 10; i++) {
          g.fillStyle = i % 3 === 0 ? '#E23E3E' : i % 2 === 0 ? '#2CE8F5' : '#F5C542';
          g.fillRect(-215 + i * 44, -84, 22, 16);
        }
      });
    }

    // Pulsing crimson launch warning light reflection
    const warn = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 6.2));
    c.fillStyle = `rgba(226, 62, 62, ${warn.toFixed(3)})`;
    c.beginPath();
    c.arc(590, 1185, 14, 0, Math.PI * 2);
    c.fill();

    // Faint phosphor green screen wash over floor
    c.fillStyle = 'rgba(72,220,115,0.08)';
    c.fillRect(280, 1040, 460, 260);

    c.restore();
  },
} as const;
