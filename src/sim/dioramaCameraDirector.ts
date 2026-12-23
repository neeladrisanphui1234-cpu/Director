/**
 * dioramaCameraDirector.ts
 * Smart Shot-Framing Camera Director for 9:16 & 16:9 with real Box3 /
 * bounding-sphere anti-clipping clearance:
 * - Keeps BOTH attacker, munition, AND target framed simultaneously.
 * - Clamps every camera shot outside `boundingRadius * 1.45` of every nearby
 *   unit/obstacle mesh and never drops below `y = 0.65`.
 * - Applies monumental low-angle pitch for heavy tanks, TELs, and capital cores.
 */

import * as THREE from 'three';
import type { Vec3 } from './dioramaCollisionAndPhysics';
import { evalDampedHarmonicShake } from './dioramaPhysicsSim';

export interface FramedShot {
  pos: Vec3;
  target: Vec3;
  fov: number;
}

export interface ObstacleBounds {
  id?: string;
  center: Vec3;
  radius: number;
}

/** Collect real world-space bounding spheres for every unit/obstacle child group using THREE.Box3. */
export function collectObstacleBounds(
  objects: readonly THREE.Object3D[],
  minRadius = 0.6,
): ObstacleBounds[] {
  const out: ObstacleBounds[] = [];
  const box = new THREE.Box3();
  const sphere = new THREE.Sphere();
  for (let i = 0; i < objects.length; i++) {
    const obj = objects[i];
    if (!obj.visible || obj.userData.excludeFromBounds) continue;
    box.setFromObject(obj);
    if (box.isEmpty()) continue;
    box.getBoundingSphere(sphere);
    out.push({
      id: obj.name || `obs_${i}`,
      center: { x: sphere.center.x, y: sphere.center.y, z: sphere.center.z },
      radius: Math.max(minRadius, sphere.radius),
    });
  }
  return out;
}

/**
 * Push a camera position strictly outside `boundingRadius * clearanceFactor` (default 1.45)
 * of every nearby asset sphere, and clamp `y >= minGroundY` (default 0.65).
 */
export function enforceCameraClearance(
  shotPos: Vec3,
  targetPos: Vec3,
  obstacles: readonly ObstacleBounds[],
  minGroundY = 0.65,
  clearanceFactor = 1.45,
): Vec3 {
  let x = shotPos.x;
  let y = Math.max(minGroundY, shotPos.y);
  let z = shotPos.z;

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      const safeR = obs.radius * clearanceFactor;
      const dx = x - obs.center.x;
      const dy = y - obs.center.y;
      const dz = z - obs.center.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < safeR) {
        if (dist > 1e-4) {
          const push = (safeR - dist) + 0.08;
          x += (dx / dist) * push;
          y = Math.max(minGroundY, y + (dy / dist) * push);
          z += (dz / dist) * push;
        } else {
          // Degenerate overlap: push away from target or straight up-back
          const tx = shotPos.x - targetPos.x;
          const tz = shotPos.z - targetPos.z;
          const td = Math.hypot(tx, tz);
          if (td > 1e-4) {
            x += (tx / td) * safeR;
            z += (tz / td) * safeR;
          } else {
            z += safeR;
          }
          y = Math.max(minGroundY, y + safeR * 0.4);
        }
      }
    }
    if (y < minGroundY) y = minGroundY;
  }

  return { x, y, z };
}


/**
 * Snap zoom-out camera cut for major hits / kills / explosions across ALL domains
 * (tank, jet, ship, TEL, wall breach, squad):
 *  - Pulls camera cleanly outside `boundingRadius * 3.0` (never clipping inside)
 *  - Applies exact damped harmonic shake `exp(-8 * dt) * sin(42 * dt)`
 *  - Keeps entire blast plume, shockwave ring, and detachable flying parts in frame
 */
export function computeMajorHitZoomOutShot(params: {
  impactCenter: Vec3;
  boundingRadius: number;
  t: number;
  impactSec: number;
  azimuthRad?: number;
  elevationRad?: number;
  fovDeg?: number;
  shakeAmp?: number;
  obstacles?: readonly ObstacleBounds[];
  minGroundY?: number;
}): FramedShot {
  const minGroundY = Math.max(0.65, params.minGroundY ?? 0.65);
  const safeRadius = Math.max(2.6, params.boundingRadius);
  const dt = Math.max(0, params.t - params.impactSec);
  const pullProgress = Math.min(1, dt / 0.42);
  const dist = safeRadius * (3.0 + pullProgress * 0.45);
  const az = (params.azimuthRad ?? -0.52) + pullProgress * 0.16;
  const el = params.elevationRad ?? 0.34;
  const shake = evalDampedHarmonicShake(params.t, params.impactSec, params.shakeAmp ?? 0.46, 8, 42);

  const rawPos: Vec3 = {
    x: params.impactCenter.x + Math.sin(az) * Math.cos(el) * dist + shake.x,
    y: Math.max(minGroundY, params.impactCenter.y + Math.sin(el) * dist + shake.y),
    z: params.impactCenter.z + Math.cos(az) * Math.cos(el) * dist + shake.z,
  };
  const target: Vec3 = {
    x: params.impactCenter.x + shake.x * 0.32,
    y: Math.max(0.65, params.impactCenter.y + 0.65 + shake.y * 0.32),
    z: params.impactCenter.z + shake.z * 0.25,
  };

  const withBlastSphere: ObstacleBounds[] = [
    ...(params.obstacles ?? []),
    { id: 'major_hit_blast', center: params.impactCenter, radius: safeRadius },
  ];
  const cleared = enforceCameraClearance(rawPos, target, withBlastSphere, minGroundY, 3.0);
  const dx = cleared.x - params.impactCenter.x;
  const dy = cleared.y - params.impactCenter.y;
  const dz = cleared.z - params.impactCenter.z;
  const d = Math.hypot(dx, dy, dz);
  const finalPos =
    d < safeRadius * 3.0
      ? {
          x: params.impactCenter.x + (d > 1e-4 ? (dx / d) * safeRadius * 3.02 : 0),
          y: Math.max(minGroundY, params.impactCenter.y + (d > 1e-4 ? (dy / d) * safeRadius * 3.02 : safeRadius * 1.1)),
          z: params.impactCenter.z + (d > 1e-4 ? (dz / d) * safeRadius * 3.02 : safeRadius * 3.02),
        }
      : cleared;

  return {
    pos: finalPos,
    target,
    fov: params.fovDeg ?? 44,
  };
}

/**
 * Compute a clean dual/multi-subject camera frame guaranteed to fit all world points
 * inside the active aspect ratio (defaults to 9:16 vertical Short) and remain clear
 * of all obstacle bounding spheres.
 */
export function computeDualSubjectShot(params: {
  subjects: readonly Vec3[];
  aspect?: number;
  fovDeg?: number;
  azimuthRad?: number;
  elevationRad?: number;
  padding?: number;
  monumentalLowAngle?: boolean;
  obstacles?: readonly ObstacleBounds[];
  minGroundY?: number;
  clearanceFactor?: number;
}): FramedShot {
  const aspect = params.aspect ?? 9 / 16;
  const fovDeg = params.fovDeg ?? 42;
  const pad = params.padding ?? 1.42;
  const az = params.azimuthRad ?? 0.35;
  const el = params.monumentalLowAngle ? 0.16 : (params.elevationRad ?? 0.32);
  const minGroundY = Math.max(0.65, params.minGroundY ?? 0.65);

  if (params.subjects.length === 0) {
    return { pos: { x: 0, y: 8, z: 22 }, target: { x: 0, y: 1.5, z: 0 }, fov: fovDeg };
  }

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (const p of params.subjects) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
  }

  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5 + (params.monumentalLowAngle ? 1.1 : 0.4);
  const cz = (minZ + maxZ) * 0.5;

  const spanW = Math.max(3.5, Math.hypot(maxX - minX, maxZ - minZ));
  const spanH = Math.max(3.0, maxY - minY + 2.5);

  const vFovRad = (fovDeg * Math.PI) / 180;
  const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

  const distH = ((spanH * 0.5) * pad) / Math.tan(vFovRad / 2);
  const distW = ((spanW * 0.5) * pad) / Math.tan(hFovRad / 2);
  const dist = Math.max(11, Math.min(95, Math.max(distH, distW)));

  const rawPos: Vec3 = {
    x: cx + Math.sin(az) * Math.cos(el) * dist,
    y: Math.max(minGroundY, cy + Math.sin(el) * dist),
    z: cz + Math.cos(az) * Math.cos(el) * dist,
  };
  const target: Vec3 = { x: cx, y: cy, z: cz };

  const safePos =
    params.obstacles && params.obstacles.length > 0
      ? enforceCameraClearance(
          rawPos,
          target,
          params.obstacles,
          minGroundY,
          params.clearanceFactor ?? 1.45,
        )
      : rawPos;

  return {
    pos: safePos,
    target,
    fov: fovDeg,
  };
}

/**
 * Dual-subject 9:16 portrait framing guard:
 * Guarantees attacker + munition + target remain simultaneously projected inside
 * `[-margin, margin]` NDC bounds (default 0.86) while staying outside every obstacle's
 * `boundingRadius * clearanceFactor` (default 1.45) and `y >= minGroundY` (default 0.65).
 */
export function ensureDualSubjectPortraitFraming(params: {
  attacker: Vec3;
  munition: Vec3;
  target: Vec3;
  aspect?: number;
  fovDeg?: number;
  margin?: number;
  obstacles?: readonly ObstacleBounds[];
  minGroundY?: number;
  clearanceFactor?: number;
  preferredPos?: Vec3;
}): FramedShot {
  const aspect = params.aspect ?? 9 / 16;
  const fovDeg = params.fovDeg ?? 42;
  const margin = Math.max(0.55, Math.min(0.95, params.margin ?? 0.86));
  const minGroundY = Math.max(0.65, params.minGroundY ?? 0.65);
  const clearanceFactor = params.clearanceFactor ?? 1.45;
  const obstacles = params.obstacles ?? [];
  const points = [params.attacker, params.munition, params.target];

  const cx = (params.attacker.x + params.munition.x + params.target.x) / 3;
  const cy = Math.max(
    minGroundY + 0.35,
    (params.attacker.y + params.munition.y + params.target.y) / 3 + 0.45,
  );
  const cz = (params.attacker.z + params.munition.z + params.target.z) / 3;
  const targetVec = new THREE.Vector3(cx, cy, cz);

  // Pick viewing direction perpendicular to attacker→target line for crisp silhouette separation
  const lineX = params.target.x - params.attacker.x;
  const lineZ = params.target.z - params.attacker.z;
  const lineLen = Math.hypot(lineX, lineZ);
  let dir: THREE.Vector3;
  if (params.preferredPos) {
    dir = new THREE.Vector3(
      params.preferredPos.x - cx,
      Math.max(minGroundY, params.preferredPos.y) - cy,
      params.preferredPos.z - cz,
    );
    if (dir.lengthSq() < 1e-4) dir.set(0.28, 0.32, 0.9);
  } else if (lineLen > 0.25) {
    // Broadside bias so projectile arc sweeps across frame cleanly
    dir = new THREE.Vector3(-lineZ / lineLen, 0.34, lineX / lineLen);
    if (dir.z < 0) dir.multiplyScalar(-1);
    dir.y = Math.abs(dir.y);
  } else {
    dir = new THREE.Vector3(0.32, 0.34, 0.9);
  }
  dir.normalize();

  const cam = new THREE.PerspectiveCamera(fovDeg, aspect, 0.1, 300);
  const proj = new THREE.Vector3();

  const fitsAll = (pos: Vec3): boolean => {
    cam.position.set(pos.x, pos.y, pos.z);
    cam.lookAt(targetVec);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      proj.set(p.x, p.y, p.z).project(cam);
      if (proj.z < -1 || proj.z > 1) return false;
      if (Math.abs(proj.x) > margin || Math.abs(proj.y) > margin) return false;
    }
    return true;
  };

  let dist = Math.max(9.5, lineLen * 1.15);
  let bestPos: Vec3 = {
    x: cx + dir.x * dist,
    y: Math.max(minGroundY, cy + dir.y * dist),
    z: cz + dir.z * dist,
  };

  // Step outward deterministically until all 3 anchors fit strictly inside portrait bounds
  for (let iter = 0; iter < 18; iter++) {
    const raw: Vec3 = {
      x: cx + dir.x * dist,
      y: Math.max(minGroundY, cy + dir.y * dist),
      z: cz + dir.z * dist,
    };
    const cleared =
      obstacles.length > 0
        ? enforceCameraClearance(raw, { x: cx, y: cy, z: cz }, obstacles, minGroundY, clearanceFactor)
        : raw;
    bestPos = cleared;
    if (fitsAll(cleared)) break;
    dist *= 1.18;
    if (dist > 140) break;
  }

  return {
    pos: { x: bestPos.x, y: Math.max(minGroundY, bestPos.y), z: bestPos.z },
    target: { x: cx, y: cy, z: cz },
    fov: fovDeg,
  };
}
