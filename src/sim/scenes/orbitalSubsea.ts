/**
 * Space, Orbital & Sub-Sea Infrastructure Pack (`src/sim/scenes/orbitalSubsea.ts`)
 *
 * 4 cohesive 9:16 vertical tactical scenes wired directly to `public/assets/orbital/`
 * and `public/assets/subsea/` via `getOrbitalSubseaImage()`:
 *   1. ORB_KINETIC_STRIKE    — Orbital kinetic rod platform dropping tungsten spear onto Earth curve
 *   2. ORB_SPY_SAT_INTERCEPT — Spy satellite + ASAT interceptor hypersonic intercept in high orbit
 *   3. SUBSEA_CABLE_CUT      — Deep-sea UUV drone + cable-cutter ROV severing glowing fiber line
 *   4. EUV_CLEANROOM_VAULT   — Monolithic EUV lithography cabinet + silicon wafer gantry under UV beam
 *
 * Follows 9:16 vertical safe zones (focal action y=192..1410, clear of right 15% x>918),
 * zero shadowBlur, and strict save()/restore() discipline.
 */

import { drawCleanMattePlate, getOrbitalSubseaImage, type OrbitalSubseaKey } from '../rigLoader';

export interface OrbitalSceneContext {
  c: CanvasRenderingContext2D;
  t: number;
  u: number;
}

function drawOrbSprite(
  c: CanvasRenderingContext2D,
  key: OrbitalSubseaKey,
  cx: number,
  cy: number,
  targetW: number,
  flipX = false,
  alpha = 1,
): boolean {
  const img = getOrbitalSubseaImage(key);
  if (!img || !img.naturalWidth) return false;
  const h = (img.naturalHeight / img.naturalWidth) * targetW;
  c.save();
  c.globalAlpha = alpha;
  c.translate(cx, cy);
  if (flipX) c.scale(-1, 1);
  c.drawImage(img, -targetW * 0.5, -h * 0.5, targetW, h);
  c.restore();
  return true;
}

function drawStars(c: CanvasRenderingContext2D, t: number, count = 65) {
  c.save();
  for (let i = 0; i < count; i++) {
    const sx = (i * 179 + 41) % 1080;
    const sy = (i * 251 + 19) % 1300;
    const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * (1.2 + (i % 5) * 0.4) + i));
    c.fillStyle = `rgba(220,235,250,${a})`;
    c.fillRect(sx, sy, i % 6 === 0 ? 3 : 2, i % 6 === 0 ? 3 : 2);
  }
  c.restore();
}

export const ORBITAL_SUBSEA_SCENES = {
  ORB_KINETIC_STRIKE(s: OrbitalSceneContext) {
    const { c, t } = s;
    c.save();

    // Deep orbital void + atmospheric curvature
    const bg = c.createLinearGradient(0, 0, 0, 1920);
    bg.addColorStop(0, '#04070D');
    bg.addColorStop(0.55, '#0C1626');
    bg.addColorStop(1, '#1A2D42');
    c.fillStyle = bg;
    c.fillRect(0, 0, 1080, 1920);
    drawStars(c, t, 75);
    drawCleanMattePlate(c, 'orbital', 1080, 1920, 0.88);

    // Curved Earth limb glow
    c.fillStyle = '#0D1E30';
    c.beginPath();
    c.arc(540, 2950, 1850, Math.PI * 1.15, Math.PI * 1.85);
    c.fill();
    c.strokeStyle = 'rgba(90,180,245,0.45)';
    c.lineWidth = 10;
    c.beginPath();
    c.arc(540, 2950, 1852, Math.PI * 1.15, Math.PI * 1.85);
    c.stroke();

    // Tungsten kinetic rod streak plunging toward target
    const drop = (t * 0.85) % 1;
    const rx = 480 + drop * 110;
    const ry = 690 + drop * 620;
    c.strokeStyle = 'rgba(245,155,70,0.85)';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(rx - 30, ry - 180);
    c.lineTo(rx, ry);
    c.stroke();
    c.fillStyle = '#FFF0C2';
    c.beginPath();
    c.arc(rx, ry, 8, 0, Math.PI * 2);
    c.fill();

    // Hero kinetic rod satellite platform upper center
    const bob = Math.sin(t * 1.2) * 10;
    drawOrbSprite(c, 'kineticRodPlatform', 455, 595 + bob, 520, false, 1);

    // Radome bunker target beacon on Earth curve
    drawOrbSprite(c, 'radomeBunker', 645, 1295, 210, false, 0.92);

    // Red orbital targeting ring around radome
    const pr = 78 + (Math.sin(t * 4) * 0.5 + 0.5) * 18;
    c.strokeStyle = 'rgba(185,42,42,0.8)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(645, 1295, pr, 0, Math.PI * 2);
    c.stroke();

    c.restore();
  },

  ORB_SPY_SAT_INTERCEPT(s: OrbitalSceneContext) {
    const { c, t } = s;
    c.save();

    c.fillStyle = '#05080F';
    c.fillRect(0, 0, 1080, 1920);
    drawStars(c, t, 90);
    drawCleanMattePlate(c, 'orbital', 1080, 1920, 0.88);

    // Spy satellite high-left scanning Earth with faint crimson cone
    const sy = 570 + Math.sin(t * 1.1) * 14;
    c.fillStyle = 'rgba(185,42,42,0.12)';
    c.beginPath();
    c.moveTo(410, sy + 40);
    c.lineTo(240, 1380);
    c.lineTo(660, 1380);
    c.closePath();
    c.fill();
    drawOrbSprite(c, 'spySatellite', 410, sy, 520, false, 1);

    // Hypersonic ASAT interceptor closing rapidly from right
    const prog = (t * 0.65) % 1;
    const mx = 890 - prog * 360;
    const my = 1140 - prog * 470;
    c.save();
    c.translate(mx, my);
    c.rotate(-0.62);
    // Exhaust plume
    c.fillStyle = 'rgba(245,160,65,0.75)';
    c.beginPath();
    c.moveTo(210, -10);
    c.lineTo(350 + Math.sin(t * 45) * 28, 0);
    c.lineTo(210, 10);
    c.closePath();
    c.fill();
    drawOrbSprite(c, 'asatInterceptor', 0, 0, 420, true, 1);
    c.restore();

    c.restore();
  },

  SUBSEA_CABLE_CUT(s: OrbitalSceneContext) {
    const { c, t } = s;
    c.save();

    // Abyssal ocean gradient
    const sea = c.createLinearGradient(0, 0, 0, 1920);
    sea.addColorStop(0, '#0D2433');
    sea.addColorStop(0.55, '#07141F');
    sea.addColorStop(1, '#040A10');
    c.fillStyle = sea;
    c.fillRect(0, 0, 1080, 1920);

    // Volumetric underwater light shafts from top
    c.fillStyle = 'rgba(90,190,220,0.06)';
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(140 + i * 240, 0);
      c.lineTo(220 + i * 240, 0);
      c.lineTo(420 + i * 220, 1380);
      c.lineTo(160 + i * 220, 1380);
      c.closePath();
      c.fill();
    }

    // Seabed floor contour
    c.fillStyle = '#0B131A';
    c.fillRect(0, 1265, 1080, 655);

    // Transoceanic fiber-optic cable with pulsing cyan data packets
    c.strokeStyle = '#1E3A47';
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(0, 1225);
    c.quadraticCurveTo(480, 1185, 1080, 1245);
    c.stroke();
    c.strokeStyle = 'rgba(44,232,245,0.65)';
    c.lineWidth = 3;
    c.setLineDash([28, 38]);
    c.lineDashOffset = -t * 140;
    c.beginPath();
    c.moveTo(0, 1225);
    c.quadraticCurveTo(480, 1185, 1080, 1245);
    c.stroke();
    c.setLineDash([]);

    // Autonomous UUV patrol drone gliding overhead
    const ux = 260 + Math.sin(t * 0.9) * 85;
    const uy = 670 + Math.cos(t * 1.4) * 20;
    drawOrbSprite(c, 'uuvDrone', ux, uy, 410, true, 0.9);

    // Heavy cable-cutter ROV positioned right above the fiber line
    const rovY = 1075 + Math.sin(t * 1.8) * 10;
    drawOrbSprite(c, 'cableCutterRov', 555, rovY, 510, false, 1);

    // Sparks at claw contact point
    const sp = (t * 3.5) % 1;
    if (sp < 0.35) {
      c.fillStyle = '#5CF2FF';
      for (let i = 0; i < 6; i++) {
        const ang = i * 1.1 + t * 5;
        c.fillRect(425 + Math.cos(ang) * sp * 85, 1190 + Math.sin(ang) * sp * 65, 5, 5);
      }
    }

    // Rising deep-sea bubbles
    c.strokeStyle = 'rgba(160,225,245,0.28)';
    c.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const bx = (i * 97 + Math.sin(t * 1.5 + i) * 18) % 1080;
      const by = 1400 - ((t * (45 + (i % 4) * 18) + i * 110) % 1200);
      c.beginPath();
      c.arc(bx, by, 3 + (i % 4) * 2, 0, Math.PI * 2);
      c.stroke();
    }

    c.restore();
  },

  EUV_CLEANROOM_VAULT(s: OrbitalSceneContext) {
    const { c, t } = s;
    c.save();

    // Sterile slate-grey semiconductor vault
    const bg = c.createLinearGradient(0, 0, 0, 1920);
    bg.addColorStop(0, '#121820');
    bg.addColorStop(0.65, '#1F2833');
    bg.addColorStop(1, '#0F131A');
    c.fillStyle = bg;
    c.fillRect(0, 0, 1080, 1920);

    // Reflective cleanroom floor grid
    c.fillStyle = '#181E27';
    c.fillRect(0, 1210, 1080, 710);
    c.strokeStyle = 'rgba(130,175,205,0.14)';
    c.lineWidth = 2;
    for (let x = 0; x <= 1080; x += 90) {
      c.beginPath();
      c.moveTo(x, 1210);
      c.lineTo(x + (x - 540) * 0.45, 1920);
      c.stroke();
    }

    // Precision EUV lithography machine towering on left-center
    drawOrbSprite(c, 'euvLithography', 425, 1085, 620, false, 1);

    // Robotic silicon wafer gantry arm descending smoothly on right
    const armY = 580 + Math.sin(t * 1.4) * 24;
    drawOrbSprite(c, 'waferGantry', 690, armY, 430, false, 0.96);

    // Ultraviolet lithography beam pulsing onto wafer plane
    const pulse = 0.65 + 0.35 * Math.sin(t * 12);
    c.fillStyle = `rgba(145,105,255,${0.25 * pulse})`;
    c.fillRect(625, armY + 110, 26, 480);
    c.fillStyle = `rgba(225,215,255,${0.85 * pulse})`;
    c.fillRect(635, armY + 110, 6, 480);

    c.restore();
  },
} as const;
