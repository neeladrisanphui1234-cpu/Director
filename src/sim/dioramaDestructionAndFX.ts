/**
 * dioramaDestructionAndFX.ts
 * Breakable solid structures + IGI / Max Payne surface impact FX:
 * - Structures split into deterministic bouncing rubble chunks (zero Math.random())
 * - Bullet hits spawn terrain-matched dust/snow/spark puffs
 * - Artillery/bombs leave persistent ground craters (polygonOffset, zero z-fighting)
 */

import * as THREE from 'three';
import { detHash01, evalBounceBallistic, type Vec3 } from './dioramaCollisionAndPhysics';

export type ImpactSurfaceKind = 'sand' | 'dirt' | 'snow' | 'concrete' | 'metal' | 'water';

export interface BreakableDebrisRig {
  group: THREE.Group;
  intactMesh: THREE.Object3D;
  chunks: THREE.Mesh[];
  chunkParams: Array<{ origin: Vec3; vel: Vec3; rotVel: Vec3 }>;
  breakCenter: Vec3;
  dispose: () => void;
}

/**
 * Wrap any solid mesh/structure so it stays intact before `breakSec`,
 * then shatters cleanly into bouncing cel-ink rubble chunks at `breakSec`.
 */
export function createBreakableStructure(params: {
  intact: THREE.Object3D;
  size: Vec3;
  colorHex: number;
  inkHex?: number;
  chunkCount?: number;
  seed?: number;
}): BreakableDebrisRig {
  const { intact, size, colorHex } = params;
  const inkHex = params.inkHex ?? 0x0b1117;
  const chunkCount = params.chunkCount ?? 12;
  const seed = params.seed ?? 42;

  const group = new THREE.Group();
  group.add(intact);

  const chunks: THREE.Mesh[] = [];
  const chunkParams: Array<{ origin: Vec3; vel: Vec3; rotVel: Vec3 }> = [];
  const disposables: Array<{ dispose: () => void }> = [];

  for (let i = 0; i < chunkCount; i++) {
    const h1 = detHash01(seed + i * 3.7);
    const h2 = detHash01(seed + i * 7.1);
    const h3 = detHash01(seed + i * 11.3);
    const w = 0.28 + h1 * Math.min(0.85, size.x * 0.35);
    const h = 0.22 + h2 * Math.min(0.75, size.y * 0.35);
    const d = 0.28 + h3 * Math.min(0.85, size.z * 0.35);
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshToonMaterial({ color: i % 3 === 0 ? 0x2a2f36 : colorHex });
    const mesh = new THREE.Mesh(geo, mat);
    const edgeGeo = new THREE.EdgesGeometry(geo, 22);
    const edgeMat = new THREE.LineBasicMaterial({ color: inkHex });
    mesh.add(new THREE.LineSegments(edgeGeo, edgeMat));
    mesh.visible = false;
    group.add(mesh);
    chunks.push(mesh);
    disposables.push(geo, mat, edgeGeo, edgeMat);

    const ang = h1 * Math.PI * 2;
    const spd = 4.2 + h2 * 7.6;
    chunkParams.push({
      origin: {
        x: (h1 - 0.5) * size.x * 0.75,
        y: Math.max(0.25, h2 * size.y * 0.8),
        z: (h3 - 0.5) * size.z * 0.75,
      },
      vel: {
        x: Math.cos(ang) * spd,
        y: 3.8 + h3 * 6.8,
        z: Math.sin(ang) * spd,
      },
      rotVel: {
        x: (h1 - 0.5) * 9.0,
        y: (h2 - 0.5) * 9.0,
        z: (h3 - 0.5) * 9.0,
      },
    });
  }

  return {
    group,
    intactMesh: intact,
    chunks,
    chunkParams,
    breakCenter: { x: 0, y: size.y * 0.5, z: 0 },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

/** Update intact/broken state deterministically at `localT`. */
export function updateBreakableStructure(
  rig: BreakableDebrisRig,
  localT: number,
  breakSec: number,
): void {
  const broken = localT >= breakSec;
  rig.intactMesh.visible = !broken;
  const dt = localT - breakSec;

  for (let i = 0; i < rig.chunks.length; i++) {
    const ch = rig.chunks[i];
    if (!broken) {
      ch.visible = false;
      continue;
    }
    ch.visible = true;
    const cp = rig.chunkParams[i];
    const state = evalBounceBallistic({
      origin: cp.origin,
      velocity: cp.vel,
      dt,
      gravity: 16.5,
      floorY: 0.14,
      restitution: 0.3,
      friction: 0.56,
    });
    ch.position.set(state.pos.x, state.pos.y, state.pos.z);
    const spinDecay = state.settled ? 0 : Math.exp(-1.1 * dt);
    ch.rotation.set(
      cp.rotVel.x * dt * spinDecay,
      cp.rotVel.y * dt * spinDecay,
      cp.rotVel.z * dt * spinDecay,
    );
  }
}

export interface SurfaceCraterDecal {
  group: THREE.Group;
  dispose: () => void;
}

/** Persistent artillery/bomb ground crater decal (sand/snow/dirt/concrete) with polygonOffset. */
export function createGroundCrater(
  surface: ImpactSurfaceKind,
  radius = 1.65,
  inkHex = 0x0b1117,
): SurfaceCraterDecal {
  const group = new THREE.Group();
  const rimColor =
    surface === 'snow' ? 0xcfdbe6 : surface === 'sand' ? 0xa3875c : 0x3b3630;
  const pitColor = surface === 'concrete' ? 0x1c2026 : 0x141210;

  const pitGeo = new THREE.CircleGeometry(radius * 0.72, 18);
  pitGeo.rotateX(-Math.PI / 2);
  const pitMat = new THREE.MeshBasicMaterial({
    color: pitColor,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const pit = new THREE.Mesh(pitGeo, pitMat);
  pit.position.y = 0.02;
  group.add(pit);

  const rimGeo = new THREE.RingGeometry(radius * 0.68, radius * 1.12, 18);
  rimGeo.rotateX(-Math.PI / 2);
  const rimMat = new THREE.MeshBasicMaterial({
    color: rimColor,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.y = 0.03;
  group.add(rim);

  const lineGeo = new THREE.EdgesGeometry(rimGeo, 15);
  const lineMat = new THREE.LineBasicMaterial({ color: inkHex });
  rim.add(new THREE.LineSegments(lineGeo, lineMat));

  return {
    group,
    dispose: () => {
      pitGeo.dispose();
      pitMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
      lineGeo.dispose();
      lineMat.dispose();
    },
  };
}

export interface BulletPuffRig {
  group: THREE.Group;
  puffs: THREE.Mesh[];
  dirs: Vec3[];
  dispose: () => void;
}

/** Deterministic bullet/shell surface hit dust puff (IGI/Max Payne feedback). */
export function createSurfaceHitPuff(
  surface: ImpactSurfaceKind,
  seed = 7,
  count = 6,
): BulletPuffRig {
  const color =
    surface === 'snow'
      ? 0xeef5fb
      : surface === 'sand'
        ? 0xd6b788
        : surface === 'metal'
          ? 0xffd166
          : surface === 'water'
            ? 0xbae6fd
            : 0x8b857c;

  const group = new THREE.Group();
  const geo = new THREE.DodecahedronGeometry(surface === 'metal' ? 0.09 : 0.22, 0);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const puffs: THREE.Mesh[] = [];
  const dirs: Vec3[] = [];

  for (let i = 0; i < count; i++) {
    const a = detHash01(seed + i * 4.3) * Math.PI * 2;
    const sp = 1.6 + detHash01(seed + i * 8.9) * 2.8;
    dirs.push({ x: Math.cos(a) * sp, y: 2.2 + detHash01(seed + i * 2.1) * 3.1, z: Math.sin(a) * sp });
    const m = new THREE.Mesh(geo, mat);
    group.add(m);
    puffs.push(m);
  }

  return {
    group,
    puffs,
    dirs,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

export function updateSurfaceHitPuff(
  rig: BulletPuffRig,
  localT: number,
  hitSec: number,
  durSec = 0.55,
): void {
  const dt = localT - hitSec;
  if (dt < 0 || dt > durSec) {
    rig.group.visible = false;
    return;
  }
  rig.group.visible = true;
  const u = dt / durSec;
  for (let i = 0; i < rig.puffs.length; i++) {
    const p = rig.puffs[i];
    const d = rig.dirs[i];
    p.position.set(d.x * dt, Math.max(0.05, d.y * dt - 4.8 * dt * dt), d.z * dt);
    p.scale.setScalar(0.5 + u * 1.9);
    (p.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - u);
  }
}
