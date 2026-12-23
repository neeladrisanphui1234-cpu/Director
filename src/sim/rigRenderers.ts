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
  getSoldierRigImages,
  getSpecOpsRigImages,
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

export interface InfantryRigDrawOptions {
  /** Uniform scale factor (default 0.44 => ~265px tall operator). */
  scale?: number;
  /** Flip horizontally to face left. */
  flipX?: boolean;
  /** Animation phase in seconds (drives walk cycle & breathing). */
  t?: number;
  /** Movement intensity 0 (idle) .. 1 (full tactical stride). */
  stride?: number;
  /** Weapon aim pitch in degrees (negative aims upward). */
  aimDeg?: number;
  /** Draw faint IR green laser beam from muzzle. */
  showIrLaser?: boolean;
  alpha?: number;
}

function drawPivotedPart(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  px: number,
  py: number,
  pivotX: number,
  pivotY: number,
  scale: number,
  angleDeg: number,
) {
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  c.save();
  c.translate(px, py);
  if (angleDeg !== 0) c.rotate((angleDeg * Math.PI) / 180);
  c.drawImage(img, -pivotX * w, -pivotY * h, w, h);
  c.restore();
}

function rotPt(dx: number, dy: number, angDeg: number): [number, number] {
  const r = (angDeg * Math.PI) / 180;
  return [dx * Math.cos(r) - dy * Math.sin(r), dx * Math.sin(r) + dy * Math.cos(r)];
}

/**
 * Renders the 12-part articulated modern soldier / SpecOps NVG rig using
 * visually verified joint sockets (zero detached/floating limbs across idle, stride & aim).
 */
export function drawSoldierRig(
  c: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  opts: InfantryRigDrawOptions = {},
  isSpecOps = false,
): boolean {
  const rig = isSpecOps ? getSpecOpsRigImages() : getSoldierRigImages();
  if (!rig) return false;

  const {
    scale = 0.44,
    flipX = false,
    t = 0,
    stride = 0.2,
    aimDeg = -4,
    showIrLaser = isSpecOps,
    alpha = 1,
  } = opts;

  const s = scale;
  const phase = t * 6.5;
  const hipF = -4 - Math.sin(phase) * 20 * stride;
  const kneeF = 6 + Math.max(0, Math.sin(phase)) * 18 * stride;
  const hipR = 6 + Math.sin(phase) * 20 * stride;
  const kneeR = 4 + Math.max(0, -Math.sin(phase)) * 22 * stride;
  const bob = Math.abs(Math.sin(phase)) * 10 * stride * s + Math.sin(t * 2.1) * 2 * s;
  const torsoTilt = 2 + 4 * stride;
  const armAim = aimDeg;

  const hipX = 0;
  const hipY = -365 * s + bob;
  const tx = hipX;
  const ty = hipY + 24 * s;

  const headImg = isSpecOps ? (rig as { headNvg: HTMLImageElement }).headNvg : (rig as { head: HTMLImageElement }).head;
  const weapImg = isSpecOps
    ? (rig as { weaponSuppressed: HTMLImageElement }).weaponSuppressed
    : (rig as { weaponCarbine: HTMLImageElement }).weaponCarbine;

  c.save();
  c.globalAlpha = alpha;
  c.translate(cx, groundY);
  if (flipX) c.scale(-1, 1);

  // Ground contact shadow
  c.fillStyle = 'rgba(0,0,0,0.52)';
  c.beginPath();
  c.ellipse(0, 2, 130 * s, 22 * s, 0, 0, Math.PI * 2);
  c.fill();

  // 1. Rear leg
  const rhx = hipX - 8 * s;
  const rhy = hipY;
  drawPivotedPart(c, rig.legRearUpper, rhx, rhy, 0.50, 0.14, s, hipR);
  const [kdx, kdy] = rotPt(0, 162 * s, hipR);
  drawPivotedPart(c, rig.legRearLower, rhx + kdx, rhy + kdy, 0.42, 0.12, s, hipR + kneeR);

  // 2. Backpack tucked flush to rear plate
  const [bpx, bpy] = rotPt(-44 * s, -106 * s, torsoTilt);
  drawPivotedPart(c, rig.backpack, tx + bpx, ty + bpy, 0.85, 0.50, s, torsoTilt);

  // 3. Rear upper + lower arm
  const [srx, sry] = rotPt(14 * s, -158 * s, torsoTilt);
  drawPivotedPart(c, rig.armRearUpper, tx + srx, ty + sry, 0.45, 0.18, s, torsoTilt + armAim - 20);
  const [erx, ery] = rotPt(8 * s, 92 * s, torsoTilt + armAim - 20);
  drawPivotedPart(c, rig.armRearLower, tx + srx + erx, ty + sry + ery, 0.16, 0.30, s, torsoTilt + armAim - 4);

  // 4. Front leg
  const fhx = hipX + 10 * s;
  const fhy = hipY;
  drawPivotedPart(c, rig.legFrontUpper, fhx, fhy, 0.52, 0.14, s, hipF);
  const [fkdx, fkdy] = rotPt(0, 162 * s, hipF);
  drawPivotedPart(c, rig.legFrontLower, fhx + fkdx, fhy + fkdy, 0.42, 0.12, s, hipF + kneeF);

  // 5. Torso
  drawPivotedPart(c, rig.torso, tx, ty, 0.50, 0.86, s, torsoTilt);

  // 6. Head seated tightly into collar
  const [nx, ny] = rotPt(4 * s, -172 * s, torsoTilt);
  drawPivotedPart(c, headImg, tx + nx, ty + ny, 0.46, 0.84, s, torsoTilt * 0.45);

  // 7. Weapon + front upper/lower arm gripping foregrip
  const [wpx, wpy] = rotPt(56 * s, -112 * s, torsoTilt);
  drawPivotedPart(c, weapImg, tx + wpx, ty + wpy, 0.28, 0.48, s, torsoTilt + armAim);

  if (showIrLaser) {
    const [mx, my] = rotPt(weapImg.naturalWidth * 0.70 * s, -16 * s, torsoTilt + armAim);
    const [ex, ey] = rotPt(weapImg.naturalWidth * 0.70 * s + 540 * s, -16 * s, torsoTilt + armAim);
    c.strokeStyle = 'rgba(84, 255, 126, 0.68)';
    c.lineWidth = Math.max(1.5, 3.2 * s);
    c.beginPath();
    c.moveTo(tx + wpx + mx, ty + wpy + my);
    c.lineTo(tx + wpx + ex, ty + wpy + ey);
    c.stroke();
  }

  const [sfx, sfy] = rotPt(-4 * s, -154 * s, torsoTilt);
  drawPivotedPart(c, rig.armFrontUpper, tx + sfx, ty + sfy, 0.60, 0.18, s, torsoTilt + armAim + 14);
  const [efx, efy] = rotPt(-8 * s, 94 * s, torsoTilt + armAim + 14);
  drawPivotedPart(c, rig.armFrontLower, tx + sfx + efx, ty + sfy + efy, 0.18, 0.32, s, torsoTilt + armAim - 8);

  c.restore();
  return true;
}

export function drawSpecOpsRig(
  c: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  opts: InfantryRigDrawOptions = {},
): boolean {
  return drawSoldierRig(c, cx, groundY, opts, true);
}
