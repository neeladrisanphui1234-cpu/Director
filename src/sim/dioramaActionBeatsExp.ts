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

function createTrackingBeamCone(tintHex: number, length = 22): THREE.Group {
  const pivot = new THREE.Group();
  pivot.userData.excludeFromBounds = true;
  const geo = new THREE.ConeGeometry(1.15, 1.0, 20, 1, true);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 0.5);
  const mat = new THREE.MeshBasicMaterial({
    color: tintHex,
    transparent: true,
    opacity: 0.2,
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

// ============================================================================
// 1. FPV_DRONE_CONVOY_STRIKE
// ============================================================================

export function buildFpvDroneConvoyStrikeExpBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 67) / 67) * 0.4;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const trucks = [0, 1, 2].map(() => {
    const u = ctx.spawnUnit('supply_convoy_truck', {
      camo: ctx.camoB,
      flagColor: ctx.flagB,
      iffSide: 'B',
      scaleOverride: ctx.scaleOverride?.unitB,
    });
    ctx.addObject(u.group);
    return u;
  });

  const drone = ctx.spawnUnit('fpv_quadcopter', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  ctx.addObject(drone.group);

  const reticle = ctx.fx.lockReticle();
  const expMain = ctx.fx.celExplosion();
  const smokeCol = createCelSmokeColumn(ctx, 5, 0.54, seedPhase);

  const tLock = 0.14 * D;
  const tLaunch = 0.22 * D;
  const tImpact = 0.6 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'FPV Optical Lock' },
    { t: tLaunch, type: 'launch', label: 'Terminal Dive' },
    { t: tImpact, type: 'impact', label: 'Convoy Hit' },
    { t: tImpact, type: 'explosion', label: 'Payload Detonation' },
    { t: tImpact + 0.04, type: 'fire_start', label: 'Truck Cargo Fire' },
  ];

  const evalTruck = (idx: number, ts: number, out: THREE.Vector3) => {
    const clamped = idx === 0 && ts > tImpact ? tImpact + (ts - tImpact) * 0.14 : ts;
    const x = 1.8 - idx * 6.0 + clamped * 1.12;
    const z = (idx - 1) * 0.34;
    return out.set(x, 0, z);
  };

  const pStart = new THREE.Vector3(-9.8, 5.4, 12.2);
  const c1 = new THREE.Vector3(-2.6, 3.6, 7.6);
  const c2 = new THREE.Vector3(2.8, 2.0, 2.4);
  const hitPos = new THREE.Vector3();
  const dronePos = new THREE.Vector3();

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.44,
      azimuthSweep: 0.22,
      elevation: 0.25,
      impactT: tImpact,
      shakeStrength: 0.58,
      paddingScale: 0.9,
    },
    update: (t, focusPoints) => {
      focusPoints.length = 0;
      for (let i = 0; i < trucks.length; i++) {
        evalTruck(i, t, _p0);
        evalTruck(i, t + 0.05, _p1);
        orientAlongVelocity(trucks[i].group, _p0, _p1);
        if (i === 0) {
          const damageTilt = t >= tImpact ? smooth01((t - tImpact) / 1.35) : 0;
          if (damageTilt > 0) {
            trucks[i].group.rotateX(damageTilt * 0.24);
            trucks[i].group.rotateZ(damageTilt * -0.1);
            trucks[i].group.position.y -= damageTilt * 0.14;
          }
          hitPos.set(_p0.x + 0.4, 1.35, _p0.z);
          trucks[i].animateAt(Math.min(t, tImpact), t < tImpact);
        } else {
          trucks[i].animateAt(t, true);
        }
        focusPoints.push(_p0.clone());
      }

      if (t <= tImpact) {
        const diveProg = clamp01(t / tImpact);
        evalTruck(0, tImpact, _p2);
        _p2.y = 1.35;
        evalCubicBezier(pStart, c1, c2, _p2, diveProg, dronePos);
        evalCubicBezier(pStart, c1, c2, _p2, Math.min(1, diveProg + 0.03), _nextPos);
        drone.group.visible = true;
        orientAlongVelocity(drone.group, dronePos, _nextPos, -0.36 * Math.sin(diveProg * Math.PI));
        drone.animateAt(t, true);
        focusPoints.push(dronePos.clone());
      } else {
        drone.group.visible = false;
      }

      reticle.update(hitPos, t, tLock, 0.05, tImpact + 0.12, 3.8, 0xf5b041, lockColorB);
      evalTruck(0, tImpact, _tmpPt);
      _tmpPt.y = 1.28;
      expMain.update(_tmpPt, t, tImpact, 2.35, 'fire');
      smokeCol.update(hitPos, t, tImpact, 2.8, 5.4, -0.75);
    },
  };
}

// ============================================================================
// 2. TEL_BALLISTIC_LAUNCH
// ============================================================================

export function buildTelBallisticLaunchExpBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 53) / 53) * 0.35;

  const tel = ctx.spawnUnit('ballistic_missile_tel', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  ctx.addObject(tel.group);

  const missile = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: (ctx.scaleOverride?.ordnance ?? 1.0) * 1.38,
  });
  ctx.addObject(missile.group);

  const trail = ctx.fx.missileTrail(34);
  const expBlast = ctx.fx.celExplosion();
  const smokeGround = createCelSmokeColumn(
    ctx,
    6,
    0.68,
    seedPhase,
    [0xc8d0d8, 0x9aa4ae, 0xd8dee4, 0x707b86],
    0.72,
  );

  // Expanding ground ignition smoke ring seated cleanly above desert plane
  const ringGeo = new THREE.RingGeometry(0.65, 1.08, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8ee,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const blastRing = new THREE.Mesh(ringGeo, ringMat);
  blastRing.userData.excludeFromBounds = true;
  blastRing.position.set(-2.35, 0.14, 0);
  ctx.addObject(blastRing);

  const tLock = 0.16 * D;
  const tLaunch = 0.42 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Erecting Canister' },
    { t: tLaunch, type: 'launch', label: 'Ballistic Ignition' },
    { t: tLaunch + 0.02, type: 'explosion', label: 'Ignition Blast' },
    { t: tLaunch + 0.06, type: 'fire_start', label: 'Exhaust Smoke Ring' },
  ];

  const startWorld = new THREE.Vector3(-2.35, 5.1, 0);
  const c1 = new THREE.Vector3(-2.05, 14.0, -0.4);
  const c2 = new THREE.Vector3(4.8, 22.8, -3.5);
  const apexWorld = new THREE.Vector3(17.0, 27.0, -9.5);
  const sampledCurve = new Array(35).fill(0).map(() => new THREE.Vector3());
  for (let i = 0; i < sampledCurve.length; i++) {
    evalCubicBezier(startWorld, c1, c2, apexWorld, i / (sampledCurve.length - 1), sampledCurve[i]);
  }
  const missilePos = new THREE.Vector3();
  const baseIgnition = new THREE.Vector3(-2.35, 0.45, 0);

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.45,
      azimuthSweep: 0.2,
      elevation: 0.24,
      impactT: tLaunch,
      shakeStrength: 0.58,
      paddingScale: 0.92,
    },
    update: (t, focusPoints) => {
      tel.group.position.set(0, 0, 0);
      tel.group.rotation.set(0, 0, 0);
      const erectU = smooth01(t / tLaunch);
      if (tel.groundRefs?.barrel) {
        tel.groundRefs.barrel.rotation.z = 0.1 + erectU * 1.34;
      }
      tel.group.updateMatrixWorld(true);

      const prog = t >= tLaunch ? clamp01((t - tLaunch) / (D - tLaunch)) : 0;
      if (t >= tLaunch) {
        missile.group.visible = true;
        evalCubicBezier(startWorld, c1, c2, apexWorld, prog, missilePos);
        evalCubicBezier(startWorld, c1, c2, apexWorld, Math.min(1, prog + 0.03), _nextPos);
        orientAlongVelocity(missile.group, missilePos, _nextPos);
        missile.animateAt(t, true);
        trail.update(sampledCurve, prog);

        const ringU = clamp01((t - tLaunch) / 1.9);
        blastRing.scale.setScalar(1.3 + Math.pow(ringU, 0.52) * 10.6);
        ringMat.opacity = Math.max(0, (1 - ringU) * 0.78);
      } else {
        missile.group.visible = false;
        trail.update(sampledCurve, 0);
        ringMat.opacity = 0;
      }

      expBlast.update(baseIgnition, t, tLaunch, 2.45, 'fire');
      smokeGround.update(baseIgnition, t, tLaunch, 2.9, 5.8, -0.55);

      focusPoints.length = 0;
      focusPoints.push(new THREE.Vector3(0, 1.4, 0), new THREE.Vector3(-2.35, 3.8, 0));
      if (t >= tLaunch) focusPoints.push(missilePos.clone());
    },
  };
}

// ============================================================================
// 3. BRIDGE_BOMBING_RUN
// ============================================================================

export function buildBridgeBombingRunExpBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 47) / 47) * 0.3;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const bridge = ctx.spawnUnit('bridge_span', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  ctx.addObject(bridge.group);

  const bomber = ctx.spawnUnit('stealth_bomber', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  ctx.addObject(bomber.group);

  const bombs = [0, 1, 2].map(() => {
    const b = createOutlinedMunitionMesh(0.7, 0.13);
    ctx.addObject(b);
    return b;
  });

  const reticle = ctx.fx.lockReticle();
  const exps = [ctx.fx.celExplosion(), ctx.fx.celExplosion(), ctx.fx.celExplosion()];
  const smoke1 = createCelSmokeColumn(ctx, 4, 0.56, seedPhase);
  const smoke2 = createCelSmokeColumn(ctx, 4, 0.54, seedPhase + 1.3);
  const smoke3 = createCelSmokeColumn(ctx, 4, 0.5, seedPhase + 2.4);

  const tLock = 0.14 * D;
  const tDrop = 0.27 * D;
  const targets = [
    new THREE.Vector3(-4.0, 2.48, -2.5),
    new THREE.Vector3(0.0, 2.48, -2.5),
    new THREE.Vector3(4.0, 2.48, -2.5),
  ];
  const dropTimes = [tDrop, tDrop + 0.08 * D, tDrop + 0.16 * D];
  const impactTimes = [0.45 * D, 0.55 * D, 0.65 * D];

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Bridge Target Lock' },
    { t: tDrop, type: 'launch', label: 'Bay Doors Release' },
    { t: dropTimes[1], type: 'burst', label: 'Staggered Salvo' },
    { t: impactTimes[0], type: 'impact', label: 'Span Direct Hit' },
    { t: impactTimes[0], type: 'explosion', label: 'Cascade Blast 1' },
    { t: impactTimes[0] + 0.05, type: 'fire_start', label: 'Deck Fires' },
    { t: impactTimes[1], type: 'explosion', label: 'Cascade Blast 2' },
    { t: impactTimes[2], type: 'explosion', label: 'Cascade Blast 3' },
  ];

  const evalBomber = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    return out.set(-18.5 + u * 37.0, 6.7 + Math.sin(u * Math.PI) * 0.55, -2.5);
  };

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.28,
      azimuthSweep: 0.18,
      elevation: 0.28,
      impactT: impactTimes[0],
      shakeStrength: 0.65,
      paddingScale: 0.92,
    },
    update: (t, focusPoints) => {
      bridge.group.position.set(0, 0, -2.5);
      bridge.group.rotation.set(0, 0, 0);

      evalBomber(t, _p0);
      evalBomber(t + 0.04, _p1);
      orientAlongVelocity(bomber.group, _p0, _p1, Math.sin(t * 0.7) * 0.08);
      bomber.animateAt(t, true);

      for (let i = 0; i < 3; i++) {
        const dt = dropTimes[i];
        const it = impactTimes[i];
        if (t >= dt && t <= it) {
          const u = (t - dt) / Math.max(0.05, it - dt);
          evalBomber(dt, _p2);
          _tmpPt.set(
            THREE.MathUtils.lerp(_p2.x, targets[i].x, u),
            THREE.MathUtils.lerp(_p2.y - 0.35, targets[i].y, u * u),
            -2.5,
          );
          bombs[i].visible = true;
          bombs[i].position.copy(_tmpPt);
          bombs[i].rotation.z = -0.25 - u * 0.98;
        } else {
          bombs[i].visible = false;
        }
        exps[i].update(targets[i], t, it, i === 1 ? 2.75 : 2.25, 'fire');
      }

      reticle.update(targets[1], t, tLock, 0.06, impactTimes[0] + 0.1, 4.6, 0xf5b041, lockColorB);
      smoke1.update(targets[0], t, impactTimes[0], 2.9, 5.8, -0.75);
      smoke2.update(targets[1], t, impactTimes[1], 3.0, 6.2, -0.6);
      smoke3.update(targets[2], t, impactTimes[2], 2.7, 5.2, -0.65);

      focusPoints.length = 0;
      focusPoints.push(targets[0].clone(), targets[2].clone(), _p0.clone());
    },
  };
}

// ============================================================================
// 4. AIRFIELD_SCRAMBLE_RAID
// ============================================================================

export function buildAirfieldScrambleRaidExpBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 79) / 79) * 0.4;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const hangar = ctx.spawnUnit('airfield_hangar', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  ctx.addObject(hangar.group);

  const missile = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.ordnance,
  });
  ctx.addObject(missile.group);

  const jet = ctx.spawnUnit('fighter_jet', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  ctx.addObject(jet.group);

  const trail = ctx.fx.missileTrail(30);
  const reticle = ctx.fx.lockReticle();
  const expHangar = ctx.fx.celExplosion();
  const expSecondary = ctx.fx.celExplosion();
  const smokeHangar = createCelSmokeColumn(ctx, 5, 0.64, seedPhase);
  const smokeApron = createCelSmokeColumn(ctx, 4, 0.56, seedPhase + 1.5);

  const tLock = 0.14 * D;
  const tLaunch = 0.22 * D;
  const tImpact1 = 0.5 * D;
  const tImpact2 = 0.64 * D;

  const hangarHit = new THREE.Vector3(-2.6, 1.85, -4.6);
  const secondaryHit = new THREE.Vector3(3.4, 0.9, -4.2);
  const startWorld = new THREE.Vector3(12.8, 5.2, -16.5);
  const c1 = new THREE.Vector3(6.8, 3.6, -11.4);
  const c2 = new THREE.Vector3(1.2, 2.3, -7.2);
  const sampledCurve = new Array(31).fill(0).map(() => new THREE.Vector3());
  for (let i = 0; i < sampledCurve.length; i++) {
    evalCubicBezier(startWorld, c1, c2, hangarHit, i / (sampledCurve.length - 1), sampledCurve[i]);
  }
  const missilePos = new THREE.Vector3();

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Hangar Inbound Warning' },
    { t: tLaunch, type: 'launch', label: 'Cruise Missile Inbound' },
    { t: tImpact1, type: 'impact', label: 'Hangar Direct Hit' },
    { t: tImpact1, type: 'explosion', label: 'Primary Blast' },
    { t: tImpact1 + 0.04, type: 'fire_start', label: 'Apron Fire' },
    { t: tImpact2, type: 'explosion', label: 'Secondary Ammo Blast' },
  ];

  // Jet rolls down runway centerline (z = 1.6), lifts off past secondary blasts, banks away
  const evalJet = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    const accel = u * u * 0.6 + u * 0.4;
    const x = -14.2 + accel * 31.0;
    const liftU = Math.max(0, (u - 0.54) / 0.46);
    const y = 0.52 + Math.pow(liftU, 1.65) * 7.2;
    const z = 1.6 - Math.pow(liftU, 1.8) * 3.8;
    return out.set(x, y, z);
  };

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.24,
      azimuthSweep: 0.16,
      elevation: 0.25,
      impactT: tImpact1,
      shakeStrength: 0.66,
      paddingScale: 0.92,
    },
    update: (t, focusPoints) => {
      hangar.group.position.set(-3.2, 0, -4.6);
      hangar.group.rotation.set(0, 0, 0);

      evalJet(t, _p0);
      evalJet(t + 0.04, _p1);
      const u = clamp01(t / D);
      const bank = u > 0.56 ? -0.45 * smooth01((u - 0.56) / 0.35) : 0;
      orientAlongVelocity(jet.group, _p0, _p1, bank);
      jet.animateAt(t, true);

      const prog = (t - tLaunch) / (tImpact1 - tLaunch);
      if (t >= tLaunch && t <= tImpact1) {
        missile.group.visible = true;
        evalCubicBezier(startWorld, c1, c2, hangarHit, prog, missilePos);
        evalCubicBezier(startWorld, c1, c2, hangarHit, Math.min(1, prog + 0.025), _nextPos);
        orientAlongVelocity(missile.group, missilePos, _nextPos);
        missile.animateAt(t, true);
        trail.update(sampledCurve, prog);
      } else {
        missile.group.visible = false;
        trail.update(sampledCurve, t > tImpact1 ? 1.0 : 0.0);
      }

      reticle.update(hangarHit, t, tLock, 0.06, tImpact1 + 0.12, 4.4, 0xf5b041, lockColorB);
      expHangar.update(hangarHit, t, tImpact1, 2.75, 'fire');
      expSecondary.update(secondaryHit, t, tImpact2, 2.35, 'fire');

      smokeHangar.update(hangarHit, t, tImpact1, 3.0, 6.4, -0.9);
      smokeApron.update(secondaryHit, t, tImpact2, 2.8, 5.4, -0.7);

      focusPoints.length = 0;
      focusPoints.push(hangarHit.clone(), secondaryHit.clone(), _p0.clone());
    },
  };
}

// ============================================================================
// 5. SAM_BATTERY_AMBUSH
// ============================================================================

export function buildSamBatteryAmbushBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const beamColor = colorStringToHex(ctx.flagA, 0x7be7ff);
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const sam = ctx.spawnUnit('sam_launcher', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const radar = ctx.spawnUnit('radar_dome', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  sam.group.position.set(-5.8, 0, 1.4);
  radar.group.position.set(-10.2, 0, -2.8);
  ctx.addObject(sam.group);
  ctx.addObject(radar.group);

  const radarBeam = createTrackingBeamCone(beamColor, 24);
  radarBeam.position.set(0, 2.15, 0);
  radar.group.add(radarBeam);

  const targetJet = ctx.spawnUnit('stealth_fighter', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  ctx.addObject(targetJet.group);

  const samA = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: (ctx.scaleOverride?.ordnance ?? 1.0) * 0.65,
  });
  const samB = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: (ctx.scaleOverride?.ordnance ?? 1.0) * 0.65,
  });
  ctx.addObject(samA.group);
  ctx.addObject(samB.group);

  const muzzleA = ctx.fx.muzzleFlash();
  const muzzleB = ctx.fx.muzzleFlash();
  const trailA = ctx.fx.missileTrail(26);
  const trailB = ctx.fx.missileTrail(26);
  const reticle = ctx.fx.lockReticle();
  const flares = ctx.fx.flareVolley(7);
  const expAir1 = ctx.fx.celExplosion();
  const expAir2 = ctx.fx.celExplosion();

  const tLock = 0.14 * D;
  const tLaunch1 = 0.28 * D;
  const tLaunch2 = 0.36 * D;
  const tFlare = 0.48 * D;
  const tImpact1 = 0.66 * D;
  const tImpact2 = 0.71 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Radar Acquisition' },
    { t: tLaunch1, type: 'launch', label: 'SAM Interceptor 1' },
    { t: tLaunch2, type: 'burst', label: 'SAM Twin Salvo' },
    { t: tFlare, type: 'flare', label: 'Countermeasure Flares' },
    { t: tImpact1, type: 'impact', label: 'High-Alt Intercept' },
    { t: tImpact1, type: 'explosion', label: 'SAM Airburst' },
    { t: tImpact2, type: 'explosion', label: 'Secondary Airburst' },
  ];

  const evalJet = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    const evade = smooth01((ts - tFlare) / (D * 0.35));
    return out.set(
      17.5 - u * 23.0,
      9.4 - Math.sin(u * Math.PI * 0.75) * 1.1 + evade * 1.4,
      -5.4 + u * 3.8 - evade * 2.2,
    );
  };

  const samOrigin = new THREE.Vector3(-5.8, 2.55, 1.4);
  const hitPos1 = new THREE.Vector3();
  const hitPos2 = new THREE.Vector3();
  evalJet(tImpact1, hitPos1);
  evalJet(tImpact2, hitPos2);

  const cA1 = new THREE.Vector3(-5.6, 8.2, 0.8);
  const cA2 = new THREE.Vector3(hitPos1.x - 1.5, hitPos1.y + 0.9, hitPos1.z + 0.6);
  const cB1 = new THREE.Vector3(-5.1, 7.6, 1.8);
  const cB2 = new THREE.Vector3(hitPos2.x - 1.2, hitPos2.y + 0.4, hitPos2.z - 0.5);

  const curveA = new Array(27).fill(0).map((_, i) =>
    evalCubicBezier(samOrigin, cA1, cA2, hitPos1, i / 26, new THREE.Vector3()),
  );
  const curveB = new Array(27).fill(0).map((_, i) =>
    evalCubicBezier(samOrigin, cB1, cB2, hitPos2, i / 26, new THREE.Vector3()),
  );

  const jetPos = new THREE.Vector3();
  const mPos = new THREE.Vector3();

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.36,
      azimuthSweep: 0.22,
      elevation: 0.22,
      impactT: tImpact1,
      shakeStrength: 0.48,
      paddingScale: 0.95,
    },
    update: (t, focusPoints) => {
      evalJet(t, jetPos);
      evalJet(t + 0.04, _nextPos);
      const evadeBank = t >= tFlare ? 0.55 * smooth01((t - tFlare) / 0.6) : -0.14;
      const hitShake = t >= tImpact1 ? Math.sin((t - tImpact1) * 16) * 0.32 : 0;
      orientAlongVelocity(targetJet.group, jetPos, _nextPos, evadeBank + hitShake);
      targetJet.animateAt(t, true);

      // Slewing SAM turret & canister toward airborne stealth fighter
      const trackYaw = Math.atan2(-(jetPos.z - sam.group.position.z), jetPos.x - sam.group.position.x);
      if (sam.groundRefs?.turret) {
        sam.groundRefs.turret.rotation.y = trackYaw * smooth01(t / (tLock + 0.3));
      }
      if (sam.groundRefs?.barrel) {
        sam.groundRefs.barrel.rotation.z = 0.25 + smooth01(t / tLaunch1) * 0.88;
      }
      if (sam.groundRefs?.dishNode) {
        sam.groundRefs.dishNode.rotation.y = t * 2.4;
      }
      radar.animateAt(t, true);
      radarBeam.lookAt(t <= tImpact1 ? jetPos : hitPos1);

      const pA = (t - tLaunch1) / (tImpact1 - tLaunch1);
      if (t >= tLaunch1 && t <= tImpact1) {
        samA.group.visible = true;
        evalCubicBezier(samOrigin, cA1, cA2, hitPos1, pA, mPos);
        evalCubicBezier(samOrigin, cA1, cA2, hitPos1, Math.min(1, pA + 0.03), _nextPos);
        orientAlongVelocity(samA.group, mPos, _nextPos);
        samA.animateAt(t, true);
        trailA.update(curveA, pA);
      } else {
        samA.group.visible = false;
        trailA.update(curveA, t > tImpact1 ? 1.0 : 0);
      }

      const pB = (t - tLaunch2) / (tImpact2 - tLaunch2);
      if (t >= tLaunch2 && t <= tImpact2) {
        samB.group.visible = true;
        evalCubicBezier(samOrigin, cB1, cB2, hitPos2, pB, _p2);
        evalCubicBezier(samOrigin, cB1, cB2, hitPos2, Math.min(1, pB + 0.03), _nextPos);
        orientAlongVelocity(samB.group, _p2, _nextPos);
        samB.animateAt(t, true);
        trailB.update(curveB, pB);
      } else {
        samB.group.visible = false;
        trailB.update(curveB, t > tImpact2 ? 1.0 : 0);
      }

      muzzleA.update(samOrigin, t, tLaunch1, 1.35);
      muzzleB.update(samOrigin, t, tLaunch2, 1.25);

      reticle.update(
        t <= tImpact1 ? jetPos : hitPos1,
        t,
        tLock,
        0.06,
        tImpact1 + 0.2,
        3.4,
        0xf5b041,
        lockColorB,
      );

      evalJet(tFlare, _p2);
      evalJet(tFlare + 0.04, _p3);
      _vel.subVectors(_p3, _p2).divideScalar(0.04);
      flares.update(_p2, _vel, t, tFlare);

      expAir1.update(hitPos1, t, tImpact1, 2.35, 'air');
      expAir2.update(hitPos2, t, tImpact2, 1.95, 'air');

      focusPoints.length = 0;
      focusPoints.push(sam.group.position.clone(), jetPos.clone());
      if (t >= tLaunch1 && t <= tImpact1) focusPoints.push(mPos.clone());
    },
  };
}

// ============================================================================
// 6. ROCKET_ARTILLERY_BARRAGE
// ============================================================================

export function buildRocketArtilleryBarrageBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 61) / 61) * 0.4;

  const mlrsA = ctx.spawnUnit('rocket_artillery', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const mlrsB = ctx.spawnUnit('rocket_artillery', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  mlrsA.group.position.set(-7.8, 0, -2.2);
  mlrsB.group.position.set(-6.0, 0, 2.4);
  mlrsA.group.rotation.y = 0.08;
  mlrsB.group.rotation.y = 0.04;
  ctx.addObject(mlrsA.group);
  ctx.addObject(mlrsB.group);

  const count = 6;
  const launchTimes: number[] = [];
  const impactTimes: number[] = [];
  const starts: THREE.Vector3[] = [];
  const targets: THREE.Vector3[] = [];
  const curves: THREE.Vector3[][] = [];
  const rockets: THREE.Mesh[] = [];
  const trails: MissileTrailFx[] = [];
  const muzzles: MuzzleFlashFx[] = [];
  const exps: CelExplosionFx[] = [];

  for (let i = 0; i < count; i++) {
    const isA = i % 2 === 0;
    const tL = 0.22 * D + i * (0.065 * D);
    const tI = tL + 0.34 * D;
    launchTimes.push(tL);
    impactTimes.push(tI);

    const origin = isA
      ? new THREE.Vector3(-7.4, 2.15, -2.2 + ((i / 2) % 2 === 0 ? -0.35 : 0.35))
      : new THREE.Vector3(-5.6, 2.15, 2.4 + ((i - 1) / 2 % 2 === 0 ? -0.35 : 0.35));
    const tgt = new THREE.Vector3(
      11.5 + (i % 3) * 2.8,
      0.25,
      -5.6 + i * 1.9,
    );
    const c1 = new THREE.Vector3(origin.x + 4.5, origin.y + 6.8 + (i % 2) * 0.9, origin.z);
    const c2 = new THREE.Vector3(tgt.x - 4.2, 6.2 + (i % 3) * 0.7, tgt.z);

    starts.push(origin);
    targets.push(tgt);
    curves.push(
      new Array(21).fill(0).map((_, k) => evalCubicBezier(origin, c1, c2, tgt, k / 20, new THREE.Vector3())),
    );

    const mesh = createOutlinedMunitionMesh(0.75, 0.1, 0xe8edf2);
    ctx.addObject(mesh);
    rockets.push(mesh);

    trails.push(ctx.fx.missileTrail(20));
    muzzles.push(ctx.fx.muzzleFlash());
    exps.push(ctx.fx.celExplosion());
  }

  const horizonSmokeA = createCelSmokeColumn(ctx, 4, 0.58, seedPhase);
  const horizonSmokeB = createCelSmokeColumn(ctx, 4, 0.52, seedPhase + 1.4);

  const events: ActionTimelineEvent[] = [
    { t: 0.12 * D, type: 'lock', label: 'Fire Mission Plotted' },
    { t: launchTimes[0], type: 'launch', label: 'MLRS Salvo Start' },
    { t: launchTimes[2], type: 'burst', label: 'Rapid Volley' },
    { t: impactTimes[0], type: 'impact', label: 'Horizon Impact' },
    { t: impactTimes[0], type: 'explosion', label: 'Barrage Detonation' },
    { t: impactTimes[1], type: 'fire_start', label: 'Ridge Line Fires' },
  ];

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.34,
      azimuthSweep: 0.2,
      elevation: 0.26,
      impactT: impactTimes[0],
      shakeStrength: 0.54,
      paddingScale: 0.96,
    },
    update: (t, focusPoints) => {
      const elevU = smooth01(t / (0.2 * D));
      for (const unit of [mlrsA, mlrsB]) {
        if (unit.groundRefs?.barrel) {
          unit.groundRefs.barrel.rotation.z = 0.22 + elevU * 0.52;
        }
        unit.group.updateMatrixWorld(true);
      }

      // Subtle launcher recoil kick synced to each unit's launches
      const kick = (idxList: number[]) => {
        let m = 0;
        for (const i of idxList) {
          const dt = t - launchTimes[i];
          if (dt >= 0) m = Math.max(m, Math.exp(-dt * 9.0) * 0.12);
        }
        return m;
      };
      if (mlrsA.groundRefs?.recoilNode) mlrsA.groundRefs.recoilNode.position.x = -kick([0, 2, 4]);
      if (mlrsB.groundRefs?.recoilNode) mlrsB.groundRefs.recoilNode.position.x = -kick([1, 3, 5]);

      for (let i = 0; i < count; i++) {
        const tL = launchTimes[i];
        const tI = impactTimes[i];
        const p = (t - tL) / (tI - tL);

        if (t >= tL && t <= tI) {
          const c1 = _p0.set(starts[i].x + 4.5, starts[i].y + 6.8 + (i % 2) * 0.9, starts[i].z);
          const c2 = _p1.set(targets[i].x - 4.2, 6.2 + (i % 3) * 0.7, targets[i].z);
          evalCubicBezier(starts[i], c1, c2, targets[i], p, _p2);
          evalCubicBezier(starts[i], c1, c2, targets[i], Math.min(1, p + 0.04), _nextPos);
          rockets[i].visible = true;
          orientAlongVelocity(rockets[i], _p2, _nextPos);
          trails[i].update(curves[i], p);
        } else {
          rockets[i].visible = false;
          trails[i].update(curves[i], t > tI ? 1.0 : 0);
        }

        muzzles[i].update(starts[i], t, tL, 1.45);
        exps[i].update(targets[i], t, tI, 2.15, i % 2 === 0 ? 'fire' : 'dirt');
      }

      horizonSmokeA.update(targets[0], t, impactTimes[0], 3.0, 5.4, -0.7);
      horizonSmokeB.update(targets[3], t, impactTimes[3], 2.8, 5.0, -0.5);

      focusPoints.length = 0;
      focusPoints.push(mlrsA.group.position.clone(), mlrsB.group.position.clone(), targets[2].clone());
    },
  };
}

// ============================================================================
// 7. SPAAG_DRONE_SWARM_DEFENSE
// ============================================================================

export function buildSpaagDroneSwarmDefenseBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const spaag = ctx.spawnUnit('air_defense_spaag', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  spaag.group.position.set(-6.5, 0, 1.0);
  ctx.addObject(spaag.group);

  const drones = [0, 1, 2].map(() => {
    const d = ctx.spawnUnit('fpv_quadcopter', {
      camo: ctx.camoB,
      flagColor: ctx.flagB,
      iffSide: 'B',
      scaleOverride: (ctx.scaleOverride?.unitB ?? 1.0) * 1.15,
    });
    ctx.addObject(d.group);
    return d;
  });

  const muzzle = ctx.fx.muzzleFlash();
  const tracer1 = ctx.fx.tracerBurst(14, 0xfff099);
  const tracer2 = ctx.fx.tracerBurst(14, 0xffd166);
  const reticle = ctx.fx.lockReticle();
  const exp1 = ctx.fx.celExplosion();
  const exp2 = ctx.fx.celExplosion();

  const tLock = 0.12 * D;
  const tBurst1 = 0.24 * D;
  const tSplash1 = 0.48 * D;
  const tBurst2 = 0.52 * D;
  const tSplash2 = 0.72 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Swarm Radar Lock' },
    { t: tBurst1, type: 'launch', label: 'SPAAG Engage' },
    { t: tBurst1 + 0.04, type: 'burst', label: 'Sweeping Tracers' },
    { t: tSplash1, type: 'impact', label: 'Drone 1 Splash' },
    { t: tSplash1, type: 'explosion', label: 'Mid-Air Kill 1' },
    { t: tSplash2, type: 'explosion', label: 'Mid-Air Kill 2' },
  ];

  const evalDrone = (idx: number, ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    if (idx === 0) {
      return out.set(14.5 - u * 18.5, 5.2 - u * 1.6 + Math.sin(u * Math.PI * 2) * 0.4, -2.4 + u * 2.2);
    }
    if (idx === 1) {
      return out.set(16.8 - u * 17.5, 6.2 - u * 1.2 + Math.cos(u * Math.PI * 1.8) * 0.45, 2.8 - u * 1.6);
    }
    // 3rd drone survives and banks aggressively away after the second splash
    const breakOff = smooth01((ts - tSplash1) / (D * 0.45));
    return out.set(
      17.5 - u * 14.5 + breakOff * 6.5,
      6.8 + breakOff * 4.2,
      -5.2 + u * 1.8 - breakOff * 4.6,
    );
  };

  const gunOrigin = new THREE.Vector3();
  const dPos = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const hit1 = new THREE.Vector3();
  const hit2 = new THREE.Vector3();
  evalDrone(0, tSplash1, hit1);
  evalDrone(1, tSplash2, hit2);

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.34,
      azimuthSweep: 0.2,
      elevation: 0.24,
      impactT: tSplash1,
      shakeStrength: 0.42,
      paddingScale: 0.94,
    },
    update: (t, focusPoints) => {
      for (let i = 0; i < 3; i++) {
        evalDrone(i, t, dPos[i]);
        evalDrone(i, t + 0.04, _nextPos);
        const alive = i === 2 || (i === 0 ? t <= tSplash1 : t <= tSplash2);
        drones[i].group.visible = alive;
        if (alive) {
          orientAlongVelocity(drones[i].group, dPos[i], _nextPos, Math.sin(t * 3.5 + i) * 0.24);
          drones[i].animateAt(t, true);
        }
      }

      const activeTarget = t <= tSplash1 ? dPos[0] : t <= tSplash2 ? dPos[1] : dPos[2];
      const aimYaw = Math.atan2(
        -(activeTarget.z - spaag.group.position.z),
        activeTarget.x - spaag.group.position.x,
      );
      const distXZ = Math.hypot(
        activeTarget.x - spaag.group.position.x,
        activeTarget.z - spaag.group.position.z,
      );
      const elev = Math.atan2(activeTarget.y - 1.6, Math.max(0.5, distXZ));

      if (spaag.groundRefs?.turret) spaag.groundRefs.turret.rotation.y = aimYaw;
      if (spaag.groundRefs?.barrel) spaag.groundRefs.barrel.rotation.z = elev;
      if (spaag.groundRefs?.dishNode) spaag.groundRefs.dishNode.rotation.y = t * 3.2;
      if (spaag.groundRefs?.recoilNode) {
        const firing = (t >= tBurst1 && t <= tSplash1) || (t >= tBurst2 && t <= tSplash2);
        spaag.groundRefs.recoilNode.position.x = firing ? -Math.abs(Math.sin(t * 42)) * 0.09 : 0;
      }
      spaag.group.updateMatrixWorld(true);

      if (spaag.weaponAnchorObject) {
        spaag.weaponAnchorObject.getWorldPosition(gunOrigin);
      } else {
        gunOrigin.set(spaag.group.position.x + 1.4, 2.0, spaag.group.position.z);
      }

      const flashTick =
        t >= tBurst1 && t <= tSplash2
          ? tBurst1 + Math.floor((t - tBurst1) / 0.16) * 0.16
          : -1;
      muzzle.update(gunOrigin, t, flashTick, 1.0);

      tracer1.update(
        gunOrigin,
        t <= tSplash1 ? dPos[0] : hit1,
        t,
        tBurst1,
        12,
        tSplash1 - tBurst1,
        0.09,
      );
      tracer2.update(
        gunOrigin,
        t <= tSplash2 ? dPos[1] : hit2,
        t,
        tBurst2,
        12,
        tSplash2 - tBurst2,
        0.09,
      );

      reticle.update(activeTarget, t, tLock, 0.05, tSplash2 + 0.15, 2.5, 0xf5b041, lockColorB);
      exp1.update(hit1, t, tSplash1, 2.1, 'air');
      exp2.update(hit2, t, tSplash2, 2.05, 'air');

      focusPoints.length = 0;
      focusPoints.push(spaag.group.position.clone(), activeTarget.clone());
      if (t <= tSplash1) focusPoints.push(dPos[1].clone());
    },
  };
}

// ============================================================================
// 8. CARRIER_CATAPULT_LAUNCH
// ============================================================================

export function buildCarrierCatapultLaunchBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 59) / 59) * 0.3;

  const carrier = ctx.spawnUnit('aircraft_carrier', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  ctx.addObject(carrier.group);

  const launchJet = ctx.spawnUnit('fighter_jet', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitB ?? 0.66,
  });
  ctx.addObject(launchJet.group);

  // Secondary parked jet on aft deck slot for authentic carrier silhouette
  const parkedJet = ctx.spawnUnit('fighter_jet', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: 0.56,
  });
  parkedJet.group.position.set(-4.35, 1.48, -0.78);
  parkedJet.group.rotation.y = 0.25;
  carrier.group.add(parkedJet.group);

  const steamCol = createCelSmokeColumn(
    ctx,
    6,
    0.48,
    seedPhase,
    [0xeef6ff, 0xd8e8f5, 0xf5faff, 0xc3d8ea],
    0.66,
  );
  const muzzle = ctx.fx.muzzleFlash();

  // Cel-ink catapult steam track ribbon along bow flight deck
  const ribbonGeo = new THREE.PlaneGeometry(7.2, 0.45);
  ribbonGeo.rotateX(-Math.PI / 2);
  const ribbonMat = new THREE.MeshBasicMaterial({
    color: 0xeef7ff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const steamRibbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  steamRibbon.position.set(1.6, 1.24, 0.06);
  steamRibbon.userData.excludeFromBounds = true;
  carrier.group.add(steamRibbon);

  const tLock = 0.14 * D;
  const tLaunch = 0.34 * D;
  const tOffDeck = 0.62 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Catapult Tension Set' },
    { t: tLaunch, type: 'launch', label: 'Catapult Shot' },
    { t: tLaunch + 0.04, type: 'burst', label: 'Full Afterburner' },
    { t: tOffDeck, type: 'fire_start', label: 'Bow Climb Away' },
  ];

  const evalCarrier = (ts: number, out: THREE.Vector3) =>
    out.set(-2.5 + ts * 0.9, Math.sin(ts * 1.15 + seedPhase) * 0.045, 0.8 - ts * 0.1);

  const jetLocal = new THREE.Vector3();
  const jetWorld = new THREE.Vector3();
  const burnerWorld = new THREE.Vector3();
  const steamOrigin = new THREE.Vector3();

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.24,
      azimuthSweep: 0.22,
      elevation: 0.17,
      impactT: tLaunch,
      shakeStrength: 0.24,
      paddingScale: 0.86,
    },
    update: (t, focusPoints) => {
      evalCarrier(t, _p0);
      evalCarrier(t + 0.05, _p1);
      orientAlongVelocity(carrier.group, _p0, _p1, Math.sin(t * 0.95) * 0.015);
      carrier.group.updateMatrixWorld(true);
      parkedJet.animateAt(t, false);

      const carrierScale = carrier.group.scale.x;
      const deckY = 1.21 + 0.44 / carrierScale;

      if (t < tLaunch) {
        jetLocal.set(-1.6, deckY, 0.06);
        jetWorld.copy(jetLocal);
        carrier.group.localToWorld(jetWorld);
        launchJet.group.position.copy(jetWorld);
        launchJet.group.rotation.copy(carrier.group.rotation);
        launchJet.animateAt(t, true);
        ribbonMat.opacity = smooth01(t / tLaunch) * 0.25;
      } else if (t <= tOffDeck) {
        const u = clamp01((t - tLaunch) / (tOffDeck - tLaunch));
        const accel = u * u * 0.8 + u * 0.2;
        const localX = THREE.MathUtils.lerp(-1.6, 7.1, accel);
        const skiLift = u > 0.78 ? Math.pow((u - 0.78) / 0.22, 1.4) * 0.55 : 0;
        jetLocal.set(localX, deckY + skiLift, 0.06);
        jetWorld.copy(jetLocal);
        carrier.group.localToWorld(jetWorld);
        launchJet.group.position.copy(jetWorld);
        launchJet.group.rotation.copy(carrier.group.rotation);
        launchJet.group.rotateZ(skiLift * 0.28);
        launchJet.animateAt(t, true);
        ribbonMat.opacity = 0.65 * (1 - u * 0.35);
      } else {
        const u = clamp01((t - tOffDeck) / (D - tOffDeck));
        evalCarrier(tOffDeck, _p2);
        _p3.set(7.1, deckY + 0.55, 0.06);
        carrier.group.localToWorld(_p3);
        const calcPos = (uu: number, out: THREE.Vector3) =>
          out.set(
            _p3.x + uu * 15.5,
            _p3.y + Math.pow(uu, 1.25) * 7.8,
            _p3.z - uu * 2.6,
          );
        calcPos(u, jetWorld);
        calcPos(Math.min(1, u + 0.03), _nextPos);
        orientAlongVelocity(launchJet.group, jetWorld, _nextPos, -0.22 * u);
        launchJet.animateAt(t, true);
        ribbonMat.opacity = Math.max(0, 0.42 * (1 - u * 1.4));
      }

      burnerWorld.copy(jetWorld);
      burnerWorld.x -= 1.05;
      muzzle.update(burnerWorld, t, tLaunch, 1.2);

      steamOrigin.set(2.2, 1.32, 0.06);
      carrier.group.localToWorld(steamOrigin);
      steamCol.update(steamOrigin, t, tLaunch, 2.1, 3.2, -1.6);

      focusPoints.length = 0;
      focusPoints.push(_p0.clone(), jetWorld.clone());
    },
  };
}

// ============================================================================
// 9. COOLING_TOWER_STRIKE
// ============================================================================

export function buildCoolingTowerStrikeBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 73) / 73) * 0.35;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const plant = ctx.spawnUnit('power_plant_cooling_tower', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  plant.group.position.set(0, 0, -5.8);
  ctx.addObject(plant.group);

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

  const trail1 = ctx.fx.missileTrail(28);
  const trail2 = ctx.fx.missileTrail(28);
  const reticle = ctx.fx.lockReticle();
  const exp1 = ctx.fx.celExplosion();
  const exp2 = ctx.fx.celExplosion();
  const smoke1 = createCelSmokeColumn(ctx, 5, 0.72, seedPhase);
  const smoke2 = createCelSmokeColumn(ctx, 5, 0.68, seedPhase + 1.8);

  const tLock = 0.14 * D;
  const tLaunch1 = 0.2 * D;
  const tLaunch2 = 0.28 * D;
  const tImpact1 = 0.56 * D;
  const tImpact2 = 0.66 * D;

  const tower1 = new THREE.Vector3(-2.15, 3.2, -5.8);
  const tower2 = new THREE.Vector3(2.15, 3.2, -5.8);
  const start1 = new THREE.Vector3(-12.5, 4.4, 13.5);
  const start2 = new THREE.Vector3(11.8, 4.8, 12.8);
  const c1a = new THREE.Vector3(-8.4, 3.0, 5.4);
  const c1b = new THREE.Vector3(-4.8, 2.7, -0.8);
  const c2a = new THREE.Vector3(8.2, 3.4, 5.2);
  const c2b = new THREE.Vector3(4.6, 2.8, -0.6);

  const curve1 = new Array(29).fill(0).map((_, i) =>
    evalCubicBezier(start1, c1a, c1b, tower1, i / 28, new THREE.Vector3()),
  );
  const curve2 = new Array(29).fill(0).map((_, i) =>
    evalCubicBezier(start2, c2a, c2b, tower2, i / 28, new THREE.Vector3()),
  );

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Power Grid Lock' },
    { t: tLaunch1, type: 'launch', label: 'Cruise Salvo 1' },
    { t: tLaunch2, type: 'burst', label: 'Dual Salvo Inbound' },
    { t: tImpact1, type: 'impact', label: 'Tower 1 Hit' },
    { t: tImpact1, type: 'explosion', label: 'Cooling Tower Blast 1' },
    { t: tImpact1 + 0.04, type: 'fire_start', label: 'Industrial Plume' },
    { t: tImpact2, type: 'explosion', label: 'Cooling Tower Blast 2' },
  ];

  const mPos = new THREE.Vector3();

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.22,
      azimuthSweep: 0.16,
      elevation: 0.24,
      impactT: tImpact1,
      shakeStrength: 0.68,
      paddingScale: 0.94,
    },
    update: (t, focusPoints) => {
      plant.animateAt(t, true);

      const p1 = (t - tLaunch1) / (tImpact1 - tLaunch1);
      if (t >= tLaunch1 && t <= tImpact1) {
        m1.group.visible = true;
        evalCubicBezier(start1, c1a, c1b, tower1, p1, mPos);
        evalCubicBezier(start1, c1a, c1b, tower1, Math.min(1, p1 + 0.028), _nextPos);
        orientAlongVelocity(m1.group, mPos, _nextPos);
        m1.animateAt(t, true);
        trail1.update(curve1, p1);
      } else {
        m1.group.visible = false;
        trail1.update(curve1, t > tImpact1 ? 1.0 : 0);
      }

      const p2 = (t - tLaunch2) / (tImpact2 - tLaunch2);
      if (t >= tLaunch2 && t <= tImpact2) {
        m2.group.visible = true;
        evalCubicBezier(start2, c2a, c2b, tower2, p2, _p2);
        evalCubicBezier(start2, c2a, c2b, tower2, Math.min(1, p2 + 0.028), _nextPos);
        orientAlongVelocity(m2.group, _p2, _nextPos);
        m2.animateAt(t, true);
        trail2.update(curve2, p2);
      } else {
        m2.group.visible = false;
        trail2.update(curve2, t > tImpact2 ? 1.0 : 0);
      }

      reticle.update(tower1, t, tLock, 0.06, tImpact1 + 0.12, 4.4, 0xf5b041, lockColorB);
      exp1.update(tower1, t, tImpact1, 2.9, 'fire');
      exp2.update(tower2, t, tImpact2, 2.8, 'fire');
      smoke1.update(tower1, t, tImpact1, 3.1, 7.6, -1.0);
      smoke2.update(tower2, t, tImpact2, 2.9, 7.0, -0.8);

      focusPoints.length = 0;
      focusPoints.push(tower1.clone(), tower2.clone());
      if (t >= tLaunch1 && t <= tImpact1) focusPoints.push(mPos.clone());
    },
  };
}

// ============================================================================
// 10. ORBITAL_REENTRY_INTERCEPT
// ============================================================================

export function buildOrbitalReentryInterceptBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 89) / 89) * 0.5;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const station = ctx.spawnUnit('space_station_module', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA ?? 0.9,
  });
  const rocket = ctx.spawnUnit('orbital_rocket', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB ?? 0.85,
  });
  const asat = ctx.spawnUnit('asat_interceptor', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.ordnance ?? 0.84,
  });

  ctx.addObject(station.group);
  ctx.addObject(rocket.group);
  ctx.addObject(asat.group);

  const reticle = ctx.fx.lockReticle();
  const explosion = ctx.fx.celExplosion();

  // Deterministic radial cel-ink orbital debris ring (18 outlined shards)
  const debrisGroup = new THREE.Group();
  debrisGroup.userData.excludeFromBounds = true;
  debrisGroup.visible = false;
  const shardGeo = new THREE.OctahedronGeometry(0.24, 0);
  const shardEdges = new THREE.EdgesGeometry(shardGeo, 12);
  const shardMatA = new THREE.MeshBasicMaterial({ color: 0xe6edf4, transparent: true, opacity: 0 });
  const shardMatB = new THREE.MeshBasicMaterial({ color: 0xf5b041, transparent: true, opacity: 0 });
  const shardLineMat = new THREE.LineBasicMaterial({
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

  for (let i = 0; i < 18; i++) {
    const theta = (i / 18) * Math.PI * 2 + seedPhase;
    const tilt = Math.sin(i * 2.3 + seedPhase) * 0.28;
    const mat = i % 3 === 0 ? shardMatB : shardMatA;
    const mesh = new THREE.Mesh(shardGeo, mat);
    mesh.scale.set(0.7 + (i % 3) * 0.45, 0.55 + ((i + 1) % 3) * 0.3, 0.7);
    mesh.userData.excludeFromBounds = true;
    const edges = new THREE.LineSegments(shardEdges, shardLineMat);
    edges.userData.excludeFromBounds = true;
    mesh.add(edges);
    debrisGroup.add(mesh);

    shards.push({
      mesh,
      dir: new THREE.Vector3(Math.cos(theta), tilt, Math.sin(theta)).normalize(),
      speed: 2.6 + (i % 4) * 0.85,
      spin: new THREE.Vector3(1.4 + (i % 3) * 0.6, 1.8 + (i % 2) * 0.9, 1.1 + (i % 4) * 0.35),
    });
  }
  ctx.addObject(debrisGroup);

  const tLock = 0.16 * D;
  const tBurn = 0.34 * D;
  const tImpact = 0.68 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Orbital Reentry Track' },
    { t: tBurn, type: 'launch', label: 'ASAT Terminal Burn' },
    { t: 0.5 * D, type: 'burst', label: 'DACS Course Pulse' },
    { t: tImpact, type: 'impact', label: 'Kinetic Impact' },
    { t: tImpact, type: 'explosion', label: 'Radial Debris Ring' },
  ];

  const evalRocket = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    return out.set(
      -5.5 + u * 16.5,
      6.4 - u * 4.2 + Math.sin(u * Math.PI * 0.6 + seedPhase) * 0.35,
      -2.2 + u * 1.4,
    );
  };

  const evalAsat = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / tImpact);
    evalRocket(tImpact, _p3);
    const p0 = _p0.set(-13.8, -0.4, 5.8);
    const c1 = _p1.set(-6.5, 1.6, 3.8);
    const c2 = _p2.set(_p3.x - 4.2, _p3.y - 0.8, _p3.z + 1.2);
    return evalCubicBezier(p0, c1, c2, _p3, smooth01(u), out);
  };

  const rocketPos = new THREE.Vector3();
  const asatPos = new THREE.Vector3();
  const hitPos = new THREE.Vector3();
  evalRocket(tImpact, hitPos);

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.4,
      azimuthSweep: 0.28,
      elevation: 0.22,
      impactT: tImpact,
      shakeStrength: 0.45,
      paddingScale: 0.98,
    },
    update: (t, focusPoints) => {
      // Space station drifts serenely in high orbit above the intercept plane
      station.group.position.set(-7.5 + (t / D) * 3.2, 5.8, -6.5);
      station.group.rotation.set(0.08, -0.25 + t * 0.04, 0.06);
      station.animateAt(t, true);

      evalRocket(t, rocketPos);
      evalRocket(t + 0.04, _nextPos);

      if (t < tImpact) {
        rocket.group.visible = true;
        orientAlongVelocity(rocket.group, rocketPos, _nextPos, 0.08 * Math.sin(t * 0.9));
        rocket.animateAt(t, true);

        asat.group.visible = true;
        evalAsat(t, asatPos);
        evalAsat(Math.min(tImpact, t + 0.03), _nextPos);
        orientAlongVelocity(asat.group, asatPos, _nextPos, 0);
        asat.animateAt(t, true);
      } else {
        rocket.group.visible = false;
        asat.group.visible = false;
      }

      const age = t - tImpact;
      if (age >= 0) {
        debrisGroup.visible = true;
        debrisGroup.position.copy(hitPos);
        debrisGroup.rotation.set(0.32, -0.2, 0.22);
        const fade = Math.max(0, 1 - smooth01((age - 0.55) / Math.max(0.5, D - tImpact)));
        shardMatA.opacity = 0.95 * fade;
        shardMatB.opacity = 0.95 * fade;
        shardLineMat.opacity = 0.85 * fade;

        for (let i = 0; i < shards.length; i++) {
          const s = shards[i];
          const dist = Math.pow(age, 0.78) * s.speed;
          s.mesh.position.copy(s.dir).multiplyScalar(dist);
          s.mesh.rotation.set(age * s.spin.x, age * s.spin.y, age * s.spin.z);
        }
      } else {
        debrisGroup.visible = false;
      }

      reticle.update(
        t < tImpact ? rocketPos : hitPos,
        t,
        tLock,
        0.08,
        tImpact,
        2.8,
        0xf5b041,
        lockColorB,
      );
      explosion.update(hitPos, t, tImpact, 2.55, 'air');

      focusPoints.length = 0;
      focusPoints.push(station.group.position.clone(), t < tImpact ? rocketPos.clone() : hitPos.clone());
      if (t < tImpact) focusPoints.push(asatPos.clone());
    },
  };
}
