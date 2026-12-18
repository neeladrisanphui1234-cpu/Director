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
  getSpecOpsRigImages,
  type CyberpunkAssetKey,
} from '../rigLoader';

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
    drawCyberSprite(c, 'megatower', 460, 1090, 560, false, 0.9);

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
    drawCyberSprite(c, 'securityGate', 475, 1215, 590, false, 0.98);

    // Autonomous plasma tripod turret guarding right edge inside safe zone
    drawGroundShadow(c, 770, 1348, 115, 22);
    drawCyberSprite(c, 'plasmaTurret', 770, 1348, 250, true, 1);

    // Hero bipedal mech walker foreground left with subtle stride breathing
    const strideY = Math.abs(Math.sin(t * 2.4)) * 7;
    drawGroundShadow(c, 315, 1380, 145, 26, 0.62);
    drawCyberSprite(c, 'mechWalker', 315, 1380 - strideY, 390, false, 1);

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
    drawCyberSprite(c, 'megatower', 190 - (u * 25) % 120, 1070, 320, false, 0.55);
    drawCyberSprite(c, 'megatower', 780 - (u * 18) % 120, 1060, 360, true, 0.6);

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
    drawCyberSprite(c, 'hoverGunship', gx, gy, 520, false, 0.96);

    // 6-wheel railgun cyber-APC hero vehicle
    const rumble = Math.sin(t * 16) * 2;
    drawGroundShadow(c, 425, 1345, 250, 32, 0.62);
    drawCyberSprite(c, 'apcRailgun', 425, 1345 + rumble, 540, false, 1);

    // Tactical visor soldier escorting on right
    drawGroundShadow(c, 775, 1378, 62, 16, 0.56);
    drawCyberSprite(c, 'soldierVisor', 775, 1378, 225, true, 1);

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
    drawCyberSprite(c, 'megatower', 540, 1350, 480, false, 0.45);

    // Autonomous stealth drone swarm diving diagonally
    for (let i = 0; i < 4; i++) {
      const dx = 180 + i * 195 + Math.sin(t * (1.8 + i * 0.2) + i) * 38;
      const dy = 410 + (i % 2) * 190 + Math.cos(t * 1.5 + i) * 26;
      const dw = 250 + (i === 1 ? 150 : 0);
      drawCyberSprite(c, 'stealthDrone', dx, dy, dw, i % 2 === 1, i === 1 ? 1 : 0.78);
    }

    // Grounded plasma turret firing anti-air cyan beams upward
    drawGroundShadow(c, 320, 1365, 115, 22);
    drawCyberSprite(c, 'plasmaTurret', 320, 1365, 310, false, 1);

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

    // Cold tactical night corridor
    c.fillStyle = '#090D11';
    c.fillRect(0, 0, 1080, 1920);

    // Subtle green NVG cone wash from center-left
    const cone = c.createRadialGradient(420, 920, 60, 480, 960, 760);
    cone.addColorStop(0, 'rgba(84,255,126,0.22)');
    cone.addColorStop(0.55, 'rgba(32,120,62,0.12)');
    cone.addColorStop(1, 'rgba(5,10,8,0.92)');
    c.fillStyle = cone;
    c.fillRect(0, 0, 1080, 1920);

    // Floor horizon
    c.fillStyle = '#121815';
    c.fillRect(0, 1140, 1080, 780);

    // Assemble articulated 12-part SpecOps rig when loaded
    const rig = getSpecOpsRigImages();
    const bob = Math.sin(t * 6.5) * 8;
    const stride = Math.sin(t * 6.5) * 0.28;
    const cx = 420;
    const baseY = 1355;

    drawGroundShadow(c, cx, baseY + 6, 95, 18, 0.62);

    if (rig) {
      c.save();
      c.translate(cx, baseY - 210 + bob);
      const scale = 2.05;
      c.scale(scale, scale);

      // Rear leg
      c.save();
      c.translate(-8, 12);
      c.rotate(-stride);
      c.drawImage(rig.legRearUpper, -16, 0, 32, 48);
      c.translate(0, 42);
      c.rotate(Math.max(0, stride * 0.7));
      c.drawImage(rig.legRearLower, -14, 0, 28, 48);
      c.restore();

      // Rear arm
      c.save();
      c.translate(-12, -52);
      c.rotate(0.25 + stride * 0.25);
      c.drawImage(rig.armRearUpper, -12, 0, 24, 38);
      c.restore();

      // Backpack behind torso
      c.drawImage(rig.backpack, -38, -60, 34, 58);

      // Front leg
      c.save();
      c.translate(8, 12);
      c.rotate(stride);
      c.drawImage(rig.legFrontUpper, -16, 0, 32, 48);
      c.translate(0, 42);
      c.rotate(Math.max(0, -stride * 0.7));
      c.drawImage(rig.legFrontLower, -14, 0, 28, 48);
      c.restore();

      // Torso
      c.drawImage(rig.torso, -28, -64, 56, 84);

      // NVG Head
      c.drawImage(rig.headNvg, -20, -104, 42, 44);

      // Front arm + suppressed carbine
      c.save();
      c.translate(10, -50);
      c.rotate(-0.18 + Math.sin(t * 2.1) * 0.03);
      c.drawImage(rig.armFrontUpper, -10, 0, 24, 36);
      c.drawImage(rig.weaponSuppressed, 0, -2, 86, 36);
      // Faint green IR laser beam
      c.strokeStyle = 'rgba(84,255,126,0.68)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(84, 12);
      c.lineTo(310, 12);
      c.stroke();
      c.restore();

      c.restore();
    } else {
      // Fallback if still preloading
      drawCyberSprite(c, 'soldierVisor', cx, baseY, 220, false, 0.9);
    }

    // Subtle CRT/NVG scanlines
    c.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < 1920; y += 6) {
      c.fillRect(0, y, 1080, 2);
    }

    c.restore();
  },
} as const;
