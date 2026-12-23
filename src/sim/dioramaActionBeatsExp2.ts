import * as THREE from 'three';
import { orientAlongVelocity } from './dioramaAirAssets';
import { DIORAMA_INK_HEX } from './dioramaSeaAssets';
import type {
  ActionBeatBuildContext,
  ActionBeatRuntime,
  ActionTimelineEvent,
} from './dioramaActionBeats';
import type { CelExplosionFx, MissileTrailFx, MuzzleFlashFx } from './dioramaFx2D';

// Zero-GC scratch vectors reused across pure f(t) updates
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _p3 = new THREE.Vector3();
const _nextPos = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _tmpPt = new THREE.Vector3();

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function smooth01(x: number): number {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
}

function evalCubicBezier(
  a: THREE.Vector3,
  c1: THREE.Vector3,
  c2: THREE.Vector3,
  b: THREE.Vector3,
  sRaw: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const s = clamp01(sRaw);
  const inv = 1 - s;
  const b0 = inv * inv * inv;
  const b1 = 3 * inv * inv * s;
  const b2 = 3 * inv * s * s;
  const b3 = s * s * s;
  return out.set(
    b0 * a.x + b1 * c1.x + b2 * c2.x + b3 * b.x,
    b0 * a.y + b1 * c1.y + b2 * c2.y + b3 * b.y,
    b0 * a.z + b1 * c1.z + b2 * c2.z + b3 * b.z,
  );
}

function colorStringToHex(col: string, fallback: number): number {
  try {
    return new THREE.Color(col).getHex();
  } catch {
    return fallback;
  }
}

interface CelSmokeColumn {
  group: THREE.Group;
  update: (
    origin: THREE.Vector3,
    t: number,
    tStart: number,
    cycle?: number,
    maxRise?: number,
    driftX?: number,
  ) => void;
}

function createCelSmokeColumn(
  ctx: ActionBeatBuildContext,
  puffCount = 4,
  baseRadius = 0.5,
  seedOffset = 0,
  tintPalette: number[] = [0x1c242d, 0x141a21, 0x242e39, 0x19212a],
  maxOpacity = 0.88,
): CelSmokeColumn {
  const group = new THREE.Group();
  group.userData.excludeFromBounds = true;
  group.visible = false;

  const smokeGeo = new THREE.IcosahedronGeometry(baseRadius, 0);
  const smokeEdgeGeo = new THREE.EdgesGeometry(smokeGeo, 18);

  const puffs: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    lineMat: THREE.LineBasicMaterial;
  }> = [];

  for (let i = 0; i < puffCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: tintPalette[i % tintPalette.length],
      transparent: true,
      opacity: 0,
    });
    const lineMat = new THREE.LineBasicMaterial({
      color: DIORAMA_INK_HEX,
      transparent: true,
      opacity: 0,
    });
    const mesh = new THREE.Mesh(smokeGeo, mat);
    mesh.userData.excludeFromBounds = true;
    const edges = new THREE.LineSegments(smokeEdgeGeo, lineMat);
    edges.userData.excludeFromBounds = true;
    mesh.add(edges);
    group.add(mesh);
    puffs.push({ mesh, mat, lineMat });
  }
  ctx.addObject(group);

  return {
    group,
    update: (origin, t, tStart, cycle = 2.9, maxRise = 4.6, driftX = -0.65) => {
      const age = t - tStart;
      if (age < 0) {
        group.visible = false;
        return;
      }
      group.visible = true;
      group.position.copy(origin);
      const startRamp = smooth01(age / 0.28);
      for (let i = 0; i < puffs.length; i++) {
        const phase = (age / cycle + i / puffs.length) % 1;
        const p = puffs[i];
        const swell = 0.72 + phase * 1.38;
        const swayX =
          Math.sin(phase * Math.PI * 2 + i * 1.6 + seedOffset) * 0.34 + phase * driftX;
        const swayZ = Math.cos(phase * Math.PI * 2 + i * 1.3 + seedOffset) * 0.26;
        p.mesh.position.set(swayX, phase * maxRise, swayZ);
        p.mesh.scale.setScalar(swell);
        p.mesh.rotation.set(phase * 1.1 + i * 0.7, phase * 0.85 + i * 1.0, i * 0.45);
        const fadeIn = smooth01(phase / 0.14);
        const fadeOut = 1 - smooth01((phase - 0.56) / 0.44);
        const alpha = fadeIn * fadeOut * startRamp;
        p.mat.opacity = maxOpacity * alpha;
        p.lineMat.opacity = Math.min(0.76, maxOpacity * 0.85) * alpha;
      }
    },
  };
}

function createTrackingBeamCone(tintHex: number, length = 22, opacity = 0.22): THREE.Group {
  const pivot = new THREE.Group();
  pivot.userData.excludeFromBounds = true;
  const geo = new THREE.ConeGeometry(1.15, 1.0, 20, 1, true);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 0.5);
  const mat = new THREE.MeshBasicMaterial({
    color: tintHex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cone = new THREE.Mesh(geo, mat);
  cone.scale.set(1.4, 1.4, length);
  cone.renderOrder = 8;
  cone.userData.excludeFromBounds = true;
  pivot.add(cone);
  return pivot;
}

function createOutlinedMunitionMesh(length = 0.72, radius = 0.12, colorHex = 0x202830): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radius * 0.82, radius, length, 6);
  geo.rotateZ(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.58,
    metalness: 0.34,
    flatShading: true,
  });
  const edgeMat = new THREE.LineBasicMaterial({ color: DIORAMA_INK_HEX });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), edgeMat));
  mesh.visible = false;
  return mesh;
}

function createWaterRingGroup(colorHex: number, y = 0.08): {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
} {
  const geo = new THREE.RingGeometry(0.75, 1.15, 32);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  mesh.userData.excludeFromBounds = true;
  return { mesh, mat };
}

// ============================================================================
// 1. STRAIT_TANKER_BLOCKADE
// ============================================================================

export function buildStraitTankerBlockadeBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 61) / 61) * 0.4;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const tanker = ctx.spawnUnit('oil_tanker', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  const corvette = ctx.spawnUnit('corvette', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const patrol = ctx.spawnUnit('patrol_boat', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  ctx.addObject(tanker.group);
  ctx.addObject(corvette.group);
  ctx.addObject(patrol.group);

  const beamA = createTrackingBeamCone(0xa8f0ff, 18, 0.24);
  beamA.position.set(0.8, 2.0, 0);
  corvette.group.add(beamA);

  const beamB = createTrackingBeamCone(0xfde68a, 16, 0.24);
  beamB.position.set(0.5, 1.4, 0);
  patrol.group.add(beamB);

  const radarRing1 = createWaterRingGroup(0xef4444, 0.09);
  const radarRing2 = createWaterRingGroup(0xf97316, 0.1);
  ctx.addObject(radarRing1.mesh);
  ctx.addObject(radarRing2.mesh);

  const reticle = ctx.fx.lockReticle();
  const muzzle = ctx.fx.muzzleFlash();
  const tracer = ctx.fx.tracerBurst(8, 0xffd27a);

  const tLock = 0.18 * D;
  const tPing = 0.34 * D;
  const tWarnBurst = 0.56 * D;
  const tHalt = 0.72 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Chokepoint Lock' },
    { t: tPing, type: 'launch', label: 'Blockade Signal' },
    { t: tWarnBurst, type: 'burst', label: 'Warning Shot Across Bow' },
    { t: tHalt, type: 'impact', label: 'Tanker Dead Stop' },
    { t: tHalt + 0.04, type: 'fire_start', label: 'Beacon Standby' },
  ];

  const evalTanker = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    const decel = u - 0.38 * u * u;
    return out.set(-3.2 + decel * 6.8, Math.sin(ts * 0.95 + seedPhase) * 0.04, -1.6);
  };
  const evalCorvette = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    return out.set(-8.6 + u * 11.4, Math.sin(ts * 1.45) * 0.05, 4.4 - u * 1.6);
  };
  const evalPatrol = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    return out.set(8.2 - u * 3.8, Math.sin(ts * 1.7 + 1.1) * 0.06, -5.8 + u * 2.2);
  };

  const tPos = new THREE.Vector3();
  const cPos = new THREE.Vector3();
  const pPos = new THREE.Vector3();
  const muzzleWorld = new THREE.Vector3();
  const bowShotTarget = new THREE.Vector3();

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.38,
      azimuthSweep: 0.18,
      elevation: 0.3,
      impactT: tWarnBurst,
      shakeStrength: 0.16,
      paddingScale: 0.92,
    },
    update: (t, focusPoints) => {
      evalTanker(t, tPos);
      evalTanker(t + 0.05, _nextPos);
      orientAlongVelocity(tanker.group, tPos, _nextPos);

      evalCorvette(t, cPos);
      evalCorvette(t + 0.05, _nextPos);
      orientAlongVelocity(corvette.group, cPos, _nextPos);

      evalPatrol(t, pPos);
      evalPatrol(t + 0.05, _nextPos);
      orientAlongVelocity(patrol.group, pPos, _nextPos);

      corvette.group.updateMatrixWorld(true);
      patrol.group.updateMatrixWorld(true);

      const sweepA = _p0.set(tPos.x + Math.sin(t * 1.2) * 2.8, 1.1, tPos.z);
      const sweepB = _p1.set(tPos.x - Math.cos(t * 1.4) * 2.4, 1.0, tPos.z);
      beamA.lookAt(sweepA);
      beamB.lookAt(sweepB);

      // Pulsing red blockade radar rings centered around the halting tanker
      const ringCycle = (t * 0.72) % 1;
      radarRing1.mesh.position.set(tPos.x, 0.09, tPos.z);
      radarRing1.mesh.scale.setScalar(2.4 + ringCycle * 9.5);
      radarRing1.mat.opacity = Math.max(0, (1 - ringCycle) * 0.56);

      const ringCycle2 = (t * 0.72 + 0.5) % 1;
      radarRing2.mesh.position.set(tPos.x, 0.1, tPos.z);
      radarRing2.mesh.scale.setScalar(2.4 + ringCycle2 * 9.5);
      radarRing2.mat.opacity = Math.max(0, (1 - ringCycle2) * 0.42);

      muzzleWorld.set(corvette.weaponAnchor[0], corvette.weaponAnchor[1], corvette.weaponAnchor[2]);
      corvette.group.localToWorld(muzzleWorld);
      bowShotTarget.set(tPos.x + 8.5, 0.2, tPos.z + 1.2);
      muzzle.update(muzzleWorld, t, tWarnBurst, 1.05);
      tracer.update(muzzleWorld, bowShotTarget, t, tWarnBurst, 6, 0.65, 0.18);

      reticle.update(
        _tmpPt.set(tPos.x, 1.4, tPos.z),
        t,
        tLock,
        0.06,
        D,
        5.2,
        0xf5b041,
        lockColorB,
      );

      focusPoints.length = 0;
      focusPoints.push(tPos.clone(), cPos.clone(), pPos.clone());
    },
  };
}

// ============================================================================
// 2. CARRIER_FLEET_AIR_RAID
// ============================================================================

export function buildCarrierFleetAirRaidBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 71) / 71) * 0.35;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const carrier = ctx.spawnUnit('aircraft_carrier', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const destroyer = ctx.spawnUnit('destroyer', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const jet1 = ctx.spawnUnit('stealth_fighter', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  const jet2 = ctx.spawnUnit('stealth_fighter', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  ctx.addObject(carrier.group);
  ctx.addObject(destroyer.group);
  ctx.addObject(jet1.group);
  ctx.addObject(jet2.group);

  const muzzleA = ctx.fx.muzzleFlash();
  const muzzleB = ctx.fx.muzzleFlash();
  const tracerA = ctx.fx.tracerBurst(14, 0xfff3a0);
  const tracerB = ctx.fx.tracerBurst(14, 0xffd166);
  const flares = ctx.fx.flareVolley(8);
  const reticle = ctx.fx.lockReticle();
  const waterExp = ctx.fx.celExplosion();
  const airExp = ctx.fx.celExplosion();

  const tLock = 0.14 * D;
  const tBurst = 0.28 * D;
  const tFlare = 0.42 * D;
  const tImpact = 0.62 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Fleet Air Alert' },
    { t: tBurst, type: 'launch', label: 'AA Defense Live' },
    { t: tBurst + 0.04, type: 'burst', label: 'Dual Fleet Tracers' },
    { t: tFlare, type: 'flare', label: 'Decoy Flares' },
    { t: tImpact, type: 'impact', label: 'Near-Miss Plume' },
    { t: tImpact, type: 'explosion', label: 'Flak Airburst' },
  ];

  const evalCarrier = (ts: number, out: THREE.Vector3) =>
    out.set(-4.5 + ts * 0.55, Math.sin(ts * 1.1 + seedPhase) * 0.04, 1.5);
  const evalDestroyer = (ts: number, out: THREE.Vector3) =>
    out.set(5.2 + ts * 0.65, Math.sin(ts * 1.35) * 0.05, -5.0);
  const evalJet1 = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    return out.set(17.5 - u * 35.0, 9.2 - Math.sin(u * Math.PI) * 4.2, -3.5 + u * 6.8);
  };
  const evalJet2 = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    return out.set(19.5 - u * 33.5, 10.6 - Math.sin(u * Math.PI * 0.92) * 3.8, 3.8 - u * 7.2);
  };

  const cPos = new THREE.Vector3();
  const dPos = new THREE.Vector3();
  const j1Pos = new THREE.Vector3();
  const j2Pos = new THREE.Vector3();
  const gunA = new THREE.Vector3();
  const gunB = new THREE.Vector3();
  const plumePos = new THREE.Vector3();

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.36,
      azimuthSweep: 0.2,
      elevation: 0.24,
      impactT: tImpact,
      shakeStrength: 0.48,
      paddingScale: 0.94,
    },
    update: (t, focusPoints) => {
      evalCarrier(t, cPos);
      evalCarrier(t + 0.05, _nextPos);
      orientAlongVelocity(carrier.group, cPos, _nextPos);

      evalDestroyer(t, dPos);
      evalDestroyer(t + 0.05, _nextPos);
      orientAlongVelocity(destroyer.group, dPos, _nextPos);

      evalJet1(t, j1Pos);
      evalJet1(t + 0.04, _nextPos);
      orientAlongVelocity(jet1.group, j1Pos, _nextPos, -0.35 + Math.sin(t * 2.2) * 0.14);
      jet1.animateAt(t, true);

      evalJet2(t, j2Pos);
      evalJet2(t + 0.04, _nextPos);
      orientAlongVelocity(jet2.group, j2Pos, _nextPos, 0.32 - Math.cos(t * 1.9) * 0.12);
      jet2.animateAt(t, true);

      carrier.group.updateMatrixWorld(true);
      destroyer.group.updateMatrixWorld(true);

      gunA.set(carrier.weaponAnchor[0], carrier.weaponAnchor[1] + 0.3, carrier.weaponAnchor[2]);
      carrier.group.localToWorld(gunA);
      gunB.set(destroyer.weaponAnchor[0], destroyer.weaponAnchor[1] + 0.25, destroyer.weaponAnchor[2]);
      destroyer.group.localToWorld(gunB);

      const pulse =
        t >= tBurst && t <= tImpact + 0.6 ? tBurst + Math.floor((t - tBurst) / 0.18) * 0.18 : -1;
      muzzleA.update(gunA, t, pulse, 1.0);
      muzzleB.update(gunB, t, pulse + 0.06, 1.05);
      tracerA.update(gunA, j1Pos, t, tBurst, 14, tImpact - tBurst + 0.4, 0.09);
      tracerB.update(gunB, j2Pos, t, tBurst + 0.06, 14, tImpact - tBurst + 0.4, 0.09);

      evalJet1(tFlare, _p2);
      evalJet1(tFlare + 0.04, _p3);
      _vel.subVectors(_p3, _p2).divideScalar(0.04);
      flares.update(_p2, _vel, t, tFlare);

      reticle.update(j1Pos, t, tLock, 0.05, tImpact + 0.2, 3.0, 0xf5b041, lockColorB);
      plumePos.set(cPos.x + 2.8, 0.12, cPos.z - 2.6);
      waterExp.update(plumePos, t, tImpact, 2.3, 'water');
      evalJet2(tImpact, _tmpPt);
      airExp.update(_tmpPt, t, tImpact + 0.08, 1.95, 'air');

      focusPoints.length = 0;
      focusPoints.push(cPos.clone(), dPos.clone(), j1Pos.clone());
    },
  };
}

// ============================================================================
// 3. MOUNTAIN_ARTILLERY_DUEL
// ============================================================================

export function buildMountainArtilleryDuelBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 53) / 53) * 0.4;

  const gunA = ctx.spawnUnit('artillery', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const gunB = ctx.spawnUnit('artillery', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  gunA.group.position.set(-7.6, 0, -2.0);
  gunB.group.position.set(-5.8, 0, 2.8);
  gunA.group.rotation.y = 0.08;
  gunB.group.rotation.y = -0.05;
  ctx.addObject(gunA.group);
  ctx.addObject(gunB.group);

  const shells = [0, 1, 2, 3].map(() => {
    const m = createOutlinedMunitionMesh(0.62, 0.1, 0xe8edf2);
    ctx.addObject(m);
    return m;
  });

  const muzzles = [ctx.fx.muzzleFlash(), ctx.fx.muzzleFlash()];
  const trails: MissileTrailFx[] = [ctx.fx.missileTrail(20), ctx.fx.missileTrail(20)];
  const exps: CelExplosionFx[] = [
    ctx.fx.celExplosion(),
    ctx.fx.celExplosion(),
    ctx.fx.celExplosion(),
  ];
  const smokeNear = createCelSmokeColumn(ctx, 4, 0.54, seedPhase);
  const smokeFar = createCelSmokeColumn(ctx, 4, 0.56, seedPhase + 1.4);

  const tFire1 = 0.2 * D;
  const tFire2 = 0.34 * D;
  const tCounter1 = 0.52 * D;
  const tCounter2 = 0.68 * D;

  const events: ActionTimelineEvent[] = [
    { t: 0.1 * D, type: 'lock', label: 'Fire Control Set' },
    { t: tFire1, type: 'launch', label: 'Howitzer 1 Fire' },
    { t: tFire2, type: 'burst', label: 'Howitzer 2 Fire' },
    { t: tCounter1, type: 'impact', label: 'Counter-Battery Hit' },
    { t: tCounter1, type: 'explosion', label: 'Ridge Blast 1' },
    { t: tCounter2, type: 'explosion', label: 'Near-Battery Blast' },
    { t: tCounter2 + 0.05, type: 'fire_start', label: 'Snow Crater Smoke' },
  ];

  const startA = new THREE.Vector3(-4.8, 1.85, -2.0);
  const startB = new THREE.Vector3(-3.0, 1.85, 2.8);
  const farTarget1 = new THREE.Vector3(14.5, 0.4, -3.4);
  const farTarget2 = new THREE.Vector3(13.8, 0.4, 2.2);
  const counterHit1 = new THREE.Vector3(1.4, 0.12, -3.6);
  const counterHit2 = new THREE.Vector3(-1.8, 0.12, 4.6);

  const cA1 = new THREE.Vector3(0.5, 8.8, -2.4);
  const cA2 = new THREE.Vector3(9.2, 8.2, -3.1);
  const curveA = new Array(21).fill(0).map((_, i) =>
    evalCubicBezier(startA, cA1, cA2, farTarget1, i / 20, new THREE.Vector3()),
  );
  const cB1 = new THREE.Vector3(1.8, 9.2, 2.6);
  const cB2 = new THREE.Vector3(8.8, 8.4, 2.4);
  const curveB = new Array(21).fill(0).map((_, i) =>
    evalCubicBezier(startB, cB1, cB2, farTarget2, i / 20, new THREE.Vector3()),
  );

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.36,
      azimuthSweep: 0.2,
      elevation: 0.25,
      impactT: tCounter1,
      shakeStrength: 0.62,
      paddingScale: 0.94,
    },
    update: (t, focusPoints) => {
      for (const [idx, g] of [gunA, gunB].entries()) {
        const fireT = idx === 0 ? tFire1 : tFire2;
        if (g.groundRefs?.barrel) g.groundRefs.barrel.rotation.z = 0.48;
        if (g.groundRefs?.recoilNode) {
          const dt = t - fireT;
          g.groundRefs.recoilNode.position.x = dt >= 0 ? -Math.exp(-dt * 8.0) * 0.45 : 0;
        }
        g.group.updateMatrixWorld(true);
      }

      const muzzleAWorld = _p0.copy(startA);
      const muzzleBWorld = _p1.copy(startB);
      if (gunA.weaponAnchorObject) gunA.weaponAnchorObject.getWorldPosition(muzzleAWorld);
      if (gunB.weaponAnchorObject) gunB.weaponAnchorObject.getWorldPosition(muzzleBWorld);

      muzzles[0].update(muzzleAWorld, t, tFire1, 1.45);
      muzzles[1].update(muzzleBWorld, t, tFire2, 1.45);

      const pA = (t - tFire1) / (0.34 * D);
      if (t >= tFire1 && pA <= 1) {
        evalCubicBezier(startA, cA1, cA2, farTarget1, pA, _p2);
        evalCubicBezier(startA, cA1, cA2, farTarget1, Math.min(1, pA + 0.04), _nextPos);
        shells[0].visible = true;
        orientAlongVelocity(shells[0], _p2, _nextPos);
        trails[0].update(curveA, pA);
      } else {
        shells[0].visible = false;
        trails[0].update(curveA, pA > 1 ? 1.0 : 0);
      }

      const pB = (t - tFire2) / (0.34 * D);
      if (t >= tFire2 && pB <= 1) {
        evalCubicBezier(startB, cB1, cB2, farTarget2, pB, _p2);
        evalCubicBezier(startB, cB1, cB2, farTarget2, Math.min(1, pB + 0.04), _nextPos);
        shells[1].visible = true;
        orientAlongVelocity(shells[1], _p2, _nextPos);
        trails[1].update(curveB, pB);
      } else {
        shells[1].visible = false;
        trails[1].update(curveB, pB > 1 ? 1.0 : 0);
      }

      // Incoming counter-battery arcs
      for (let i = 0; i < 2; i++) {
        const hitT = i === 0 ? tCounter1 : tCounter2;
        const dropStart = hitT - 0.25 * D;
        const tgt = i === 0 ? counterHit1 : counterHit2;
        const incStart = _p2.set(tgt.x + 11.5, 9.5, tgt.z - 2.0);
        if (t >= dropStart && t <= hitT) {
          const u = (t - dropStart) / (0.25 * D);
          _p3.set(
            THREE.MathUtils.lerp(incStart.x, tgt.x, u),
            THREE.MathUtils.lerp(incStart.y, tgt.y, u * u),
            THREE.MathUtils.lerp(incStart.z, tgt.z, u),
          );
          shells[2 + i].visible = true;
          shells[2 + i].position.copy(_p3);
          shells[2 + i].rotation.z = -0.95;
        } else {
          shells[2 + i].visible = false;
        }
      }

      exps[0].update(farTarget1, t, tFire1 + 0.34 * D, 2.05, 'dirt');
      exps[1].update(counterHit1, t, tCounter1, 2.35, 'fire');
      exps[2].update(counterHit2, t, tCounter2, 2.25, 'dirt');

      smokeNear.update(counterHit1, t, tCounter1, 2.8, 5.2, -0.65);
      smokeFar.update(counterHit2, t, tCounter2, 2.9, 4.9, -0.75);

      focusPoints.length = 0;
      focusPoints.push(gunA.group.position.clone(), gunB.group.position.clone(), counterHit1.clone());
    },
  };
}

// ============================================================================
// 4. ARMOR_COLUMN_BREAKTHROUGH
// ============================================================================

export function buildArmorColumnBreakthroughBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 43) / 43) * 0.4;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const tankLead = ctx.spawnUnit('tank', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const tankWing = ctx.spawnUnit('tank', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const ifv = ctx.spawnUnit('ifv_tracked', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const bunker = ctx.spawnUnit('bunker', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  bunker.group.position.set(10.5, 0, -0.6);
  bunker.group.rotation.y = Math.PI - 0.12;
  ctx.addObject(tankLead.group);
  ctx.addObject(tankWing.group);
  ctx.addObject(ifv.group);
  ctx.addObject(bunker.group);

  const muzzleA = ctx.fx.muzzleFlash();
  const muzzleB = ctx.fx.muzzleFlash();
  const tracerA = ctx.fx.tracerBurst(8, 0xffd27a);
  const tracerB = ctx.fx.tracerBurst(12, 0xffe484);
  const reticle = ctx.fx.lockReticle();
  const expBunker = ctx.fx.celExplosion();
  const dustRing = createWaterRingGroup(0xd8c39e, 0.12);
  ctx.addObject(dustRing.mesh);
  const smokeCol = createCelSmokeColumn(ctx, 5, 0.56, seedPhase);

  const tLock = 0.16 * D;
  const tFire1 = 0.34 * D;
  const tFire2 = 0.42 * D;
  const tImpact = 0.56 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Bunker Sighted' },
    { t: tFire1, type: 'launch', label: 'Lead Tank Main Gun' },
    { t: tFire2, type: 'burst', label: 'IFV Autocannon' },
    { t: tImpact, type: 'impact', label: 'Direct Bunker Hit' },
    { t: tImpact, type: 'explosion', label: 'Shockwave Blast' },
    { t: tImpact + 0.04, type: 'fire_start', label: 'Bunker Fire' },
  ];

  const bunkerHit = new THREE.Vector3(10.2, 1.0, -0.6);
  const mA = new THREE.Vector3();
  const mB = new THREE.Vector3();

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.34,
      azimuthSweep: 0.18,
      elevation: 0.25,
      impactT: tImpact,
      shakeStrength: 0.6,
      paddingScale: 0.94,
    },
    update: (t, focusPoints) => {
      const u = clamp01(t / D);
      tankLead.group.position.set(-7.5 + u * 8.2, 0, -0.4);
      tankWing.group.position.set(-10.8 + u * 8.2, 0, 3.8);
      ifv.group.position.set(-10.4 + u * 8.2, 0, -4.4);

      for (const [idx, v] of [tankLead, tankWing, ifv].entries()) {
        const fireT = idx === 2 ? tFire2 : tFire1;
        if (v.groundRefs?.turret) {
          v.groundRefs.turret.rotation.y = Math.atan2(
            -(bunkerHit.z - v.group.position.z),
            bunkerHit.x - v.group.position.x,
          );
        }
        if (v.groundRefs?.barrel) {
          const dt = t - fireT;
          v.groundRefs.barrel.rotation.z = 0.08;
          if (idx !== 2) {
            v.groundRefs.barrel.position.x = 0.88 - (dt >= 0 ? Math.exp(-dt * 8.5) * 0.35 : 0);
          }
        }
        v.animateAt(t, true);
        v.group.updateMatrixWorld(true);
      }

      if (tankLead.weaponAnchorObject) tankLead.weaponAnchorObject.getWorldPosition(mA);
      if (ifv.weaponAnchorObject) ifv.weaponAnchorObject.getWorldPosition(mB);

      muzzleA.update(mA, t, tFire1, 1.3);
      muzzleB.update(mB, t, tFire2, 1.0);
      tracerA.update(mA, bunkerHit, t, tFire1, 6, 0.45, 0.25);
      tracerB.update(mB, bunkerHit, t, tFire2, 12, 0.72, 0.14);

      reticle.update(bunkerHit, t, tLock, 0.05, tImpact + 0.18, 3.6, 0xf5b041, lockColorB);
      expBunker.update(bunkerHit, t, tImpact, 2.55, 'fire');
      smokeCol.update(bunkerHit, t, tImpact, 2.9, 5.4, -0.75);

      if (t >= tImpact) {
        const ru = clamp01((t - tImpact) / 1.4);
        dustRing.mesh.position.set(bunkerHit.x, 0.12, bunkerHit.z);
        dustRing.mesh.scale.setScalar(1.2 + Math.pow(ru, 0.55) * 9.0);
        dustRing.mat.opacity = Math.max(0, (1 - ru) * 0.68);
      } else {
        dustRing.mat.opacity = 0;
      }

      focusPoints.length = 0;
      focusPoints.push(tankLead.group.position.clone(), tankWing.group.position.clone(), bunkerHit.clone());
    },
  };
}

// ============================================================================
// 5. AWACS_STEALTH_INTERCEPT
// ============================================================================

export function buildAwacsStealthInterceptBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const awacs = ctx.spawnUnit('awacs_plane', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const fighter = ctx.spawnUnit('stealth_fighter', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const drone = ctx.spawnUnit('recon_drone', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  const missile = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: (ctx.scaleOverride?.ordnance ?? 1.0) * 0.42,
  });
  ctx.addObject(awacs.group);
  ctx.addObject(fighter.group);
  ctx.addObject(drone.group);
  ctx.addObject(missile.group);

  const beam = createTrackingBeamCone(0x7be7ff, 20, 0.16);
  awacs.group.add(beam);

  const trail = ctx.fx.missileTrail(22);
  const muzzle = ctx.fx.muzzleFlash();
  const reticle = ctx.fx.lockReticle();
  const expAir = ctx.fx.celExplosion();

  const tLock = 0.2 * D;
  const tLaunch = 0.36 * D;
  const tBurst = 0.42 * D;
  const tImpact = 0.68 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'AWACS Datalink Lock' },
    { t: tLaunch, type: 'launch', label: 'AAM Launch' },
    { t: tBurst, type: 'burst', label: 'Missile Terminal Boost' },
    { t: tImpact, type: 'impact', label: 'Drone Intercept' },
    { t: tImpact, type: 'explosion', label: 'High-Alt Airburst' },
  ];

  const evalAwacs = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    return out.set(-7.5 + u * 8.5, 9.2 + Math.sin(u * Math.PI) * 0.6, -5.8);
  };
  const evalFighter = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    return out.set(-14.5 + u * 28.0, 5.8 + Math.sin(u * Math.PI) * 2.2, 4.2 - u * 6.5);
  };
  const evalDrone = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    return out.set(14.5 - u * 18.0, 6.4 - Math.sin(u * Math.PI * 0.8) * 1.1, -1.8 + u * 2.4);
  };

  const aPos = new THREE.Vector3();
  const fPos = new THREE.Vector3();
  const dPos = new THREE.Vector3();
  const launchOrigin = new THREE.Vector3();
  const hitPos = new THREE.Vector3();
  evalFighter(tLaunch, launchOrigin);
  evalDrone(tImpact, hitPos);
  const c1 = new THREE.Vector3().lerpVectors(launchOrigin, hitPos, 0.35).add(new THREE.Vector3(0, -0.4, 0.5));
  const c2 = new THREE.Vector3().lerpVectors(launchOrigin, hitPos, 0.72).add(new THREE.Vector3(0, 0.35, -0.3));
  const curve = new Array(23).fill(0).map((_, i) =>
    evalCubicBezier(launchOrigin, c1, c2, hitPos, i / 22, new THREE.Vector3()),
  );

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.34,
      azimuthSweep: 0.22,
      elevation: 0.24,
      impactT: tImpact,
      shakeStrength: 0.4,
      paddingScale: 0.96,
    },
    update: (t, focusPoints) => {
      evalAwacs(t, aPos);
      evalAwacs(t + 0.04, _nextPos);
      orientAlongVelocity(awacs.group, aPos, _nextPos, 0.08);
      awacs.animateAt(t, true);

      evalFighter(t, fPos);
      evalFighter(t + 0.04, _nextPos);
      orientAlongVelocity(fighter.group, fPos, _nextPos, -0.42 * Math.sin((t / D) * Math.PI));
      fighter.animateAt(t, true);

      evalDrone(t, dPos);
      evalDrone(t + 0.04, _nextPos);
      drone.group.visible = t <= tImpact;
      if (t <= tImpact) {
        orientAlongVelocity(drone.group, dPos, _nextPos, 0.14);
        drone.animateAt(t, true);
      }

      beam.position.set(0, -0.25, 0);
      beam.lookAt(t <= tImpact ? dPos : hitPos);

      const prog = (t - tLaunch) / (tImpact - tLaunch);
      if (t >= tLaunch && t <= tImpact) {
        evalCubicBezier(launchOrigin, c1, c2, hitPos, prog, _p2);
        evalCubicBezier(launchOrigin, c1, c2, hitPos, Math.min(1, prog + 0.03), _nextPos);
        missile.group.visible = true;
        orientAlongVelocity(missile.group, _p2, _nextPos);
        missile.animateAt(t, true);
        trail.update(curve, prog);
      } else {
        missile.group.visible = false;
        trail.update(curve, t > tImpact ? 1.0 : 0);
      }

      muzzle.update(launchOrigin, t, tLaunch, 0.95);
      reticle.update(t <= tImpact ? dPos : hitPos, t, tLock, 0.05, tImpact + 0.2, 2.9, 0xf5b041, lockColorB);
      expAir.update(hitPos, t, tImpact, 2.15, 'air');

      focusPoints.length = 0;
      focusPoints.push(aPos.clone(), fPos.clone(), t <= tImpact ? dPos.clone() : hitPos.clone());
    },
  };
}

// ============================================================================
// 6. NIGHT_CARGO_AIRDROP
// ============================================================================

export function buildNightCargoAirdropBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 67) / 67) * 0.4;

  const cargo = ctx.spawnUnit('cargo_plane', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  ctx.addObject(cargo.group);

  // 3 cel-ink glowing supply crates with dome parachutes
  const crateGeo = new THREE.BoxGeometry(0.68, 0.56, 0.68);
  const crateEdge = new THREE.EdgesGeometry(crateGeo, 20);
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0xd9a05b,
    emissive: 0x6b3e12,
    emissiveIntensity: 0.45,
    roughness: 0.6,
    flatShading: true,
  });
  const chuteGeo = new THREE.SphereGeometry(0.85, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const chuteEdge = new THREE.EdgesGeometry(chuteGeo, 20);
  const chuteMat = new THREE.MeshStandardMaterial({
    color: 0xdfe7ee,
    roughness: 0.85,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const lineMat = new THREE.LineBasicMaterial({ color: DIORAMA_INK_HEX });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const flareSmoke = createCelSmokeColumn(
    ctx,
    4,
    0.42,
    seedPhase,
    [0xef4444, 0xf97316, 0xfb923c, 0x991b1b],
    0.58,
  );

  const dropGroups: THREE.Group[] = [];
  const chuteMeshes: THREE.Mesh[] = [];
  const dropTimes = [0.26 * D, 0.36 * D, 0.46 * D];
  const landTimes = [0.64 * D, 0.74 * D, 0.84 * D];
  const landPts = [
    new THREE.Vector3(-4.2, 0.28, -0.8),
    new THREE.Vector3(0.4, 0.28, 0.5),
    new THREE.Vector3(4.8, 0.28, -0.5),
  ];

  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(crateGeo, crateMat);
    box.add(new THREE.LineSegments(crateEdge, lineMat));
    g.add(box);

    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.18), beaconMat);
    beacon.position.set(0, 0.34, 0);
    g.add(beacon);

    const chute = new THREE.Mesh(chuteGeo, chuteMat);
    chute.add(new THREE.LineSegments(chuteEdge, lineMat));
    chute.position.set(0, 1.45, 0);
    g.add(chute);

    const cordGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.3, 0.28, 0),
      new THREE.Vector3(-0.68, 1.45, 0),
      new THREE.Vector3(0.3, 0.28, 0),
      new THREE.Vector3(0.68, 1.45, 0),
    ]);
    g.add(new THREE.LineSegments(cordGeo, lineMat));

    g.visible = false;
    ctx.addObject(g);
    dropGroups.push(g);
    chuteMeshes.push(chute);
  }

  const dzMarker = createWaterRingGroup(0xef4444, 0.08);
  dzMarker.mesh.position.set(0.4, 0.08, 0.5);
  ctx.addObject(dzMarker.mesh);

  const flares = ctx.fx.flareVolley(5);

  const events: ActionTimelineEvent[] = [
    { t: 0.14 * D, type: 'lock', label: 'Drop Zone Marked' },
    { t: dropTimes[0], type: 'launch', label: 'Cargo Chute Release' },
    { t: dropTimes[1], type: 'burst', label: 'Triple Drop Sequence' },
    { t: 0.32 * D, type: 'flare', label: 'DZ Signal Flares' },
    { t: landTimes[0], type: 'impact', label: 'Crate Touchdown' },
    { t: 0.16 * D, type: 'fire_start', label: 'Smoke Marker Lit' },
  ];

  const evalPlane = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    return out.set(-16.5 + u * 33.0, 7.6 + Math.sin(u * Math.PI) * 0.4, -0.8 + u * 1.4);
  };

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.32,
      azimuthSweep: 0.2,
      elevation: 0.24,
      impactT: landTimes[0],
      shakeStrength: 0.1,
      paddingScale: 0.94,
    },
    update: (t, focusPoints) => {
      evalPlane(t, _p0);
      evalPlane(t + 0.04, _p1);
      orientAlongVelocity(cargo.group, _p0, _p1, 0.04);
      cargo.animateAt(t, true);

      const pulse = (t * 0.9) % 1;
      dzMarker.mesh.scale.setScalar(1.6 + pulse * 4.5);
      dzMarker.mat.opacity = Math.max(0, (1 - pulse) * 0.65);

      flareSmoke.update(landPts[1], t, 0.14 * D, 2.4, 3.6, -0.8);

      evalPlane(0.32 * D, _p2);
      evalPlane(0.32 * D + 0.04, _p3);
      _vel.subVectors(_p3, _p2).divideScalar(0.04);
      flares.update(_p2, _vel, t, 0.32 * D);

      for (let i = 0; i < 3; i++) {
        const dt = dropTimes[i];
        const lt = landTimes[i];
        if (t < dt) {
          dropGroups[i].visible = false;
        } else {
          dropGroups[i].visible = true;
          evalPlane(dt, _p2);
          const u = clamp01((t - dt) / Math.max(0.2, lt - dt));
          const sway = Math.sin(t * 2.8 + i * 1.9) * 0.22 * (1 - u);
          dropGroups[i].position.set(
            THREE.MathUtils.lerp(_p2.x, landPts[i].x, Math.pow(u, 0.85)) + sway,
            THREE.MathUtils.lerp(_p2.y - 0.8, landPts[i].y, u),
            THREE.MathUtils.lerp(_p2.z, landPts[i].z, u),
          );
          dropGroups[i].rotation.z = sway * 0.45;
          chuteMeshes[i].visible = u < 0.98;
        }
      }

      focusPoints.length = 0;
      focusPoints.push(_p0.clone(), landPts[1].clone());
    },
  };
}

// ============================================================================
// 7. COASTAL_MINE_SWEEP_DETONATION
// ============================================================================

export function buildCoastalMineSweepDetonationBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 59) / 59) * 0.35;

  const sweeper = ctx.spawnUnit('corvette', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const mine1 = ctx.spawnUnit('sea_mine', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  const mine2 = ctx.spawnUnit('sea_mine', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  ctx.addObject(sweeper.group);
  ctx.addObject(mine1.group);
  ctx.addObject(mine2.group);

  const waterExp1 = ctx.fx.celExplosion();
  const waterExp2 = ctx.fx.celExplosion();
  const plume1 = createCelSmokeColumn(
    ctx,
    6,
    0.58,
    seedPhase,
    [0xeef6ff, 0xcbe3f5, 0xf8fbff, 0x99bfd9],
    0.82,
  );
  const plume2 = createCelSmokeColumn(
    ctx,
    6,
    0.6,
    seedPhase + 1.5,
    [0xeef6ff, 0xcbe3f5, 0xf8fbff, 0x99bfd9],
    0.82,
  );
  const reticle = ctx.fx.lockReticle();
  const ring1 = createWaterRingGroup(0xe8f7ff, 0.09);
  const ring2 = createWaterRingGroup(0xe8f7ff, 0.09);
  ctx.addObject(ring1.mesh);
  ctx.addObject(ring2.mesh);

  const tLock = 0.16 * D;
  const tDet1 = 0.44 * D;
  const tDet2 = 0.62 * D;

  const m1Pos = new THREE.Vector3(3.2, 0, -1.6);
  const m2Pos = new THREE.Vector3(8.0, 0, 1.4);

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Sonar Contact Mine' },
    { t: tDet1 - 0.15, type: 'launch', label: 'Sweep Charge Armed' },
    { t: tDet1, type: 'impact', label: 'Mine 1 Triggered' },
    { t: tDet1, type: 'explosion', label: 'Water Plume 1' },
    { t: tDet2, type: 'explosion', label: 'Water Plume 2' },
  ];

  const evalShip = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    return out.set(-10.5 + u * 8.4, Math.sin(ts * 1.4 + seedPhase) * 0.05, 0.4);
  };

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.34,
      azimuthSweep: 0.18,
      elevation: 0.24,
      impactT: tDet1,
      shakeStrength: 0.62,
      paddingScale: 0.92,
    },
    update: (t, focusPoints) => {
      evalShip(t, _p0);
      evalShip(t + 0.05, _p1);
      orientAlongVelocity(sweeper.group, _p0, _p1);

      mine1.group.visible = t <= tDet1;
      mine1.group.position.copy(m1Pos);
      mine1.animateAt(t, true);

      mine2.group.visible = t <= tDet2;
      mine2.group.position.copy(m2Pos);
      mine2.animateAt(t, true);

      waterExp1.update(_tmpPt.set(m1Pos.x, 0.35, m1Pos.z), t, tDet1, 2.7, 'water');
      waterExp2.update(_p2.set(m2Pos.x, 0.35, m2Pos.z), t, tDet2, 2.85, 'water');

      plume1.update(m1Pos, t, tDet1, 2.3, 7.2, -0.35);
      plume2.update(m2Pos, t, tDet2, 2.4, 7.6, -0.3);

      for (const [ring, pos, tD] of [
        [ring1, m1Pos, tDet1],
        [ring2, m2Pos, tDet2],
      ] as const) {
        if (t >= tD) {
          const u = clamp01((t - tD) / 1.8);
          ring.mesh.position.set(pos.x, 0.09, pos.z);
          ring.mesh.scale.setScalar(1.2 + Math.pow(u, 0.55) * 9.0);
          ring.mat.opacity = Math.max(0, (1 - u) * 0.72);
        } else {
          ring.mat.opacity = 0;
        }
      }

      reticle.update(
        t <= tDet1 ? m1Pos : m2Pos,
        t,
        tLock,
        0.05,
        tDet2 + 0.12,
        2.8,
        0x38bdf8,
        0xef4444,
      );

      focusPoints.length = 0;
      focusPoints.push(_p0.clone(), m1Pos.clone(), m2Pos.clone());
    },
  };
}

// ============================================================================
// 8. SUBMARINE_EMERGENCY_SURFACE
// ============================================================================

export function buildSubmarineEmergencySurfaceBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 47) / 47) * 0.4;

  const sub = ctx.spawnUnit('submarine', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  ctx.addObject(sub.group);

  const waterExp = ctx.fx.celExplosion();
  const sprayL = createCelSmokeColumn(
    ctx,
    6,
    0.52,
    seedPhase,
    [0xeef6ff, 0xcbe3f5, 0xf8fbff, 0x99bfd9],
    0.78,
  );
  const sprayR = createCelSmokeColumn(
    ctx,
    6,
    0.48,
    seedPhase + 1.4,
    [0xeef6ff, 0xcbe3f5, 0xf8fbff, 0x99bfd9],
    0.76,
  );
  const ring1 = createWaterRingGroup(0xe8f7ff, 0.09);
  const ring2 = createWaterRingGroup(0x38bdf8, 0.1);
  ctx.addObject(ring1.mesh);
  ctx.addObject(ring2.mesh);

  const tBlow = 0.2 * D;
  const tBreach = 0.42 * D;
  const tLevel = 0.72 * D;

  const events: ActionTimelineEvent[] = [
    { t: tBlow, type: 'lock', label: 'Ballast Blow Order' },
    { t: tBreach, type: 'launch', label: 'Emergency Surface Breach' },
    { t: tBreach + 0.04, type: 'burst', label: 'Foam Spray Crest' },
    { t: tLevel, type: 'impact', label: 'Hull Levels Flush' },
  ];

  const breachPt = new THREE.Vector3(0.4, 0.1, 0);

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.34,
      azimuthSweep: 0.24,
      elevation: 0.16,
      impactT: tBreach,
      shakeStrength: 0.46,
      paddingScale: 0.86,
    },
    update: (t, focusPoints) => {
      const u = clamp01(t / D);
      // Rise from submerged depth, breach steeply bow-up, then level flush at y = 0
      const riseU = smooth01((t - 0.1 * D) / (tBreach - 0.05 * D));
      const settleU = smooth01((t - tBreach) / (tLevel - tBreach));
      const x = -5.5 + u * 11.2;
      const y =
        THREE.MathUtils.lerp(-2.9, 1.05, riseU) -
        settleU * 1.05 +
        (t >= tLevel ? Math.sin(t * 1.2 + seedPhase) * 0.04 : 0);
      const pitch =
        t < tBreach
          ? 0.42 * smooth01(t / tBreach)
          : 0.42 * (1 - smooth01((t - tBreach) / (tLevel - tBreach)));

      sub.group.position.set(x, y, 0);
      sub.group.rotation.set(Math.sin(t * 2.2) * 0.03 * (1 - settleU), 0.08, pitch);

      waterExp.update(_tmpPt.set(x - 0.4, 0.18, 0), t, tBreach, 2.65, 'water');
      sprayL.update(_p0.set(x - 0.6, 0.1, 0.85), t, tBreach, 2.2, 4.4, -0.5);
      sprayR.update(_p1.set(x + 0.8, 0.1, -0.85), t, tBreach + 0.06, 2.3, 4.1, -0.4);

      if (t >= tBreach) {
        const ru = clamp01((t - tBreach) / 1.9);
        ring1.mesh.position.set(breachPt.x, 0.09, breachPt.z);
        ring1.mesh.scale.setScalar(1.8 + Math.pow(ru, 0.55) * 10.5);
        ring1.mat.opacity = Math.max(0, (1 - ru) * 0.72);
      } else {
        ring1.mat.opacity = 0;
      }

      if (t >= tLevel) {
        const bp = ((t - tLevel) * 1.4) % 1;
        ring2.mesh.position.set(x, 0.1, 0);
        ring2.mesh.scale.setScalar(1.4 + bp * 5.2);
        ring2.mat.opacity = Math.max(0, (1 - bp) * 0.56);
      } else {
        ring2.mat.opacity = 0;
      }

      focusPoints.length = 0;
      focusPoints.push(sub.group.position.clone(), breachPt.clone());
    },
  };
}

// ============================================================================
// 9. DUAL_CRUISE_MISSILE_CITY_PASS
// ============================================================================

export function buildDualCruiseMissileCityPassBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 79) / 79) * 0.35;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  // Stylized dark cel-ink foreground high-rise towers so missiles visibly weave around them
  const towerGroup = new THREE.Group();
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x162230,
    roughness: 0.78,
    metalness: 0.2,
    flatShading: true,
  });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xf5b041 });
  const edgeMat = new THREE.LineBasicMaterial({ color: DIORAMA_INK_HEX });
  const towerSpecs: Array<[number, number, number, number, number]> = [
    [-4.8, 0, -5.2, 2.8, 8.8],
    [4.4, 0, -6.4, 3.1, 10.2],
    [0.2, 0, 2.2, 2.6, 7.6],
  ];
  for (const [tx, ty, tz, w, h] of towerSpecs) {
    const geo = new THREE.BoxGeometry(w, h, w);
    const mesh = new THREE.Mesh(geo, towerMat);
    mesh.position.set(tx, ty + h / 2, tz);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 22), edgeMat));
    towerGroup.add(mesh);

    for (let r = 0; r < 3; r++) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.56, 0.22), winMat);
      win.position.set(tx, ty + 2.4 + r * 1.9, tz + w / 2 + 0.02);
      towerGroup.add(win);
    }
  }
  ctx.addObject(towerGroup);

  const m1 = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.ordnance,
  });
  const m2 = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.ordnance,
  });
  ctx.addObject(m1.group);
  ctx.addObject(m2.group);

  const trail1 = ctx.fx.missileTrail(34);
  const trail2 = ctx.fx.missileTrail(34);
  const reticle = ctx.fx.lockReticle();
  const exp1 = ctx.fx.celExplosion();
  const exp2 = ctx.fx.celExplosion();
  const smoke1 = createCelSmokeColumn(ctx, 5, 0.72, seedPhase);
  const smoke2 = createCelSmokeColumn(ctx, 5, 0.68, seedPhase + 1.5);

  const tLock = 0.12 * D;
  const tLaunch1 = 0.18 * D;
  const tLaunch2 = 0.25 * D;
  const tImpact1 = 0.64 * D;
  const tImpact2 = 0.72 * D;

  const tankA = new THREE.Vector3(-4.6, 3.6, -25.2);
  const tankB = new THREE.Vector3(4.2, 3.5, -24.8);

  const curve1 = new Array(35).fill(0).map((_, i) =>
    evalCubicBezier(
      new THREE.Vector3(-9.5, 4.2, 13.5),
      new THREE.Vector3(-0.8, 3.6, 7.6),
      new THREE.Vector3(-8.2, 3.4, -9.8),
      tankA,
      i / 34,
      new THREE.Vector3(),
    ),
  );
  const curve2 = new Array(35).fill(0).map((_, i) =>
    evalCubicBezier(
      new THREE.Vector3(9.2, 4.6, 13.8),
      new THREE.Vector3(1.6, 3.9, 6.2),
      new THREE.Vector3(8.4, 3.6, -10.2),
      tankB,
      i / 34,
      new THREE.Vector3(),
    ),
  );

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Terminal Waypoint Lock' },
    { t: tLaunch1, type: 'launch', label: 'Cruise Pair Enter City' },
    { t: tLaunch2, type: 'burst', label: 'High-Rise S-Turn Bank' },
    { t: tImpact1, type: 'impact', label: 'Fuel Depot Impact' },
    { t: tImpact1, type: 'explosion', label: 'Primary Tank Blast' },
    { t: tImpact1 + 0.04, type: 'fire_start', label: 'Refinery Blaze' },
    { t: tImpact2, type: 'explosion', label: 'Secondary Tank Blast' },
  ];

  const m1Pos = new THREE.Vector3();

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.18,
      azimuthSweep: 0.16,
      elevation: 0.24,
      impactT: tImpact1,
      shakeStrength: 0.65,
      paddingScale: 0.94,
    },
    update: (t, focusPoints) => {
      if (ctx.backdrop === 'fuel_tanks') {
        ctx.setWorldFireMode(Boolean(ctx.fireMode) || t >= tImpact1);
      }

      const p1 = (t - tLaunch1) / (tImpact1 - tLaunch1);
      if (t >= tLaunch1 && t <= tImpact1) {
        const sIdx = Math.min(curve1.length - 2, Math.floor(clamp01(p1) * (curve1.length - 1)));
        m1Pos.copy(curve1[sIdx]);
        _nextPos.copy(curve1[sIdx + 1]);
        m1.group.visible = true;
        orientAlongVelocity(m1.group, m1Pos, _nextPos, Math.sin(p1 * Math.PI * 2) * 0.55);
        m1.animateAt(t, true);
        trail1.update(curve1, p1);
      } else {
        m1.group.visible = false;
        trail1.update(curve1, t > tImpact1 ? 1.0 : 0);
      }

      const p2 = (t - tLaunch2) / (tImpact2 - tLaunch2);
      if (t >= tLaunch2 && t <= tImpact2) {
        const sIdx = Math.min(curve2.length - 2, Math.floor(clamp01(p2) * (curve2.length - 1)));
        _p2.copy(curve2[sIdx]);
        _nextPos.copy(curve2[sIdx + 1]);
        m2.group.visible = true;
        orientAlongVelocity(m2.group, _p2, _nextPos, -Math.sin(p2 * Math.PI * 2) * 0.55);
        m2.animateAt(t, true);
        trail2.update(curve2, p2);
      } else {
        m2.group.visible = false;
        trail2.update(curve2, t > tImpact2 ? 1.0 : 0);
      }

      reticle.update(tankA, t, tLock, 0.06, tImpact1 + 0.12, 4.6, 0xf5b041, lockColorB);
      exp1.update(tankA, t, tImpact1, 2.85, 'fire');
      exp2.update(tankB, t, tImpact2, 2.75, 'fire');
      smoke1.update(tankA, t, tImpact1, 3.0, 7.6, -1.0);
      smoke2.update(tankB, t, tImpact2, 2.8, 7.0, -0.8);

      focusPoints.length = 0;
      focusPoints.push(new THREE.Vector3(0, 3.5, 0), tankA.clone());
      if (t >= tLaunch1 && t <= tImpact1) focusPoints.push(m1Pos.clone());
    },
  };
}

// ============================================================================
// 10. KESSLER_DEBRIS_CASCADE
// ============================================================================

export function buildKesslerDebrisCascadeBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 97) / 97) * 0.5;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const sat1 = ctx.spawnUnit('recon_satellite', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA ?? 0.9,
  });
  const sat2 = ctx.spawnUnit('recon_satellite', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB ?? 0.88,
  });
  ctx.addObject(sat1.group);
  ctx.addObject(sat2.group);

  const reticle = ctx.fx.lockReticle();
  const exp1 = ctx.fx.celExplosion();
  const exp2 = ctx.fx.celExplosion();

  // 24 deterministic cel-ink orbital debris shards spinning outward into the second satellite
  const debrisGroup = new THREE.Group();
  debrisGroup.userData.excludeFromBounds = true;
  debrisGroup.visible = false;
  const shardGeo = new THREE.OctahedronGeometry(0.24, 0);
  const shardEdgeGeo = new THREE.EdgesGeometry(shardGeo, 14);
  const matMetal = new THREE.MeshBasicMaterial({ color: 0xe6edf4, transparent: true, opacity: 0 });
  const matGold = new THREE.MeshBasicMaterial({ color: 0xf5b041, transparent: true, opacity: 0 });
  const matLine = new THREE.LineBasicMaterial({
    color: DIORAMA_INK_HEX,
    transparent: true,
    opacity: 0,
  });

  const shards: Array<{
    mesh: THREE.Mesh;
    dir: THREE.Vector3;
    speed: number;
    spin: THREE.Vector3;
  }> = [];

  for (let i = 0; i < 24; i++) {
    const theta = (i / 24) * Math.PI * 2 + seedPhase;
    const phi = Math.sin(i * 1.9 + seedPhase) * 0.42;
    const mesh = new THREE.Mesh(shardGeo, i % 3 === 0 ? matGold : matMetal);
    mesh.scale.set(0.6 + (i % 4) * 0.35, 0.5 + ((i + 1) % 3) * 0.25, 0.65);
    mesh.userData.excludeFromBounds = true;
    const edges = new THREE.LineSegments(shardEdgeGeo, matLine);
    edges.userData.excludeFromBounds = true;
    mesh.add(edges);
    debrisGroup.add(mesh);

    shards.push({
      mesh,
      dir: new THREE.Vector3(
        Math.cos(theta) * Math.cos(phi),
        Math.sin(phi),
        Math.sin(theta) * Math.cos(phi),
      ).normalize(),
      speed: 3.1 + (i % 5) * 0.9,
      spin: new THREE.Vector3(1.5 + (i % 3) * 0.6, 2.0 + (i % 2) * 0.8, 1.3 + (i % 4) * 0.4),
    });
  }
  ctx.addObject(debrisGroup);

  const tLock = 0.14 * D;
  const tShatter = 0.34 * D;
  const tCascade = 0.66 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Debris Conjunction Alert' },
    { t: tShatter - 0.12, type: 'launch', label: 'Micro-Impact Inbound' },
    { t: tShatter, type: 'impact', label: 'Satellite 1 Shatter' },
    { t: tShatter, type: 'explosion', label: 'Kessler Halo Burst' },
    { t: tShatter + 0.06, type: 'burst', label: '24-Shard Cascade' },
    { t: tCascade, type: 'explosion', label: 'Secondary Satellite Hit' },
  ];

  const sat1Pos = new THREE.Vector3(-4.2, 4.4, -1.6);
  const sat2Pos = new THREE.Vector3(6.4, 3.8, -0.8);

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.34,
      azimuthSweep: 0.26,
      elevation: 0.22,
      impactT: tShatter,
      shakeStrength: 0.5,
      paddingScale: 0.96,
    },
    update: (t, focusPoints) => {
      sat1.group.visible = t < tShatter;
      sat1.group.position.copy(sat1Pos);
      sat1.group.rotation.set(0.1, t * 0.4, 0.06);
      sat1.animateAt(t, true);

      if (t < tCascade) {
        sat2.group.position.copy(sat2Pos);
        sat2.group.rotation.set(-0.08, -0.3 + t * 0.3, 0.04);
        sat2.animateAt(t, true);
      } else {
        const post = t - tCascade;
        sat2.group.position.set(sat2Pos.x + post * 1.6, sat2Pos.y - post * 0.7, sat2Pos.z - post * 0.5);
        sat2.group.rotation.set(post * 2.1, post * 2.8, post * 1.5);
        sat2.animateAt(t, false);
      }

      const age = t - tShatter;
      if (age >= 0) {
        debrisGroup.visible = true;
        debrisGroup.position.copy(sat1Pos);
        debrisGroup.rotation.set(0.2, -0.1, 0.14);
        const fade = Math.max(0, 1 - smooth01((age - 0.85) / Math.max(0.6, D - tShatter)));
        matMetal.opacity = 0.96 * fade;
        matGold.opacity = 0.96 * fade;
        matLine.opacity = 0.86 * fade;

        for (let i = 0; i < shards.length; i++) {
          const s = shards[i];
          const dist = Math.pow(age, 0.82) * s.speed;
          s.mesh.position.copy(s.dir).multiplyScalar(dist);
          s.mesh.rotation.set(age * s.spin.x, age * s.spin.y, age * s.spin.z);
        }
      } else {
        debrisGroup.visible = false;
      }

      reticle.update(
        t < tShatter ? sat1Pos : sat2Pos,
        t,
        tLock,
        0.06,
        tCascade + 0.18,
        3.2,
        0xf5b041,
        lockColorB,
      );
      exp1.update(sat1Pos, t, tShatter, 2.5, 'air');
      exp2.update(sat2Pos, t, tCascade, 2.45, 'air');

      focusPoints.length = 0;
      focusPoints.push(sat1Pos.clone(), sat2Pos.clone());
    },
  };
}
