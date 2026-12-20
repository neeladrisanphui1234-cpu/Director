import * as THREE from 'three';
import { DIORAMA_INK_HEX } from './dioramaSeaAssets';

export type TacticalSoldierPose =
  | 'march'
  | 'crouch_cover'
  | 'brace'
  | 'fire_burst'
  | 'drop_roll';

export interface BurstWindow {
  startT: number;
  endT: number;
}

export interface BlastEvent {
  t: number;
  x: number;
  z: number;
  strength: number;
  radius: number;
}

export interface TacticalSoldierState {
  pose: TacticalSoldierPose;
  phase: number;
  leanZ: number;
  recoil: number;
  knockX: number;
  knockZ: number;
  muzzleActive: boolean;
  muzzleT0: number;
  footstepPulse: number;
}

/** Pure deterministic hash in [0, 1) — zero Math.random(). */
export function deterministicHash(seed: number, index: number): number {
  const s = Math.sin(seed * 12.9898 + index * 78.233 + 19.19) * 43758.5453123;
  return s - Math.floor(s);
}

/** Signed deterministic hash in [-1, 1). */
export function deterministicSigned(seed: number, index: number): number {
  return deterministicHash(seed, index) * 2 - 1;
}

export function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

export function smooth01(x: number): number {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
}

/**
 * Closed-form ballistic trajectory with deterministic multi-bounce restitution
 * and horizontal friction decay when y <= groundY.
 *   x(t) = x0 + vx * dt
 *   y(t) = y0 + vy * dt - 0.5 * g * dt^2
 */
export function evalBallisticPoint(
  originX: number,
  originY: number,
  originZ: number,
  vx0: number,
  vy0: number,
  vz0: number,
  dtRaw: number,
  out: THREE.Vector3,
  options?: {
    gravity?: number;
    restitution?: number;
    groundFriction?: number;
    groundY?: number;
    maxBounces?: number;
  },
): { bounced: boolean; bounceCount: number; onGround: boolean } {
  const g = options?.gravity ?? 16.5;
  const e = options?.restitution ?? 0.32;
  const friction = options?.groundFriction ?? 0.56;
  const groundY = options?.groundY ?? 0;
  const maxBounces = options?.maxBounces ?? 4;

  const dtTotal = Math.max(0, dtRaw);
  let x = originX;
  let y = originY;
  let z = originZ;
  let vx = vx0;
  let vy = vy0;
  let vz = vz0;
  let remaining = dtTotal;
  let bounceCount = 0;
  let onGround = false;

  for (let iter = 0; iter <= maxBounces; iter++) {
    const dy = y - groundY;
    const disc = vy * vy + 2 * g * Math.max(0, dy);
    const tHit = (vy + Math.sqrt(Math.max(0, disc))) / g;

    if (remaining <= tHit || iter === maxBounces) {
      const tStep = Math.min(remaining, Math.max(0, tHit));
      x += vx * tStep;
      z += vz * tStep;
      y = Math.max(groundY, y + vy * tStep - 0.5 * g * tStep * tStep);
      if (iter === maxBounces && remaining > tHit) {
        // Post-bounce ground slide with exponential horizontal friction decay
        const slideDt = remaining - tHit;
        const slideScale =
          (1 - Math.exp(-friction * 4.2 * slideDt)) / Math.max(0.001, friction * 4.2);
        x += vx * slideScale * 0.45;
        z += vz * slideScale * 0.45;
        y = groundY;
        onGround = true;
      }
      break;
    }

    // Advance cleanly to exact ground impact
    x += vx * tHit;
    z += vz * tHit;
    y = groundY;
    remaining -= tHit;

    const impactVy = Math.abs(vy - g * tHit);
    bounceCount += 1;
    vy = impactVy * e;
    vx *= friction;
    vz *= friction;

    if (vy < 0.45) {
      const slideScale =
        (1 - Math.exp(-friction * 4.2 * remaining)) / Math.max(0.001, friction * 4.2);
      x += vx * slideScale * 0.45;
      z += vz * slideScale * 0.45;
      y = groundY;
      onGround = true;
      break;
    }
  }

  out.set(x, y, z);
  return { bounced: bounceCount > 0, bounceCount, onGround };
}

/**
 * Inverse-square radial blast impulse & displacement falloff from (blastX, blastZ).
 */
export function computeBlastImpulse(
  unitX: number,
  unitZ: number,
  blastX: number,
  blastZ: number,
  dtSinceBlast: number,
  strength = 1.15,
  falloffRadius = 4.2,
  out?: { dx: number; dz: number; intensity: number },
): { dx: number; dz: number; intensity: number } {
  const result = out ?? { dx: 0, dz: 0, intensity: 0 };
  if (dtSinceBlast < 0 || dtSinceBlast > 1.45) {
    result.dx = 0;
    result.dz = 0;
    result.intensity = 0;
    return result;
  }

  const rx = unitX - blastX;
  const rz = unitZ - blastZ;
  const distSq = rx * rx + rz * rz;
  const dist = Math.sqrt(Math.max(0.0001, distSq));
  const invSq = 1 / (1 + distSq / Math.max(0.5, falloffRadius * falloffRadius));
  const envelope = Math.exp(-dtSinceBlast * 3.8) * smooth01(dtSinceBlast / 0.05);
  const mag = strength * invSq * envelope;

  result.dx = (rx / dist) * mag;
  result.dz = (rz / dist) * mag;
  result.intensity = clamp01(invSq * Math.exp(-dtSinceBlast * 2.4));
  return result;
}

/**
 * Monotonic hit-stop effective time helper:
 * slows playback to `slowScale` (default 0.22x) for `holdDur` (default 0.14s, within 0.10–0.16s)
 * right at `impactT`. Pure f(t), strictly monotonic so scrubbing backward restores exact frames.
 */
export function evalHitStopEffectiveTime(
  t: number,
  impactT: number,
  holdDur = 0.14,
  slowScale = 0.22,
): number {
  if (t <= impactT) return t;
  const dt = t - impactT;
  if (dt <= holdDur) {
    return impactT + dt * slowScale;
  }
  return impactT + holdDur * slowScale + (dt - holdDur);
}

/**
 * Damped harmonic camera shake law: exp(-decay * dt) * sin(freq * dt).
 * Default constants match exact exp(-8 * dt) * sin(42 * dt).
 */
export function evalDampedHarmonicShake(
  t: number,
  impactT: number,
  amplitude = 0.35,
  decay = 8,
  freq = 42,
): { x: number; y: number; z: number; active: boolean } {
  const dt = t - impactT;
  if (dt < 0 || dt > 1.2) {
    return { x: 0, y: 0, z: 0, active: false };
  }
  const env = Math.exp(-decay * dt);
  return {
    x: amplitude * env * Math.sin(freq * dt),
    y: amplitude * 0.72 * env * Math.sin(freq * 1.18 * dt + 0.9),
    z: amplitude * 0.48 * env * Math.cos(freq * 0.86 * dt),
    active: env > 0.01,
  };
}

export interface MajorHitImpactWarp {
  effectiveTime: number;
  hitStopActive: boolean;
  zoomOutActive: boolean;
  dtSinceImpact: number;
  shake: { x: number; y: number; z: number; active: boolean };
  flashAlpha: number;
}

/**
 * Unified major-hit impact response across all domains (tank, jet, ship, TEL, wall breach, squad):
 *  - 0.10–0.16s slow-mo hit-stop (default 0.14s at 0.22x speed)
 *  - damped harmonic shake exp(-8 * dt) * sin(42 * dt)
 *  - zoom-out window (1.45s) pulling camera cleanly outside boundingRadius * 3.0
 */
export function evalMajorHitImpactWarp(
  t: number,
  impactT: number,
  holdDur = 0.14,
  slowScale = 0.22,
  shakeAmp = 0.44,
): MajorHitImpactWarp {
  const clampedHold = Math.max(0.1, Math.min(0.16, holdDur));
  const effectiveTime = evalHitStopEffectiveTime(t, impactT, clampedHold, slowScale);
  const dt = t - impactT;
  const hitStopActive = dt >= 0 && dt <= clampedHold;
  const zoomOutActive = dt >= 0 && dt <= 1.45;
  const shake = evalDampedHarmonicShake(t, impactT, shakeAmp, 8, 42);
  const flashAlpha =
    hitStopActive
      ? 0.62 * (1 - dt / clampedHold)
      : dt > clampedHold && dt < clampedHold + 0.18
        ? 0.28 * (1 - (dt - clampedHold) / 0.18)
        : 0;
  return {
    effectiveTime,
    hitStopActive,
    zoomOutActive,
    dtSinceImpact: dt,
    shake,
    flashAlpha,
  };
}

/**
 * Pure f(t) tactical suppression, cover, brace, and fire-burst state machine for silhouettes.
 */
export function evalSoldierTacticalState(
  t: number,
  unitIndex: number,
  unitX: number,
  unitZ: number,
  options: {
    enemyBurstWindows: ReadonlyArray<BurstWindow>;
    friendlyBurstWindows: ReadonlyArray<BurstWindow>;
    blasts: ReadonlyArray<BlastEvent>;
    marchStartT?: number;
    marchEndT?: number;
    strideRate?: number;
  },
): TacticalSoldierState {
  const strideRate = options.strideRate ?? 7.8;
  const phase = t * strideRate + unitIndex * 1.15;

  // Check radial blast knockback first (highest priority brace state)
  let knockX = 0;
  let knockZ = 0;
  let maxBlastIntensity = 0;
  for (let i = 0; i < options.blasts.length; i++) {
    const b = options.blasts[i];
    const dt = t - b.t;
    if (dt >= 0 && dt < 0.72) {
      const imp = computeBlastImpulse(unitX, unitZ, b.x, b.z, dt, b.strength, b.radius);
      knockX += imp.dx;
      knockZ += imp.dz;
      if (imp.intensity > maxBlastIntensity) maxBlastIntensity = imp.intensity;
    }
  }

  if (maxBlastIntensity > 0.24) {
    return {
      pose: 'brace',
      phase,
      leanZ: -clamp01(maxBlastIntensity) * 0.42,
      recoil: 0,
      knockX,
      knockZ,
      muzzleActive: false,
      muzzleT0: -10,
      footstepPulse: 0,
    };
  }

  // Check suppression windows -> crouch behind cover
  for (let i = 0; i < options.enemyBurstWindows.length; i++) {
    const w = options.enemyBurstWindows[i];
    if (t >= w.startT && t <= w.endT) {
      return {
        pose: 'crouch_cover',
        phase: t * 3.0 + unitIndex * 0.9,
        leanZ: -0.14,
        recoil: 0,
        knockX,
        knockZ,
        muzzleActive: false,
        muzzleT0: -10,
        footstepPulse: 0,
      };
    }
  }

  // Check friendly fire windows -> fire_burst with deterministic recoil kick + muzzle strobe
  for (let i = 0; i < options.friendlyBurstWindows.length; i++) {
    const w = options.friendlyBurstWindows[i];
    if (t >= w.startT && t <= w.endT) {
      const shotPeriod = 0.24;
      const offset = (unitIndex % 3) * 0.07;
      const local = t - w.startT - offset;
      const pulseIdx = Math.max(0, Math.floor(Math.max(0, local) / shotPeriod));
      const muzzleT0 = w.startT + offset + pulseIdx * shotPeriod;
      const dtShot = t - muzzleT0;
      const recoil =
        dtShot >= 0 && dtShot < 0.14 ? Math.sin((dtShot / 0.14) * Math.PI) : 0;
      return {
        pose: 'fire_burst',
        phase: t * 6.0 + unitIndex,
        leanZ: -0.12 - recoil * 0.08,
        recoil,
        knockX,
        knockZ,
        muzzleActive: dtShot >= 0 && dtShot < 0.12,
        muzzleT0,
        footstepPulse: 0,
      };
    }
  }

  // Default: marching inside [marchStartT, marchEndT] or crouched ready cover
  const marching =
    t >= (options.marchStartT ?? 0) && t <= (options.marchEndT ?? Number.POSITIVE_INFINITY);
  if (marching) {
    const footstepPulse = Math.max(0, Math.sin(phase * 2));
    return {
      pose: 'march',
      phase,
      leanZ: 0.08,
      recoil: 0,
      knockX,
      knockZ,
      muzzleActive: false,
      muzzleT0: -10,
      footstepPulse,
    };
  }

  return {
    pose: 'crouch_cover',
    phase: t * 2.0 + unitIndex * 0.7,
    leanZ: -0.05,
    recoil: 0,
    knockX,
    knockZ,
    muzzleActive: false,
    muzzleT0: -10,
    footstepPulse: 0,
  };
}

// ============================================================================
// Persistent Ground Scar Decals (y = 0.02, polygonOffset)
// ============================================================================

export interface GroundScarFx {
  group: THREE.Group;
  update: (x: number, z: number, t: number, tStart: number, scale?: number) => void;
}

export function createGroundScar(
  baseRadius = 1.4,
  kind: 'crater' | 'scorch' = 'crater',
): GroundScarFx {
  const group = new THREE.Group();
  group.visible = false;
  group.userData.excludeFromBounds = true;

  // Outer scorch halo
  const outerGeo = new THREE.CircleGeometry(baseRadius * 1.18, 18);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = new THREE.MeshBasicMaterial({
    color: kind === 'crater' ? 0x1a1612 : 0x141414,
    transparent: true,
    opacity: 0.76,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    depthWrite: false,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.position.y = 0.02;
  group.add(outer);

  // Inner char pit
  const innerGeo = new THREE.CircleGeometry(baseRadius * 0.56, 14);
  innerGeo.rotateX(-Math.PI / 2);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0x0b0d10,
    transparent: true,
    opacity: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -3,
    depthWrite: false,
  });
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.position.y = 0.024;
  group.add(inner);

  // Ink-outlined rim ring for craters
  let rimMat: THREE.MeshToonMaterial | null = null;
  if (kind === 'crater') {
    const rimGeo = new THREE.RingGeometry(baseRadius * 0.54, baseRadius * 0.86, 16);
    rimGeo.rotateX(-Math.PI / 2);
    rimMat = new THREE.MeshToonMaterial({
      color: 0x453a2e,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.y = 0.028;
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(rimGeo, 20),
      new THREE.LineBasicMaterial({ color: DIORAMA_INK_HEX, transparent: true, opacity: 0.75 }),
    );
    rim.add(edges);
    group.add(rim);
  }

  return {
    group,
    update: (x, z, t, tStart, scale = 1) => {
      const age = t - tStart;
      if (age < 0) {
        group.visible = false;
        return;
      }
      group.visible = true;
      group.position.set(x, 0, z);
      const pop = smooth01(age / 0.14);
      const s = scale * (0.38 + pop * 0.62);
      group.scale.set(s, 1, s);
      outerMat.opacity = 0.76 * pop;
      innerMat.opacity = 0.9 * pop;
      if (rimMat) rimMat.opacity = 1;
    },
  };
}

// ============================================================================
// Deterministic Bouncing Debris & Dirt Arc System
// ============================================================================

interface DebrisShardData {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  lineMat: THREE.LineBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  scale: number;
}

export interface DebrisBurstFx {
  group: THREE.Group;
  update: (originX: number, originY: number, originZ: number, t: number, tStart: number) => void;
}

const _debrisTmp = new THREE.Vector3();

export function createDebrisBurst(
  count = 14,
  seed = 7,
  palette: number[] = [0x4b3f33, 0x2c2621, 0x6b5c4d, 0x1b1e23],
  baseSize = 0.2,
  speedRange: [number, number] = [2.8, 7.2],
  upRange: [number, number] = [4.2, 8.6],
): DebrisBurstFx {
  const group = new THREE.Group();
  group.visible = false;
  group.userData.excludeFromBounds = true;

  const geo = new THREE.DodecahedronGeometry(baseSize, 0);
  const edgeGeo = new THREE.EdgesGeometry(geo, 16);
  const shards: DebrisShardData[] = [];

  for (let i = 0; i < count; i++) {
    const angle = deterministicHash(seed, i * 3 + 1) * Math.PI * 2;
    const speed =
      speedRange[0] + deterministicHash(seed, i * 3 + 2) * (speedRange[1] - speedRange[0]);
    const vy = upRange[0] + deterministicHash(seed, i * 3 + 3) * (upRange[1] - upRange[0]);
    const mat = new THREE.MeshBasicMaterial({
      color: palette[i % palette.length],
      transparent: true,
      opacity: 0.95,
    });
    const lineMat = new THREE.LineBasicMaterial({
      color: DIORAMA_INK_HEX,
      transparent: true,
      opacity: 0.85,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.add(new THREE.LineSegments(edgeGeo, lineMat));
    group.add(mesh);

    shards.push({
      mesh,
      mat,
      lineMat,
      vx: Math.cos(angle) * speed,
      vy,
      vz: Math.sin(angle) * speed,
      spinX: 3 + deterministicHash(seed + 11, i) * 7,
      spinY: 3 + deterministicHash(seed + 23, i) * 7,
      spinZ: 2 + deterministicHash(seed + 37, i) * 6,
      scale: 0.65 + deterministicHash(seed + 5, i) * 1.1,
    });
  }

  return {
    group,
    update: (ox, oy, oz, t, tStart) => {
      const age = t - tStart;
      if (age < 0 || age > 2.4) {
        group.visible = false;
        return;
      }
      group.visible = true;
      const fade = 1 - smooth01((age - 1.55) / 0.85);
      for (let i = 0; i < shards.length; i++) {
        const s = shards[i];
        const res = evalBallisticPoint(ox, oy, oz, s.vx, s.vy, s.vz, age, _debrisTmp, {
          gravity: 17.5,
          restitution: 0.32,
          groundFriction: 0.52,
          groundY: 0.06,
        });
        s.mesh.position.copy(_debrisTmp);
        s.mesh.scale.setScalar(s.scale);
        const rotDecay = res.onGround ? 0.35 : 1.0;
        s.mesh.rotation.set(
          age * s.spinX * rotDecay,
          age * s.spinY * rotDecay,
          age * s.spinZ * rotDecay,
        );
        s.mat.opacity = 0.96 * fade;
        s.lineMat.opacity = 0.85 * fade;
      }
    },
  };
}
