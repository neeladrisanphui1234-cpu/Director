import * as THREE from 'three';
import { orientAlongVelocity } from './dioramaAirAssets';
import { GroundAssetRefs } from './dioramaGroundAssets';
import { CamoPresetId, DIORAMA_INK_HEX, Vec3Tuple } from './dioramaSeaAssets';
import { WorldBackdropType, WorldTerrainType } from './dioramaWorldAssets';
import {
  CelExplosionFx,
  FlareVolleyFx,
  LockReticleFx,
  MissileTrailFx,
  MuzzleFlashFx,
  TracerBurstFx,
} from './dioramaFx2D';

export type ActionEventType =
  | 'lock'
  | 'launch'
  | 'burst'
  | 'impact'
  | 'explosion'
  | 'flare'
  | 'fire_start';

export interface ActionTimelineEvent {
  t: number;
  type: ActionEventType;
  label: string;
}

export interface ActionScaleOverrideMap {
  unitA?: number;
  unitB?: number;
  ordnance?: number;
  crew?: number;
  [key: string]: number | undefined;
}

export interface ActionCameraProfile {
  baseAzimuth: number;
  azimuthSweep: number;
  elevation: number;
  impactT: number;
  shakeStrength: number;
  paddingScale: number;
}

export interface ActionBeatUnitHandle {
  group: THREE.Group;
  forwardAnchor: Vec3Tuple;
  aftAnchor: Vec3Tuple;
  weaponAnchor: Vec3Tuple;
  weaponAnchorObject?: THREE.Object3D;
  groundRefs?: GroundAssetRefs;
  animateAt: (t: number, active?: boolean) => void;
}

export interface ActionBeatBuildContext {
  duration: number;
  seed: number;
  camoA: CamoPresetId;
  camoB: CamoPresetId;
  flagA: string;
  flagB: string;
  backdrop: WorldBackdropType | (string & {});
  terrain: WorldTerrainType | (string & {});
  fireMode: boolean;
  scaleOverride?: ActionScaleOverrideMap;
  crewCanonicalScale: number;
  spawnUnit: (
    unitId: string,
    opts: {
      camo: CamoPresetId;
      flagColor: string;
      iffSide: 'A' | 'B' | 'neutral';
      scaleOverride?: number;
    },
  ) => ActionBeatUnitHandle;
  addObject: (obj: THREE.Object3D) => void;
  setWorldFireMode: (enabled: boolean) => void;
  fx: {
    muzzleFlash: () => MuzzleFlashFx;
    tracerBurst: (maxCount?: number, colorHex?: number) => TracerBurstFx;
    missileTrail: (maxPuffs?: number) => MissileTrailFx;
    lockReticle: () => LockReticleFx;
    celExplosion: () => CelExplosionFx;
    flareVolley: (count?: number) => FlareVolleyFx;
  };
}

export interface ActionBeatRuntime {
  events: ActionTimelineEvent[];
  cameraConfig: ActionCameraProfile;
  update: (t: number, focusPointsOut: THREE.Vector3[]) => void;
}

// Shared zero-GC scratch vectors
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

function sampleBezierArray(
  a: THREE.Vector3,
  c1: THREE.Vector3,
  c2: THREE.Vector3,
  b: THREE.Vector3,
  steps = 28,
): THREE.Vector3[] {
  const arr: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    arr.push(evalCubicBezier(a, c1, c2, b, i / steps, new THREE.Vector3()));
  }
  return arr;
}

function colorStringToHex(col: string, fallback: number): number {
  try {
    return new THREE.Color(col).getHex();
  } catch {
    return fallback;
  }
}

let cachedRaidCrewTex: THREE.CanvasTexture | null = null;

function getRaidCrewSpriteTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedRaidCrewTex) return cachedRaidCrewTex;
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 144;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 96, 144);
  ctx.fillStyle = 'rgba(11, 17, 23, 0.55)';
  ctx.beginPath();
  ctx.ellipse(48, 138, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawBody = (fill: string, dx: number, dy: number) => {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(48, 26, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(36, 21, 24, 6);
    ctx.fillRect(35, 40, 26, 48);
    ctx.fillRect(37, 86, 9, 50);
    ctx.fillRect(50, 86, 9, 50);
    ctx.fillRect(26, 44, 9, 26);
    ctx.fillRect(61, 44, 14, 10);
    ctx.restore();
  };
  drawBody('#8ca7bc', -1.5, -1);
  drawBody('#0b1117', 0, 0);
  ctx.fillStyle = '#f5b041';
  ctx.fillRect(45, 50, 6, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedRaidCrewTex = tex;
  return tex;
}

function createTrackingBeamCone(tintHex: number): THREE.Group {
  const pivot = new THREE.Group();
  const geo = new THREE.ConeGeometry(1.0, 1.0, 24, 1, true);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 0.5);
  const mat = new THREE.MeshBasicMaterial({
    color: tintHex,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cone = new THREE.Mesh(geo, mat);
  cone.scale.set(1.5, 1.5, 18);
  cone.renderOrder = 9;
  pivot.add(cone);
  return pivot;
}

// ============================================================================
// 1. NAVAL_MISSILE_STRIKE
// ============================================================================

export function buildNavalMissileStrikeBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 97) / 97) * 0.4;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const boat = ctx.spawnUnit('missile_boat', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  ctx.addObject(boat.group);

  const strikeDepot = ctx.backdrop === 'fuel_tanks';
  const freighter = !strikeDepot
    ? ctx.spawnUnit('destroyer', {
        camo: ctx.camoB,
        flagColor: ctx.flagB,
        iffSide: 'B',
        scaleOverride: ctx.scaleOverride?.unitB,
      })
    : null;
  if (freighter) ctx.addObject(freighter.group);

  const missile = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.ordnance,
  });
  ctx.addObject(missile.group);

  const muzzle = ctx.fx.muzzleFlash();
  const trail = ctx.fx.missileTrail(28);
  const reticle = ctx.fx.lockReticle();
  const expFire = ctx.fx.celExplosion();
  const expWater = ctx.fx.celExplosion();

  const tLock = 0.15 * D;
  const tLaunch = 0.24 * D;
  const tImpact = 0.62 * D;

  // Deterministic cel-ink smoke column above hit anchor (excluded from auto-frame bounds)
  const damageSmokeGroup = new THREE.Group();
  damageSmokeGroup.userData.excludeFromBounds = true;
  damageSmokeGroup.visible = false;
  const smokePuffs: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    lineMat: THREE.LineBasicMaterial;
  }> = [];
  if (freighter) {
    const smokeGeo = new THREE.IcosahedronGeometry(0.42, 0);
    const smokeEdgeGeo = new THREE.EdgesGeometry(smokeGeo, 18);
    const puffColors = [0x1c242d, 0x151b22, 0x232d38, 0x182028];
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: puffColors[i % puffColors.length],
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
      damageSmokeGroup.add(mesh);
      smokePuffs.push({ mesh, mat, lineMat });
    }
    ctx.addObject(damageSmokeGroup);
  }

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Target Lock' },
    { t: tLaunch, type: 'launch', label: 'Styx Launch' },
    { t: tImpact, type: 'impact', label: 'Missile Hit' },
    { t: tImpact, type: 'explosion', label: 'Fuel Detonation' },
    ...(strikeDepot ? [{ t: tImpact + 0.04, type: 'fire_start' as const, label: 'Depot Fire' }] : []),
  ];

  const startWorld = new THREE.Vector3();
  const c1 = new THREE.Vector3();
  const c2 = new THREE.Vector3();
  const targetPos = new THREE.Vector3();
  const missilePos = new THREE.Vector3();
  const sampledCurve = new Array(29).fill(0).map(() => new THREE.Vector3());

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.42,
      azimuthSweep: 0.16,
      elevation: 0.3,
      impactT: tImpact,
      shakeStrength: 0.55,
      paddingScale: 1.0,
    },
    update: (t, focusPoints) => {
      const evalBoat = (ts: number, out: THREE.Vector3) =>
        out.set(-10.5 + ts * 1.15, Math.sin(ts * 1.3 + seedPhase) * 0.05, 5.2 - ts * 0.65);

      evalBoat(t, _p0);
      evalBoat(t + 0.05, _p1);
      orientAlongVelocity(boat.group, _p0, _p1);

      if (freighter) {
        const evalF = (ts: number, out: THREE.Vector3) =>
          out.set(8.5 + ts * 0.52, Math.sin(ts * 1.0) * 0.04, -10.5 + ts * 0.12);
        evalF(t, _p2);
        evalF(t + 0.05, _p3);
        targetPos.set(_p2.x + 0.25, 1.55, _p2.z);

        const damageTilt = t >= tImpact ? smooth01((t - tImpact) / 1.4) : 0;
        const sinkY = damageTilt * 0.22;
        _p2.y -= sinkY;
        _p3.y -= sinkY;
        orientAlongVelocity(freighter.group, _p2, _p3);
        if (damageTilt > 0) {
          freighter.group.rotateX(damageTilt * 0.26);
          freighter.group.rotateZ(damageTilt * -0.08);
        }

        const smokeAge = t - tImpact;
        if (smokeAge >= 0) {
          damageSmokeGroup.visible = true;
          damageSmokeGroup.position.set(targetPos.x, targetPos.y - sinkY, targetPos.z);
          const cycle = 2.8;
          for (let i = 0; i < smokePuffs.length; i++) {
            const phase = (smokeAge / cycle + i / smokePuffs.length) % 1;
            const puff = smokePuffs[i];
            const swell = 0.65 + phase * 1.15;
            const swayX = Math.sin(phase * Math.PI * 2 + i * 1.7 + seedPhase) * 0.28 - phase * 0.45;
            const swayZ = Math.cos(phase * Math.PI * 2 + i * 1.3 + seedPhase) * 0.22;
            puff.mesh.position.set(swayX, phase * 3.8, swayZ);
            puff.mesh.scale.setScalar(swell);
            puff.mesh.rotation.set(phase * 1.2 + i * 0.7, phase * 0.9 + i * 1.1, i * 0.5);
            const fadeIn = smooth01(phase / 0.14);
            const fadeOut = 1 - smooth01((phase - 0.58) / 0.42);
            const alpha = fadeIn * fadeOut * smooth01(smokeAge / 0.28);
            puff.mat.opacity = 0.86 * alpha;
            puff.lineMat.opacity = 0.72 * alpha;
          }
        } else {
          damageSmokeGroup.visible = false;
        }
      } else {
        targetPos.set(-4.6, 3.6, -25.5);
      }

      evalBoat(tLaunch, _p2);
      evalBoat(tLaunch + 0.05, _p3);
      orientAlongVelocity(boat.group, _p2, _p3);
      boat.group.updateMatrixWorld(true);
      startWorld.set(boat.weaponAnchor[0], boat.weaponAnchor[1], boat.weaponAnchor[2]);
      boat.group.localToWorld(startWorld);

      orientAlongVelocity(boat.group, _p0, _p1);
      boat.group.updateMatrixWorld(true);

      c1.set(startWorld.x + 3.2, startWorld.y + 4.4, startWorld.z - 5.2);
      c2.set(
        THREE.MathUtils.lerp(startWorld.x, targetPos.x, 0.68),
        targetPos.y + 2.6,
        THREE.MathUtils.lerp(startWorld.z, targetPos.z, 0.68),
      );
      for (let i = 0; i < sampledCurve.length; i++) {
        evalCubicBezier(startWorld, c1, c2, targetPos, i / (sampledCurve.length - 1), sampledCurve[i]);
      }

      const flightProg = (t - tLaunch) / (tImpact - tLaunch);
      if (t >= tLaunch && t <= tImpact) {
        missile.group.visible = true;
        evalCubicBezier(startWorld, c1, c2, targetPos, flightProg, missilePos);
        evalCubicBezier(startWorld, c1, c2, targetPos, Math.min(1, flightProg + 0.025), _nextPos);
        orientAlongVelocity(missile.group, missilePos, _nextPos);
        missile.animateAt(t, true);
        trail.update(sampledCurve, flightProg);
      } else {
        missile.group.visible = false;
        orientAlongVelocity(
          missile.group,
          t > tImpact ? c2 : startWorld,
          t > tImpact ? targetPos : c1,
        );
        missile.group.position.copy(t > tImpact ? targetPos : startWorld);
        missile.animateAt(t, false);
        trail.update(sampledCurve, t > tImpact ? 1.0 : 0.0);
      }

      _tmpPt.set(boat.weaponAnchor[0], boat.weaponAnchor[1], boat.weaponAnchor[2]);
      boat.group.localToWorld(_tmpPt);
      muzzle.update(_tmpPt, t, tLaunch, 1.35);

      reticle.update(
        targetPos,
        t,
        tLock,
        0.05,
        tImpact + 0.15,
        strikeDepot ? 4.4 : 3.6,
        0xf5b041,
        lockColorB,
      );

      expFire.update(targetPos, t, tImpact, strikeDepot ? 2.6 : 2.1, 'fire');
      _tmpPt.set(targetPos.x + 1.4, 0.08, targetPos.z + (strikeDepot ? 4.2 : 1.5));
      expWater.update(_tmpPt, t, tImpact + 0.08, 1.55, 'water');

      if (ctx.backdrop === 'fuel_tanks') {
        ctx.setWorldFireMode(Boolean(ctx.fireMode) || t >= tImpact);
      }

      focusPoints.length = 0;
      focusPoints.push(_p0.clone(), targetPos.clone());
      if (t >= tLaunch && t <= tImpact) focusPoints.push(missilePos.clone());
    },
  };
}

// ============================================================================
// 2. AIR_DOGFIGHT_PASS
// ============================================================================

export function buildAirDogfightPassBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const jetA = ctx.spawnUnit('fighter_jet', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const jetB = ctx.spawnUnit('fighter_jet', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  const missile = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.ordnance ?? 0.42,
  });
  ctx.addObject(jetA.group);
  ctx.addObject(jetB.group);
  ctx.addObject(missile.group);

  const muzzle = ctx.fx.muzzleFlash();
  const tracer = ctx.fx.tracerBurst(12, 0xffe484);
  const trail = ctx.fx.missileTrail(24);
  const reticle = ctx.fx.lockReticle();
  const flares = ctx.fx.flareVolley(6);
  const airExp = ctx.fx.celExplosion();

  const tLock = 0.24 * D;
  const tLaunch = 0.34 * D;
  const tBurst = 0.4 * D;
  const tFlare = 0.45 * D;
  const tImpact = 0.72 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Fox-2 Lock' },
    { t: tLaunch, type: 'launch', label: 'AAM Launch' },
    { t: tBurst, type: 'burst', label: 'Cannon Burst' },
    { t: tFlare, type: 'flare', label: 'Decoy Flares' },
    { t: tImpact, type: 'explosion', label: 'Mid-Air Kill' },
  ];

  const evalJetA = (ts: number, out: THREE.Vector3) => {
    const u = ts / D;
    return out.set(
      -15 + u * 26,
      6.2 + Math.sin(u * Math.PI * 1.1) * 1.8,
      3.6 - Math.sin(u * Math.PI * 0.9) * 3.8,
    );
  };
  const evalJetB = (ts: number, out: THREE.Vector3) => {
    const u = ts / D;
    const evadeBoost = smooth01((ts - tFlare) / (D * 0.35));
    return out.set(
      -6 + u * 25,
      6.8 + Math.cos(u * Math.PI * 0.85) * 1.4 + evadeBoost * 2.4,
      -1.2 - Math.sin(u * Math.PI * 0.75) * 2.5 - evadeBoost * 4.2,
    );
  };

  const posA = new THREE.Vector3();
  const posB = new THREE.Vector3();
  const missilePos = new THREE.Vector3();
  const launchOrigin = new THREE.Vector3();
  const impactTarget = new THREE.Vector3();
  const c1 = new THREE.Vector3();
  const c2 = new THREE.Vector3();
  const sampledCurve = new Array(25).fill(0).map(() => new THREE.Vector3());

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.35,
      azimuthSweep: 0.22,
      elevation: 0.24,
      impactT: tImpact,
      shakeStrength: 0.45,
      paddingScale: 1.0,
    },
    update: (t, focusPoints) => {
      evalJetA(t, posA);
      evalJetA(t + 0.04, _nextPos);
      const bankA = -0.35 * Math.cos((t / D) * Math.PI);
      orientAlongVelocity(jetA.group, posA, _nextPos, bankA);
      jetA.animateAt(t, true);

      evalJetB(t, posB);
      evalJetB(t + 0.04, _nextPos);
      const evadeBank = smooth01((t - tFlare) / 0.5) * 0.85;
      const hitStagger = t >= tImpact ? Math.sin((t - tImpact) * 14) * 0.35 : 0;
      orientAlongVelocity(jetB.group, posB, _nextPos, -0.25 + evadeBank + hitStagger);
      jetB.animateAt(t, true);

      evalJetA(tLaunch, launchOrigin);
      launchOrigin.y -= 0.4;
      evalJetB(tImpact, impactTarget);
      c1.copy(launchOrigin).lerp(impactTarget, 0.33).add(new THREE.Vector3(0, -0.6, 0.4));
      c2.copy(launchOrigin).lerp(impactTarget, 0.7).add(new THREE.Vector3(0, 0.3, -0.3));
      for (let i = 0; i < sampledCurve.length; i++) {
        evalCubicBezier(launchOrigin, c1, c2, impactTarget, i / (sampledCurve.length - 1), sampledCurve[i]);
      }

      const flightProg = (t - tLaunch) / (tImpact - tLaunch);
      if (t >= tLaunch && t <= tImpact) {
        missile.group.visible = true;
        evalCubicBezier(launchOrigin, c1, c2, impactTarget, flightProg, missilePos);
        evalCubicBezier(launchOrigin, c1, c2, impactTarget, Math.min(1, flightProg + 0.03), _nextPos);
        orientAlongVelocity(missile.group, missilePos, _nextPos);
        missile.animateAt(t, true);
        trail.update(sampledCurve, flightProg);
      } else {
        missile.group.visible = false;
        orientAlongVelocity(
          missile.group,
          t > tImpact ? c2 : launchOrigin,
          t > tImpact ? impactTarget : c1,
        );
        missile.group.position.copy(t > tImpact ? impactTarget : launchOrigin);
        missile.animateAt(t, false);
        trail.update(sampledCurve, t > tImpact ? 1.0 : 0.0);
      }

      jetA.group.updateMatrixWorld(true);
      _tmpPt.set(jetA.weaponAnchor[0], jetA.weaponAnchor[1], jetA.weaponAnchor[2]);
      jetA.group.localToWorld(_tmpPt);
      muzzle.update(_tmpPt, t, tBurst, 0.95);

      tracer.update(posA, posB, t, tBurst, 10, 0.85, 0.25);
      reticle.update(posB, t, tLock, 0.05, tImpact + 0.2, 3.0, 0xf5b041, lockColorB);

      evalJetB(tFlare, _p2);
      evalJetB(tFlare + 0.04, _p3);
      _vel.subVectors(_p3, _p2).divideScalar(0.04);
      flares.update(_p2, _vel, t, tFlare);

      airExp.update(impactTarget, t, tImpact, 2.1, 'air');

      focusPoints.length = 0;
      focusPoints.push(posA.clone(), posB.clone());
      if (t >= tLaunch && t <= tImpact) focusPoints.push(missilePos.clone());
    },
  };
}

// ============================================================================
// 3. GROUND_TANK_DUEL
// ============================================================================

export function buildGroundTankDuelBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const tankA = ctx.spawnUnit('tank', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const tankB = ctx.spawnUnit('tank', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  tankA.group.position.set(-7.2, 0, 1.8);
  tankB.group.position.set(7.8, 0, -2.2);
  tankB.group.rotation.y = Math.PI - 0.34;
  ctx.addObject(tankA.group);
  ctx.addObject(tankB.group);

  const muzzle = ctx.fx.muzzleFlash();
  const tracer = ctx.fx.tracerBurst(8, 0xffd27a);
  const reticle = ctx.fx.lockReticle();
  const dirtExp = ctx.fx.celExplosion();
  const fireExp = ctx.fx.celExplosion();

  const tLock = 0.2 * D;
  const tLaunch = 0.34 * D;
  const tImpact = 0.52 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Rangefinder Lock' },
    { t: tLaunch, type: 'launch', label: '125mm AP Fire' },
    { t: tImpact, type: 'impact', label: 'Armor Hit' },
    { t: tImpact, type: 'explosion', label: 'Turret Blast' },
  ];

  const aimYaw = Math.atan2(
    -(tankB.group.position.z - tankA.group.position.z),
    tankB.group.position.x - tankA.group.position.x,
  );
  const muzzleWorld = new THREE.Vector3();
  const targetHit = new THREE.Vector3(tankB.group.position.x, 1.05, tankB.group.position.z);

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.32,
      azimuthSweep: 0.14,
      elevation: 0.28,
      impactT: tImpact,
      shakeStrength: 0.5,
      paddingScale: 1.0,
    },
    update: (t, focusPoints) => {
      const aimFrac = smooth01(t / tLock);
      if (tankA.groundRefs?.turret) {
        tankA.groundRefs.turret.rotation.y = aimYaw * aimFrac;
      }
      if (tankA.groundRefs?.barrel) {
        tankA.groundRefs.barrel.rotation.z = 0.11 * aimFrac;
        const recoilDt = t - tLaunch;
        const kick = recoilDt >= 0 ? Math.exp(-recoilDt * 8.5) * 0.42 : 0;
        tankA.groundRefs.barrel.position.x = 0.88 - kick;
      }

      if (tankB.groundRefs?.turret) {
        tankB.groundRefs.turret.rotation.y = Math.sin(Math.min(t, tImpact) * 0.6) * 0.12;
      }
      const hitDt = t - tImpact;
      tankB.group.rotation.z =
        hitDt >= 0 ? -Math.exp(-hitDt * 4.5) * Math.sin(hitDt * 18) * 0.08 : 0;

      tankA.group.updateMatrixWorld(true);
      if (tankA.weaponAnchorObject) {
        tankA.weaponAnchorObject.getWorldPosition(muzzleWorld);
        muzzle.update(tankA.weaponAnchorObject, t, tLaunch, 1.25);
      }

      tracer.update(
        muzzleWorld,
        targetHit,
        t,
        tLaunch,
        5,
        Math.max(0.25, tImpact - tLaunch + 0.08),
        0.35,
      );
      reticle.update(targetHit, t, tLock, 0.05, tImpact + 0.25, 2.8, 0xf5b041, lockColorB);

      dirtExp.update(new THREE.Vector3(targetHit.x, 0.08, targetHit.z), t, tImpact, 1.9, 'dirt');
      fireExp.update(targetHit, t, tImpact + 0.03, 1.65, 'fire');

      focusPoints.length = 0;
      focusPoints.push(tankA.group.position.clone(), tankB.group.position.clone());
    },
  };
}

// ============================================================================
// 4. AIR_TO_GROUND_STRIKE
// ============================================================================

export function buildAirToGroundStrikeBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const jet = ctx.spawnUnit('fighter_jet', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const radar = ctx.spawnUnit('radar_dome', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  const bunker = ctx.spawnUnit('bunker', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  radar.group.position.set(6.2, 0, -2.2);
  bunker.group.position.set(10.2, 0, 2.4);
  bunker.group.rotation.y = Math.PI - 0.3;
  ctx.addObject(jet.group);
  ctx.addObject(radar.group);
  ctx.addObject(bunker.group);

  const rocketA = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.ordnance ?? 0.38,
  });
  const rocketB = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.ordnance ?? 0.38,
  });
  ctx.addObject(rocketA.group);
  ctx.addObject(rocketB.group);

  const muzzle = ctx.fx.muzzleFlash();
  const tracer = ctx.fx.tracerBurst(12, 0xffe484);
  const trailA = ctx.fx.missileTrail(20);
  const trailB = ctx.fx.missileTrail(20);
  const reticle = ctx.fx.lockReticle();
  const expRadar = ctx.fx.celExplosion();
  const expBunker = ctx.fx.celExplosion();

  const tLock = 0.18 * D;
  const tLaunch1 = 0.3 * D;
  const tLaunch2 = 0.36 * D;
  const tImpact1 = 0.54 * D;
  const tImpact2 = 0.62 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Radar Lock' },
    { t: tLaunch1, type: 'launch', label: 'Rocket Salvo' },
    { t: tLaunch2, type: 'burst', label: 'Cannon Strafe' },
    { t: tImpact1, type: 'explosion', label: 'Radar Destroyed' },
    { t: tImpact2, type: 'impact', label: 'Bunker Strike' },
  ];

  const evalJet = (ts: number, out: THREE.Vector3) => {
    const u = ts / D;
    const x = -15 + u * 31;
    const y = 7.4 - Math.sin(u * Math.PI) * 3.1 + smooth01((u - 0.6) / 0.4) * 3.5;
    const z = -4.2 + u * 5.2;
    return out.set(x, y, z);
  };

  const jetPos = new THREE.Vector3();
  const rOrigin1 = new THREE.Vector3();
  const rOrigin2 = new THREE.Vector3();
  const targetRadar = new THREE.Vector3(6.2, 1.4, -2.2);
  const targetBunker = new THREE.Vector3(10.2, 0.9, 2.4);
  const rPos = new THREE.Vector3();

  evalJet(tLaunch1, rOrigin1);
  rOrigin1.y -= 0.35;
  evalJet(tLaunch2, rOrigin2);
  rOrigin2.y -= 0.35;

  const makeStraightSample = (a: THREE.Vector3, b: THREE.Vector3) =>
    new Array(18).fill(0).map((_, i) => new THREE.Vector3().lerpVectors(a, b, i / 17));
  const sampleA = makeStraightSample(rOrigin1, targetRadar);
  const sampleB = makeStraightSample(rOrigin2, targetBunker);

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.38,
      azimuthSweep: 0.18,
      elevation: 0.32,
      impactT: tImpact1,
      shakeStrength: 0.5,
      paddingScale: 1.0,
    },
    update: (t, focusPoints) => {
      evalJet(t, jetPos);
      evalJet(t + 0.04, _nextPos);
      const bank = -0.22 + smooth01((t - tImpact1) / 1.0) * 0.45;
      orientAlongVelocity(jet.group, jetPos, _nextPos, bank);
      jet.animateAt(t, true);

      radar.animateAt(t < tImpact1 ? t : tImpact1, true);
      bunker.animateAt(t, true);

      const pA = (t - tLaunch1) / (tImpact1 - tLaunch1);
      if (t >= tLaunch1 && t <= tImpact1) {
        rocketA.group.visible = true;
        rPos.lerpVectors(rOrigin1, targetRadar, pA);
        _nextPos.lerpVectors(rOrigin1, targetRadar, Math.min(1, pA + 0.05));
        orientAlongVelocity(rocketA.group, rPos, _nextPos);
        rocketA.animateAt(t, true);
        trailA.update(sampleA, pA);
      } else {
        rocketA.group.visible = false;
        orientAlongVelocity(rocketA.group, rOrigin1, targetRadar);
        rocketA.group.position.copy(t > tImpact1 ? targetRadar : rOrigin1);
        rocketA.animateAt(t, false);
        trailA.update(sampleA, t > tImpact1 ? 1.0 : 0.0);
      }

      const pB = (t - tLaunch2) / (tImpact2 - tLaunch2);
      if (t >= tLaunch2 && t <= tImpact2) {
        rocketB.group.visible = true;
        rPos.lerpVectors(rOrigin2, targetBunker, pB);
        _nextPos.lerpVectors(rOrigin2, targetBunker, Math.min(1, pB + 0.05));
        orientAlongVelocity(rocketB.group, rPos, _nextPos);
        rocketB.animateAt(t, true);
        trailB.update(sampleB, pB);
      } else {
        rocketB.group.visible = false;
        orientAlongVelocity(rocketB.group, rOrigin2, targetBunker);
        rocketB.group.position.copy(t > tImpact2 ? targetBunker : rOrigin2);
        rocketB.animateAt(t, false);
        trailB.update(sampleB, t > tImpact2 ? 1.0 : 0.0);
      }

      jet.group.updateMatrixWorld(true);
      _tmpPt.set(jet.weaponAnchor[0], jet.weaponAnchor[1], jet.weaponAnchor[2]);
      jet.group.localToWorld(_tmpPt);
      muzzle.update(_tmpPt, t, tLaunch2, 1.0);
      tracer.update(jetPos, targetBunker, t, tLaunch2, 10, 0.72, 0.2);

      reticle.update(targetRadar, t, tLock, 0.05, tImpact1 + 0.2, 3.2, 0xf5b041, lockColorB);
      expRadar.update(targetRadar, t, tImpact1, 2.0, 'fire');
      expBunker.update(
        new THREE.Vector3(targetBunker.x, 0.15, targetBunker.z),
        t,
        tImpact2,
        1.9,
        'dirt',
      );

      focusPoints.length = 0;
      focusPoints.push(jetPos.clone(), targetRadar.clone(), targetBunker.clone());
    },
  };
}

// ============================================================================
// 5. CIWS_INTERCEPT
// ============================================================================

export function buildCiwsInterceptBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 97) / 97) * 0.4;
  const beamColor = colorStringToHex(ctx.flagA, 0xa8f0ff);
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const frigate = ctx.spawnUnit('frigate', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  ctx.addObject(frigate.group);

  const searchlight = createTrackingBeamCone(beamColor);
  searchlight.position.set(0.95, 2.35, 0);
  frigate.group.add(searchlight);

  const missile = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.ordnance,
  });
  ctx.addObject(missile.group);

  const muzzle = ctx.fx.muzzleFlash();
  const tracer = ctx.fx.tracerBurst(16, 0xfff3a0);
  const trail = ctx.fx.missileTrail(24);
  const reticle = ctx.fx.lockReticle();
  const airExp = ctx.fx.celExplosion();

  const tLock = 0.16 * D;
  const tBurst = 0.28 * D;
  const tImpact = 0.58 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Threat Track' },
    { t: tBurst, type: 'burst', label: 'CIWS Fire' },
    { t: tImpact, type: 'impact', label: 'Intercept' },
    { t: tImpact, type: 'explosion', label: 'Airburst' },
  ];

  const mStart = new THREE.Vector3(18.5, 4.2, -11.5);
  const mEnd = new THREE.Vector3(-4.0, 1.8, 1.8);
  const sampledCurve = sampleBezierArray(
    mStart,
    new THREE.Vector3(11.0, 3.0, -7.2),
    new THREE.Vector3(3.5, 2.3, -2.6),
    mEnd,
    24,
  );

  const shipPos = new THREE.Vector3();
  const mPos = new THREE.Vector3();
  const ciwsOrigin = new THREE.Vector3();
  const interceptPos = new THREE.Vector3();

  const evalShip = (ts: number, out: THREE.Vector3) =>
    out.set(-6.0 + ts * 0.85, Math.sin(ts * 1.2 + seedPhase) * 0.04, 2.6 - ts * 0.25);

  const evalMissile = (ts: number, out: THREE.Vector3) => {
    const s = clamp01(ts / (tImpact / 0.65));
    return evalCubicBezier(
      mStart,
      new THREE.Vector3(11.0, 3.0, -7.2),
      new THREE.Vector3(3.5, 2.3, -2.6),
      mEnd,
      s,
      out,
    );
  };
  evalMissile(tImpact, interceptPos);

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.44,
      azimuthSweep: 0.14,
      elevation: 0.28,
      impactT: tImpact,
      shakeStrength: 0.42,
      paddingScale: 1.0,
    },
    update: (t, focusPoints) => {
      evalShip(t, shipPos);
      evalShip(t + 0.05, _nextPos);
      orientAlongVelocity(frigate.group, shipPos, _nextPos);
      frigate.group.updateMatrixWorld(true);

      const mFlight = clamp01(t / (tImpact / 0.65));
      if (t <= tImpact) {
        missile.group.visible = true;
        evalMissile(t, mPos);
        evalMissile(t + 0.03, _nextPos);
        orientAlongVelocity(missile.group, mPos, _nextPos);
        missile.animateAt(t, true);
        trail.update(sampledCurve, mFlight);
      } else {
        missile.group.visible = false;
        mPos.copy(interceptPos);
        orientAlongVelocity(missile.group, interceptPos, mEnd);
        trail.update(sampledCurve, 0.65);
      }

      searchlight.lookAt(t <= tImpact ? mPos : interceptPos);

      ciwsOrigin.set(frigate.weaponAnchor[0], frigate.weaponAnchor[1] + 0.2, frigate.weaponAnchor[2]);
      frigate.group.localToWorld(ciwsOrigin);

      const burstTick =
        t >= tBurst && t <= tImpact ? tBurst + Math.floor((t - tBurst) / 0.22) * 0.22 : -1;
      muzzle.update(ciwsOrigin, t, burstTick, 0.95);
      tracer.update(
        ciwsOrigin,
        t <= tImpact ? mPos : interceptPos,
        t,
        tBurst,
        15,
        tImpact - tBurst,
        0.08,
      );

      reticle.update(
        t <= tImpact ? mPos : interceptPos,
        t,
        tLock,
        0.04,
        tImpact + 0.25,
        2.8,
        0xf5b041,
        lockColorB,
      );
      airExp.update(interceptPos, t, tImpact, 2.15, 'air');

      focusPoints.length = 0;
      focusPoints.push(shipPos.clone(), t <= tImpact ? mPos.clone() : interceptPos.clone());
    },
  };
}

// ============================================================================
// 6. HELI_RAID_DEPLOY
// ============================================================================

export function buildHeliRaidDeployBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 97) / 97) * 0.4;

  const heli = ctx.spawnUnit('helicopter', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  const truck = ctx.spawnUnit('armored_truck', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  ctx.addObject(heli.group);
  ctx.addObject(truck.group);

  const downwashGeo = new THREE.RingGeometry(1.4, 2.2, 24);
  downwashGeo.rotateX(-Math.PI / 2);
  const downwashMat = new THREE.MeshBasicMaterial({
    color: 0xc8e4f5,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const downwash = new THREE.Mesh(downwashGeo, downwashMat);
  downwash.position.set(1.5, 0.03, -1.6);
  ctx.addObject(downwash);

  const crewTex = getRaidCrewSpriteTexture();
  const crewMat = new THREE.SpriteMaterial({
    ...(crewTex ? { map: crewTex } : {}),
    transparent: true,
    depthWrite: false,
  });
  const crewScale = ctx.scaleOverride?.crew ?? ctx.crewCanonicalScale;
  const crewSprites: THREE.Sprite[] = [];
  const ropeLines: THREE.Line[] = [];
  const ropeMat = new THREE.LineBasicMaterial({
    color: DIORAMA_INK_HEX,
    transparent: true,
    opacity: 0.85,
  });

  const deploySlots: THREE.Vector3[] = [
    new THREE.Vector3(0.4, 0, -0.7),
    new THREE.Vector3(1.6, 0, -2.5),
    new THREE.Vector3(2.8, 0, -0.9),
  ];

  for (let i = 0; i < deploySlots.length; i++) {
    const sp = new THREE.Sprite(crewMat);
    sp.center.set(0.5, 0.0);
    sp.scale.set(crewScale, crewScale * 1.5, 1);
    sp.visible = false;
    ctx.addObject(sp);
    crewSprites.push(sp);

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(deploySlots[i].x, 2.3, deploySlots[i].z),
      new THREE.Vector3(deploySlots[i].x, 0, deploySlots[i].z),
    ]);
    const line = new THREE.Line(lineGeo, ropeMat);
    line.visible = false;
    ctx.addObject(line);
    ropeLines.push(line);
  }

  const tHoverStart = 0.34 * D;
  const tRopeDrop = 0.44 * D;
  const tTouchdown = 0.68 * D;
  const tExtract = 0.82 * D;

  const events: ActionTimelineEvent[] = [
    { t: tHoverStart, type: 'lock', label: 'LZ Flare Hover' },
    { t: tRopeDrop, type: 'launch', label: 'Fast-Rope Deploy' },
    { t: tTouchdown, type: 'impact', label: 'Boots on Ground' },
    { t: tExtract, type: 'burst', label: 'Chopper Climb' },
  ];

  const heliPos = new THREE.Vector3();
  const evalHeli = (ts: number, out: THREE.Vector3) => {
    if (ts < tHoverStart) {
      const f = smooth01(ts / tHoverStart);
      return out.set(-14 + f * 15.5, 6.2 - f * 3.65, -3.5 + f * 1.9);
    }
    if (ts <= tExtract) {
      const hoverBob = Math.sin(ts * 2.4 + seedPhase) * 0.08;
      return out.set(1.5, 2.55 + hoverBob, -1.6);
    }
    const climb = smooth01((ts - tExtract) / (D - tExtract));
    return out.set(1.5 + climb * 12.5, 2.55 + climb * 4.5, -1.6 - climb * 2.2);
  };

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.38,
      azimuthSweep: 0.14,
      elevation: 0.3,
      impactT: -1,
      shakeStrength: 0,
      paddingScale: 1.0,
    },
    update: (t, focusPoints) => {
      const truckU = clamp01(t / D);
      truck.group.position.set(-10.5 + truckU * 17.0, 0, 2.8);
      truck.animateAt(t, true);

      evalHeli(t, heliPos);
      if (t >= tHoverStart && t <= tExtract) {
        _nextPos.set(heliPos.x + 1.0, heliPos.y, heliPos.z - 0.15);
        orientAlongVelocity(heli.group, heliPos, _nextPos, Math.sin(t * 1.8) * 0.03);
      } else {
        evalHeli(t + 0.04, _nextPos);
        orientAlongVelocity(heli.group, heliPos, _nextPos, t < tHoverStart ? -0.14 : 0.12);
      }
      heli.animateAt(t, true);

      const hoverStrength =
        t >= tHoverStart * 0.7 && t <= tExtract + 0.35
          ? Math.max(0, 1 - Math.max(0, (heliPos.y - 2.5) / 3.0))
          : 0;
      downwash.visible = hoverStrength > 0.02;
      downwash.position.set(heliPos.x, 0.03, heliPos.z);
      downwash.scale.setScalar(0.85 + Math.sin(t * 8.0) * 0.14);
      downwashMat.opacity = 0.32 * hoverStrength;

      for (let i = 0; i < deploySlots.length; i++) {
        const slot = deploySlots[i];
        const sp = crewSprites[i];
        const rope = ropeLines[i];

        const dropStart = tRopeDrop + i * 0.14;
        const dropEnd = tTouchdown + i * 0.12;

        if (t >= tHoverStart && t <= tExtract) {
          rope.visible = true;
          const posAttr = rope.geometry.attributes.position as THREE.BufferAttribute;
          posAttr.setXYZ(
            0,
            heliPos.x + (i - 1) * 0.35,
            heliPos.y - 0.35,
            heliPos.z + (i === 1 ? -0.45 : 0.45),
          );
          posAttr.setXYZ(1, slot.x, 0.0, slot.z);
          posAttr.needsUpdate = true;
        } else {
          rope.visible = false;
        }

        if (t < dropStart) {
          sp.visible = false;
          sp.position.copy(slot);
        } else {
          sp.visible = true;
          const dropFrac = smooth01((t - dropStart) / Math.max(0.2, dropEnd - dropStart));
          const spreadFrac = smooth01((t - dropEnd) / (D * 0.2));
          const startX = heliPos.x + (i - 1) * 0.35;
          const startZ = heliPos.z + (i === 1 ? -0.45 : 0.45);
          sp.position.set(
            THREE.MathUtils.lerp(startX, slot.x, dropFrac) + spreadFrac * (i === 1 ? 0.5 : 1.1),
            THREE.MathUtils.lerp(heliPos.y - 0.5, 0.0, dropFrac),
            THREE.MathUtils.lerp(startZ, slot.z, dropFrac) + spreadFrac * (i - 1) * 0.45,
          );
        }
      }

      focusPoints.length = 0;
      focusPoints.push(heliPos.clone(), truck.group.position.clone(), deploySlots[1].clone());
    },
  };
}

/**
 * 7. ORBITAL_ASAT_INTERCEPT (Expansion Pack 1 Showcase)
 * Exoatmospheric ASAT kinetic kill vehicle chases a recon satellite above curved Earth:
 * acquisition reticle, DACS course burn, final terminal dive & orbital debris burst.
 */
export function buildOrbitalAsatInterceptBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = (ctx.seed % 97) * 0.1;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const sat = ctx.spawnUnit('recon_satellite', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA ?? 0.92,
  });
  const asat = ctx.spawnUnit('asat_interceptor', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB ?? 0.86,
  });

  ctx.addObject(sat.group);
  ctx.addObject(asat.group);

  const reticle = ctx.fx.lockReticle();
  const explosion = ctx.fx.celExplosion();

  const tLock = D * 0.2;
  const tBurn = D * 0.42;
  const tImpact = D * 0.82;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Orbital Track Lock' },
    { t: tBurn, type: 'launch', label: 'DACS Divert Burn' },
    { t: tImpact, type: 'impact', label: 'Kinetic Intercept' },
    { t: tImpact + 0.05, type: 'explosion', label: 'Orbital Debris Plume' },
  ];

  const satPos = new THREE.Vector3();
  const asatPos = new THREE.Vector3();
  const satDrift = new THREE.Vector3();

  const evalSat = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    return out.set(
      -6.5 + u * 15.5,
      2.6 + Math.sin(u * Math.PI * 0.8 + seedPhase) * 0.45,
      -1.2 + Math.cos(u * Math.PI * 0.6) * 1.1,
    );
  };

  const evalAsat = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / tImpact);
    evalSat(tImpact, _p3);
    const p0 = _p0.set(-14.5, 0.8, 6.2);
    const c1 = _p1.set(-6.0, 1.8, 4.0);
    const c2 = _p2.set(_p3.x - 4.5, _p3.y + 0.4, _p3.z + 1.4);
    return evalCubicBezier(p0, c1, c2, _p3, smooth01(u), out);
  };

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.42,
      azimuthSweep: 0.34,
      elevation: 0.22,
      impactT: tImpact,
      shakeStrength: 0.42,
      paddingScale: 1.0,
    },
    update: (t, focusPoints) => {
      evalSat(t, satPos);
      evalSat(t + 0.05, _nextPos);

      if (t < tImpact) {
        sat.group.visible = true;
        orientAlongVelocity(sat.group, satPos, _nextPos, 0.08 * Math.sin(t * 0.8));
        sat.animateAt(t, true);
      } else {
        // Post-intercept tumbling drift
        const post = t - tImpact;
        _tmpPt.set(0.6, 0.25, -0.3);
        satDrift.copy(satPos).addScaledVector(_tmpPt, post * 1.8);
        sat.group.position.copy(satDrift);
        sat.group.rotation.set(post * 1.8, post * 2.4, post * 1.1);
        sat.animateAt(t, false);
      }

      if (t < tImpact) {
        asat.group.visible = true;
        evalAsat(t, asatPos);
        evalAsat(Math.min(tImpact, t + 0.03), _nextPos);
        orientAlongVelocity(asat.group, asatPos, _nextPos, 0);
        asat.animateAt(t, true);
      } else {
        asat.group.visible = false;
      }

      if (t >= 0.1 && t < tImpact) {
        reticle.update(satPos, t, tLock, 0.1, tImpact, 2.6, 0xf5b041, lockColorB);
      } else {
        reticle.update(satPos, -1, tLock, 0.1, tImpact, 2.6, 0xf5b041, lockColorB);
      }

      evalSat(tImpact, _tmpPt);
      explosion.update(_tmpPt, t, tImpact, 2.35, 'air');

      focusPoints.length = 0;
      focusPoints.push(satPos.clone(), t < tImpact ? asatPos.clone() : _tmpPt.clone());
    },
  };
}

// ============================================================================
// SHARED PURE f(t) HELPERS FOR COASTAL / NAVAL EXPANSION BEATS
// ============================================================================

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
  baseRadius = 0.48,
  seedOffset = 0,
): CelSmokeColumn {
  const group = new THREE.Group();
  group.userData.excludeFromBounds = true;
  group.visible = false;

  const smokeGeo = new THREE.IcosahedronGeometry(baseRadius, 0);
  const smokeEdgeGeo = new THREE.EdgesGeometry(smokeGeo, 18);
  const palette = [0x1c242d, 0x141a21, 0x242e39, 0x19212a];

  const puffs: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    lineMat: THREE.LineBasicMaterial;
  }> = [];

  for (let i = 0; i < puffCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: palette[i % palette.length],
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
      const startRamp = smooth01(age / 0.3);
      for (let i = 0; i < puffs.length; i++) {
        const phase = (age / cycle + i / puffs.length) % 1;
        const p = puffs[i];
        const swell = 0.72 + phase * 1.38;
        const swayX = Math.sin(phase * Math.PI * 2 + i * 1.6 + seedOffset) * 0.36 + phase * driftX;
        const swayZ = Math.cos(phase * Math.PI * 2 + i * 1.3 + seedOffset) * 0.28;
        p.mesh.position.set(swayX, phase * maxRise, swayZ);
        p.mesh.scale.setScalar(swell);
        p.mesh.rotation.set(phase * 1.1 + i * 0.7, phase * 0.85 + i * 1.0, i * 0.45);
        const fadeIn = smooth01(phase / 0.14);
        const fadeOut = 1 - smooth01((phase - 0.56) / 0.44);
        const alpha = fadeIn * fadeOut * startRamp;
        p.mat.opacity = 0.88 * alpha;
        p.lineMat.opacity = 0.74 * alpha;
      }
    },
  };
}

// ============================================================================
// 8. MINEFIELD_STEALTH_PASS
// ============================================================================

export function buildMinefieldStealthPassBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 83) / 83) * 0.5;

  const boats = [0, 1, 2].map(() => {
    const u = ctx.spawnUnit('missile_boat', {
      camo: ctx.camoA,
      flagColor: ctx.flagA,
      iffSide: 'A',
      scaleOverride: ctx.scaleOverride?.unitA,
    });
    ctx.addObject(u.group);
    return u;
  });

  // 5 moored horned contact mines positioned safely around the staggered boat channel
  const mineLayout: Array<{ x: number; z: number; phase: number }> = [
    { x: -6.2, z: -3.2, phase: 0.0 },
    { x: -1.4, z: 3.1, phase: 1.2 },
    { x: 2.1, z: -2.4, phase: 2.4 },
    { x: 6.4, z: 2.6, phase: 3.6 },
    { x: -2.8, z: -5.8, phase: 4.7 },
  ];
  const mines = mineLayout.map(() => {
    const m = ctx.spawnUnit('sea_mine', {
      camo: ctx.camoB,
      flagColor: ctx.flagB,
      iffSide: 'B',
      scaleOverride: ctx.scaleOverride?.unitB,
    });
    ctx.addObject(m.group);
    return m;
  });

  // Sweeping subtle sonar/radar-ping rings centered on lead boat (zero explosions)
  const pingColor = colorStringToHex(ctx.flagA, 0x38bdf8);
  const pingGeo = new THREE.RingGeometry(0.86, 1.0, 48);
  pingGeo.rotateX(-Math.PI / 2);
  const pingRings = [0, 1].map(() => {
    const mat = new THREE.MeshBasicMaterial({
      color: pingColor,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(pingGeo, mat);
    mesh.userData.excludeFromBounds = true;
    mesh.renderOrder = 8;
    ctx.addObject(mesh);
    return { mesh, mat };
  });

  const events: ActionTimelineEvent[] = [
    { t: 0.24 * D, type: 'lock', label: 'Sonar Contact' },
  ];

  const evalBoat = (idx: number, ts: number, out: THREE.Vector3) => {
    const u = ts / D;
    const laneOffsetX = idx === 0 ? 0 : idx === 1 ? -3.4 : -6.6;
    const laneOffsetZ = idx === 0 ? 0.0 : idx === 1 ? 1.15 : -1.25;
    const x = -6.8 + u * 13.6 + laneOffsetX;
    const weave = Math.sin(u * Math.PI * 1.4 + seedPhase + idx * 0.45) * 0.85;
    const z = weave + laneOffsetZ;
    const bobY = Math.sin(ts * 1.35 + idx * 1.4 + seedPhase) * 0.04;
    return out.set(x, bobY, z);
  };

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.46,
      azimuthSweep: 0.24,
      elevation: 0.26,
      impactT: -1,
      shakeStrength: 0,
      paddingScale: 0.92,
    },
    update: (t, focusPoints) => {
      focusPoints.length = 0;
      for (let i = 0; i < boats.length; i++) {
        evalBoat(i, t, _p0);
        evalBoat(i, t + 0.06, _p1);
        orientAlongVelocity(boats[i].group, _p0, _p1);
        boats[i].animateAt(t, true);
        if (i === 0) {
          _p2.copy(_p0);
        }
        focusPoints.push(_p0.clone());
      }

      for (let i = 0; i < mines.length; i++) {
        const cfg = mineLayout[i];
        const m = mines[i];
        m.group.position.set(
          cfg.x,
          Math.sin(t * 1.4 + cfg.phase + seedPhase) * 0.09,
          cfg.z,
        );
        m.group.rotation.set(
          Math.cos(t * 1.05 + cfg.phase) * 0.07,
          cfg.phase * 0.8,
          Math.sin(t * 0.9 + cfg.phase) * 0.09,
        );
        if (i < 3) focusPoints.push(m.group.position.clone());
      }

      const pingCycle = 2.0;
      for (let i = 0; i < pingRings.length; i++) {
        const phase = ((t / pingCycle) + i * 0.5) % 1;
        const r = pingRings[i];
        r.mesh.position.set(_p2.x, 0.08, _p2.z);
        r.mesh.scale.setScalar(1.2 + phase * 11.5);
        r.mat.opacity = Math.sin(phase * Math.PI) * 0.34;
      }
    },
  };
}

// ============================================================================
// 9. SUB_TORPEDO_STRIKE
// ============================================================================

export function buildSubTorpedoStrikeBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 71) / 71) * 0.35;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const sub = ctx.spawnUnit('submarine', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
    scaleOverride: ctx.scaleOverride?.unitA,
  });
  ctx.addObject(sub.group);

  const tanker = ctx.spawnUnit('destroyer', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  ctx.addObject(tanker.group);

  // Streamlined glowing-wake torpedo mesh oriented along +X
  const torpedoGroup = new THREE.Group();
  const torpBodyGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.35, 8);
  torpBodyGeo.rotateZ(-Math.PI / 2);
  const torpBodyMat = new THREE.MeshStandardMaterial({
    color: 0x26323e,
    roughness: 0.45,
    metalness: 0.4,
    flatShading: true,
  });
  const torpEdges = new THREE.LineBasicMaterial({ color: DIORAMA_INK_HEX });
  const torpBody = new THREE.Mesh(torpBodyGeo, torpBodyMat);
  torpBody.add(new THREE.LineSegments(new THREE.EdgesGeometry(torpBodyGeo, 20), torpEdges));
  const torpNoseGeo = new THREE.ConeGeometry(0.11, 0.34, 8);
  torpNoseGeo.rotateZ(-Math.PI / 2);
  const torpNoseMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const torpNose = new THREE.Mesh(torpNoseGeo, torpNoseMat);
  torpNose.position.x = 0.84;
  const torpGlowGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.18, 8);
  torpGlowGeo.rotateZ(-Math.PI / 2);
  const torpGlow = new THREE.Mesh(
    torpGlowGeo,
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc }),
  );
  torpGlow.position.x = -0.68;
  torpedoGroup.add(torpBody, torpNose, torpGlow);
  torpedoGroup.visible = false;
  ctx.addObject(torpedoGroup);

  const wakeTrail = ctx.fx.missileTrail(26);
  const reticle = ctx.fx.lockReticle();
  const expWater = ctx.fx.celExplosion();
  const expWaterTall = ctx.fx.celExplosion();
  const expFire = ctx.fx.celExplosion();
  const smokeCol = createCelSmokeColumn(ctx, 4, 0.52, seedPhase);

  const tLock = 0.16 * D;
  const tLaunch = 0.25 * D;
  const tImpact = 0.62 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Periscope Lock' },
    { t: tLaunch, type: 'launch', label: 'Torpedo Away' },
    { t: tImpact, type: 'impact', label: 'Hull Breach' },
    { t: tImpact + 0.02, type: 'explosion', label: 'Water Plume' },
  ];

  const startWorld = new THREE.Vector3();
  const hitWorld = new THREE.Vector3();
  const torpPos = new THREE.Vector3();
  const sampledWake = new Array(27).fill(0).map(() => new THREE.Vector3());

  const evalSub = (ts: number, out: THREE.Vector3) =>
    out.set(-6.2 + ts * 0.42, -0.34 + Math.sin(ts * 1.1 + seedPhase) * 0.03, 6.2 - ts * 0.16);

  const evalTanker = (ts: number, out: THREE.Vector3) =>
    out.set(-3.2 + ts * 0.68, Math.sin(ts * 0.85) * 0.04, -7.8 + ts * 0.08);

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.34,
      azimuthSweep: 0.18,
      elevation: 0.26,
      impactT: tImpact,
      shakeStrength: 0.62,
      paddingScale: 0.95,
    },
    update: (t, focusPoints) => {
      evalSub(t, _p0);
      evalSub(t + 0.05, _p1);
      orientAlongVelocity(sub.group, _p0, _p1);

      evalTanker(t, _p2);
      evalTanker(t + 0.05, _p3);
      const hitAtT = _p2.clone().setY(1.05);

      const damageTilt = t >= tImpact ? smooth01((t - tImpact) / 1.4) : 0;
      const sinkY = damageTilt * 0.24;
      _p2.y -= sinkY;
      _p3.y -= sinkY;
      orientAlongVelocity(tanker.group, _p2, _p3);
      if (damageTilt > 0) {
        tanker.group.rotateX(damageTilt * 0.26);
        tanker.group.rotateZ(damageTilt * -0.08);
      }

      // Compute fixed torpedo start/impact points cleanly for deterministic scrubbing
      evalSub(tLaunch, startWorld);
      startWorld.x += 2.2;
      startWorld.y = -0.02;
      evalTanker(tImpact, hitWorld);
      hitWorld.y = -0.02;

      for (let i = 0; i < sampledWake.length; i++) {
        const s = i / (sampledWake.length - 1);
        sampledWake[i].lerpVectors(startWorld, hitWorld, s);
        sampledWake[i].y = 0.08;
      }

      const prog = (t - tLaunch) / (tImpact - tLaunch);
      if (t >= tLaunch && t <= tImpact) {
        torpedoGroup.visible = true;
        torpPos.lerpVectors(startWorld, hitWorld, clamp01(prog));
        _nextPos.lerpVectors(startWorld, hitWorld, Math.min(1, clamp01(prog) + 0.04));
        orientAlongVelocity(torpedoGroup, torpPos, _nextPos);
        wakeTrail.update(sampledWake, prog);
      } else {
        torpedoGroup.visible = false;
        wakeTrail.update(sampledWake, t > tImpact ? 1.0 : 0.0);
      }

      reticle.update(
        hitAtT,
        t,
        tLock,
        0.05,
        tImpact + 0.14,
        4.6,
        0xf5b041,
        lockColorB,
      );

      _tmpPt.set(hitAtT.x, 0.12, hitAtT.z + 1.4);
      expWater.update(_tmpPt, t, tImpact, 2.25, 'water');
      _tmpPt.set(hitAtT.x - 0.5, 1.55, hitAtT.z + 0.9);
      expWaterTall.update(_tmpPt, t, tImpact + 0.05, 1.95, 'water');
      _tmpPt.set(hitAtT.x + 0.2, 1.15 - sinkY, hitAtT.z + 0.8);
      expFire.update(_tmpPt, t, tImpact + 0.06, 1.65, 'fire');

      _tmpPt.set(hitAtT.x, 1.25 - sinkY, hitAtT.z);
      smokeCol.update(_tmpPt, t, tImpact, 2.8, 4.8, -0.55);

      focusPoints.length = 0;
      focusPoints.push(_p0.clone(), _p2.clone());
      if (t >= tLaunch && t <= tImpact) focusPoints.push(torpPos.clone());
    },
  };
}

// ============================================================================
// 10. HARBOR_OIL_STRIKE
// ============================================================================

export function buildHarborOilStrikeBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 61) / 61) * 0.4;
  const lockColorB = colorStringToHex(ctx.flagB, 0xef4444);

  const missile = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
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
  const expTank1 = ctx.fx.celExplosion();
  const expTank2 = ctx.fx.celExplosion();
  const smoke1 = createCelSmokeColumn(ctx, 5, 0.62, seedPhase);
  const smoke2 = createCelSmokeColumn(ctx, 4, 0.56, seedPhase + 1.4);

  const tLock = 0.14 * D;
  const tLaunch = 0.2 * D;
  const tImpact1 = 0.54 * D;
  const tImpact2 = 0.67 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Terminal Lock' },
    { t: tLaunch, type: 'launch', label: 'Sea-Skim Inbound' },
    { t: tImpact1, type: 'impact', label: 'Tank 1 Impact' },
    { t: tImpact1, type: 'explosion', label: 'Primary Blast' },
    { t: tImpact1 + 0.04, type: 'fire_start', label: 'Depot Fire' },
    { t: tImpact2, type: 'explosion', label: 'Tank 2 Cascade' },
  ];

  const startWorld = new THREE.Vector3(2.8, 1.8, 15.5);
  const c1 = new THREE.Vector3(0.6, 1.35, 2.0);
  const c2 = new THREE.Vector3(-2.8, 2.3, -12.5);
  const tank1Pos = new THREE.Vector3(-4.6, 3.6, -25.5);
  const tank2Pos = new THREE.Vector3(3.4, 3.8, -24.8);
  const missilePos = new THREE.Vector3();
  const sampledCurve = new Array(31).fill(0).map(() => new THREE.Vector3());
  for (let i = 0; i < sampledCurve.length; i++) {
    evalCubicBezier(startWorld, c1, c2, tank1Pos, i / (sampledCurve.length - 1), sampledCurve[i]);
  }

  const evalJet = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    const x = -2.5 + u * 16.5;
    const y = 3.2 + Math.pow(Math.max(0, u - 0.35), 1.45) * 14.5;
    const z = 11.5 - u * 28.0;
    return out.set(x, y, z);
  };

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.16,
      azimuthSweep: 0.12,
      elevation: 0.22,
      impactT: tImpact1,
      shakeStrength: 0.68,
      paddingScale: 0.9,
    },
    update: (t, focusPoints) => {
      evalJet(t, _p0);
      evalJet(t + 0.04, _p1);
      const pullBank = t > 0.35 * D ? -0.45 * smooth01((t - 0.35 * D) / 0.8) : 0;
      orientAlongVelocity(jet.group, _p0, _p1, pullBank);
      jet.animateAt(t, true);

      const prog = (t - tLaunch) / (tImpact1 - tLaunch);
      if (t >= tLaunch && t <= tImpact1) {
        missile.group.visible = true;
        evalCubicBezier(startWorld, c1, c2, tank1Pos, prog, missilePos);
        evalCubicBezier(startWorld, c1, c2, tank1Pos, Math.min(1, prog + 0.025), _nextPos);
        orientAlongVelocity(missile.group, missilePos, _nextPos);
        missile.animateAt(t, true);
        trail.update(sampledCurve, prog);
      } else {
        missile.group.visible = false;
        trail.update(sampledCurve, t > tImpact1 ? 1.0 : 0.0);
      }

      reticle.update(tank1Pos, t, tLock, 0.06, tImpact1 + 0.12, 4.8, 0xf5b041, lockColorB);

      expTank1.update(tank1Pos, t, tImpact1, 2.75, 'fire');
      expTank2.update(tank2Pos, t, tImpact2, 2.5, 'fire');

      smoke1.update(tank1Pos, t, tImpact1, 3.0, 6.8, -1.1);
      smoke2.update(tank2Pos, t, tImpact2, 2.7, 5.9, -0.85);

      if (ctx.backdrop === 'fuel_tanks') {
        ctx.setWorldFireMode(Boolean(ctx.fireMode) || t >= tImpact1);
      }

      focusPoints.length = 0;
      focusPoints.push(tank1Pos.clone(), tank2Pos.clone());
      if (t >= tLaunch && t <= tImpact1) {
        focusPoints.push(missilePos.clone());
      } else {
        focusPoints.push(_p0.clone());
      }
    },
  };
}

// ============================================================================
// 11. FLEET_NIGHT_ESCAPE
// ============================================================================

export function buildFleetNightEscapeBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
  const D = ctx.duration;
  const seedPhase = ((ctx.seed % 59) / 59) * 0.45;

  const boats = [0, 1, 2].map(() => {
    const u = ctx.spawnUnit('missile_boat', {
      camo: ctx.camoA,
      flagColor: ctx.flagA,
      iffSide: 'A',
      scaleOverride: ctx.scaleOverride?.unitA,
    });
    ctx.addObject(u.group);
    return u;
  });

  // Extra bright white twin V-wake ribbons behind each escaping boat
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xe8f7ff,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const armGeo = new THREE.PlaneGeometry(7.2, 0.42);
  armGeo.rotateX(-Math.PI / 2);
  armGeo.translate(-3.6, 0, 0);

  const twinWakes = boats.map(() => {
    const g = new THREE.Group();
    g.userData.excludeFromBounds = true;
    const left = new THREE.Mesh(armGeo, wakeMat);
    left.position.set(-2.5, 0.085, -0.58);
    left.rotation.y = -0.22;
    const right = new THREE.Mesh(armGeo, wakeMat);
    right.position.set(-2.5, 0.085, 0.58);
    right.rotation.y = 0.22;
    g.add(left, right);
    ctx.addObject(g);
    return g;
  });

  const smokeBackA = createCelSmokeColumn(ctx, 5, 0.65, seedPhase);
  const smokeBackB = createCelSmokeColumn(ctx, 4, 0.58, seedPhase + 1.9);
  const backFireA = new THREE.Vector3(-4.6, 3.8, -25.5);
  const backFireB = new THREE.Vector3(4.2, 3.6, -25.0);

  const events: ActionTimelineEvent[] = [
    { t: 0, type: 'fire_start', label: 'Harbor Burning' },
    { t: 0.2 * D, type: 'launch', label: 'Full Speed Escape' },
  ];

  const evalEscapeBoat = (idx: number, ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    const fanX = idx === 0 ? -1.4 : idx === 1 ? -6.2 : 3.8;
    const spreadX = idx === 0 ? 0.0 : idx === 1 ? -3.8 : 4.2;
    const startZ = idx === 0 ? -12.2 : idx === 1 ? -13.6 : -14.2;
    const x = fanX + spreadX * Math.pow(u, 1.15);
    const z = startZ + u * 24.5;
    const y = Math.sin(ts * 2.2 + idx * 1.1 + seedPhase) * 0.06;
    return out.set(x, y, z);
  };

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.14,
      azimuthSweep: 0.14,
      elevation: 0.2,
      impactT: -1,
      shakeStrength: 0,
      paddingScale: 0.88,
    },
    update: (t, focusPoints) => {
      if (ctx.backdrop === 'fuel_tanks') {
        ctx.setWorldFireMode(true);
      }

      focusPoints.length = 0;
      for (let i = 0; i < boats.length; i++) {
        evalEscapeBoat(i, t, _p0);
        evalEscapeBoat(i, t + 0.05, _p1);
        orientAlongVelocity(boats[i].group, _p0, _p1, (i - 1) * 0.04);
        boats[i].animateAt(t, true);

        const wGroup = twinWakes[i];
        orientAlongVelocity(wGroup, _p0, _p1);
        wGroup.position.y = 0;
        focusPoints.push(_p0.clone());
      }

      smokeBackA.update(backFireA, t + 2.2, 0, 3.2, 7.2, -1.2);
      smokeBackB.update(backFireB, t + 1.1, 0, 2.9, 6.2, -0.9);
      focusPoints.push(backFireA.clone());
    },
  };
}

// ============================================================================
// 12. FPV_DRONE_CONVOY_STRIKE
// ============================================================================

export function buildFpvDroneConvoyStrikeBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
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
  const smokeCol = createCelSmokeColumn(ctx, 4, 0.54, seedPhase);

  const tLock = 0.14 * D;
  const tLaunch = 0.22 * D;
  const tImpact = 0.6 * D;

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'FPV Optical Lock' },
    { t: tLaunch, type: 'launch', label: 'Terminal Dive' },
    { t: tImpact, type: 'impact', label: 'Convoy Hit' },
    { t: tImpact, type: 'explosion', label: 'Payload Detonation' },
  ];

  const evalTruck = (idx: number, ts: number, out: THREE.Vector3) => {
    const clamped = idx === 0 && ts > tImpact ? tImpact + (ts - tImpact) * 0.18 : ts;
    const x = 1.6 - idx * 6.0 + clamped * 1.15;
    const z = (idx - 1) * 0.28;
    return out.set(x, 0, z);
  };

  const pStart = new THREE.Vector3(-9.5, 5.2, 11.8);
  const c1 = new THREE.Vector3(-2.4, 3.8, 7.6);
  const c2 = new THREE.Vector3(2.8, 2.2, 2.6);
  const hitPos = new THREE.Vector3();
  const dronePos = new THREE.Vector3();

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.42,
      azimuthSweep: 0.22,
      elevation: 0.25,
      impactT: tImpact,
      shakeStrength: 0.58,
      paddingScale: 0.92,
    },
    update: (t, focusPoints) => {
      focusPoints.length = 0;
      for (let i = 0; i < trucks.length; i++) {
        evalTruck(i, t, _p0);
        evalTruck(i, t + 0.05, _p1);
        orientAlongVelocity(trucks[i].group, _p0, _p1);
        if (i === 0) {
          const damageTilt = t >= tImpact ? smooth01((t - tImpact) / 1.4) : 0;
          if (damageTilt > 0) {
            trucks[i].group.rotateX(damageTilt * 0.22);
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
        orientAlongVelocity(drone.group, dronePos, _nextPos, -0.32 * Math.sin(diveProg * Math.PI));
        drone.animateAt(t, true);
        focusPoints.push(dronePos.clone());
      } else {
        drone.group.visible = false;
      }

      reticle.update(hitPos, t, tLock, 0.05, tImpact + 0.12, 3.8, 0xf5b041, lockColorB);
      evalTruck(0, tImpact, _tmpPt);
      _tmpPt.y = 1.25;
      expMain.update(_tmpPt, t, tImpact, 2.25, 'fire');
      smokeCol.update(hitPos, t, tImpact, 2.8, 5.2, -0.7);
    },
  };
}

// ============================================================================
// 13. TEL_BALLISTIC_LAUNCH
// ============================================================================

export function buildTelBallisticLaunchBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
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
    scaleOverride: (ctx.scaleOverride?.ordnance ?? 1.0) * 1.35,
  });
  ctx.addObject(missile.group);

  const trail = ctx.fx.missileTrail(32);
  const expBlast = ctx.fx.celExplosion();
  const smokeGround = createCelSmokeColumn(ctx, 5, 0.65, seedPhase);

  // Expanding ground ignition smoke ring seated flush at y = 0.14
  const ringGeo = new THREE.RingGeometry(0.65, 1.0, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xd8dee4,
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
    { t: tLaunch + 0.02, type: 'explosion', label: 'Ignition Plume' },
  ];

  const startWorld = new THREE.Vector3(-2.35, 5.2, 0);
  const c1 = new THREE.Vector3(-2.1, 13.5, -0.4);
  const c2 = new THREE.Vector3(4.5, 22.0, -3.5);
  const apexWorld = new THREE.Vector3(16.5, 26.5, -9.5);
  const sampledCurve = new Array(33).fill(0).map(() => new THREE.Vector3());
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
      shakeStrength: 0.56,
      paddingScale: 0.94,
    },
    update: (t, focusPoints) => {
      tel.group.position.set(0, 0, 0);
      tel.group.rotation.set(0, 0, 0);
      const erectU = smooth01(t / tLaunch);
      if (tel.groundRefs?.barrel) {
        tel.groundRefs.barrel.rotation.z = 0.12 + erectU * 1.32;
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

        const ringAge = t - tLaunch;
        const ringU = clamp01(ringAge / 1.8);
        blastRing.scale.setScalar(1.2 + Math.pow(ringU, 0.55) * 9.8);
        ringMat.opacity = Math.max(0, (1 - ringU) * 0.72);
      } else {
        missile.group.visible = false;
        trail.update(sampledCurve, 0);
        ringMat.opacity = 0;
      }

      expBlast.update(baseIgnition, t, tLaunch, 2.35, 'fire');
      smokeGround.update(baseIgnition, t, tLaunch, 2.8, 5.2, -0.5);

      focusPoints.length = 0;
      focusPoints.push(new THREE.Vector3(0, 1.4, 0), new THREE.Vector3(-2.35, 3.8, 0));
      if (t >= tLaunch) focusPoints.push(missilePos.clone());
    },
  };
}

// ============================================================================
// 14. BRIDGE_BOMBING_RUN
// ============================================================================

export function buildBridgeBombingRunBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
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

  // 3 falling iron/glide munitions dropping along parabolic arcs onto bridge deck
  const bombGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.68, 6);
  bombGeo.rotateZ(-Math.PI / 2);
  const bombMat = new THREE.MeshStandardMaterial({
    color: 0x202830,
    roughness: 0.6,
    metalness: 0.3,
    flatShading: true,
  });
  const bombEdge = new THREE.LineBasicMaterial({ color: DIORAMA_INK_HEX });
  const bombs = [0, 1, 2].map(() => {
    const g = new THREE.Mesh(bombGeo, bombMat);
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(bombGeo, 20), bombEdge));
    g.visible = false;
    ctx.addObject(g);
    return g;
  });

  const reticle = ctx.fx.lockReticle();
  const exps = [ctx.fx.celExplosion(), ctx.fx.celExplosion(), ctx.fx.celExplosion()];
  const smoke1 = createCelSmokeColumn(ctx, 4, 0.56, seedPhase);
  const smoke2 = createCelSmokeColumn(ctx, 4, 0.52, seedPhase + 1.3);

  const tLock = 0.14 * D;
  const tDrop = 0.28 * D;
  const targets = [
    new THREE.Vector3(-3.8, 2.48, -2.5),
    new THREE.Vector3(0.0, 2.48, -2.5),
    new THREE.Vector3(3.8, 2.48, -2.5),
  ];
  const dropTimes = [tDrop, tDrop + 0.08 * D, tDrop + 0.16 * D];
  const impactTimes = [0.46 * D, 0.56 * D, 0.66 * D];

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Bridge Target Lock' },
    { t: tDrop, type: 'launch', label: 'Bombs Away' },
    { t: impactTimes[0], type: 'impact', label: 'Span Hit 1' },
    { t: impactTimes[0], type: 'explosion', label: 'Cascade Blast 1' },
    { t: impactTimes[1], type: 'explosion', label: 'Cascade Blast 2' },
    { t: impactTimes[2], type: 'explosion', label: 'Cascade Blast 3' },
  ];

  const evalBomber = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    return out.set(-18.5 + u * 37.0, 6.8 + Math.sin(u * Math.PI) * 0.6, -2.5);
  };

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.28,
      azimuthSweep: 0.18,
      elevation: 0.28,
      impactT: impactTimes[0],
      shakeStrength: 0.64,
      paddingScale: 0.94,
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
          bombs[i].rotation.z = -0.25 - u * 0.95;
        } else {
          bombs[i].visible = false;
        }
        exps[i].update(targets[i], t, it, i === 1 ? 2.65 : 2.2, 'fire');
      }

      reticle.update(targets[1], t, tLock, 0.06, impactTimes[0] + 0.1, 4.6, 0xf5b041, lockColorB);
      smoke1.update(targets[0], t, impactTimes[0], 2.9, 5.8, -0.75);
      smoke2.update(targets[2], t, impactTimes[2], 2.7, 5.4, -0.65);

      focusPoints.length = 0;
      focusPoints.push(targets[0].clone(), targets[2].clone(), _p0.clone());
    },
  };
}

// ============================================================================
// 15. AIRFIELD_SCRAMBLE_RAID
// ============================================================================

export function buildAirfieldScrambleRaidBeat(ctx: ActionBeatBuildContext): ActionBeatRuntime {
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

  const plant = ctx.spawnUnit('power_plant_cooling_tower', {
    camo: ctx.camoB,
    flagColor: ctx.flagB,
    iffSide: 'B',
    scaleOverride: ctx.scaleOverride?.unitB,
  });
  ctx.addObject(plant.group);

  const missile = ctx.spawnUnit('cruise_missile', {
    camo: ctx.camoA,
    flagColor: ctx.flagA,
    iffSide: 'A',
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
  const expPlant = ctx.fx.celExplosion();
  const smokeHangar = createCelSmokeColumn(ctx, 5, 0.62, seedPhase);
  const smokePlant = createCelSmokeColumn(ctx, 4, 0.58, seedPhase + 1.5);

  const tLock = 0.14 * D;
  const tLaunch = 0.22 * D;
  const tImpact1 = 0.52 * D;
  const tImpact2 = 0.66 * D;

  const hangarHit = new THREE.Vector3(-1.8, 1.85, -3.6);
  const plantHit = new THREE.Vector3(6.0, 2.4, -7.2);
  const startWorld = new THREE.Vector3(-10.5, 4.4, 13.5);
  const c1 = new THREE.Vector3(-7.4, 2.8, 5.4);
  const c2 = new THREE.Vector3(-4.2, 2.0, -0.5);
  const sampledCurve = new Array(31).fill(0).map(() => new THREE.Vector3());
  for (let i = 0; i < sampledCurve.length; i++) {
    evalCubicBezier(startWorld, c1, c2, hangarHit, i / (sampledCurve.length - 1), sampledCurve[i]);
  }
  const missilePos = new THREE.Vector3();

  const events: ActionTimelineEvent[] = [
    { t: tLock, type: 'lock', label: 'Airfield Radar Lock' },
    { t: tLaunch, type: 'launch', label: 'Cruise Inbound' },
    { t: tImpact1, type: 'impact', label: 'Hangar Direct Hit' },
    { t: tImpact1, type: 'explosion', label: 'Primary Blast' },
    { t: tImpact1 + 0.04, type: 'fire_start', label: 'Apron Fire' },
    { t: tImpact2, type: 'explosion', label: 'Secondary Plant Blast' },
  ];

  const evalJet = (ts: number, out: THREE.Vector3) => {
    const u = clamp01(ts / D);
    const x = -14.0 + u * 29.0;
    const y = 3.4 + Math.pow(Math.max(0, u - 0.42), 1.45) * 12.0;
    const z = 4.2 - u * 11.5;
    return out.set(x, y, z);
  };

  return {
    events,
    cameraConfig: {
      baseAzimuth: 0.24,
      azimuthSweep: 0.16,
      elevation: 0.26,
      impactT: tImpact1,
      shakeStrength: 0.66,
      paddingScale: 0.94,
    },
    update: (t, focusPoints) => {
      hangar.group.position.set(-3.8, 0, -3.6);
      hangar.group.rotation.set(0, 0, 0);
      plant.group.position.set(6.2, 0, -7.2);
      plant.group.rotation.set(0, 0, 0);
      plant.animateAt(t, true);

      evalJet(t, _p0);
      evalJet(t + 0.04, _p1);
      const bank = t > 0.4 * D ? -0.48 * smooth01((t - 0.4 * D) / 0.8) : -0.1;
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

      reticle.update(hangarHit, t, tLock, 0.06, tImpact1 + 0.12, 4.5, 0xf5b041, lockColorB);
      expHangar.update(hangarHit, t, tImpact1, 2.7, 'fire');
      expPlant.update(plantHit, t, tImpact2, 2.45, 'fire');

      smokeHangar.update(hangarHit, t, tImpact1, 3.0, 6.4, -0.9);
      smokePlant.update(plantHit, t, tImpact2, 2.8, 5.8, -0.75);

      focusPoints.length = 0;
      focusPoints.push(hangarHit.clone(), plantHit.clone());
      focusPoints.push(t >= tLaunch && t <= tImpact1 ? missilePos.clone() : _p0.clone());
    },
  };
}



