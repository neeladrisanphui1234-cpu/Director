/**
 * Articulated Exploded-Rig Renderers (`src/sim/rigRenderers.ts`)
 *
 * Renders the modular WWII Tiger Tank (3 parts) and Cyberpunk Mech Walker (4 parts)
 * using normalized pivot coordinates from `tiger_rig.json` and `cyber_mech_rig.json`.
 * Falls back cleanly to single-PNG sprites (`getWw2AssetImage` / `getCyberpunkAssetImage`)
 * while exploded part textures are still preloading.
 *
 * Zero shadowBlur, strict save()/restore() discipline.
 */

import {
  getCyberMechRigImages,
  getCyberpunkAssetImage,
  getWw2AssetImage,
  getWw2TigerRigImages,
} from './rigLoader';

export interface TigerRigDrawOptions {
  /** Base target width of the hull in pixels. */
  width?: number;
  /** Flip horizontally to face left. */
  flipX?: boolean;
  /** Barrel elevation angle in radians (negative aims upward). */
  barrelAngle?: number;
  /** Barrel recoil offset in pixels (0 = rest, positive = pushed back into mantlet). */
  recoilPx?: number;
  /** Slight turret bounce from terrain or firing impulse. */
  bounceY?: number;
  alpha?: number;
}

export function drawTigerRig(
  c: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  opts: TigerRigDrawOptions = {},
): boolean {
  const {
    width = 470,
    flipX = false,
    barrelAngle = 0,
    recoilPx = 0,
    bounceY = 0,
    alpha = 1,
  } = opts;

  const rig = getWw2TigerRigImages();
  if (!rig) {
    const fallback = getWw2AssetImage('tiger');
    if (!fallback || !fallback.naturalWidth) return false;
    const fh = (fallback.naturalHeight / fallback.naturalWidth) * width;
    c.save();
    c.globalAlpha = alpha;
    c.translate(cx, groundY + bounceY);
    if (flipX) c.scale(-1, 1);
    c.drawImage(fallback, -width * 0.5, -fh, width, fh);
    c.restore();
    return true;
  }

  const hullH = (rig.hull.naturalHeight / rig.hull.naturalWidth) * width;
  const turretW = width * 0.44;
  const turretH = (rig.turret.naturalHeight / rig.turret.naturalWidth) * turretW;
  const barrelW = width * 0.56;
  const barrelH = (rig.barrel.naturalHeight / rig.barrel.naturalWidth) * barrelW;

  c.save();
  c.globalAlpha = alpha;
  c.translate(cx, groundY + bounceY);
  if (flipX) c.scale(-1, 1);

  // 1. Hull resting solidly on groundY
  c.drawImage(rig.hull, -width * 0.5, -hullH, width, hullH);

  // Turret ring anchor on hull (from tiger_rig.json: [0.51, 0.24])
  const ringX = -width * 0.5 + width * 0.51;
  const ringY = -hullH + hullH * 0.24;

  // 2. Barrel behind mantlet edge so recoil slides cleanly inside turret
  const mantletX = ringX + turretW * (0.92 - 0.48);
  const mantletY = ringY - turretH * (0.90 - 0.55);
  c.save();
  c.translate(mantletX - recoilPx, mantletY);
  c.rotate(barrelAngle);
  c.drawImage(rig.barrel, -barrelW * 0.06, -barrelH * 0.5, barrelW, barrelH);
  c.restore();

  // 3. Detached Tiger turret seated on hull ring (anchor [0.48, 0.90])
  c.drawImage(rig.turret, ringX - turretW * 0.48, ringY - turretH * 0.90, turretW, turretH);

  c.restore();
  return true;
}

export interface CyberMechRigDrawOptions {
  /** Base target width of the lower legs assembly in pixels. */
  width?: number;
  /** Flip horizontally. */
  flipX?: boolean;
  /** Vertical stride breathing bob in pixels. */
  torsoBobY?: number;
  /** Torso pitch/lean in radians. */
  torsoTilt?: number;
  /** Rotary plasma cannon aim angle in radians. */
  cannonAngle?: number;
  /** Recoil kickback in pixels on cannon. */
  recoilPx?: number;
  /** Whether to draw the shoulder 6-tube missile pod. */
  showMissilePod?: boolean;
  alpha?: number;
}

export function drawCyberMechRig(
  c: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  opts: CyberMechRigDrawOptions = {},
): boolean {
  const {
    width = 340,
    flipX = false,
    torsoBobY = 0,
    torsoTilt = 0,
    cannonAngle = 0,
    recoilPx = 0,
    showMissilePod = true,
    alpha = 1,
  } = opts;

  const rig = getCyberMechRigImages();
  if (!rig) {
    const fallback = getCyberpunkAssetImage('mechWalker');
    if (!fallback || !fallback.naturalWidth) return false;
    const fh = (fallback.naturalHeight / fallback.naturalWidth) * (width * 1.15);
    c.save();
    c.globalAlpha = alpha;
    c.translate(cx, groundY + torsoBobY * 0.5);
    if (flipX) c.scale(-1, 1);
    c.drawImage(fallback, -(width * 1.15) * 0.5, -fh, width * 1.15, fh);
    c.restore();
    return true;
  }

  const legsH = (rig.legs.naturalHeight / rig.legs.naturalWidth) * width;
  const torsoW = width * 0.92;
  const torsoH = (rig.torso.naturalHeight / rig.torso.naturalWidth) * torsoW;
  const cannonW = width * 0.88;
  const cannonH = (rig.cannon.naturalHeight / rig.cannon.naturalWidth) * cannonW;
  const podW = width * 0.44;
  const podH = (rig.missilePod.naturalHeight / rig.missilePod.naturalWidth) * podW;

  c.save();
  c.globalAlpha = alpha;
  c.translate(cx, groundY);
  if (flipX) c.scale(-1, 1);

  // 1. Bipedal legs planted on groundY
  c.drawImage(rig.legs, -width * 0.5, -legsH, width, legsH);

  // Waist socket (from cyber_mech_rig.json: waistOnLegs [0.50, 0.08])
  const waistX = 0;
  const waistY = -legsH + legsH * 0.08 + torsoBobY;

  c.save();
  c.translate(waistX, waistY);
  c.rotate(torsoTilt);

  // 2. Shoulder 6-tube missile pod behind upper torso edge
  if (showMissilePod) {
    const podX = -torsoW * 0.5 + torsoW * 0.30;
    const podY = -torsoH * 0.92 + torsoH * 0.14;
    c.drawImage(rig.missilePod, podX - podW * 0.5, podY - podH * 0.72, podW, podH);
  }

  // 3. Armored mech torso (waistOnTorso [0.52, 0.92])
  c.drawImage(rig.torso, -torsoW * 0.52, -torsoH * 0.92, torsoW, torsoH);

  // 4. Rotary plasma arm-cannon mounted on shoulder socket
  const armX = -torsoW * 0.52 + torsoW * 0.78;
  const armY = -torsoH * 0.92 + torsoH * 0.48;
  c.save();
  c.translate(armX - recoilPx, armY);
  c.rotate(cannonAngle);
  c.drawImage(rig.cannon, -cannonW * 0.10, -cannonH * 0.52, cannonW, cannonH);
  c.restore();

  c.restore();
  c.restore();
  return true;
}
