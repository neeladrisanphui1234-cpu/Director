import { getCamoTexture, inferCamoKindForColor } from './dioramaCamoTextures';
import * as THREE from 'three';

/**
 * Compute & Iron — Deterministic Living Motion Rig & Cel-Ink Material Helpers
 *
 * Pure f(t) helpers (zero Math.random()) providing:
 *  - Shared 3-band stepped MeshToonMaterial gradient map (WebGL1/2 safe RGBA DataTexture)
 *  - Crisp #0b1117 cel-ink EdgesGeometry outlines
 *  - Radial-gradient polygonOffset contact shadow pads anchored flush at y = 0.014
 *  - Chassis suspension bob, turret scan/elevation, wheel spin, antenna whip sway
 *  - Frame-locked firing cycle (barrel recoil kick + muzzle flash starburst + smoke puffs)
 *  - Sloped ExtrudeGeometry armor profile builders (+X forward, y = 0 flush)
 */

export const MOTION_RIG_INK_HEX = 0x0b1117;

let cachedToonGradient: THREE.DataTexture | null = null;
let cachedShadowTexture: THREE.CanvasTexture | null = null;

/**
 * Shared 3-band stepped toon gradient map (shadow / midtone / crisp highlight).
 * Uses RGBAFormat + NearestFilter + no mipmaps for reliable WebGL1/2 rendering.
 * Never disposed by individual asset dispose calls.
 */
export function getSharedToonGradientMap(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;

  const data = new Uint8Array([
    // Deep cel shadow band (~30% luminance)
    78, 78, 78, 255,
    // Mid armor band (~68% luminance)
    174, 174, 174, 255,
    // Crisp highlight band (100% luminance)
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  tex.userData = { sharedAsset: true };
  cachedToonGradient = tex;
  return tex;
}

/** Crisp 3-band stepped DataTexture ramp for MeshToonMaterial cel-shading. */
export function makeToonRamp3(): THREE.DataTexture {
  return getSharedToonGradientMap();
}

/**
 * Shared cached radial-gradient contact shadow texture for grounded vehicles/props.
 */
function getSharedContactShadowTexture(): THREE.CanvasTexture | null {
  if (cachedShadowTexture) return cachedShadowTexture;
  if (typeof document === 'undefined') return null;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, size * 0.08, half, half, half);
  grad.addColorStop(0.0, 'rgba(6, 10, 15, 0.92)');
  grad.addColorStop(0.55, 'rgba(8, 12, 18, 0.62)');
  grad.addColorStop(0.84, 'rgba(11, 17, 23, 0.18)');
  grad.addColorStop(1.0, 'rgba(11, 17, 23, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  tex.userData = { sharedAsset: true };
  cachedShadowTexture = tex;
  return tex;
}

export interface CelToonOptions {
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  polygonOffset?: boolean;
  polygonOffsetFactor?: number;
  polygonOffsetUnits?: number;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  depthWrite?: boolean;
  map?: THREE.Texture | null;
}

/** Create a crisp 3-band stepped MeshToonMaterial using the shared gradient map. */
export function makeCelToonMaterial(
  color: THREE.ColorRepresentation,
  opts: CelToonOptions = {},
): THREE.MeshToonMaterial {
  let resolvedMap = opts.map ?? undefined;
  if (
    resolvedMap === undefined &&
    !opts.transparent &&
    (opts.emissiveIntensity ?? 0) === 0 &&
    !opts.polygonOffset
  ) {
    const c = new THREE.Color(color);
    const maxC = Math.max(c.r, c.g, c.b);
    const minC = Math.min(c.r, c.g, c.b);
    const sat = maxC > 0.01 ? (maxC - minC) / maxC : 0;
    // Apply 3-tone camo/panel seams to matte military hulls (skip pure black/white & neon accents)
    if (maxC > 0.16 && maxC < 0.88 && sat < 0.65) {
      resolvedMap = getCamoTexture(inferCamoKindForColor(c.getHex())) ?? undefined;
    }
  }
  const mat = new THREE.MeshToonMaterial({
    color,
    map: resolvedMap,
    gradientMap: getSharedToonGradientMap(),
    emissive: opts.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    polygonOffset: opts.polygonOffset ?? false,
    polygonOffsetFactor: opts.polygonOffsetFactor ?? 0,
    polygonOffsetUnits: opts.polygonOffsetUnits ?? 0,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    depthWrite: opts.depthWrite ?? true,
  });
  return mat;
}

/** Attach crisp #0b1117 cel-ink EdgesGeometry lines to a mesh. */
export function addInkOutline(
  mesh: THREE.Mesh,
  edgeMaterialOrThreshold: THREE.LineBasicMaterial | number = 22,
  thresholdDeg = 22,
): THREE.LineSegments {
  const isMat = edgeMaterialOrThreshold instanceof THREE.LineBasicMaterial;
  const threshold = isMat ? thresholdDeg : edgeMaterialOrThreshold;
  const edgeMat = isMat
    ? edgeMaterialOrThreshold
    : new THREE.LineBasicMaterial({
        color: MOTION_RIG_INK_HEX,
        transparent: true,
        opacity: 0.94,
      });
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, threshold), edgeMat);
  edges.userData.excludeFromBounds = true;
  mesh.add(edges);
  return edges;
}

/**
 * Darker soft-edged radial contact shadow pad seated flush above y = 0 with polygonOffset
 * so armored vehicles and fortifications feel heavy and firmly planted with zero z-fighting.
 */
export function createContactShadowPad(
  widthX: number,
  depthZ: number,
  opacity = 0.54,
): THREE.Mesh {
  const tex = getSharedContactShadowTexture();
  const geo = new THREE.PlaneGeometry(widthX, depthZ);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.MeshBasicMaterial({
    color: tex ? 0xffffff : 0x05080c,
    map: tex ?? undefined,
    transparent: true,
    opacity: tex ? opacity : opacity * 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const pad = new THREE.Mesh(geo, mat);
  pad.position.set(0, 0.008, 0);
  pad.renderOrder = 1;
  pad.userData.excludeFromBounds = true;
  pad.userData.isContactShadow = true;
  return pad;
}

/** Extrude a vertical side profile in X-Y plane, centered symmetrically on Z = 0. */
export function createSideExtrudeProfile(
  pointsXY: readonly [number, number][],
  widthZ: number,
  bevel = true,
  bevelThickness = 0.03,
  bevelSize = 0.025,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < pointsXY.length; i++) {
    const [x, y] = pointsXY[i];
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: widthZ,
    bevelEnabled: bevel,
    bevelThickness: bevel ? bevelThickness : 0,
    bevelSize: bevel ? bevelSize : 0,
    bevelSegments: bevel ? 1 : 0,
  });
  geo.translate(0, 0, -widthZ * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Extrude a horizontal planform in X-Z plane from bottomY upward. */
export function createPlanExtrudeProfile(
  pointsXZ: readonly [number, number][],
  heightY: number,
  bottomY: number,
  bevel = true,
  bevelThickness = 0.025,
  bevelSize = 0.025,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < pointsXZ.length; i++) {
    const [x, z] = pointsXZ[i];
    if (i === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: heightY,
    bevelEnabled: bevel,
    bevelThickness: bevel ? bevelThickness : 0,
    bevelSize: bevel ? bevelSize : 0,
    bevelSegments: bevel ? 1 : 0,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bottomY, 0);
  geo.computeVertexNormals();
  return geo;
}

export interface ChassisSuspensionState {
  pitchZ: number;
  rollX: number;
  bounceY: number;
}

/** Pure f(t) suspension bob/pitch/roll giving idle/rolling armor real mass and breathing motion. */
export function evalChassisSuspension(
  t: number,
  seed = 0,
  amp = 1.0,
): ChassisSuspensionState {
  const p = seed * 1.73;
  return {
    pitchZ: (Math.sin(t * 2.1 + p) * 0.011 + Math.sin(t * 6.4 + p * 0.6) * 0.004) * amp,
    rollX: (Math.cos(t * 1.65 + p * 1.3) * 0.012 + Math.sin(t * 4.8 + p) * 0.003) * amp,
    bounceY: (Math.sin(t * 3.8 + p) * 0.011 + Math.cos(t * 11.2 + p) * 0.004) * amp,
  };
}

export interface TurretScanState {
  yawY: number;
  elevZ: number;
}

/** Pure f(t) turret traverse and gun elevation scan. */
export function evalTurretScan(
  t: number,
  seed = 0,
  maxYaw = 0.42,
  maxElev = 0.085,
  baseElev = 0.08,
): TurretScanState {
  const p = seed * 2.17;
  return {
    yawY: Math.sin(t * 0.85 + p) * maxYaw + Math.sin(t * 2.1 + p * 0.5) * (maxYaw * 0.14),
    elevZ: baseElev + Math.sin(t * 1.35 + p + 0.5) * maxElev,
  };
}

export interface FiringCycleState {
  fireActive: boolean;
  /** 0..1 progress inside the current cycle */
  cycleU: number;
  /** 0..1 progress inside the active muzzle flash window */
  fireU: number;
  /** Negative X recoil displacement magnitude (positive number; apply -recoilOffset) */
  recoilOffset: number;
  /** Muzzle flash starburst scale (0 when inactive) */
  muzzleScale: number;
  /** Rising smoke puff scale (0..1) */
  smokeScale: number;
  /** Smoke puff opacity (0..1) */
  smokeAlpha: number;
}

/**
 * Pure f(t) deterministic firing cycle locking recoil kick, muzzle flash starburst,
 * and expanding barrel-tip smoke puffs together.
 */
export function evalFiringCycle(
  t: number,
  period = 2.0,
  phase = 0,
  maxKick = 0.34,
  flashWindowSec = 0.22,
): FiringCycleState {
  const safePeriod = Math.max(0.15, period);
  const shifted = t + phase;
  const cycleSec = ((shifted % safePeriod) + safePeriod) % safePeriod;
  const cycleU = cycleSec / safePeriod;

  // Sharp exponential recoil kick followed by damped spring return
  const recoilOffset = maxKick * Math.exp(-cycleSec * 7.8) * Math.min(1, cycleSec * 28.0 + 0.65);

  const fireActive = cycleSec < flashWindowSec;
  const fireU = fireActive ? cycleSec / flashWindowSec : 0;
  // Snappy peak near fireU=0.18 then rapid fade
  const muzzleScale = fireActive ? Math.sin(Math.min(1, fireU * 1.25) * Math.PI) * (1.15 - fireU * 0.45) : 0;

  // Smoke lingers longer than muzzle flash (~0.78s window)
  const smokeWindowSec = Math.min(safePeriod * 0.72, 0.92);
  const smokeU = cycleSec < smokeWindowSec ? cycleSec / smokeWindowSec : 1;
  const smokeScale = cycleSec < smokeWindowSec ? 0.35 + smokeU * 1.15 : 0;
  const smokeAlpha = cycleSec < smokeWindowSec ? Math.pow(1 - smokeU, 1.35) * 0.72 : 0;

  return {
    fireActive,
    cycleU,
    fireU,
    recoilOffset,
    muzzleScale,
    smokeScale,
    smokeAlpha,
  };
}

/** Pure f(t) wheel roll rotation around Z axis for +X forward travel. */
export function evalWheelSpin(t: number, speed = 3.2, radius = 0.38): number {
  const safeR = Math.max(0.08, radius);
  return -(t * speed) / safeR;
}

/** Pure f(t) whip antenna multi-harmonic wind sway. */
export function evalWhipAntennaSway(
  t: number,
  seed = 0,
  amp = 0.12,
): { rotZ: number; rotX: number } {
  const p = seed * 3.11;
  return {
    rotZ: 0.1 + Math.sin(t * 2.9 + p) * amp + Math.sin(t * 6.7 + p * 1.4) * (amp * 0.38),
    rotX: Math.cos(t * 2.3 + p * 0.8) * (amp * 0.55),
  };
}

/**
 * Apply subtle heavy pitch/roll bob + engine micro-vibration directly to a vehicle chassis group.
 */
export function applyChassisSuspension(
  group: THREE.Object3D,
  t: number,
  amp = 1.0,
  freq = 1.0,
): ChassisSuspensionState {
  const state = evalChassisSuspension(t * freq, 0.0, amp);
  const micro = Math.sin(t * 24.0 * freq) * 0.0018 * amp;
  group.position.y = state.bounceY + micro;
  group.rotation.z = state.pitchZ;
  group.rotation.x = state.rollX;
  return state;
}

/**
 * Apply snappy backward kickback + damped spring return synced to explicit firing timestamps.
 * Returns the active recoil magnitude (0..kickDist) so callers can lock muzzle flashes to the same shot.
 */
export function applyBarrelRecoil(
  barrel: THREE.Object3D,
  t: number,
  fireTimes: readonly number[],
  kickDist = 0.34,
): number {
  let maxKick = 0;
  for (let i = 0; i < fireTimes.length; i++) {
    const dt = t - fireTimes[i];
    if (dt < 0 || dt > 1.2) continue;
    const kick = kickDist * Math.exp(-dt * 7.8) * Math.min(1, dt * 28.0 + 0.65);
    if (kick > maxKick) maxKick = kick;
  }
  barrel.position.x = -maxKick;
  return maxKick;
}

/**
 * Apply multi-harmonic whip bend sway directly to an antenna pivot group.
 */
export function applyAntennaSway(
  antenna: THREE.Object3D,
  t: number,
  amp = 0.12,
  freq = 1.0,
): { rotZ: number; rotX: number } {
  const sway = evalWhipAntennaSway(t * freq, 0.0, amp);
  antenna.rotation.z = sway.rotZ;
  antenna.rotation.x = sway.rotX;
  return sway;
}

/**
 * Reusable whip antenna pivoted at its base (y = 0) so rotation sways naturally from the turret mount.
 */
export function createWhipAntenna(
  height: number,
  mastMat: THREE.Material,
  tipColor = 0xf5b041,
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.userData.excludeFromBounds = true;

  const baseGeo = new THREE.CylinderGeometry(0.032, 0.044, 0.12, 6);
  const base = new THREE.Mesh(baseGeo, mastMat);
  base.position.set(0, 0.06, 0);
  pivot.add(base);

  const whipGeo = new THREE.CylinderGeometry(0.008, 0.02, height, 5);
  const whip = new THREE.Mesh(whipGeo, mastMat);
  whip.position.set(0, height * 0.5 + 0.06, 0);
  pivot.add(whip);

  const tipGeo = new THREE.SphereGeometry(0.028, 6, 6);
  const tipMat = new THREE.MeshBasicMaterial({ color: tipColor });
  const tip = new THREE.Mesh(tipGeo, tipMat);
  tip.position.set(0, height + 0.06, 0);
  pivot.add(tip);

  return pivot;
}

export interface BarrelFxRig {
  group: THREE.Group;
  update: (state: FiringCycleState) => void;
}

/**
 * Frame-locked cel-ink barrel-tip muzzle flash starburst + 3 expanding smoke puffs (+X forward).
 * Attached cleanly to a weaponAnchor object; excluded from bounding boxes so auto-framing stays tight.
 */
export function createBarrelFxRig(
  parent: THREE.Object3D,
  scale = 1.0,
  flashHex = 0xffc857,
): BarrelFxRig {
  const group = new THREE.Group();
  group.name = 'barrel_fx_rig';
  group.userData.excludeFromBounds = true;
  group.visible = false;

  // Inner white-hot flash core
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff8dc,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const coreGeo = new THREE.SphereGeometry(0.16 * scale, 8, 6);
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.position.set(0.06 * scale, 0, 0);
  core.scale.set(1.5, 0.85, 0.85);
  group.add(core);

  // Outer amber cel-ink starburst spike cone (+X forward)
  const spikeMat = new THREE.MeshBasicMaterial({
    color: flashHex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const forwardConeGeo = new THREE.ConeGeometry(0.22 * scale, 0.88 * scale, 6);
  forwardConeGeo.rotateZ(-Math.PI / 2);
  const forwardSpike = new THREE.Mesh(forwardConeGeo, spikeMat);
  forwardSpike.position.set(0.46 * scale, 0, 0);
  group.add(forwardSpike);

  // Lateral muzzle-brake cross-jet wings (+/-Z)
  const sideConeGeo = new THREE.ConeGeometry(0.11 * scale, 0.56 * scale, 5);
  sideConeGeo.rotateX(Math.PI / 2);
  const sideJetPos = new THREE.Mesh(sideConeGeo, spikeMat);
  sideJetPos.position.set(0.08 * scale, 0, 0.28 * scale);
  group.add(sideJetPos);

  const sideJetNeg = new THREE.Mesh(sideConeGeo, spikeMat);
  sideJetNeg.rotation.y = Math.PI;
  sideJetNeg.position.set(0.08 * scale, 0, -0.28 * scale);
  group.add(sideJetNeg);

  // 3 low-poly rising/expanding cel-ink smoke puffs
  const smokeMat = new THREE.MeshToonMaterial({
    color: 0xcbd5e1,
    gradientMap: getSharedToonGradientMap(),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const puffGeo = new THREE.DodecahedronGeometry(0.18 * scale, 0);
  const puffs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(puffGeo, smokeMat);
    puff.userData.excludeFromBounds = true;
    group.add(puff);
    puffs.push(puff);
  }

  parent.add(group);

  const update = (state: FiringCycleState) => {
    const showFlash = state.muzzleScale > 0.02;
    const showSmoke = state.smokeAlpha > 0.02;
    group.visible = showFlash || showSmoke;

    core.visible = showFlash;
    forwardSpike.visible = showFlash;
    sideJetPos.visible = showFlash;
    sideJetNeg.visible = showFlash;

    if (showFlash) {
      const s = state.muzzleScale;
      core.scale.set(1.5 * s, 0.85 * s, 0.85 * s);
      forwardSpike.scale.set(s * 1.15, s * 0.9, s * 0.9);
      sideJetPos.scale.setScalar(s * 0.95);
      sideJetNeg.scale.setScalar(s * 0.95);
      coreMat.opacity = Math.min(1, 0.98 - state.fireU * 0.45);
      spikeMat.opacity = Math.min(1, 0.92 - state.fireU * 0.55);
    }

    smokeMat.opacity = state.smokeAlpha;
    for (let i = 0; i < puffs.length; i++) {
      const puff = puffs[i];
      puff.visible = showSmoke;
      if (!showSmoke) continue;
      const spread = state.smokeScale;
      const lateral = i === 0 ? 0 : i === 1 ? 0.24 : -0.24;
      const fwd = (0.18 + i * 0.28) * spread * scale;
      const rise = (0.06 + i * 0.14 + spread * 0.24) * scale;
      puff.position.set(fwd, rise, lateral * spread * scale);
      puff.scale.setScalar(Math.max(0.01, spread * (1.0 - i * 0.16)));
      puff.rotation.set(spread * 0.9 + i, spread * 0.6 + i * 1.1, 0);
    }
  };

  return { group, update };
}
