/**
 * Cyberpunk & Sci-Fi Frontline Pack — Modular Scene Module (`src/sim/scenes/cyberpunkFrontline.ts`)
 *
 * 4 cohesive 9:16 vertical tactical scenes wired directly to `public/assets/cyberpunk/`
 * (`getCyberpunkAssetImage()`) and the 12-part `public/assets/rigs/specops/` skeletal rig
 * (`getSpecOpsRigImages()`):
 *   1. CYBER_MECH_CHECKPOINT   — Brutalist neon megatower + security gate arch + mech walker + turret
 *   2. CYBER_RAILGUN_CONVOY    — 6-wheel railgun cyber-APC + visor soldier + overhead hover gunship
 *   3. CYBER_DRONE_SWARM_RAID  — Autonomous stealth cyber-drone swarm + plasma turret AA fire
 *   4. SPECOPS_NVG_BREACH_LINE — Articulated 12-part SpecOps rig advancing under NVG cone
 *
 * Follows 9:16 vertical safe zones (focal action y=192..1410, clear of right 15% x>918),
 * zero shadowBlur, and strict save()/restore() discipline.
 */

import {
  drawCleanMattePlate,
  getCyberpunkAssetImage,
  type CyberpunkAssetKey,
} from '../rigLoader';
import { drawSpecOpsRig } from '../rigRenderers';
import { drawGrounded } from '../smart2d';
import { drawGroundedShadow, drawRimStroke } from '../cinematicPolish';

export const CYBER_PALETTE = {
  ink: '#0F131A',
  skyTop: '#0B0F18',
  skyMid: '#182130',
  skyHorizon: '#2D243C',
  cyan: '#2CE8F5',
  magenta: '#F045A8',
  slate: '#37414F',
  rain: 'rgba(130, 225, 245, 0.28)',
  nvgGreen: '#54FF7E',
} as const;

export interface CyberSceneContext {
  c: CanvasRenderingContext2D;
  t: number;
  u: number;
}

function drawCyberSprite(
  c: CanvasRenderingContext2D,
  key: CyberpunkAssetKey,
  cx: number,
  by: number,
  targetW: number,
  flipX = false,
  alpha = 1,
): boolean {
  const img = getCyberpunkAssetImage(key);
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

function drawRain(c: CanvasRenderingContext2D, t: number, count = 44) {
  c.save();
  c.strokeStyle = CYBER_PALETTE.rain;
  c.lineWidth = 2;
  for (let i = 0; i < count; i++) {
    const x = ((i * 73 + t * 180) % 1160) - 40;
    const y = ((i * 191 + t * 1350) % 1980) - 60;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - 12, y + 48);
    c.stroke();
  }
  c.restore();
}

function drawGroundShadow(c: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, a = 0.55) {
  c.save();
  c.fillStyle = `rgba(6,8,12,${a})`;
  c.beginPath();
  c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawMegatowerFallback(c: CanvasRenderingContext2D, cx: number, by: number, w: number, alpha: number) {
  c.save();
  c.globalAlpha = alpha;
  const h = w * 1.45;
  c.fillStyle = '#151c29';
  c.strokeStyle = CYBER_PALETTE.ink;
  c.lineWidth = 4;
  c.fillRect(cx - w * 0.34, by - h, w * 0.68, h);
  c.strokeRect(cx - w * 0.34, by - h, w * 0.68, h);
  c.fillStyle = '#1e2738';
  c.fillRect(cx - w * 0.2, by - h - w * 0.24, w * 0.4, w * 0.24);
  for (let i = 0; i < 6; i++) {
    c.fillStyle = i % 2 === 0 ? 'rgba(44,232,245,0.42)' : 'rgba(240,69,168,0.36)';
    c.fillRect(cx - w * 0.26, by - h + 60 + i * (h * 0.13), w * 0.52, 10);
  }
  c.restore();
}

function drawTurretFallback(c: CanvasRenderingContext2D) {
  c.strokeStyle = CYBER_PALETTE.ink;
  c.lineWidth = 9;
  c.beginPath();
  c.moveTo(0, -148);
  c.lineTo(-82, 0);
  c.moveTo(0, -148);
  c.lineTo(0, 0);
  c.moveTo(0, -148);
  c.lineTo(82, 0);
  c.stroke();
  c.fillStyle = '#2d3748';
  c.lineWidth = 4;
  c.beginPath();
  c.roundRect(-64, -214, 128, 72, 12);
  c.fill();
  c.stroke();
  c.fillStyle = '#1b2432';
  c.fillRect(42, -198, 92, 18);
  c.fillStyle = CYBER_PALETTE.cyan;
  c.fillRect(-34, -184, 52, 12);
}

function drawMechFallback(c: CanvasRenderingContext2D) {
  c.strokeStyle = CYBER_PALETTE.ink;
  c.lineWidth = 5;
  c.fillStyle = '#2b3444';
  // Twin armored legs
  c.fillRect(-68, -170, 44, 170);
  c.strokeRect(-68, -170, 44, 170);
  c.fillRect(24, -170, 44, 170);
  c.strokeRect(24, -170, 44, 170);
  // Torso cockpit & shoulder pods
  c.fillStyle = '#3b475c';
  c.beginPath();
  c.roundRect(-96, -335, 192, 172, 18);
  c.fill();
  c.stroke();
  c.fillStyle = '#202836';
  c.fillRect(-130, -320, 40, 120);
  c.fillRect(90, -320, 40, 120);
  // Visor slit
  c.fillStyle = CYBER_PALETTE.cyan;
  c.fillRect(-52, -280, 104, 16);
}

export const CYBERPUNK_FRONTLINE_SCENES = {
  CYBER_MECH_CHECKPOINT(s: CyberSceneContext) {
    const { c, t } = s;
    c.save();

    // Dark neon-lit night sky
    const sky = c.createLinearGradient(0, 0, 0, 1180);
    sky.addColorStop(0, CYBER_PALETTE.skyTop);
    sky.addColorStop(0.55, CYBER_PALETTE.skyMid);
    sky.addColorStop(1, CYBER_PALETTE.skyHorizon);
    c.fillStyle = sky;
    c.fillRect(0, 0, 1080, 1920);

    // Distant megatower dominating center-left skyline
    drawCleanMattePlate(c, 'cyber', 1080, 1920, 0.88);
    if (!drawCyberSprite(c, 'megatower', 460, 1090, 560, false, 0.9)) {
      drawMegatowerFallback(c, 460, 1090, 520, 0.9);
    }

    // Wet reflective asphalt floor
    const floor = c.createLinearGradient(0, 1075, 0, 1920);
    floor.addColorStop(0, '#1C222D');
    floor.addColorStop(0.55, '#131720');
    floor.addColorStop(1, CYBER_PALETTE.ink);
    c.fillStyle = floor;
    c.fillRect(0, 1075, 1080, 845);

    // Subtle neon cyan/magenta wet-asphalt reflection bands
    c.fillStyle = 'rgba(44,232,245,0.08)';
    c.fillRect(160, 1110, 420, 18);
    c.fillStyle = 'rgba(240,69,168,0.08)';
    c.fillRect(320, 1170, 520, 16);

    // Security barrier drone-gate arch spanning mid-ground
    if (!drawCyberSprite(c, 'securityGate', 475, 1215, 590, false, 0.98)) {
      drawGrounded(c, 475, 1215, (g) => {
        g.fillStyle = '#252f40';
        g.strokeStyle = CYBER_PALETTE.ink;
        g.lineWidth = 4;
        g.fillRect(-265, -310, 48, 310);
        g.fillRect(217, -310, 48, 310);
        g.fillRect(-275, -330, 550, 52);
        g.fillStyle = CYBER_PALETTE.magenta;
        g.fillRect(-210, -298, 420, 8);
      });
    }

    // Autonomous plasma tripod turret guarding right edge inside safe zone
    drawGroundShadow(c, 770, 1348, 115, 22);
    if (!drawCyberSprite(c, 'plasmaTurret', 770, 1348, 250, true, 1)) {
      drawGrounded(c, 770, 1348, drawTurretFallback, { flipX: true, scale: 0.92 });
    }

    // Hero bipedal mech walker foreground left with subtle stride breathing
    const strideY = Math.abs(Math.sin(t * 2.4)) * 7;
    drawGroundShadow(c, 315, 1380, 145, 26, 0.62);
    if (!drawCyberSprite(c, 'mechWalker', 315, 1380 - strideY, 390, false, 1)) {
      drawGrounded(c, 315, 1380 - strideY, drawMechFallback);
    }

    // Periodic scanning cyan laser sweep from gate
    const sweepX = 240 + (Math.sin(t * 1.4) * 0.5 + 0.5) * 460;
    c.strokeStyle = 'rgba(44,232,245,0.55)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(sweepX, 945);
    c.lineTo(sweepX, 1212);
    c.stroke();

    drawRain(c, t, 48);
    c.restore();
  },

  CYBER_RAILGUN_CONVOY(s: CyberSceneContext) {
    const { c, t, u } = s;
    c.save();

    const sky = c.createLinearGradient(0, 0, 0, 1080);
    sky.addColorStop(0, '#090D16');
    sky.addColorStop(0.65, '#192232');
    sky.addColorStop(1, '#31233B');
    c.fillStyle = sky;
    c.fillRect(0, 0, 1080, 1920);

    // Skyline megatowers parallax
    drawCleanMattePlate(c, 'cyber', 1080, 1920, 0.88);
    const mt1 = 190 - (u * 25) % 120;
    const mt2 = 780 - (u * 18) % 120;
    if (!drawCyberSprite(c, 'megatower', mt1, 1070, 320, false, 0.55)) {
      drawMegatowerFallback(c, mt1, 1070, 300, 0.55);
    }
    if (!drawCyberSprite(c, 'megatower', mt2, 1060, 360, true, 0.6)) {
      drawMegatowerFallback(c, mt2, 1060, 340, 0.6);
    }

    // Highway deck
    c.fillStyle = '#181E27';
    c.fillRect(0, 1055, 1080, 865);
    // Dashed glowing cyan center lane markers scrolling fast
    c.fillStyle = 'rgba(44,232,245,0.48)';
    const dashOffset = (t * 280) % 160;
    for (let x = -160; x < 1200; x += 160) {
      c.fillRect(x + dashOffset, 1290, 82, 8);
    }

    // Hover-transport gunship cruising overhead inside safe zone
    const gx = 535 + Math.sin(t * 1.1) * 65;
    const gy = 655 + Math.cos(t * 1.8) * 16;
    if (!drawCyberSprite(c, 'hoverGunship', gx, gy, 520, false, 0.96)) {
      c.save();
      c.translate(gx, gy - 80);
      c.fillStyle = '#2d3748';
      c.strokeStyle = CYBER_PALETTE.ink;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(-210, -24);
      c.lineTo(140, -56);
      c.lineTo(220, 8);
      c.lineTo(130, 44);
      c.lineTo(-190, 36);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = CYBER_PALETTE.cyan;
      c.fillRect(92, -32, 82, 16);
      c.fillStyle = 'rgba(44,232,245,0.55)';
      c.beginPath();
      c.ellipse(-105, 50, 44, 12, 0, 0, Math.PI * 2);
      c.ellipse(75, 50, 44, 12, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // 6-wheel railgun cyber-APC hero vehicle
    const rumble = Math.sin(t * 16) * 2;
    drawGroundShadow(c, 425, 1345, 250, 32, 0.62);
    if (!drawCyberSprite(c, 'apcRailgun', 425, 1345 + rumble, 540, false, 1)) {
      drawGrounded(c, 425, 1345 + rumble, (g) => {
        g.strokeStyle = CYBER_PALETTE.ink;
        g.lineWidth = 4.5;
        g.fillStyle = '#334052';
        g.beginPath();
        g.moveTo(-225, -42);
        g.lineTo(-195, -138);
        g.lineTo(145, -138);
        g.lineTo(235, -72);
        g.lineTo(220, -42);
        g.closePath();
        g.fill();
        g.stroke();
        // Twin railgun turret
        g.fillStyle = '#222b38';
        g.fillRect(-70, -188, 148, 52);
        g.strokeRect(-70, -188, 148, 52);
        g.fillRect(76, -176, 175, 12);
        g.fillStyle = CYBER_PALETTE.cyan;
        g.fillRect(76, -162, 165, 6);
        for (const wx of [-152, 0, 152]) {
          g.fillStyle = '#12161d';
          g.beginPath();
          g.arc(wx, -38, 38, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          g.fillStyle = '#4f5d75';
          g.beginPath();
          g.arc(wx, -38, 16, 0, Math.PI * 2);
          g.fill();
        }
      });
    }

    // Tactical visor soldier escorting on right
    drawGroundShadow(c, 775, 1378, 62, 16, 0.56);
    if (!drawCyberSprite(c, 'soldierVisor', 775, 1378, 225, true, 1)) {
      drawGrounded(c, 775, 1378, (g) => {
        g.fillStyle = '#232c3a';
        g.strokeStyle = CYBER_PALETTE.ink;
        g.lineWidth = 4;
        g.fillRect(-30, -185, 60, 185);
        g.strokeRect(-30, -185, 60, 185);
        g.beginPath();
        g.arc(0, -210, 26, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = CYBER_PALETTE.magenta;
        g.fillRect(4, -216, 20, 8);
      }, { flipX: true });
    }

    drawRain(c, t, 54);
    c.restore();
  },

  CYBER_DRONE_SWARM_RAID(s: CyberSceneContext) {
    const { c, t } = s;
    c.save();

    const sky = c.createLinearGradient(0, 0, 0, 1920);
    sky.addColorStop(0, '#070A12');
    sky.addColorStop(0.55, '#182438');
    sky.addColorStop(1, '#2D1C34');
    c.fillStyle = sky;
    c.fillRect(0, 0, 1080, 1920);

    // Distant megatower base
    if (!drawCyberSprite(c, 'megatower', 540, 1350, 480, false, 0.45)) {
      drawMegatowerFallback(c, 540, 1350, 460, 0.45);
    }

    // Wet rooftop parapet deck so the plasma AA turret is firmly grounded
    const deck = c.createLinearGradient(0, 1335, 0, 1920);
    deck.addColorStop(0, '#1e2533');
    deck.addColorStop(0.25, '#131822');
    deck.addColorStop(1, CYBER_PALETTE.ink);
    c.fillStyle = deck;
    c.fillRect(0, 1335, 1080, 585);
    c.fillStyle = 'rgba(44,232,245,0.45)';
    c.fillRect(0, 1335, 1080, 5);

    // Autonomous stealth drone swarm diving diagonally
    for (let i = 0; i < 4; i++) {
      const dx = 180 + i * 195 + Math.sin(t * (1.8 + i * 0.2) + i) * 38;
      const dy = 410 + (i % 2) * 190 + Math.cos(t * 1.5 + i) * 26;
      const dw = 250 + (i === 1 ? 150 : 0);
      if (!drawCyberSprite(c, 'stealthDrone', dx, dy, dw, i % 2 === 1, i === 1 ? 1 : 0.78)) {
        c.save();
        c.translate(dx, dy - 35);
        c.globalAlpha = i === 1 ? 1 : 0.8;
        c.fillStyle = '#242e3f';
        c.strokeStyle = CYBER_PALETTE.ink;
        c.lineWidth = 3.5;
        c.beginPath();
        c.moveTo(0, -dw * 0.14);
        c.lineTo(dw * 0.36, dw * 0.1);
        c.lineTo(0, dw * 0.04);
        c.lineTo(-dw * 0.36, dw * 0.1);
        c.closePath();
        c.fill();
        c.stroke();
        c.fillStyle = CYBER_PALETTE.magenta;
        c.beginPath();
        c.arc(0, -dw * 0.02, 7, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    // Grounded plasma turret firing anti-air cyan beams upward
    drawGroundShadow(c, 320, 1365, 115, 22);
    if (!drawCyberSprite(c, 'plasmaTurret', 320, 1365, 310, false, 1)) {
      drawGrounded(c, 320, 1365, drawTurretFallback, { scale: 1.08 });
    }

    const firePulse = (t * 2.2) % 1;
    if (firePulse < 0.28) {
      c.strokeStyle = CYBER_PALETTE.cyan;
      c.lineWidth = 7 * (1 - firePulse / 0.28);
      c.beginPath();
      c.moveTo(415, 1145);
      c.lineTo(790, 520 + Math.sin(t * 19) * 30);
      c.stroke();
      c.strokeStyle = CYBER_PALETTE.magenta;
      c.lineWidth = 3 * (1 - firePulse / 0.28);
      c.beginPath();
      c.moveTo(405, 1138);
      c.lineTo(790, 520 + Math.sin(t * 19) * 30);
      c.stroke();
    }

    drawRain(c, t, 36);
    c.restore();
  },

  SPECOPS_NVG_BREACH_LINE(s: CyberSceneContext) {
    const { c, t } = s;
    c.save();

    // Cold tactical night corridor with multi-stop slate/NVG gradient
    const corrSky = c.createLinearGradient(0, 0, 0, 1140);
    corrSky.addColorStop(0, '#060A0E');
    corrSky.addColorStop(0.65, '#0B1310');
    corrSky.addColorStop(1, '#122019');
    c.fillStyle = corrSky;
    c.fillRect(0, 0, 1080, 1140);

    // Subtle green NVG cone wash from center-left
    const cone = c.createRadialGradient(420, 920, 60, 480, 960, 760);
    cone.addColorStop(0, 'rgba(84,255,126,0.22)');
    cone.addColorStop(0.55, 'rgba(32,120,62,0.12)');
    cone.addColorStop(1, 'rgba(5,10,8,0.92)');
    c.fillStyle = cone;
    c.fillRect(0, 0, 1080, 1920);

    // Perspective corridor walls & doorway framing for readable NVG depth
    c.fillStyle = '#0f1c14';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(310, 480);
    c.lineTo(310, 1140);
    c.lineTo(0, 1520);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(1080, 0);
    c.lineTo(770, 480);
    c.lineTo(770, 1140);
    c.lineTo(1080, 1520);
    c.closePath();
    c.fill();
    drawRimStroke(c, [[310, 480], [310, 1140]], 'rgba(44, 232, 245, 0.34)', 1.5);
    drawRimStroke(c, [[770, 480], [770, 1140]], 'rgba(44, 232, 245, 0.34)', 1.5);
    c.strokeStyle = 'rgba(84,255,126,0.28)';
    c.lineWidth = 3;
    c.strokeRect(435, 620, 210, 520);

    // Multi-stop dark corridor floor gradient
    const floorG = c.createLinearGradient(0, 1140, 0, 1920);
    floorG.addColorStop(0, '#141D18');
    floorG.addColorStop(0.5, '#0D1310');
    floorG.addColorStop(1, '#060908');
    c.fillStyle = floorG;
    c.fillRect(0, 1140, 1080, 780);
    c.strokeStyle = 'rgba(84,255,126,0.18)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 1140);
    c.lineTo(1080, 1140);
    c.stroke();

    // Verified 12-part SpecOps NVG rig + grounded contact shadow beneath operator boots
    const cx = 420;
    const baseY = 1355;
    drawGroundedShadow(c, cx, baseY + 6, 178, 0.68);
    const drew = drawSpecOpsRig(c, cx, baseY, {
      scale: 0.72,
      t,
      stride: 0.35,
      aimDeg: -4 + Math.sin(t * 2.1) * 1.5,
      showIrLaser: true,
    });
    if (!drew) {
      if (!drawCyberSprite(c, 'soldierVisor', cx, baseY, 220, false, 0.9)) {
        drawGrounded(c, cx, baseY, (g) => {
          g.fillStyle = '#1d3b28';
          g.strokeStyle = '#07110b';
          g.lineWidth = 4.5;
          g.beginPath();
          g.moveTo(-46, 0);
          g.lineTo(-56, -150);
          g.lineTo(-42, -295);
          g.lineTo(44, -295);
          g.lineTo(62, -150);
          g.lineTo(42, 0);
          g.lineTo(12, 0);
          g.lineTo(4, -120);
          g.lineTo(-8, -120);
          g.lineTo(-16, 0);
          g.closePath();
          g.fill();
          g.stroke();
          // Helmet + glowing NVG quad tubes
          g.fillStyle = '#264d34';
          g.beginPath();
          g.arc(4, -334, 38, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          g.fillStyle = CYBER_PALETTE.nvgGreen;
          g.fillRect(14, -342, 24, 10);
          // Carbine + IR laser
          g.fillStyle = '#0a140e';
          g.fillRect(22, -242, 148, 20);
          g.strokeStyle = 'rgba(84,255,126,0.78)';
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(168, -232);
          g.lineTo(540, -278 + Math.sin(t * 2.1) * 24);
          g.stroke();
        });
      }
    }

    // Subtle CRT/NVG scanlines
    c.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < 1920; y += 6) {
      c.fillRect(0, y, 1080, 2);
    }

    c.restore();
  },
} as const;
