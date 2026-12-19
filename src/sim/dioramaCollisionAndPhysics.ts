/**
 * dioramaCollisionAndPhysics.ts
 * Pure deterministic f(t) solid-object collision, ray-stop checks,
 * terrain height sampling, rail-detach missile kinematics, bounce debris,
 * shell-casing arcs, and directional knockback/fall states (zero Math.random()).
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AABBCollider {
  id: string;
  kind: 'wall' | 'building' | 'boulder' | 'cover' | 'vehicle' | 'door';
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** If true, projectiles stop here and spawn impact sparks/dust. */
  blocksProjectiles: boolean;
  /** If true, ground units cannot pass through and must steer around. */
  blocksMovement: boolean;
}

export interface RayHit {
  hit: boolean;
  t: number; // parametric distance along segment [0..1]
  point: Vec3;
  normal: Vec3;
  colliderId: string | null;
}

export type TerrainHeightKind =
  | 'ocean'
  | 'desert_dunes'
  | 'snow_ridges'
  | 'runway_tarmac'
  | 'muddy_plains'
  | 'orbital_earth';

/** Deterministic terrain height sampler (keeps units flush on ground). */
export function sampleGroundHeight(
  terrain: TerrainHeightKind,
  x: number,
  z: number,
): number {
  switch (terrain) {
    case 'ocean':
    case 'runway_tarmac':
    case 'orbital_earth':
      return 0;
    case 'desert_dunes': {
      // Keep central road lane flat for vehicles/convoy
      const laneFade = Math.min(1, Math.max(0, (Math.abs(z) - 4.5) / 6.0));
      const dunes = Math.sin(x * 0.16 + z * 0.11) * 0.85 + Math.cos(x * 0.08 - z * 0.18) * 0.55;
      return Math.max(0, dunes * laneFade);
    }
    case 'snow_ridges': {
      const laneFade = Math.min(1, Math.max(0, (Math.abs(z) - 4.0) / 5.5));
      const ridge = (Math.sin(x * 0.22) * Math.cos(z * 0.19) + 0.45) * 1.1;
      return Math.max(0, ridge * laneFade);
    }
    case 'muddy_plains': {
      const laneFade = Math.min(1, Math.max(0, (Math.abs(z) - 4.2) / 5.0));
      const bump = Math.sin(x * 0.25 + 0.7) * Math.sin(z * 0.21) * 0.45;
      return Math.max(0, bump * laneFade);
    }
  }
}

/** Resolve horizontal circle-vs-AABB push-out so actors never ghost through solids. */
export function resolveCircleAABB(
  pos: Vec3,
  radius: number,
  collider: AABBCollider,
): Vec3 {
  if (!collider.blocksMovement) return pos;
  const closestX = Math.max(collider.minX, Math.min(pos.x, collider.maxX));
  const closestZ = Math.max(collider.minZ, Math.min(pos.z, collider.maxZ));
  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) return pos;

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return {
      x: pos.x + (dx / dist) * push,
      y: pos.y,
      z: pos.z + (dz / dist) * push,
    };
  }

  // Center is inside box: push out along shallowest axis
  const left = pos.x - collider.minX;
  const right = collider.maxX - pos.x;
  const near = pos.z - collider.minZ;
  const far = collider.maxZ - pos.z;
  const m = Math.min(left, right, near, far);
  if (m === left) return { x: collider.minX - radius, y: pos.y, z: pos.z };
  if (m === right) return { x: collider.maxX + radius, y: pos.y, z: pos.z };
  if (m === near) return { x: pos.x, y: pos.y, z: collider.minZ - radius };
  return { x: pos.x, y: pos.y, z: collider.maxZ + radius };
}

/** Segment-vs-AABB slab intersection so bullets/tracers stop at solid walls/cover. */
export function segmentIntersectAABB(
  start: Vec3,
  end: Vec3,
  box: AABBCollider,
): RayHit | null {
  if (!box.blocksProjectiles) return null;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dz = end.z - start.z;

  let tMin = 0;
  let tMax = 1;
  let hitNormal: Vec3 = { x: 0, y: 1, z: 0 };

  const axes: Array<[number, number, number, number, Vec3, Vec3]> = [
    [start.x, dx, box.minX, box.maxX, { x: -1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }],
    [start.y, dy, box.minY, box.maxY, { x: 0, y: -1, z: 0 }, { x: 0, y: 1, z: 0 }],
    [start.z, dz, box.minZ, box.maxZ, { x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: 1 }],
  ];

  for (const [s, d, mn, mx, nMin, nMax] of axes) {
    if (Math.abs(d) < 1e-8) {
      if (s < mn || s > mx) return null;
    } else {
      let t1 = (mn - s) / d;
      let t2 = (mx - s) / d;
      let n = nMin;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        n = nMax;
      }
      if (t1 > tMin) {
        tMin = t1;
        hitNormal = n;
      }
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return null;
    }
  }

  return {
    hit: true,
    t: tMin,
    point: {
      x: start.x + dx * tMin,
      y: start.y + dy * tMin,
      z: start.z + dz * tMin,
    },
    normal: hitNormal,
    colliderId: box.id,
  };
}

/** Find nearest solid hit along a bullet/missile segment against all colliders. */
export function castProjectileSegment(
  start: Vec3,
  end: Vec3,
  colliders: readonly AABBCollider[],
): RayHit {
  let best: RayHit = {
    hit: false,
    t: 1,
    point: end,
    normal: { x: 0, y: 1, z: 0 },
    colliderId: null,
  };
  for (const c of colliders) {
    const h = segmentIntersectAABB(start, end, c);
    if (h && h.t < best.t) {
      best = h;
    }
  }
  return best;
}

/** Deterministic closed-form ballistic arc with single-surface bounce & friction decay. */
export function evalBounceBallistic(params: {
  origin: Vec3;
  velocity: Vec3;
  dt: number;
  gravity?: number;
  floorY?: number;
  restitution?: number;
  friction?: number;
}): { pos: Vec3; vel: Vec3; bounced: boolean; settled: boolean } {
  const g = params.gravity ?? 14.5;
  const floorY = params.floorY ?? 0;
  const e = params.restitution ?? 0.34;
  const mu = params.friction ?? 0.62;
  const dt = Math.max(0, params.dt);

  const y0 = Math.max(0, params.origin.y - floorY);
  const vy0 = params.velocity.y;
  const disc = vy0 * vy0 + 2 * g * y0;
  const tBounce1 = (vy0 + Math.sqrt(Math.max(0, disc))) / g;

  if (dt <= tBounce1) {
    return {
      pos: {
        x: params.origin.x + params.velocity.x * dt,
        y: floorY + y0 + vy0 * dt - 0.5 * g * dt * dt,
        z: params.origin.z + params.velocity.z * dt,
      },
      vel: { x: params.velocity.x, y: vy0 - g * dt, z: params.velocity.z },
      bounced: false,
      settled: false,
    };
  }

  // First bounce
  const bx1 = params.origin.x + params.velocity.x * tBounce1;
  const bz1 = params.origin.z + params.velocity.z * tBounce1;
  const impactVy = Math.abs(vy0 - g * tBounce1);
  const vy1 = impactVy * e;
  const vx1 = params.velocity.x * mu;
  const vz1 = params.velocity.z * mu;
  const dt1 = dt - tBounce1;
  const tBounce2 = (2 * vy1) / g;

  if (dt1 <= tBounce2 && vy1 > 0.45) {
    return {
      pos: {
        x: bx1 + vx1 * dt1,
        y: floorY + vy1 * dt1 - 0.5 * g * dt1 * dt1,
        z: bz1 + vz1 * dt1,
      },
      vel: { x: vx1, y: vy1 - g * dt1, z: vz1 },
      bounced: true,
      settled: false,
    };
  }

  // Ground slide decay to full rest
  const dtSlide = Math.max(0, dt1 - (vy1 > 0.45 ? tBounce2 : 0));
  const slideLen = (1 - Math.exp(-3.8 * dtSlide)) / 3.8;
  const bx2 = bx1 + vx1 * (vy1 > 0.45 ? tBounce2 : 0);
  const bz2 = bz1 + vz1 * (vy1 > 0.45 ? tBounce2 : 0);
  return {
    pos: {
      x: bx2 + vx1 * mu * slideLen,
      y: floorY,
      z: bz2 + vz1 * mu * slideLen,
    },
    vel: { x: 0, y: 0, z: 0 },
    bounced: true,
    settled: dtSlide > 0.65,
  };
}

/**
 * Parent-to-world missile rail-detach trajectory:
 * - Before `launchSec`: stays locked onto wing/pylon offset.
 * - First 0.25s post-detach: drops cleanly under gravity before booster ignites.
 * - After ignition: accelerates smoothly along curved intercept path toward target.
 */
export function evalRailDetachMissile(params: {
  t: number;
  launchSec: number;
  impactSec: number;
  getCarrierPos: (time: number) => Vec3;
  pylonOffset: Vec3;
  targetPos: Vec3;
  gravityDrop?: number;
}): { pos: Vec3; dir: Vec3; launched: boolean; ignited: boolean; impacted: boolean } {
  const { t, launchSec, impactSec, getCarrierPos, pylonOffset, targetPos } = params;
  const gDrop = params.gravityDrop ?? 2.8;

  if (t < launchSec) {
    const c = getCarrierPos(t);
    return {
      pos: { x: c.x + pylonOffset.x, y: c.y + pylonOffset.y, z: c.z + pylonOffset.z },
      dir: { x: 1, y: 0, z: 0 },
      launched: false,
      ignited: false,
      impacted: false,
    };
  }

  const releaseCarrier = getCarrierPos(launchSec);
  const start: Vec3 = {
    x: releaseCarrier.x + pylonOffset.x,
    y: releaseCarrier.y + pylonOffset.y,
    z: releaseCarrier.z + pylonOffset.z,
  };
  const flightDur = Math.max(0.25, impactSec - launchSec);
  const dt = Math.max(0, Math.min(flightDur, t - launchSec));
  const u = dt / flightDur;
  // Ease-in motor acceleration curve (slow separation -> fast terminal strike)
  const accel = Math.pow(u, 1.55);
  const dropPhase = Math.sin(Math.min(1, u * 3.5) * Math.PI * 0.5) * (1 - u);

  const pos: Vec3 = {
    x: start.x + (targetPos.x - start.x) * accel,
    y: start.y + (targetPos.y - start.y) * accel - gDrop * dropPhase,
    z: start.z + (targetPos.z - start.z) * accel,
  };

  const uPrev = Math.max(0, u - 0.02);
  const accelP = Math.pow(uPrev, 1.55);
  const dropP = Math.sin(Math.min(1, uPrev * 3.5) * Math.PI * 0.5) * (1 - uPrev);
  const dx = pos.x - (start.x + (targetPos.x - start.x) * accelP);
  const dy = pos.y - (start.y + (targetPos.y - start.y) * accelP - gDrop * dropP);
  const dz = pos.z - (start.z + (targetPos.z - start.z) * accelP);
  const len = Math.max(1e-5, Math.hypot(dx, dy, dz));

  return {
    pos,
    dir: { x: dx / len, y: dy / len, z: dz / len },
    launched: true,
    ignited: dt >= 0.14,
    impacted: t >= impactSec,
  };
}

export type HitReactionState = 'alive' | 'hit_stagger' | 'knockback_slide' | 'prone_down';

/**
 * Directional knockback & fall reaction (replaces static "VCOP2" hits).
 * Unit staggers back, pitches over along hit vector, slides slightly, and settles prone.
 */
export function evalDirectionalKnockback(params: {
  t: number;
  hitSec: number;
  hitDir: Vec3; // normalized vector pointing away from incoming bullet/blast
  knockDistance?: number;
}): {
  state: HitReactionState;
  offset: Vec3;
  pitchRad: number; // backward slam rotation
  dropY: number;
} {
  const { t, hitSec, hitDir } = params;
  const dist = params.knockDistance ?? 1.45;
  if (t < hitSec) {
    return { state: 'alive', offset: { x: 0, y: 0, z: 0 }, pitchRad: 0, dropY: 0 };
  }
  const dt = t - hitSec;
  if (dt < 0.18) {
    const p = dt / 0.18;
    return {
      state: 'hit_stagger',
      offset: { x: hitDir.x * dist * 0.25 * p, y: 0, z: hitDir.z * dist * 0.25 * p },
      pitchRad: -0.45 * p,
      dropY: 0.08 * p,
    };
  }
  if (dt < 0.62) {
    const p = (dt - 0.18) / 0.44;
    const easeOut = 1 - (1 - p) * (1 - p);
    return {
      state: 'knockback_slide',
      offset: {
        x: hitDir.x * dist * (0.25 + 0.75 * easeOut),
        y: 0,
        z: hitDir.z * dist * (0.25 + 0.75 * easeOut),
      },
      pitchRad: -0.45 - (Math.PI * 0.48 - 0.45) * easeOut,
      dropY: 0.08 + 0.48 * easeOut,
    };
  }
  return {
    state: 'prone_down',
    offset: { x: hitDir.x * dist, y: 0, z: hitDir.z * dist },
    pitchRad: -Math.PI * 0.48,
    dropY: 0.56,
  };
}

/** Smooth hit-stop slow-mo time remapper for heroic impact beats. */
export function applyImpactHitStop(
  localT: number,
  impactSec: number,
  holdSec = 0.11,
  slowScale = 0.24,
): number {
  if (localT <= impactSec) return localT;
  const over = localT - impactSec;
  if (over <= holdSec) {
    return impactSec + over * slowScale;
  }
  return impactSec + holdSec * slowScale + (over - holdSec);
}

/** Deterministic decaying harmonic camera shake vector. */
export function evalImpactShake(
  localT: number,
  impactSec: number,
  amplitude = 0.45,
  decay = 7.5,
): Vec3 {
  const dt = localT - impactSec;
  if (dt < 0 || dt > 1.2) return { x: 0, y: 0, z: 0 };
  const env = amplitude * Math.exp(-decay * dt);
  return {
    x: env * Math.sin(dt * 47.0),
    y: env * 0.75 * Math.cos(dt * 53.0),
    z: env * 0.5 * Math.sin(dt * 39.0),
  };
}

/** Deterministic hash in [0..1) — zero Math.random(). */
export function detHash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453123;
  return x - Math.floor(x);
}
