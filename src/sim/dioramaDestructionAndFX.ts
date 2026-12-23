/**
 * dioramaDestructionAndFX.ts
 * Breakable solid structures + IGI / Max Payne surface impact FX:
 * - Structures split into deterministic bouncing rubble chunks (zero Math.random())
 * - Bullet hits spawn terrain-matched dust/snow/spark puffs
 * - Artillery/bombs leave persistent ground craters (polygonOffset, zero z-fighting)
 */

import * as THREE from 'three';
import {
  type TerrainHeightKind,
  type Vec3,
  detHash01,
  evalBounceBallistic,
} from './dioramaCollisionAndPhysics';

export type ImpactSurfaceKind = 'sand' | 'dirt' | 'snow' | 'concrete' | 'metal' | 'water';

/** Map every diorama terrain kind strictly to its matching physical impact surface FX. */
export function resolveSurfaceForTerrain(terrain: TerrainHeightKind): ImpactSurfaceKind {
  switch (terrain) {
    case 'desert_dunes':
      return 'sand';
    case 'muddy_plains':
      return 'dirt';
    case 'snow_ridges':
      return 'snow';
    case 'ocean':
      return 'water';
    case 'runway_tarmac':
    case 'orbital_earth':
      return 'concrete';
  }
}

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

/** Persistent artillery/bomb ground crater decal (sand/snow/dirt/concrete/water) with polygonOffset. */
export function createGroundCrater(
  surface: ImpactSurfaceKind,
  radius = 1.65,
  inkHex = 0x0b1117,
): SurfaceCraterDecal {
  const group = new THREE.Group();
  const rimColor =
    surface === 'snow'
      ? 0xcfdbe6
      : surface === 'sand'
        ? 0xa3875c
        : surface === 'water'
          ? 0xdff6ff
          : 0x3b3630;
  const pitColor =
    surface === 'concrete'
      ? 0x1c2026
      : surface === 'water'
        ? 0x0c4a6e
        : 0x141210;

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

export interface BulletPuffParticleMeta {
  dir: Vec3;
  gravity: number;
  baseScale: number;
  growScale: number;
  isSpark: boolean;
  isClod: boolean;
}

export interface BulletPuffRig {
  surface: ImpactSurfaceKind;
  group: THREE.Group;
  puffs: THREE.Mesh[];
  dirs: Vec3[];
  meta: BulletPuffParticleMeta[];
  dispose: () => void;
}

/**
 * Deterministic terrain-matched bullet/shell surface impact burst:
 *  - `sand` (desert): tall sunlit tan sand plumes
 *  - `dirt` (trench/plains): heavy dark mud clods + earthy dust puffs
 *  - `concrete` (urban/runway): cool grey dust clouds + bright amber sparks
 *  - `water` (ocean/strait): crisp white-cyan splash plumes + droplets
 *  - `snow` (arctic): lofty bright icy snow puffs
 *  - `metal`: tight fast amber ricochet sparks
 */
export function createSurfaceHitPuff(
  surface: ImpactSurfaceKind,
  seed = 7,
  count = 8,
): BulletPuffRig {
  const group = new THREE.Group();
  group.userData.excludeFromBounds = true;

  const primaryColor =
    surface === 'snow'
      ? 0xf0f7fc
      : surface === 'sand'
        ? 0xd9bc8c
        : surface === 'metal'
          ? 0xffd166
          : surface === 'water'
            ? 0xbae6fd
            : surface === 'concrete'
              ? 0x949ba3
              : 0x6b5642;

  const secondaryColor =
    surface === 'concrete'
      ? 0xffbe55 // amber sparks
      : surface === 'dirt'
        ? 0x3b2c1e // dark mud clods
        : surface === 'water'
          ? 0xf0f9ff // sea foam spray
          : surface === 'sand'
            ? 0xb5915b // deeper sand grit
            : surface === 'snow'
              ? 0xc8dff0 // ice crystal puffs
              : 0xff7b29; // hot metal spark

  const primaryGeo =
    surface === 'metal'
      ? new THREE.DodecahedronGeometry(0.08, 0)
      : new THREE.DodecahedronGeometry(surface === 'sand' ? 0.25 : 0.22, 0);
  const secondaryGeo =
    surface === 'concrete' || surface === 'metal'
      ? new THREE.BoxGeometry(0.07, 0.07, 0.22)
      : surface === 'dirt'
        ? new THREE.BoxGeometry(0.16, 0.14, 0.16)
        : new THREE.DodecahedronGeometry(0.14, 0);

  const primaryMat = new THREE.MeshBasicMaterial({
    color: primaryColor,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const secondaryMat = new THREE.MeshBasicMaterial({
    color: secondaryColor,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });

  const puffs: THREE.Mesh[] = [];
  const dirs: Vec3[] = [];
  const meta: BulletPuffParticleMeta[] = [];

  for (let i = 0; i < count; i++) {
    const h1 = detHash01(seed + i * 4.3);
    const h2 = detHash01(seed + i * 8.9);
    const h3 = detHash01(seed + i * 2.1);
    const a = h1 * Math.PI * 2;
    const isSecondary = i >= Math.floor(count * 0.5);
    const isSpark = isSecondary && (surface === 'concrete' || surface === 'metal');
    const isClod = isSecondary && surface === 'dirt';

    const sp = isSpark
      ? 3.8 + h2 * 4.8
      : surface === 'sand' || surface === 'water'
        ? 1.1 + h2 * 2.2
        : 1.6 + h2 * 2.8;
    const up =
      surface === 'sand'
        ? 4.4 + h3 * 3.8
        : surface === 'water'
          ? 4.8 + h3 * 4.1
          : surface === 'snow'
            ? 3.1 + h3 * 2.9
            : isSpark
              ? 2.8 + h3 * 3.9
              : isClod
                ? 3.6 + h3 * 3.2
                : 2.2 + h3 * 2.6;

    const dir: Vec3 = { x: Math.cos(a) * sp, y: up, z: Math.sin(a) * sp };
    dirs.push(dir);
    meta.push({
      dir,
      gravity: isSpark ? 8.5 : isClod ? 13.5 : surface === 'water' ? 11.2 : surface === 'snow' ? 4.2 : 6.4,
      baseScale: isSpark ? 0.95 : isClod ? 0.85 : 0.55,
      growScale: isSpark ? 0.15 : isClod ? 0.35 : surface === 'sand' ? 2.4 : surface === 'water' ? 2.1 : 1.85,
      isSpark,
      isClod,
    });

    const m = new THREE.Mesh(isSecondary ? secondaryGeo : primaryGeo, isSecondary ? secondaryMat : primaryMat);
    m.visible = false;
    m.userData.excludeFromBounds = true;
    group.add(m);
    puffs.push(m);
  }

  return {
    surface,
    group,
    puffs,
    dirs,
    meta,
    dispose: () => {
      primaryGeo.dispose();
      secondaryGeo.dispose();
      primaryMat.dispose();
      secondaryMat.dispose();
    },
  };
}

export function updateSurfaceHitPuff(
  rig: BulletPuffRig,
  localT: number,
  hitSec: number,
  durSec = 0.72,
): void {
  const dt = localT - hitSec;
  if (dt < 0 || dt > durSec) {
    rig.group.visible = false;
    return;
  }
  rig.group.visible = true;
  const u = dt / durSec;
  const fade = Math.max(0, 1 - u);

  for (let i = 0; i < rig.puffs.length; i++) {
    const p = rig.puffs[i];
    const m = rig.meta[i];
    const d = m ? m.dir : rig.dirs[i];
    const grav = m ? m.gravity : 9.6;
    const py = Math.max(0.05, d.y * dt - 0.5 * grav * dt * dt);
    p.visible = true;
    p.position.set(d.x * dt, py, d.z * dt);
    if (m?.isSpark) {
      const vy = d.y - grav * dt;
      p.rotation.set(Math.atan2(vy, Math.hypot(d.x, d.z)), Math.atan2(d.x, d.z), 0);
      p.scale.setScalar(m.baseScale * fade);
    } else if (m?.isClod) {
      p.rotation.set(dt * 8.5 + i, dt * 6.2, dt * 4.4);
      p.scale.setScalar(m.baseScale + u * m.growScale);
    } else {
      p.scale.setScalar((m?.baseScale ?? 0.5) + u * (m?.growScale ?? 1.9));
    }
    const mat = p.material as THREE.MeshBasicMaterial;
    mat.opacity = fade * (m?.isSpark ? 1.0 : 0.9);
  }
}
