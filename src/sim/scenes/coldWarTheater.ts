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
    drawCwSprite(c, 'b52', 525, by + 65, 680, false, 0.98);

    // Fast MiG-21 intercepting from right foreground
    const mx = 740 - ((t * 140) % 260);
    const my = 1090 + Math.sin(t * 2.2) * 16;
    drawCwSprite(c, 'mig21', mx, my, 420, true, 1);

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
    c.fillRect(0, 1010, 1080, 910);

    // Mobile radar array truck in mid-ground
    drawCwSprite(c, 'radarTruck', 705, 1185, 390, true, 0.92);

    // Hero T-55 main battle tank foreground left
    const bounce = Math.sin(t * 9) * 2.5;
    drawCwSprite(c, 't55', 360, 1345 + bounce, 540, false, 1);

    // Gas-mask soldier silhouette on far left flank
    drawCwSprite(c, 'gasmaskSoldier', 148, 1388, 165, false, 0.98);

    c.restore();
  },

  CW_ICBM_SILO_LAUNCH(s: ColdWarSceneContext) {
    const { c, t } = s;
    c.save();

    const bg = c.createLinearGradient(0, 0, 0, 1920);
    bg.addColorStop(0, '#121519');
    bg.addColorStop(0.55, '#2A2E30');
    bg.addColorStop(1, '#14171A');
    c.fillStyle = bg;
    c.fillRect(0, 0, 1080, 1920);

    // Rotating red alert strobe wash
    drawCleanMattePlate(c, 'coldwar', 1080, 1920, 0.88);
    const strobe = 0.14 + 0.18 * (0.5 + 0.5 * Math.sin(t * 8));
    c.fillStyle = `rgba(195,38,38,${strobe})`;
    c.fillRect(0, 0, 1080, 1920);

    // Concrete deck apron
    c.fillStyle = '#31363A';
    c.fillRect(0, 920, 1080, 1000);

    // Open underground ICBM silo hatch
    drawCwSprite(c, 'icbmSilo', 510, 1295, 650, false, 1);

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

    // Concrete underground vault wall
    c.fillStyle = '#1B1F23';
    c.fillRect(0, 0, 1080, 1920);

    // Massive steel circular nuclear bunker blast door centered behind console
    drawCwSprite(c, 'bunkerDoor', 505, 1070, 560, false, 0.88);

    // Retro green-phosphor dual-screen radar command console foreground
    drawCwSprite(c, 'radarConsole', 515, 1385, 520, false, 1);

    // Pulsing crimson launch warning light reflection
    const warn = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 6.2));
    c.fillStyle = `rgba(210,45,45,${warn})`;
    c.beginPath();
    c.arc(590, 1185, 14, 0, Math.PI * 2);
    c.fill();

    // Faint phosphor green screen wash over floor
    c.fillStyle = 'rgba(72,220,115,0.08)';
    c.fillRect(280, 1040, 460, 260);

    c.restore();
  },
} as const;
