import {
  type AABBCollider,
  type RayHit,
  type TerrainHeightKind,
  type Vec3,
  castProjectileSegment,
  resolveCircleAABB,
  sampleGroundHeight,
} from './dioramaCollisionAndPhysics';

/**
 * Compute & Iron — Hardened Deterministic Physics Utilities (Director v50)
 *
 * Eliminates ghosting, wall tunneling, floating units, and frame-rate drift:
 *  - Multi-pass iterative circle-vs-AABB depenetration (`resolveSolidCollisionIter`)
 *  - Swept projectile segment ray-test against all colliders (`stepSweptProjectile`)
 *  - Terrain-clamped ground snapping (`clampToGroundY`)
 *  - Fixed-timestep deterministic accumulator (`evalFixedSteps`)
 */

export interface SweptProjectileResult {
  nextPos: Vec3;
  hit: RayHit;
}

/**
 * Iteratively resolves a moving unit's circle footprint against every solid AABB
 * so units slide cleanly along walls/corners instead of passing through bunkers.
 */
export function resolveSolidCollisionIter(
  pos: Vec3,
  radius: number,
  colliders: readonly AABBCollider[],
  iterations = 4
): Vec3 {
  const out: Vec3 = { x: pos.x, y: pos.y, z: pos.z };
  const passes = Math.max(1, Math.min(8, Math.floor(iterations)));
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < colliders.length; i++) {
      resolveCircleAABB(out, radius, colliders[i]);
    }
  }
  return out;
}

/**
 * Swept projectile step: prevents fast bullets/shells/missiles from tunneling
 * through thin walls or armored blast doors between frames.
 */
export function stepSweptProjectile(params: {
  prevPos: Vec3;
  velocity: Vec3;
  dt: number;
  gravity?: number;
  colliders: readonly AABBCollider[];
  terrain?: TerrainHeightKind;
}): SweptProjectileResult {
  const g = params.gravity ?? 9.81;
  const candidate: Vec3 = {
    x: params.prevPos.x + params.velocity.x * params.dt,
    y: params.prevPos.y + params.velocity.y * params.dt - 0.5 * g * params.dt * params.dt,
    z: params.prevPos.z + params.velocity.z * params.dt,
  };

  // Clamp candidate to ground height so shells never pass under terrain
  const groundY = sampleGroundHeight(params.terrain ?? 'runway_tarmac', candidate.x, candidate.z);
  if (candidate.y < groundY) {
    candidate.y = groundY;
  }

  const hit = castProjectileSegment(params.prevPos, candidate, params.colliders);
  if (hit.hit && hit.point) {
    return { nextPos: hit.point, hit };
  }

  return { nextPos: candidate, hit };
}

/**
 * Snap a unit or prop flush onto the sampled terrain surface (`y = groundY + sinkOffset`),
 * guarding against NaN/Infinity or floating above slopes.
 */
export function clampToGroundY(
  pos: Vec3,
  terrain: TerrainHeightKind = 'runway_tarmac',
  sinkOffset = 0
): Vec3 {
  const x = Number.isFinite(pos.x) ? pos.x : 0;
  const z = Number.isFinite(pos.z) ? pos.z : 0;
  const groundY = sampleGroundHeight(terrain, x, z);
  return {
    x,
    y: groundY + sinkOffset,
    z,
  };
}

/**
 * Deterministic fixed-timestep helper ensuring 30fps, 60fps, and 120fps exports
 * advance simulation state identically.
 */
export function evalFixedSteps(
  elapsedSec: number,
  fixedHz = 60
): { stepCount: number; fixedDt: number; residualSec: number } {
  const hz = Math.max(15, fixedHz);
  const fixedDt = 1 / hz;
  const t = Math.max(0, elapsedSec);
  const stepCount = Math.floor(t * hz);
  const residualSec = t - stepCount * fixedDt;
  return { stepCount, fixedDt, residualSec };
}
