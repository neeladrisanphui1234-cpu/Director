import * as THREE from 'three';
import { DIORAMA_AMBER_HEX, DIORAMA_INK_HEX, disposeSeaAssetGroup } from './dioramaSeaAssets';

export type ExplosionStyle = 'water' | 'fire' | 'dirt' | 'air';

// Shared zero-GC scratch helpers
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/** Deterministic damped multi-harmonic camera shake offset (zero Math.random()) */
export function cameraShake(
  t: number,
  t0: number,
  strength = 0.45,
  duration = 0.55,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  const dt = t - t0;
  if (dt < 0 || dt > duration || duration <= 0 || strength <= 0) {
    return out.set(0, 0, 0);
  }
  const u = dt / duration;
  const envelope = Math.exp(-u * 4.2) * (1 - u);
  const dx = Math.sin(dt * 53.7 + 0.4) * 0.72 + Math.cos(dt * 37.3) * 0.28;
  const dy = Math.cos(dt * 61.9 + 1.1) * 0.78 + Math.sin(dt * 43.1) * 0.22;
  const dz = Math.sin(dt * 47.3 + 2.3) * 0.5;
  return out.set(dx * strength * envelope, dy * strength * envelope, dz * strength * envelope);
}

// ============================================================================
// SHARED PROCEDURAL 2D SPRITE TEXTURES (CACHED ONCE, ZERO EXTERNAL ASSETS)
// ============================================================================

let cachedMuzzleTex: THREE.CanvasTexture | null = null;
function getMuzzleStarTexture(): THREE.CanvasTexture | null {
  if (cachedMuzzleTex || typeof document === 'undefined') return cachedMuzzleTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 128, 128);
  const cx = 64;
  const cy = 64;

  // Crisp comic-ink halo + 8-point amber star + bright white core
  const drawStar = (outerR: number, innerR: number, fill: string, stroke?: string) => {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const r = i % 2 === 0 ? outerR : innerR;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  };

  drawStar(58, 18, '#f59e0b', '#0b1117');
  drawStar(36, 12, '#ffe082');
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedMuzzleTex = tex;
  return tex;
}

let cachedReticleTex: THREE.CanvasTexture | null = null;
function getLockReticleTexture(): THREE.CanvasTexture | null {
  if (cachedReticleTex || typeof document === 'undefined') return cachedReticleTex;
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 160, 160);
  const s = 160;
  const pad = 22;
  const leg = 26;

  // Outer dark outline shadow for razor legibility over bright explosions or snow
  const drawFrame = (color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'square';

    // 4 Corner brackets
    const corners: [number, number, number, number][] = [
      [pad, pad, 1, 1],
      [s - pad, pad, -1, 1],
      [pad, s - pad, 1, -1],
      [s - pad, s - pad, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + sx * leg, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + sy * leg);
      ctx.stroke();
    }

    // Inner rotated diamond + center pip
    ctx.beginPath();
    ctx.moveTo(80, 46);
    ctx.lineTo(114, 80);
    ctx.lineTo(80, 114);
    ctx.lineTo(46, 80);
    ctx.closePath();
    ctx.stroke();
  };

  drawFrame('#0b1117', 9);
  drawFrame('#ffffff', 4.5);

  ctx.fillStyle = '#0b1117';
  ctx.beginPath();
  ctx.arc(80, 80, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(80, 80, 3.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedReticleTex = tex;
  return tex;
}

// ============================================================================
// 1. MUZZLE FLASH
// ============================================================================

export interface MuzzleFlashFx {
  group: THREE.Group;
  sprite: THREE.Sprite;
  coneMesh: THREE.Mesh;
  light: THREE.PointLight;
  update: (anchor: THREE.Object3D | THREE.Vector3, t: number, t0: number, scale?: number) => void;
  dispose: () => void;
}

export function createMuzzleFlashFx(): MuzzleFlashFx {
  const group = new THREE.Group();
  group.visible = false;

  const muzzleTex = getMuzzleStarTexture();
  const spriteMat = new THREE.SpriteMaterial({
    ...(muzzleTex ? { map: muzzleTex } : {}),
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.renderOrder = 24;
  group.add(sprite);

  const coneGeo = new THREE.ConeGeometry(0.32, 1.35, 7);
  coneGeo.rotateZ(-Math.PI / 2);
  coneGeo.translate(0.65, 0, 0);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffe082,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coneMesh = new THREE.Mesh(coneGeo, coneMat);
  coneMesh.renderOrder = 23;
  group.add(coneMesh);

  const light = new THREE.PointLight(0xffb84d, 0, 12, 1.6);
  group.add(light);

  const update = (
    anchor: THREE.Object3D | THREE.Vector3,
    t: number,
    t0: number,
    scale = 1.0,
  ) => {
    muzzleFlash(fx, anchor, t, t0, scale);
  };

  const fx: MuzzleFlashFx = {
    group,
    sprite,
    coneMesh,
    light,
    update,
    dispose: () => disposeSeaAssetGroup(group),
  };
  return fx;
}

/** Deterministic spiky cel muzzle flash over [t0, t0 + 0.22s] */
export function muzzleFlash(
  fx: MuzzleFlashFx,
  anchor: THREE.Object3D | THREE.Vector3,
  t: number,
  t0: number,
  scale = 1.0,
): void {
  const dt = t - t0;
  const dur = 0.22;
  if (dt < 0 || dt > dur) {
    fx.group.visible = false;
    fx.group.position.set(0, 0, 0);
    fx.group.quaternion.identity();
    fx.sprite.scale.set(1, 1, 1);
    fx.coneMesh.scale.set(1, 1, 1);
    fx.light.intensity = 0;
    return;
  }

  fx.group.visible = true;
  if (anchor instanceof THREE.Vector3) {
    fx.group.position.copy(anchor);
    fx.group.quaternion.identity();
  } else {
    anchor.updateMatrixWorld(true);
    anchor.getWorldPosition(fx.group.position);
    anchor.getWorldQuaternion(fx.group.quaternion);
  }

  const u = dt / dur;
  const burst = u < 0.22 ? u / 0.22 : Math.max(0, 1 - (u - 0.22) / 0.78);
  const s = (0.75 + burst * 0.95) * scale;
  fx.sprite.scale.set(s * 1.45, s * 1.45, 1);
  (fx.sprite.material as THREE.SpriteMaterial).rotation = t0 * 2.1 + u * 0.6;
  (fx.sprite.material as THREE.SpriteMaterial).opacity = Math.min(1, burst * 1.2);

  fx.coneMesh.scale.set(0.6 + burst * 0.85, 0.7 + burst * 0.5, 0.7 + burst * 0.5);
  (fx.coneMesh.material as THREE.MeshBasicMaterial).opacity = burst * 0.88;
  fx.light.intensity = burst * 14 * scale;
}

// ============================================================================
// 2. TRACER BURST
// ============================================================================

export interface TracerBurstFx {
  group: THREE.Group;
  dashes: THREE.Mesh[];
  update: (
    from: THREE.Vector3,
    to: THREE.Vector3,
    t: number,
    t0: number,
    count?: number,
    duration?: number,
    arcHeight?: number,
  ) => void;
  dispose: () => void;
}

export function createTracerBurstFx(maxCount = 16, colorHex = 0xffe484): TracerBurstFx {
  const group = new THREE.Group();
  const dashGeo = new THREE.BoxGeometry(0.92, 0.08, 0.08);
  const dashes: THREE.Mesh[] = [];

  for (let i = 0; i < maxCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xffffff : colorHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(dashGeo, mat);
    m.visible = false;
    m.renderOrder = 22;
    group.add(m);
    dashes.push(m);
  }

  const fx: TracerBurstFx = {
    group,
    dashes,
    update: (from, to, t, t0, count = 8, duration = 0.72, arcHeight = 0.9) => {
      tracerBurst(fx, from, to, t, t0, count, duration, arcHeight);
    },
    dispose: () => disposeSeaAssetGroup(group),
  };
  return fx;
}

/** Deterministic glowing tracer dashes arcing from `from` to `to` */
export function tracerBurst(
  fx: TracerBurstFx,
  from: THREE.Vector3,
  to: THREE.Vector3,
  t: number,
  t0: number,
  count = 8,
  duration = 0.72,
  arcHeight = 0.9,
): void {
  const activeCount = Math.min(fx.dashes.length, Math.max(1, count));
  const flightTime = Math.max(0.16, duration * 0.45);
  const stagger = activeCount > 1 ? (duration - flightTime) / (activeCount - 1) : 0;

  let anyVisible = false;
  for (let i = 0; i < fx.dashes.length; i++) {
    const dash = fx.dashes[i];
    if (i >= activeCount) {
      dash.visible = false;
      dash.position.set(0, 0, 0);
      dash.rotation.set(0, 0, 0);
      dash.scale.set(1, 1, 1);
      continue;
    }

    const launchT = t0 + i * stagger;
    const localDt = t - launchT;
    if (localDt < 0 || localDt > flightTime) {
      dash.visible = false;
      dash.position.set(0, 0, 0);
      dash.rotation.set(0, 0, 0);
      dash.scale.set(1, 1, 1);
      continue;
    }

    anyVisible = true;
    dash.visible = true;

    const u = localDt / flightTime;
    const uNext = Math.min(1, u + 0.04);
    const spread = ((i % 5) - 2) * 0.14;

    _vA.lerpVectors(from, to, u);
    _vA.y += Math.sin(u * Math.PI) * arcHeight + spread * 0.35 * u;
    _vA.z += spread * u;

    _vB.lerpVectors(from, to, uNext);
    _vB.y += Math.sin(uNext * Math.PI) * arcHeight + spread * 0.35 * uNext;
    _vB.z += spread * uNext;

    dash.position.copy(_vA);
    _vDir.subVectors(_vB, _vA);
    if (_vDir.lengthSq() < 1e-8) _vDir.set(1, 0, 0);
    dash.up.copy(_up);
    dash.lookAt(_vA.x + _vDir.x, _vA.y + _vDir.y, _vA.z + _vDir.z);
    // Box dash has long axis along X -> rotate Y +90 deg so lookAt +Z aligns with dash +X
    dash.rotateY(Math.PI / 2);

    const lenScale = 0.8 + (i % 3) * 0.25;
    dash.scale.set(lenScale, 1, 1);
  }

  fx.group.visible = anyVisible;
}

// ============================================================================
// 3. MISSILE TRAIL (STEPPED CEL SMOKE + RIBBON FADE)
// ============================================================================

export interface MissileTrailFx {
  group: THREE.Group;
  puffs: THREE.Mesh[];
  update: (positions: readonly THREE.Vector3[], progress: number) => void;
  dispose: () => void;
}

export function createMissileTrailFx(maxPuffs = 26): MissileTrailFx {
  const group = new THREE.Group();
  const geo = new THREE.DodecahedronGeometry(0.28, 0);
  const puffs: THREE.Mesh[] = [];

  for (let i = 0; i < maxPuffs; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xdbe7f0,
      emissive: 0x3a2410,
      emissiveIntensity: 0.15,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
      transparent: true,
      opacity: 0.85,
    });
    const m = new THREE.Mesh(geo, mat);
    m.visible = false;
    m.renderOrder = 11;
    group.add(m);
    puffs.push(m);
  }

  const fx: MissileTrailFx = {
    group,
    puffs,
    update: (positions, progress) => {
      missileTrail(fx, positions, progress);
    },
    dispose: () => disposeSeaAssetGroup(group),
  };
  return fx;
}

/** Stepped low-poly cel smoke trail along sampled positions[], fading with age */
export function missileTrail(
  fx: MissileTrailFx,
  positions: readonly THREE.Vector3[],
  progress: number,
): void {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0.005 || positions.length < 2) {
    fx.group.visible = false;
    for (const puff of fx.puffs) {
      puff.visible = false;
      puff.position.set(0, 0, 0);
      puff.rotation.set(0, 0, 0);
      puff.scale.setScalar(1);
    }
    return;
  }

  fx.group.visible = true;
  const maxIdx = positions.length - 1;

  for (let i = 0; i < fx.puffs.length; i++) {
    const puff = fx.puffs[i];
    const frac = (i + 1) / (fx.puffs.length + 1);
    // Distribute puffs strictly behind the current head `p` (back ~65% of flight path)
    const sampleS = p - frac * Math.min(p, 0.72);
    if (sampleS <= 0) {
      puff.visible = false;
      puff.position.set(0, 0, 0);
      puff.rotation.set(0, 0, 0);
      puff.scale.setScalar(1);
      continue;
    }

    const fIdx = sampleS * maxIdx;
    const i0 = Math.min(maxIdx - 1, Math.floor(fIdx));
    const alpha = fIdx - i0;
    puff.position.lerpVectors(positions[i0], positions[i0 + 1], alpha);

    // Age = 0 right behind missile head, 1 at oldest visible tail puff
    const age = frac;
    const sc = 0.42 + age * 1.15;
    puff.scale.setScalar(sc);
    puff.rotation.set(i * 0.7, i * 1.1, 0);
    puff.visible = true;

    const mat = puff.material as THREE.MeshStandardMaterial;
    if (age < 0.16) {
      mat.color.setHex(0xffd27a);
      mat.emissive.setHex(0xf59e0b);
      mat.emissiveIntensity = 0.75;
    } else {
      mat.color.setHex(age < 0.45 ? 0xd0dde8 : 0x6c7c89);
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    }
    mat.opacity = Math.max(0.08, (1 - age) * 0.78);
  }
}

// ============================================================================
// 4. LOCK RETICLE (2D BILLBOARDED TACTICAL BRACKET / DIAMOND)
// ============================================================================

export interface LockReticleFx {
  group: THREE.Group;
  sprite: THREE.Sprite;
  update: (
    targetObj: THREE.Object3D | THREE.Vector3,
    t: number,
    lockAt: number,
    showAt?: number,
    hideAt?: number,
    baseSize?: number,
    acquireColor?: number,
    lockedColor?: number,
  ) => void;
  dispose: () => void;
}

export function createLockReticleFx(): LockReticleFx {
  const group = new THREE.Group();
  group.visible = false;

  const reticleTex = getLockReticleTexture();
  const mat = new THREE.SpriteMaterial({
    ...(reticleTex ? { map: reticleTex } : {}),
    color: DIORAMA_AMBER_HEX,
    transparent: true,
    opacity: 0.94,
    depthTest: false,
    fog: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 30;
  group.add(sprite);

  const fx: LockReticleFx = {
    group,
    sprite,
    update: (
      targetObj,
      t,
      lockAt,
      showAt = 0,
      hideAt = 999,
      baseSize = 3.2,
      acquireColor = DIORAMA_AMBER_HEX,
      lockedColor = 0xef4444,
    ) => {
      lockReticle(fx, targetObj, t, lockAt, showAt, hideAt, baseSize, acquireColor, lockedColor);
    },
    dispose: () => disposeSeaAssetGroup(group),
  };
  return fx;
}

/** Crisp 2D tactical bracket/diamond billboarded in 3D (acquiring color -> locked color at lockAt) */
export function lockReticle(
  fx: LockReticleFx,
  targetObj: THREE.Object3D | THREE.Vector3,
  t: number,
  lockAt: number,
  showAt = 0,
  hideAt = 999,
  baseSize = 3.2,
  acquireColor = DIORAMA_AMBER_HEX,
  lockedColor = 0xef4444,
): void {
  if (t < showAt || t > hideAt) {
    fx.group.visible = false;
    fx.group.position.set(0, 0, 0);
    fx.sprite.scale.set(1, 1, 1);
    (fx.sprite.material as THREE.SpriteMaterial).rotation = 0;
    return;
  }
  fx.group.visible = true;

  if (targetObj instanceof THREE.Vector3) {
    fx.group.position.copy(targetObj);
  } else {
    targetObj.updateMatrixWorld(true);
    targetObj.getWorldPosition(fx.group.position);
  }

  const mat = fx.sprite.material as THREE.SpriteMaterial;
  if (t < lockAt) {
    const acqFrac = Math.max(0, Math.min(1, (t - showAt) / Math.max(0.15, lockAt - showAt)));
    const scale = baseSize * (1.65 - 0.55 * acqFrac + 0.08 * Math.sin(t * 14));
    fx.sprite.scale.set(scale, scale, 1);
    mat.color.setHex(acquireColor);
    mat.rotation = (1 - acqFrac) * 0.78;
    mat.opacity = 0.72 + 0.22 * Math.sin(t * 12);
  } else {
    const lockedDt = t - lockAt;
    const snapPulse = lockedDt < 0.14 ? 1.25 - (lockedDt / 0.14) * 0.25 : 1.0;
    const scale = baseSize * 0.92 * snapPulse;
    fx.sprite.scale.set(scale, scale, 1);
    mat.color.setHex(lockedColor);
    mat.rotation = 0;
    mat.opacity = 0.96;
  }
}

// ============================================================================
// 5. CEL EXPLOSION (WATER | FIRE | DIRT | AIR)
// ============================================================================

export interface CelExplosionFx {
  group: THREE.Group;
  ring: THREE.Mesh;
  core: THREE.Mesh;
  flash: THREE.Mesh;
  plumes: THREE.Mesh[];
  debris: THREE.Mesh[];
  light: THREE.PointLight;
  update: (pos: THREE.Vector3, t: number, t0: number, scale?: number, style?: ExplosionStyle) => void;
  dispose: () => void;
}

const EXPLOSION_STYLE_COLORS: Record<
  ExplosionStyle,
  { ring: number; core: number; inner: number; outer: number; debris: number; light: number }
> = {
  fire: {
    ring: 0xf5b041,
    core: 0xfff3c4,
    inner: 0xff8c24,
    outer: 0x242c35,
    debris: 0xffb84d,
    light: 0xff7426,
  },
  water: {
    ring: 0xd8f6ff,
    core: 0xffffff,
    inner: 0x9be7ff,
    outer: 0x38bdf8,
    debris: 0xe0f7ff,
    light: 0x7dd3fc,
  },
  dirt: {
    ring: 0xb89f78,
    core: 0xffcf56,
    inner: 0x8e7652,
    outer: 0x4f4334,
    debris: 0x6b5842,
    light: 0xff9e3d,
  },
  air: {
    ring: 0xffe484,
    core: 0xffffff,
    inner: 0xf59e0b,
    outer: 0x475569,
    debris: 0xffcf56,
    light: 0xffb84d,
  },
};

export function createCelExplosionFx(): CelExplosionFx {
  const group = new THREE.Group();
  group.visible = false;

  const inkMat = new THREE.LineBasicMaterial({
    color: DIORAMA_INK_HEX,
    transparent: true,
    opacity: 0.78,
  });

  const ringGeo = new THREE.RingGeometry(0.68, 1.0, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf5b041,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.renderOrder = 14;
  group.add(ring);

  const coreGeo = new THREE.IcosahedronGeometry(0.9, 1);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff3c4,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.renderOrder = 15;
  group.add(core);

  // Brief 1–2 frame white-amber peak flash right at impactT
  const flashGeo = new THREE.IcosahedronGeometry(1.18, 0);
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xfff8dc,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
  });
  const flash = new THREE.Mesh(flashGeo, flashMat);
  flash.visible = false;
  flash.renderOrder = 16;
  group.add(flash);

  const plumeGeo = new THREE.IcosahedronGeometry(0.75, 0);
  const plumes: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xff8c24,
      emissive: 0x000000,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
      transparent: true,
      opacity: 0.92,
    });
    const pm = new THREE.Mesh(plumeGeo, pMat);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(plumeGeo, 24), inkMat);
    pm.add(edges);
    pm.renderOrder = 13;
    group.add(pm);
    plumes.push(pm);
  }

  // 8 deterministic angular dark-ink debris & glowing ember shards
  const debrisGeo = new THREE.ConeGeometry(0.13, 0.72, 4);
  debrisGeo.rotateX(Math.PI / 2);
  const debrisEdgeGeo = new THREE.EdgesGeometry(debrisGeo, 18);
  const debris: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const dMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xffb84d : 0x1b222b,
      transparent: true,
      opacity: 0.94,
    });
    const dm = new THREE.Mesh(debrisGeo, dMat);
    dm.add(new THREE.LineSegments(debrisEdgeGeo, inkMat));
    dm.renderOrder = 14;
    group.add(dm);
    debris.push(dm);
  }

  const light = new THREE.PointLight(0xff7426, 0, 34, 1.35);
  light.position.set(0, 1.4, 0.6);
  group.add(light);

  const fx: CelExplosionFx = {
    group,
    ring,
    core,
    flash,
    plumes,
    debris,
    light,
    update: (pos, t, t0, scale = 1.0, style = 'fire') => {
      celExplosion(fx, pos, t, t0, scale, style);
    },
    dispose: () => disposeSeaAssetGroup(group),
  };
  return fx;
}

/** Deterministic cel explosion (shockwave ring + layered cel fireball/plumes + radial debris ticks) */
export function celExplosion(
  fx: CelExplosionFx,
  pos: THREE.Vector3,
  t: number,
  t0: number,
  scale = 1.0,
  style: ExplosionStyle = 'fire',
): void {
  const dt = t - t0;
  const duration = 1.65;
  if (dt < 0 || dt > duration) {
    fx.group.visible = false;
    fx.group.position.set(0, 0, 0);
    fx.ring.position.set(0, 0, 0);
    fx.ring.rotation.set(0, 0, 0);
    fx.ring.scale.setScalar(1);
    fx.core.visible = false;
    fx.core.scale.setScalar(1);
    fx.flash.visible = false;
    fx.flash.scale.setScalar(1);
    for (const pm of fx.plumes) {
      pm.visible = false;
      pm.position.set(0, 0, 0);
      pm.rotation.set(0, 0, 0);
      pm.scale.setScalar(1);
    }
    for (const dm of fx.debris) {
      dm.visible = false;
      dm.position.set(0, 0, 0);
      dm.rotation.set(0, 0, 0);
      dm.scale.setScalar(1);
    }
    fx.light.intensity = 0;
    return;
  }

  fx.group.visible = true;
  for (const pm of fx.plumes) pm.visible = true;
  for (const dm of fx.debris) dm.visible = true;
  fx.group.position.copy(pos);

  const u = dt / duration;
  const fxScale = scale * 1.55;
  const palette = EXPLOSION_STYLE_COLORS[style];

  // Expanding shockwave ring (~1.55x larger for 9:16 mobile readability)
  const ringExpand = (0.38 + Math.pow(u, 0.46) * 3.95) * fxScale;
  fx.ring.scale.setScalar(ringExpand);
  fx.ring.rotation.x = style === 'air' ? Math.PI * 0.35 : 0;
  fx.ring.position.y = style === 'water' || style === 'dirt' ? 0.08 : 0;
  const ringMat = fx.ring.material as THREE.MeshBasicMaterial;
  ringMat.color.setHex(palette.ring);
  ringMat.opacity = Math.max(0, (1 - u) * 0.92);

  // Brief 1–2 frame white-amber impact flash peak right at t = impactT
  const flashDur = 0.095;
  const flashFade = dt < flashDur ? Math.max(0, 1 - dt / flashDur) : 0;
  fx.flash.visible = flashFade > 0.02;
  if (fx.flash.visible) {
    fx.flash.scale.setScalar((1.25 + (1 - flashFade) * 1.15) * fxScale);
    fx.flash.rotation.set(dt * 9.0, dt * 6.5, dt * 4.2);
    const fMat = fx.flash.material as THREE.MeshBasicMaterial;
    fMat.color.setHex(style === 'water' ? 0xf0fcff : 0xfff4d0);
    fMat.opacity = flashFade * 0.98;
  }

  // Brief white-hot cel core (~1.55x punchier fireball)
  const coreFade = Math.max(0, 1 - u / 0.42);
  fx.core.visible = coreFade > 0.01;
  fx.core.scale.setScalar((0.46 + Math.sin(Math.min(1, u / 0.24) * Math.PI * 0.5) * 1.52) * fxScale);
  const coreMat = fx.core.material as THREE.MeshBasicMaterial;
  coreMat.color.setHex(palette.core);
  coreMat.opacity = coreFade * 0.96;

  // 6 layered cel plume spheres expanding & rising cleanly
  for (let i = 0; i < fx.plumes.length; i++) {
    const pm = fx.plumes[i];
    const ang = (i / fx.plumes.length) * Math.PI * 2 + 0.35;
    const radial = (style === 'water' ? 0.42 : 0.62) * (0.25 + u * 1.25) * fxScale;
    const rise =
      style === 'water'
        ? Math.sin(Math.min(1, u * 1.15) * Math.PI) * (1.8 + (i % 2) * 0.8) * fxScale
        : (0.2 + u * (2.1 + (i % 3) * 0.55)) * fxScale;

    pm.position.set(Math.cos(ang) * radial, rise, Math.sin(ang) * radial);
    const pScale =
      (0.48 + Math.sin(Math.min(1, u * 1.35) * Math.PI * 0.65) * 0.95) * fxScale * (1 - u * 0.35);
    pm.scale.setScalar(Math.max(0.05, pScale));
    pm.rotation.set(u * 1.6 + i, u * 2.1 + i * 0.5, 0);

    const pMat = pm.material as THREE.MeshStandardMaterial;
    const isSmokePhase = (style === 'fire' || style === 'air') && u > 0.36 && i >= 2;
    pMat.color.setHex(isSmokePhase ? palette.outer : palette.inner);
    pMat.emissive.setHex(isSmokePhase || style === 'water' ? 0x000000 : palette.inner);
    pMat.emissiveIntensity = isSmokePhase ? 0 : Math.max(0, 0.65 * (1 - u));
    pMat.opacity = Math.max(0, (1 - Math.pow(u, 1.4)) * 0.94);
  }

  // 8 deterministic flying dark-ink debris & ember shards radiating outward
  for (let i = 0; i < fx.debris.length; i++) {
    const dm = fx.debris[i];
    const az = (i / fx.debris.length) * Math.PI * 2 + 0.22 + (i % 2) * 0.14;
    const elev = 0.32 + (i % 3) * 0.27;
    const speed = (4.8 + (i % 3) * 1.65) * fxScale;
    const dist = speed * dt * (1 - u * 0.32);
    const y = Math.max(
      style === 'air' ? -4.5 : 0.06,
      Math.sin(elev) * dist - 3.1 * dt * dt * fxScale,
    );
    dm.position.set(Math.cos(az) * Math.cos(elev) * dist, y, Math.sin(az) * Math.cos(elev) * dist);
    const shardScale = (0.78 + (i % 3) * 0.24) * Math.max(0.3, 1 - u * 0.45);
    dm.scale.setScalar(shardScale);
    dm.lookAt(
      fx.group.position.x + dm.position.x * 2,
      fx.group.position.y + dm.position.y * 0.85,
      fx.group.position.z + dm.position.z * 2,
    );
    dm.rotateZ(dt * (i % 2 === 0 ? 5.2 : -4.4) + i * 0.6);
    const dMat = dm.material as THREE.MeshBasicMaterial;
    const isDarkShard = style !== 'water' && i % 2 === 1;
    dMat.color.setHex(isDarkShard ? 0x1b222b : palette.debris);
    dMat.opacity = Math.max(0, 1 - u * 1.15);
  }

  fx.light.color.setHex(flashFade > 0.2 ? 0xfff0c4 : palette.light);
  fx.light.intensity =
    style === 'water'
      ? 0
      : Math.max(0, (1 - u * 1.5) * 20 * scale + flashFade * 26 * scale);
}

// ============================================================================
// 6. FLARE VOLLEY
// ============================================================================

export interface FlareVolleyFx {
  group: THREE.Group;
  flares: THREE.Mesh[];
  wisps: THREE.Mesh[];
  update: (origin: THREE.Vector3, velocity: THREE.Vector3, t: number, t0: number) => void;
  dispose: () => void;
}

export function createFlareVolleyFx(count = 6): FlareVolleyFx {
  const group = new THREE.Group();
  group.visible = false;

  const flareGeo = new THREE.SphereGeometry(0.16, 8, 6);
  const wispGeo = new THREE.DodecahedronGeometry(0.24, 0);
  const flares: THREE.Mesh[] = [];
  const wisps: THREE.Mesh[] = [];

  for (let i = 0; i < count; i++) {
    const fMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xfff3c4 : DIORAMA_AMBER_HEX,
      transparent: true,
      opacity: 0.96,
    });
    const f = new THREE.Mesh(flareGeo, fMat);
    f.renderOrder = 20;
    group.add(f);
    flares.push(f);

    const wMat = new THREE.MeshStandardMaterial({
      color: 0xd8e4ed,
      roughness: 0.92,
      metalness: 0,
      flatShading: true,
      transparent: true,
      opacity: 0.55,
    });
    const w = new THREE.Mesh(wispGeo, wMat);
    w.renderOrder = 12;
    group.add(w);
    wisps.push(w);
  }

  const fx: FlareVolleyFx = {
    group,
    flares,
    wisps,
    update: (origin, velocity, t, t0) => {
      flareVolley(fx, origin, velocity, t, t0);
    },
    dispose: () => disposeSeaAssetGroup(group),
  };
  return fx;
}

/** Deterministic decoy flares + wispy smoke tails ejected from aircraft */
export function flareVolley(
  fx: FlareVolleyFx,
  origin: THREE.Vector3,
  velocity: THREE.Vector3,
  t: number,
  t0: number,
): void {
  const duration = 1.6;
  const globalDt = t - t0;
  if (globalDt < 0 || globalDt > duration) {
    fx.group.visible = false;
    fx.group.position.set(0, 0, 0);
    for (let i = 0; i < fx.flares.length; i++) {
      fx.flares[i].visible = false;
      fx.flares[i].position.set(0, 0, 0);
      fx.flares[i].scale.setScalar(1);
      fx.wisps[i].visible = false;
      fx.wisps[i].position.set(0, 0, 0);
      fx.wisps[i].scale.setScalar(1);
    }
    return;
  }

  fx.group.visible = true;
  for (let i = 0; i < fx.flares.length; i++) {
    const dt = globalDt - i * 0.08;
    const f = fx.flares[i];
    const w = fx.wisps[i];
    if (dt < 0 || dt > 1.25) {
      f.visible = false;
      f.position.set(0, 0, 0);
      f.scale.setScalar(1);
      w.visible = false;
      w.position.set(0, 0, 0);
      w.scale.setScalar(1);
      continue;
    }

    const u = dt / 1.25;
    const sideSign = i % 2 === 0 ? 1 : -1;
    const spreadZ = sideSign * (2.6 + (i % 3) * 1.1);
    const dropY = -1.6 * dt - 4.2 * dt * dt;
    const dragX = velocity.x * dt * 0.35 - 1.2 * dt * dt * Math.sign(velocity.x || 1);
    const dragZ = velocity.z * dt * 0.35 + spreadZ * dt;

    f.visible = true;
    f.position.set(origin.x + dragX, origin.y + dropY, origin.z + dragZ);
    f.scale.setScalar(Math.max(0.2, 1.1 - u * 0.8));
    (f.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - u);

    w.visible = true;
    w.position.set(
      origin.x + dragX * 0.72,
      origin.y + dropY * 0.68 + 0.28,
      origin.z + dragZ * 0.75,
    );
    w.scale.setScalar(0.55 + u * 1.45);
    (w.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 0.55 * (1 - u));
  }
}
