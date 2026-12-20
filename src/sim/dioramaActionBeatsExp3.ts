import * as THREE from 'three';
import { DIORAMA_INK_HEX } from './dioramaSeaAssets';
import type {
  ActionBeatBuildContext,
  ActionBeatRuntime,
  ActionTimelineEvent,
} from './dioramaActionBeats';
import {
  clamp01,
  createDebrisBurst,
  createGroundScar,
  evalBallisticPoint,
  evalDampedHarmonicShake,
  evalHitStopEffectiveTime,
  evalSoldierTacticalState,
  smooth01,
} from './dioramaPhysicsSim';
import {
  createFootstepDustPool,
  createParachuteCanopy,
  createSandbagWall,
  createSilhouetteSoldier,
  createTrenchBerm,
  getSoldierMuzzleAnchor,
  updateParachuteDescent,
  updateSoldierPose,
} from './dioramaSquadAssets';

// Zero-GC scratch vectors
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _muzzle = new THREE.Vector3();

function colorHex(col: string, fallback: number): number {
  try {
    return new THREE.Color(col).getHex();
  } catch {
    return fallback;
  }
}

function createSmokeColumn(
  ctx: ActionBeatBuildContext,
  puffCount = 5,
  baseRadius = 0.45,
  tintHex = 0x262f3a,
  maxOpacity = 0.85,
): {
  group: THREE.Group;
  update: (originX: number, originY: number, originZ: number, t: number, tStart: number, maxRise?: number) => void;
} {
  const group = new THREE.Group();
  group.visible = false;
  group.userData.excludeFromBounds = true;

  const geo = new THREE.IcosahedronGeometry(baseRadius, 0);
  const edgeGeo = new THREE.EdgesGeometry(geo, 18);
  const puffs: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; lineMat: THREE.LineBasicMaterial }> = [];

  for (let i = 0; i < puffCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: tintHex,
      transparent: true,
      opacity: 0,
    });
    const lineMat = new THREE.LineBasicMaterial({
      color: DIORAMA_INK_HEX,
      transparent: true,
      opacity: 0,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.add(new THREE.LineSegments(edgeGeo, lineMat));
    group.add(mesh);
    puffs.push({ mesh, mat, lineMat });
  }
  ctx.addObject(group);

  return {
    group,
    update: (ox, oy, oz, t, tStart, maxRise = 4.2) => {
      const age = t - tStart;
      if (age < 0) {
        group.visible = false;
        return;
      }
      group.visible = true;
      group.position.set(ox, oy, oz);
      const ramp = smooth01(age / 0.25);
      for (let i = 0; i < puffs.length; i++) {
        const phase = (age / 2.6 + i / puffs.length) % 1;
        const p = puffs[i];
        p.mesh.position.set(
          Math.sin(phase * 6.28 + i * 1.4) * 0.35 - phase * 0.7,
          phase * maxRise,
          Math.cos(phase * 6.28 + i * 1.1) * 0.28,
        );
        p.mesh.scale.setScalar(0.75 + phase * 1.45);
        p.mesh.rotation.set(phase * 1.2 + i, phase * 0.9, i * 0.4);
        const alpha = smooth01(phase / 0.14) * (1 - smooth01((phase - 0.55) / 0.45)) * ramp;
        p.mat.opacity = maxOpacity * alpha;
        p.lineMat.opacity = Math.min(0.72, maxOpacity * 0.85) * alpha;
      }
    },
  };
}

function createDirtRoadRibbon(length = 30, width = 3.6, colorHexVal = 0x6f5b43): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(length, width);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshToonMaterial({
    color: colorHexVal,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const road = new THREE.Mesh(geo, mat);
  road.position.y = 0.014;
  group.add(road);

  const edgeLineGeo = new THREE.BoxGeometry(length, 0.03, 0.12);
  const edgeMat = new THREE.MeshBasicMaterial({
    color: 0x4b3d2c,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const left = new THREE.Mesh(edgeLineGeo, edgeMat);
  left.position.set(0, 0.02, -width * 0.5);
  group.add(left);
  const right = new THREE.Mesh(edgeLineGeo, edgeMat);
  right.position.set(0, 0.02, width * 0.5);
  group.add(right);
  return group;
}

// ============================================================================
// 1. TRENCH_INFANTRY_ASSAULT
// ============================================================================

export function buildTrenchInfantryAssaultBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = Math.max(4.0, ctx.duration);
  const tMortarLaunch = D * 0.24;
  const tMortarImpact = D * 0.52;
  const tAssaultBurst = D * 0.64;
  const tEnemySuppressStart = D * 0.16;
  const tEnemySuppressEnd = D * 0.38;

  const colA = colorHex(ctx.flagA, 0x38bdf8);
  const colB = colorHex(ctx.flagB, 0xf97316);

  const ifv = ctx.spawnUnit('ifv_tracked', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA ?? 0.95,
  });
  const bunker = ctx.spawnUnit('bunker', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB ?? 0.95,
  });
  bunker.group.position.set(8.2, 0, -0.4);
  bunker.group.rotation.y = Math.PI;

  const sandbags = createSandbagWall(4.8, 0.92, 0x8f8064);
  sandbags.position.set(5.6, 0, 0.1);
  ctx.addObject(sandbags);

  const berm = createTrenchBerm(4.2, 0.85, 0x4f4334);
  berm.position.set(-2.1, 0, 2.5);
  berm.rotation.y = Math.PI * 0.15;
  ctx.addObject(berm);

  // Staggered wedge friendly squad (6 silhouettes) — zero overlap spacing
  const wedgeOffsets: Array<[number, number]> = [
    [-6.0, -2.0],
    [-6.2, 2.1],
    [-7.6, -3.2],
    [-7.8, 0.4],
    [-7.9, 3.3],
    [-9.2, -1.3],
  ];
  const squadA = wedgeOffsets.map(() => {
    const s = createSilhouetteSoldier(colA, 0.96);
    ctx.addObject(s);
    return s;
  });

  // 3 defenders behind sandbag wall facing -X toward advancing squad
  const defenderPos: Array<[number, number]> = [
    [6.35, -1.3],
    [6.45, 0.15],
    [6.35, 1.55],
  ];
  const squadB = defenderPos.map(([x, z]) => {
    const s = createSilhouetteSoldier(colB, 0.95);
    s.position.set(x, 0, z);
    s.rotation.y = Math.PI;
    ctx.addObject(s);
    return s;
  });

  // Mortar round mesh
  const mortarGeo = new THREE.CapsuleGeometry(0.11, 0.32, 3, 6);
  mortarGeo.rotateZ(Math.PI / 2);
  const mortar = new THREE.Mesh(
    mortarGeo,
    new THREE.MeshBasicMaterial({ color: 0xf5b041 }),
  );
  mortar.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(mortarGeo, 20),
      new THREE.LineBasicMaterial({ color: DIORAMA_INK_HEX }),
    ),
  );
  ctx.addObject(mortar);

  const dust = createFootstepDustPool(6, 0x827361);
  ctx.addObject(dust.group);
  const debris = createDebrisBurst(16, 101, [0x4c4033, 0x26221e, 0x70614f, 0x16191e], 0.2);
  ctx.addObject(debris.group);
  const crater = createGroundScar(1.8, 'crater');
  ctx.addObject(crater.group);
  const smoke = createSmokeColumn(ctx, 4, 0.5, 0x1e252d, 0.85);

  const expMortar = ctx.fx.celExplosion();
  const muzzleA = ctx.fx.muzzleFlash();
  const muzzleB = ctx.fx.muzzleFlash();
  const tracerA = ctx.fx.tracerBurst(14, 0x8ce8ff);
  const tracerB = ctx.fx.tracerBurst(14, 0xffb36b);

  const mortarTargetX = 0.35;
  const mortarTargetZ = 1.65;

  const events: ActionTimelineEvent[] = [
    { t: 0.05, type: 'lock', label: 'IFV & infantry wedge advancing on trench line' },
    { t: tEnemySuppressStart, type: 'burst', label: 'Bunker MG suppression burst' },
    { t: tMortarLaunch, type: 'launch', label: 'Incoming trench mortar launch' },
    { t: tMortarImpact, type: 'impact', label: 'Mortar impact near assault wedge' },
    { t: tMortarImpact + 0.02, type: 'explosion', label: 'Mud crater & debris blast' },
    { t: tAssaultBurst, type: 'burst', label: 'Squad counter-fire assault volley' },
  ];

  const dustOrigins = wedgeOffsets.map(() => new THREE.Vector3());
  const dustPulses = wedgeOffsets.map(() => 0);

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.42,
      azimuthSweep: 0.28,
      elevation: 0.44,
      impactT: tMortarImpact,
      shakeStrength: 0.34,
      paddingScale: 1.0,
    },
    update: (tRaw, focusPoints) => {
      const t = evalHitStopEffectiveTime(tRaw, tMortarImpact, 0.09, 0.25);
      const shake = evalDampedHarmonicShake(tRaw, tMortarImpact, 0.22, 8, 42);

      const advanceU = smooth01(t / (D * 0.82));
      const ifvX = -5.8 + advanceU * 6.8;
      ifv.group.position.set(ifvX, 0, -0.35);
      ifv.animateAt(t, true);
      bunker.animateAt(t, true);

      // Mortar closed-form ballistic flight
      if (t >= tMortarLaunch && t < tMortarImpact) {
        const dt = t - tMortarLaunch;
        const flight = Math.max(0.1, tMortarImpact - tMortarLaunch);
        const vx = (mortarTargetX - 7.8) / flight;
        const vz = (mortarTargetZ - -0.3) / flight;
        const g = 16.5;
        const vy = (0 - 1.2 + 0.5 * g * flight * flight) / flight;
        evalBallisticPoint(7.8, 1.2, -0.3, vx, vy, vz, dt, _vA, { gravity: g, restitution: 0.32 });
        mortar.visible = true;
        mortar.position.copy(_vA);
        mortar.rotation.set(0, 0, Math.atan2(vy - g * dt, Math.abs(vx)));
      } else {
        mortar.visible = false;
      }

      // Friendly squad state machine + blast knockback
      for (let i = 0; i < squadA.length; i++) {
        const [ox, oz] = wedgeOffsets[i];
        const baseX = ox + advanceU * 6.2;
        const baseZ = oz;
        const state = evalSoldierTacticalState(t, i, baseX, baseZ, {
          enemyBurstWindows: [{ startT: tEnemySuppressStart, endT: tEnemySuppressEnd }],
          friendlyBurstWindows: [{ startT: tAssaultBurst, endT: D }],
          blasts: [{ t: tMortarImpact, x: mortarTargetX, z: mortarTargetZ, strength: 0.9, radius: 4.5 }],
          marchStartT: 0,
          marchEndT: tAssaultBurst,
        });
        const sx = baseX + state.knockX;
        const sz = baseZ + state.knockZ;
        squadA[i].position.set(sx, 0, sz);
        updateSoldierPose(squadA[i], state.pose, state.phase, {
          leanZ: state.leanZ,
          recoil: state.recoil,
        });
        dustOrigins[i].set(sx, 0, sz);
        dustPulses[i] = state.footstepPulse;
      }

      for (let i = 0; i < squadB.length; i++) {
        const [bx, bz] = defenderPos[i];
        const state = evalSoldierTacticalState(t, i + 10, bx, bz, {
          enemyBurstWindows: [{ startT: tAssaultBurst, endT: D }],
          friendlyBurstWindows: [{ startT: tEnemySuppressStart, endT: tEnemySuppressEnd }],
          blasts: [],
          marchStartT: 99,
          marchEndT: 99,
        });
        updateSoldierPose(squadB[i], state.pose, state.phase, {
          leanZ: state.leanZ,
          recoil: state.recoil,
        });
      }

      dust.update(dustOrigins, dustPulses, t);
      debris.update(mortarTargetX, 0.15, mortarTargetZ, t, tMortarImpact);
      crater.update(mortarTargetX, mortarTargetZ, t, tMortarImpact, 1.0);
      smoke.update(mortarTargetX, 0.1, mortarTargetZ, t, tMortarImpact + 0.05, 3.8);

      _vB.set(mortarTargetX, 0.35, mortarTargetZ);
      expMortar.update(_vB, t, tMortarImpact, 1.85, 'dirt');

      getSoldierMuzzleAnchor(squadB[1], _muzzle);
      muzzleB.update(_muzzle, t, tEnemySuppressStart + 0.06, 0.72);
      tracerB.update(_muzzle, _vB.set(ifvX - 0.8, 0.9, 0.8), t, tEnemySuppressStart, 10, 0.9, 0.25);

      getSoldierMuzzleAnchor(squadA[0], _muzzle);
      muzzleA.update(_muzzle, t, tAssaultBurst + 0.04, 0.78);
      tracerA.update(_muzzle, _vB.set(6.2, 0.95, 0.0), t, tAssaultBurst, 12, 1.0, 0.22);

      focusPoints.length = 0;
      focusPoints.push(
        new THREE.Vector3(ifvX + shake.x, 1.0 + shake.y, shake.z),
        new THREE.Vector3(6.2, 1.0, 0),
        new THREE.Vector3(-4.0, 0.6, 2.2),
      );
    },
  };
}

// ============================================================================
// 2. MARCHING_COLUMN_AMBUSH
// ============================================================================

export function buildMarchingColumnAmbushBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = Math.max(4.0, ctx.duration);
  const tBlast = D * 0.38;
  const tCounterFire = D * 0.56;

  const colA = colorHex(ctx.flagA, 0x38bdf8);
  const colB = colorHex(ctx.flagB, 0xf97316);

  const road = createDirtRoadRibbon(28, 3.8, 0x9c825e);
  ctx.addObject(road);

  const berm = createTrenchBerm(6.0, 0.95, 0x866e4e);
  berm.position.set(1.2, 0, -2.9);
  ctx.addObject(berm);

  // Double-file disciplined column (8 silhouettes, 2 rows x 4 columns)
  const colOffsets: Array<[number, number]> = [];
  for (let c = 0; c < 4; c++) {
    colOffsets.push([-4.8 - c * 1.45, -0.78]);
    colOffsets.push([-4.8 - c * 1.45, 0.78]);
  }
  const column = colOffsets.map(() => {
    const s = createSilhouetteSoldier(colA, 0.96);
    ctx.addObject(s);
    return s;
  });

  // 2 ambushers behind berm firing down
  const ambushPos: Array<[number, number]> = [
    [0.5, -3.5],
    [2.1, -3.5],
  ];
  const ambushers = ambushPos.map(([x, z]) => {
    const s = createSilhouetteSoldier(colB, 0.94);
    s.position.set(x, 0, z);
    s.rotation.y = Math.PI * 0.5;
    ctx.addObject(s);
    return s;
  });

  const dust = createFootstepDustPool(8, 0xc3a882);
  ctx.addObject(dust.group);
  const debris = createDebrisBurst(18, 202, [0x7a6244, 0x453526, 0xa88d67, 0x1e2024], 0.22);
  ctx.addObject(debris.group);
  const scar = createGroundScar(2.0, 'crater');
  ctx.addObject(scar.group);
  const smoke = createSmokeColumn(ctx, 5, 0.55, 0x20242a, 0.88);
  const expBlast = ctx.fx.celExplosion();
  const muzzleA = ctx.fx.muzzleFlash();
  const muzzleB = ctx.fx.muzzleFlash();
  const tracerA = ctx.fx.tracerBurst(14, 0x8ce8ff);
  const tracerB = ctx.fx.tracerBurst(12, 0xffaa55);

  const blastX = 0.8;
  const blastZ = 1.65;

  const events: ActionTimelineEvent[] = [
    { t: 0.06, type: 'lock', label: 'Double-file column marching on desert road' },
    { t: tBlast, type: 'explosion', label: 'Roadside IED flank ambush blast' },
    { t: tBlast + 0.04, type: 'impact', label: 'Shockwave scatters squad into cover' },
    { t: tBlast + 0.14, type: 'burst', label: 'Flank ambush rifle burst' },
    { t: tCounterFire, type: 'burst', label: 'Column counter-fire return volley' },
  ];

  const dustOrigins = colOffsets.map(() => new THREE.Vector3());
  const dustPulses = colOffsets.map(() => 0);

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.48,
      azimuthSweep: 0.34,
      elevation: 0.42,
      impactT: tBlast,
      shakeStrength: 0.36,
      paddingScale: 1.0,
    },
    update: (tRaw, focusPoints) => {
      const t = evalHitStopEffectiveTime(tRaw, tBlast, 0.09, 0.25);
      const shake = evalDampedHarmonicShake(tRaw, tBlast, 0.25, 8, 42);
      const marchU = smooth01(Math.min(t, tBlast + 0.05) / (tBlast + 0.05));

      for (let i = 0; i < column.length; i++) {
        const [ox, oz] = colOffsets[i];
        const baseX = ox + marchU * 5.2;
        const baseZ = oz;
        const state = evalSoldierTacticalState(t, i, baseX, baseZ, {
          enemyBurstWindows: [{ startT: tBlast + 0.1, endT: tCounterFire - 0.05 }],
          friendlyBurstWindows: [{ startT: tCounterFire, endT: D }],
          blasts: [{ t: tBlast, x: blastX, z: blastZ, strength: 1.35, radius: 5.2 }],
          marchStartT: 0,
          marchEndT: tBlast,
          strideRate: 8.6,
        });
        const sx = baseX + state.knockX;
        const sz = baseZ + state.knockZ;
        column[i].position.set(sx, 0, sz);
        // After blast, pivot toward ambushers on -Z flank
        const turnU = smooth01((t - (tBlast + 0.25)) / 0.45);
        column[i].rotation.y = turnU * Math.PI * 0.38;
        updateSoldierPose(column[i], state.pose, state.phase, {
          leanZ: state.leanZ,
          recoil: state.recoil,
        });
        dustOrigins[i].set(sx, 0, sz);
        dustPulses[i] = state.footstepPulse;
      }

      for (let i = 0; i < ambushers.length; i++) {
        const [ax, az] = ambushPos[i];
        const st = evalSoldierTacticalState(t, i + 20, ax, az, {
          enemyBurstWindows: [{ startT: tCounterFire, endT: D }],
          friendlyBurstWindows: [{ startT: tBlast + 0.12, endT: tCounterFire }],
          blasts: [],
          marchStartT: 99,
          marchEndT: 99,
        });
        updateSoldierPose(ambushers[i], st.pose, st.phase, {
          leanZ: st.leanZ,
          recoil: st.recoil,
        });
      }

      dust.update(dustOrigins, dustPulses, t);
      debris.update(blastX, 0.2, blastZ, t, tBlast);
      scar.update(blastX, blastZ, t, tBlast, 1.0);
      smoke.update(blastX, 0.1, blastZ, t, tBlast + 0.04, 4.6);

      _vA.set(blastX, 0.45, blastZ);
      expBlast.update(_vA, t, tBlast, 2.05, 'dirt');

      getSoldierMuzzleAnchor(ambushers[0], _muzzle);
      muzzleB.update(_muzzle, t, tBlast + 0.14, 0.72);
      tracerB.update(_muzzle, _vB.set(0.2, 0.85, 0.6), t, tBlast + 0.14, 10, 0.85, 0.18);

      getSoldierMuzzleAnchor(column[0], _muzzle);
      muzzleA.update(_muzzle, t, tCounterFire + 0.04, 0.78);
      tracerA.update(_muzzle, _vB.set(1.2, 0.85, -3.2), t, tCounterFire, 12, 0.95, 0.2);

      focusPoints.length = 0;
      focusPoints.push(
        new THREE.Vector3(blastX + shake.x, 1.0 + shake.y, 0 + shake.z),
        new THREE.Vector3(-4.2, 0.8, 0.4),
        new THREE.Vector3(2.2, 0.8, -3.2),
      );
    },
  };
}

// ============================================================================
// 3. PARATROOP_NIGHT_DROP
// ============================================================================

export function buildParatroopNightDropBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = Math.max(4.5, ctx.duration);
  const tFirstDrop = D * 0.18;
  const tFlare = D * 0.42;
  const tFirstLand = D * 0.62;
  const tPerimeterBurst = D * 0.8;

  const colA = colorHex(ctx.flagA, 0x38bdf8);

  const cargoPlane = ctx.spawnUnit('cargo_plane', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA ?? 0.92,
  });

  // 7 swaying parachute silhouettes dropping in staggered stick
  const troopSpecs = [
    { dropT: tFirstDrop + 0.0, landT: tFirstLand + 0.0, landX: -3.2, landZ: -1.8, fanX: -4.2, fanZ: -3.1 },
    { dropT: tFirstDrop + 0.14, landT: tFirstLand + 0.12, landX: -1.5, landZ: 1.5, fanX: -1.8, fanZ: 3.0 },
    { dropT: tFirstDrop + 0.28, landT: tFirstLand + 0.24, landX: 0.2, landZ: -1.2, fanX: 0.9, fanZ: -2.6 },
    { dropT: tFirstDrop + 0.42, landT: tFirstLand + 0.36, landX: 1.7, landZ: 1.8, fanX: 2.8, fanZ: 2.9 },
    { dropT: tFirstDrop + 0.56, landT: tFirstLand + 0.48, landX: 3.2, landZ: -0.9, fanX: 4.9, fanZ: -1.9 },
    { dropT: tFirstDrop + 0.7, landT: tFirstLand + 0.58, landX: 4.5, landZ: 1.4, fanX: 6.2, fanZ: 1.8 },
    { dropT: tFirstDrop + 0.84, landT: tFirstLand + 0.68, landX: 0.8, landZ: 0.1, fanX: 2.4, fanZ: 0.0 },
  ];

  const chutes = troopSpecs.map((_, i) => {
    const h = createParachuteCanopy(colA, i % 2 === 0 ? 0xd4dfd8 : 0xb8c8c0, 0.95);
    ctx.addObject(h.root);
    return h;
  });

  const flares = ctx.fx.flareVolley(6);
  const muzzle = ctx.fx.muzzleFlash();
  const tracers = ctx.fx.tracerBurst(10, 0x93e6ff);

  const dropPosVecs = troopSpecs.map(() => new THREE.Vector3());
  const landPosVecs = troopSpecs.map((s) => new THREE.Vector3(s.landX, 0, s.landZ));
  const fanPosVecs = troopSpecs.map((s) => new THREE.Vector3(s.fanX, 0, s.fanZ));

  const events: ActionTimelineEvent[] = [
    { t: 0.05, type: 'lock', label: 'Night cargo drop approach on runway' },
    { t: tFirstDrop, type: 'launch', label: 'Paratroop stick exits cargo ramp' },
    { t: tFlare, type: 'flare', label: 'Illumination flare volley deployed' },
    { t: tFirstLand, type: 'impact', label: 'Drop zone touchdown & landing roll' },
    { t: tPerimeterBurst, type: 'burst', label: 'Drop zone perimeter security burst' },
  ];

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.35,
      azimuthSweep: 0.32,
      elevation: 0.38,
      impactT: tFirstLand,
      shakeStrength: 0.14,
      paddingScale: 1.02,
    },
    update: (t, focusPoints) => {
      const flyU = clamp01(t / D);
      const planeX = -11.5 + flyU * 23.0;
      const planeY = 8.4 + Math.sin(t * 0.9) * 0.18;
      cargoPlane.group.position.set(planeX, planeY, -0.4);
      cargoPlane.group.rotation.set(0.03 * Math.sin(t * 1.4), 0, 0);
      cargoPlane.animateAt(t, true);

      // Illumination flares trailing beneath plane
      _vA.set(planeX - 2.0, planeY - 0.8, -0.4);
      _vB.set(4.0, -0.6, 0.0);
      flares.update(_vA, _vB, t, tFlare);

      for (let i = 0; i < chutes.length; i++) {
        const sp = troopSpecs[i];
        const dropPlaneX = -11.5 + clamp01(sp.dropT / D) * 23.0 - 1.6;
        dropPosVecs[i].set(dropPlaneX, planeY - 0.9, -0.4);
        updateParachuteDescent(
          chutes[i],
          t,
          sp.dropT,
          sp.landT,
          dropPosVecs[i],
          landPosVecs[i],
          fanPosVecs[i],
          i,
        );
      }

      getSoldierMuzzleAnchor(chutes[4].soldier, _muzzle);
      muzzle.update(_muzzle, t, tPerimeterBurst + 0.05, 0.72);
      tracers.update(_muzzle, _vB.set(11.5, 0.9, -1.6), t, tPerimeterBurst, 10, 0.85, 0.15);

      focusPoints.length = 0;
      focusPoints.push(
        new THREE.Vector3(planeX * 0.35, 5.2, 0),
        new THREE.Vector3(0.5, 0.9, 0.2),
        new THREE.Vector3(4.5, 0.8, 1.5),
      );
    },
  };
}

// ============================================================================
// 4. URBAN_SQUAD_PUSH
// ============================================================================

export function buildUrbanSquadPushBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = Math.max(4.2, ctx.duration);
  const tPeekBurst = D * 0.18;
  const tSmokeThrow = D * 0.32;
  const tSmokePop = D * 0.5;
  const tBreachBlast = D * 0.68;
  const tPushBurst = D * 0.8;

  const colA = colorHex(ctx.flagA, 0x38bdf8);
  const colB = colorHex(ctx.flagB, 0xf97316);

  const tank = ctx.spawnUnit('tank', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA ?? 0.95,
  });
  const road = createDirtRoadRibbon(26, 5.4, 0x3b4149);
  ctx.addObject(road);

  const coverA = createSandbagWall(2.8, 0.86, 0x7b7870);
  coverA.position.set(-1.8, 0, 2.3);
  ctx.addObject(coverA);

  const coverB = createSandbagWall(3.2, 0.92, 0x706c64);
  coverB.position.set(5.4, 0, -0.3);
  ctx.addObject(coverB);

  // Stacked 2-team bounding squad (Team Alpha left flank, Team Bravo behind tank)
  const teamOffsets: Array<{ x0: number; z0: number; x1: number; z1: number; team: 0 | 1 }> = [
    { x0: -5.4, z0: 2.3, x1: -2.4, z1: 2.4, team: 0 },
    { x0: -6.7, z0: 2.5, x1: -2.8, z1: 1.4, team: 0 },
    { x0: -7.9, z0: 2.2, x1: -3.9, z1: 2.2, team: 0 },
    { x0: -6.2, z0: -1.8, x1: -1.4, z1: -2.1, team: 1 },
    { x0: -7.4, z0: -2.0, x1: -2.7, z1: -1.8, team: 1 },
    { x0: -8.6, z0: -1.7, x1: -3.9, z1: -1.9, team: 1 },
  ];
  const squadA = teamOffsets.map(() => {
    const s = createSilhouetteSoldier(colA, 0.96);
    ctx.addObject(s);
    return s;
  });

  const defenders: Array<[number, number]> = [
    [6.3, -1.1],
    [6.4, 0.6],
  ];
  const squadB = defenders.map(([x, z]) => {
    const s = createSilhouetteSoldier(colB, 0.95);
    s.position.set(x, 0, z);
    s.rotation.y = Math.PI;
    ctx.addObject(s);
    return s;
  });

  // Bouncing smoke grenade canister
  const grenGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.28, 7);
  const grenade = new THREE.Mesh(
    grenGeo,
    new THREE.MeshToonMaterial({ color: 0x6b7f5e }),
  );
  grenade.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(grenGeo, 18),
      new THREE.LineBasicMaterial({ color: DIORAMA_INK_HEX }),
    ),
  );
  ctx.addObject(grenade);

  const smokeScreen = createSmokeColumn(ctx, 6, 0.62, 0xbec8d1, 0.72);
  const debris = createDebrisBurst(18, 404, [0x6e6a63, 0x3b3d42, 0x8f8a82, 0x16191e], 0.22);
  ctx.addObject(debris.group);
  const scar = createGroundScar(1.75, 'scorch');
  ctx.addObject(scar.group);
  const expBreach = ctx.fx.celExplosion();
  const muzzleA = ctx.fx.muzzleFlash();
  const muzzleB = ctx.fx.muzzleFlash();
  const tracerA = ctx.fx.tracerBurst(14, 0x8ce8ff);
  const tracerB = ctx.fx.tracerBurst(12, 0xffaa55);

  const events: ActionTimelineEvent[] = [
    { t: 0.05, type: 'lock', label: 'Stacked urban squad & armor entering street' },
    { t: tPeekBurst, type: 'burst', label: 'Corner-peek suppressive tracer exchange' },
    { t: tSmokeThrow, type: 'launch', label: 'Bouncing smoke grenade arc thrown' },
    { t: tBreachBlast, type: 'impact', label: 'Breaching charge impacts barricade' },
    { t: tBreachBlast + 0.02, type: 'explosion', label: 'Hit-stop urban breaching blast' },
    { t: tPushBurst, type: 'burst', label: 'Squad bounding push volley' },
  ];

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.38,
      azimuthSweep: 0.3,
      elevation: 0.38,
      impactT: tBreachBlast,
      shakeStrength: 0.36,
      paddingScale: 1.0,
    },
    update: (tRaw, focusPoints) => {
      const t = evalHitStopEffectiveTime(tRaw, tBreachBlast, 0.09, 0.25);
      const shake = evalDampedHarmonicShake(tRaw, tBreachBlast, 0.26, 8, 42);

      const tankX = -5.6 + smooth01(t / (D * 0.78)) * 5.2;
      tank.group.position.set(tankX, 0, -0.15);
      tank.animateAt(t, true);

      // Bouncing smoke grenade using closed-form restitution = 0.32
      let grenX = 1.9;
      let grenZ = 0.6;
      if (t >= tSmokeThrow && t < tBreachBlast + 0.8) {
        const dt = t - tSmokeThrow;
        const res = evalBallisticPoint(-2.3, 1.05, 2.2, 6.2, 4.4, -2.1, dt, _vA, {
          gravity: 16.5,
          restitution: 0.32,
          groundFriction: 0.56,
          groundY: 0.14,
        });
        grenade.visible = true;
        grenade.position.copy(_vA);
        grenade.rotation.set(dt * (res.onGround ? 1.5 : 8.0), 0, dt * (res.onGround ? 0.8 : 6.0));
        grenX = _vA.x;
        grenZ = _vA.z;
      } else {
        grenade.visible = false;
      }

      smokeScreen.update(grenX, 0.25, grenZ, t, tSmokePop, 2.6);

      // Alternating bounding push (Team 0 moves first, then Team 1 bounds past)
      for (let i = 0; i < squadA.length; i++) {
        const spec = teamOffsets[i];
        const moveStart = spec.team === 0 ? 0.05 : tSmokePop * 0.85;
        const moveEnd = spec.team === 0 ? tSmokePop * 0.82 : tBreachBlast - 0.1;
        const moveU = smooth01((t - moveStart) / Math.max(0.1, moveEnd - moveStart));
        const baseX = spec.x0 + (spec.x1 - spec.x0) * moveU;
        const baseZ = spec.z0 + (spec.z1 - spec.z0) * moveU;
        const state = evalSoldierTacticalState(t, i, baseX, baseZ, {
          enemyBurstWindows: [{ startT: tPeekBurst, endT: tSmokeThrow + 0.15 }],
          friendlyBurstWindows: [{ startT: tPushBurst, endT: D }],
          blasts: [{ t: tBreachBlast, x: 5.2, z: -0.2, strength: 0.9, radius: 5.0 }],
          marchStartT: moveStart,
          marchEndT: moveEnd,
        });
        squadA[i].position.set(baseX + state.knockX, 0, baseZ + state.knockZ);
        updateSoldierPose(squadA[i], state.pose, state.phase, {
          leanZ: state.leanZ,
          recoil: state.recoil,
        });
      }

      for (let i = 0; i < squadB.length; i++) {
        const [bx, bz] = defenders[i];
        const state = evalSoldierTacticalState(t, i + 10, bx, bz, {
          enemyBurstWindows: [{ startT: tPushBurst, endT: D }],
          friendlyBurstWindows: [{ startT: tPeekBurst, endT: tSmokePop }],
          blasts: [{ t: tBreachBlast, x: 5.2, z: -0.2, strength: 1.5, radius: 4.5 }],
          marchStartT: 99,
          marchEndT: 99,
        });
        squadB[i].position.set(bx + state.knockX, 0, bz + state.knockZ);
        updateSoldierPose(squadB[i], state.pose, state.phase, {
          leanZ: state.leanZ,
          recoil: state.recoil,
        });
      }

      // Blown sandbag tilt after breach
      const breachU = smooth01((t - tBreachBlast) / 0.35);
      coverB.rotation.z = -breachU * 0.28;
      coverB.position.x = 5.4 + breachU * 0.45;

      debris.update(5.2, 0.3, -0.2, t, tBreachBlast);
      scar.update(5.2, -0.2, t, tBreachBlast, 1.0);
      _vB.set(5.2, 0.55, -0.2);
      expBreach.update(_vB, t, tBreachBlast, 2.0, 'dirt');

      getSoldierMuzzleAnchor(squadB[0], _muzzle);
      muzzleB.update(_muzzle, t, tPeekBurst + 0.05, 0.72);
      tracerB.update(_muzzle, _vB.set(-2.2, 0.9, 2.1), t, tPeekBurst, 10, 0.85, 0.16);

      getSoldierMuzzleAnchor(squadA[0], _muzzle);
      muzzleA.update(_muzzle, t, tPushBurst + 0.04, 0.8);
      tracerA.update(_muzzle, _vB.set(6.2, 0.95, -0.3), t, tPushBurst, 12, 0.95, 0.14);

      focusPoints.length = 0;
      focusPoints.push(
        new THREE.Vector3(tankX + shake.x, 1.1 + shake.y, shake.z),
        new THREE.Vector3(5.2, 1.0, -0.2),
        new THREE.Vector3(-2.6, 0.8, 2.3),
      );
    },
  };
}
