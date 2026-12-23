/**
 * dioramaBlastBloom.ts
 * Heavy, luminous, multi-layer cinematic blast & bloom FX for 3D cel-ink dioramas:
 * - White-hot incandescent flash core
 * - Additive radial bloom halo sprite (gives the rich tank-blast glow lost in flat low-poly)
 * - Expanding ground shockwave ring (polygonOffset, zero z-fighting)
 * - Layered billowing orange -> amber -> charcoal cel-ink fireball shells
 * - Deterministic ballistic glowing spark/ember arcs (zero Math.random())
 */

import * as THREE from 'three';
import { detHash01, evalBounceBallistic } from './dioramaCollisionAndPhysics';

export interface BlastBloomRig {
  group: THREE.Group;
  core: THREE.Mesh;
  halo: THREE.Sprite;
  shockRing: THREE.Mesh;
  fireballs: THREE.Mesh[];
  sparks: THREE.Mesh[];
  flashLight: THREE.PointLight;
  sparkDirs: Array<{ vx: number; vy: number; vz: number }>;
  fireOffsets: Array<{ x: number; y: number; z: number; scale: number; phase: number }>;
  baseScale: number;
  dispose: () => void;
}

let _cachedGlowTex: THREE.CanvasTexture | null = null;

function getRadialGlowTexture(): THREE.CanvasTexture {
  if (_cachedGlowTex) return _cachedGlowTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(255, 250, 224, 1.0)');
    grad.addColorStop(0.18, 'rgba(255, 196, 86, 0.92)');
    grad.addColorStop(0.45, 'rgba(255, 102, 24, 0.42)');
    grad.addColorStop(0.75, 'rgba(180, 42, 12, 0.12)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  _cachedGlowTex = tex;
  return tex;
}

export function createBlastBloomRig(options?: {
  scale?: number;
  seed?: number;
  tintHex?: number;
  sparkCount?: number;
  fireballCount?: number;
}): BlastBloomRig {
  const baseScale = options?.scale ?? 1.4;
  const seed = options?.seed ?? 17;
  const tintHex = options?.tintHex ?? 0xff9b32;
  const sparkCount = options?.sparkCount ?? 14;
  const fireballCount = options?.fireballCount ?? 7;

  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Incandescent white-hot inner flash core
  const coreGeo = new THREE.IcosahedronGeometry(0.95, 1);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff8dc,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);
  disposables.push(coreGeo, coreMat);

  // 2. Additive radial bloom halo sprite (sells massive cinematic blast glow)
  const haloMat = new THREE.SpriteMaterial({
    map: getRadialGlowTexture(),
    color: tintHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.y = 0.65 * baseScale;
  group.add(halo);
  disposables.push(haloMat);

  // 3. Expanding ground shockwave ring (polygonOffset prevents z-fighting)
  const ringGeo = new THREE.RingGeometry(0.65, 1.0, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffd280,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const shockRing = new THREE.Mesh(ringGeo, ringMat);
  shockRing.position.y = 0.06;
  group.add(shockRing);
  disposables.push(ringGeo, ringMat);

  // 4. Layered cel-ink fireball shells with dark outlines
  const fireballs: THREE.Mesh[] = [];
  const fireOffsets: Array<{ x: number; y: number; z: number; scale: number; phase: number }> = [];
  const fbGeo = new THREE.DodecahedronGeometry(0.85, 0);
  disposables.push(fbGeo);

  for (let i = 0; i < fireballCount; i++) {
    const h1 = detHash01(seed + i * 3.1);
    const h2 = detHash01(seed + i * 7.3);
    const h3 = detHash01(seed + i * 11.7);
    const mat = new THREE.MeshBasicMaterial({
      color: i < 3 ? 0xff7b1c : 0xffae34,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const m = new THREE.Mesh(fbGeo, mat);
    const edgeGeo = new THREE.EdgesGeometry(fbGeo, 25);
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0x0b1117,
      transparent: true,
      opacity: 0,
    });
    m.add(new THREE.LineSegments(edgeGeo, edgeMat));
    disposables.push(mat, edgeGeo, edgeMat);

    const ang = h1 * Math.PI * 2;
    const rad = (0.35 + h2 * 0.95) * baseScale;
    fireOffsets.push({
      x: Math.cos(ang) * rad,
      y: (0.25 + h3 * 1.15) * baseScale,
      z: Math.sin(ang) * rad,
      scale: 0.72 + h2 * 0.65,
      phase: i * 0.055,
    });
    fireballs.push(m);
    group.add(m);
  }

  // 5. Deterministic flying ember/spark arcs
  const sparks: THREE.Mesh[] = [];
  const sparkDirs: Array<{ vx: number; vy: number; vz: number }> = [];
  const spGeo = new THREE.BoxGeometry(0.14, 0.14, 0.42);
  const spMat = new THREE.MeshBasicMaterial({
    color: 0xffe49e,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(spGeo, spMat);

  for (let i = 0; i < sparkCount; i++) {
    const h1 = detHash01(seed + 100 + i * 5.9);
    const h2 = detHash01(seed + 200 + i * 2.7);
    const ang = h1 * Math.PI * 2;
    const spd = (5.5 + h2 * 7.5) * Math.sqrt(baseScale);
    sparkDirs.push({
      vx: Math.cos(ang) * spd,
      vy: (4.2 + detHash01(seed + 300 + i * 4.1) * 7.8) * Math.sqrt(baseScale),
      vz: Math.sin(ang) * spd,
    });
    const sp = new THREE.Mesh(spGeo, spMat);
    sparks.push(sp);
    group.add(sp);
  }

  // 6. Dynamic impact point light (illuminates nearby tanks/ground during flash)
  const flashLight = new THREE.PointLight(0xffb454, 0, 26 * baseScale, 1.5);
  flashLight.position.y = 1.8 * baseScale;
  group.add(flashLight);

  return {
    group,
    core,
    halo,
    shockRing,
    fireballs,
    sparks,
    flashLight,
    sparkDirs,
    fireOffsets,
    baseScale,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

/** Update the blast bloom rig cleanly at deterministic `dt = localT - impactSec`. */
export function updateBlastBloomRig(rig: BlastBloomRig, localT: number, impactSec: number, durationSec = 2.1): void {
  const dt = localT - impactSec;
  if (dt < 0 || dt > durationSec) {
    rig.group.visible = false;
    rig.flashLight.intensity = 0;
    return;
  }
  rig.group.visible = true;
  const u = dt / durationSec;

  // Core incandescent flash (instant slam -> fast decay)
  const coreFade = Math.max(0, 1 - dt / 0.34);
  const coreScale = rig.baseScale * (0.9 + dt * 4.8);
  rig.core.scale.setScalar(coreScale);
  (rig.core.material as THREE.MeshBasicMaterial).opacity = coreFade * 0.96;

  // Additive radial bloom halo (big luminous punch!)
  const haloPeak = dt < 0.08 ? dt / 0.08 : Math.exp(-2.8 * (dt - 0.08));
  const haloSize = rig.baseScale * (4.6 + Math.pow(u, 0.55) * 6.8);
  rig.halo.scale.set(haloSize, haloSize, 1);
  (rig.halo.material as THREE.SpriteMaterial).opacity = Math.max(0, haloPeak * 0.95);

  // Expanding ground shockwave ring
  const ringU = Math.min(1, dt / 0.72);
  const ringEase = 1 - Math.pow(1 - ringU, 2.5);
  rig.shockRing.scale.setScalar(rig.baseScale * (0.8 + ringEase * 7.5));
  (rig.shockRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - ringU) * 0.82);

  // Dynamic point light illuminates surrounding armor/terrain
  rig.flashLight.intensity = 18 * rig.baseScale * Math.exp(-4.5 * dt);

  // Billowing orange -> charcoal cel-ink fireball shells
  const colorHot = new THREE.Color(0xff9b28);
  const colorMid = new THREE.Color(0xd94818);
  const colorSmoke = new THREE.Color(0x232931);

  for (let i = 0; i < rig.fireballs.length; i++) {
    const fb = rig.fireballs[i];
    const off = rig.fireOffsets[i];
    const tLocal = Math.max(0, dt - off.phase);
    const fu = Math.min(1, tLocal / (durationSec - off.phase));
    const rise = Math.pow(fu, 0.72) * 3.1 * rig.baseScale;
    const expand = off.scale * rig.baseScale * (0.4 + Math.pow(fu, 0.45) * 2.15);
    fb.position.set(off.x * (0.5 + fu * 0.95), off.y * 0.65 + rise, off.z * (0.5 + fu * 0.95));
    fb.scale.setScalar(expand);
    fb.rotation.set(tLocal * 0.9, tLocal * 1.1, tLocal * 0.5);

    const mat = fb.material as THREE.MeshBasicMaterial;
    if (fu < 0.28) {
      mat.color.copy(colorHot).lerp(colorMid, fu / 0.28);
    } else {
      mat.color.copy(colorMid).lerp(colorSmoke, Math.min(1, (fu - 0.28) / 0.55));
    }
    const alpha = fu < 0.12 ? fu / 0.12 : Math.max(0, 1 - (fu - 0.12) / 0.88);
    mat.opacity = alpha * 0.88;

    const line = fb.children[0] as THREE.LineSegments | undefined;
    if (line) {
      (line.material as THREE.LineBasicMaterial).opacity = alpha * 0.72;
    }
  }

  // Deterministic bounce spark/ember arcs
  for (let i = 0; i < rig.sparks.length; i++) {
    const sp = rig.sparks[i];
    const dir = rig.sparkDirs[i];
    const state = evalBounceBallistic({
      origin: { x: 0, y: 0.4 * rig.baseScale, z: 0 },
      velocity: { x: dir.vx, y: dir.vy, z: dir.vz },
      dt,
      gravity: 16.0,
      floorY: 0.08,
      restitution: 0.36,
      friction: 0.58,
    });
    sp.position.set(state.pos.x, state.pos.y, state.pos.z);
    sp.lookAt(
      state.pos.x + state.vel.x,
      state.pos.y + state.vel.y,
      state.pos.z + state.vel.z,
    );
    const spMat = sp.material as THREE.MeshBasicMaterial;
    spMat.opacity = Math.max(0, 1 - u * 1.25);
  }
}
