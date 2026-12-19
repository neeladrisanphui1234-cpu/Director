/**
 * dioramaCameraDirector.ts
 * Smart Shot-Framing Camera Director for 9:16 & 16:9:
 * - Keeps BOTH attacker (e.g., bomber/launcher), munition, AND target framed
 *   simultaneously so you never miss the bomb drop or strike impact.
 * - Applies Warhammer-40k monumental low-angle pitch for heavy tanks, TELs,
 *   and capital command cores while keeping agile interceptors sleek & fast.
 */

import type { Vec3 } from './dioramaCollisionAndPhysics';

export interface FramedShot {
  pos: Vec3;
  target: Vec3;
  fov: number;
}

/**
 * Compute a clean dual/multi-subject camera frame guaranteed to fit all world points
 * inside the active aspect ratio (defaults to 9:16 vertical Short).
 */
export function computeDualSubjectShot(params: {
  subjects: readonly Vec3[];
  aspect?: number;
  fovDeg?: number;
  azimuthRad?: number;
  elevationRad?: number;
  padding?: number;
  monumentalLowAngle?: boolean;
}): FramedShot {
  const aspect = params.aspect ?? 9 / 16;
  const fovDeg = params.fovDeg ?? 42;
  const pad = params.padding ?? 1.42;
  const az = params.azimuthRad ?? 0.35;
  const el = params.monumentalLowAngle ? 0.14 : (params.elevationRad ?? 0.32);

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

  return {
    pos: {
      x: cx + Math.sin(az) * Math.cos(el) * dist,
      y: Math.max(1.25, cy + Math.sin(el) * dist),
      z: cz + Math.cos(az) * Math.cos(el) * dist,
    },
    target: { x: cx, y: cy, z: cz },
    fov: fovDeg,
  };
}
