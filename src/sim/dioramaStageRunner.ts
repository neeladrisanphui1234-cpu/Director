import * as THREE from 'three';
import {
  type AABBCollider,
  type Vec3,
} from './dioramaCollisionAndPhysics';
import {
  type BreakableDebrisRig,
  type BulletPuffRig,
  type ImpactSurfaceKind,
  type SurfaceCraterDecal,
  createBreakableStructure,
  createGroundCrater,
  createSurfaceHitPuff,
  resolveSurfaceForTerrain,
  updateBreakableStructure,
  updateSurfaceHitPuff,
} from './dioramaDestructionAndFX';
import {
  type BlastBloomRig,
  createBlastBloomRig,
  updateBlastBloomRig,
} from './dioramaBlastBloom';
import {
  type AudioTelemetryEnvelope,
  type TrackedAudioSource,
  buildAudioTelemetryEnvelope,
} from './dioramaAudioTelemetry';
import {
  type FramedShot,
  type ObstacleBounds,
  computeDualSubjectShot,
  computeMajorHitZoomOutShot,
  ensureDualSubjectPortraitFraming,
} from './dioramaCameraDirector';
import { evalMajorHitImpactWarp } from './dioramaPhysicsSim';
import { evalTransportExitSpawn } from './dioramaBlackSilSoldiers';
import {
  type AiBattleSimOutput,
  type CampaignUnitState,
  type CommanderDoctrine,
  type TacticalObjectiveNode,
  runAiCommanderBattle,
} from './dioramaAiCommanderSim';
import {
  type StageSpec,
  buildStageColliders,
} from './dioramaStageSpec';
import {
  clampToGroundY,
  resolveSolidCollisionIter,
  stepSweptProjectile,
} from './dioramaPhysicsHardening';
import {
  createBarrelFxRig,
  evalFiringCycle,
  makeCelToonMaterial,
} from './dioramaMotionRig';
import {
  type DirectionalBreachRig,
  createDirectionalBreachRig,
} from './dioramaWeaponHardpoints';

/**
 * Compute & Iron — Unified Deterministic StageRunner (Director v43)
 *
 * Single pure-TypeScript orchestration layer wiring together:
 *  - Stage colliders (`dioramaStageSpec` + `dioramaCollisionAndPhysics`)
 *  - Destructible structures + ground crater decals (`dioramaDestructionAndFX`)
 *  - Blast bloom rig (`dioramaBlastBloom`)
 *  - Dual-subject 9:16 camera director (`dioramaCameraDirector`)
 *  - Camera-distance audio telemetry JSON envelope (`dioramaAudioTelemetry`)
 *  - Deterministic AI-vs-AI commander simulation (`dioramaAiCommanderSim`)
 *
 * Zero React coupling, zero Math.random(), clean dispose().
 */

export interface StageRunnerImpactEvent {
  id: string;
  impactSec: number;
  pos: Vec3;
  surface: ImpactSurfaceKind;
  craterRadius: number;
  destructibleIndex?: number;
  /** Optional swept ballistic launch origin (exact weapon hardpoint world-space pos) */
  launchOrigin?: Vec3;
  /** Optional rear exhaust backblast plume anchor behind SAM/TEL canister tubes */
  backblastOrigin?: Vec3;
  /** Optional elevated launch arc boost (SAM/TEL upward launch from rear tubes) */
  launchUpwardArc?: boolean;
  /** Launch timestamp in seconds (defaults to impactSec - 0.65) */
  launchSec?: number;
}

export interface StageTransportDrop {
  id: string;
  object: THREE.Object3D;
  dropSec: number;
  landSec: number;
  getCarrierPos: (timeSec: number) => Vec3;
  landingPos: Vec3;
}

export interface StageRunnerConfig {
  spec: StageSpec;
  alphaDoctrine?: CommanderDoctrine;
  betaDoctrine?: CommanderDoctrine;
  units?: readonly CampaignUnitState[];
  objectives?: readonly TacticalObjectiveNode[];
  impacts?: readonly StageRunnerImpactEvent[];
  transportDrops?: readonly StageTransportDrop[];
  trackedAudioSources?: TrackedAudioSource[];
  aspect?: number;
  fovDeg?: number;
  monumentalLowAngle?: boolean;
  obstacles?: readonly ObstacleBounds[];
}

export interface StageRunnerFrameOutput {
  localT: number;
  simTimeSec: number;
  camera: FramedShot;
  activeCraterCount: number;
  hitStopActive: boolean;
  flashAlpha: number;
}

export interface StageRunnerHandle {
  group: THREE.Group;
  colliders: AABBCollider[];
  battle: AiBattleSimOutput;
  registerDestructible: (params: {
    intact: THREE.Object3D;
    size: Vec3;
    colorHex: number;
    impactSec: number;
    seed?: number;
  }) => number;
  registerDirectionalBreach: (params: {
    center: Vec3;
    size: Vec3;
    incomingWorldDir: Vec3;
    colorHex: number;
    impactSec: number;
    seed?: number;
  }) => number;
  setObstacles: (obstacles: readonly ObstacleBounds[]) => void;
  resolveUnitCollision: (pos: Vec3, radius: number) => Vec3;
  snapUnitToGround: (pos: Vec3, sinkOffset?: number) => Vec3;
  step: (localT: number) => StageRunnerFrameOutput;
  exportAudioTelemetry: (sampleRateHz?: number) => AudioTelemetryEnvelope;
  dispose: () => void;
}

interface ManagedDestructible {
  rig: BreakableDebrisRig;
  impactSec: number;
}

interface ManagedCrater {
  decal: SurfaceCraterDecal;
  impactSec: number;
}

export function createStageRunner(config: StageRunnerConfig): StageRunnerHandle {
  const { spec } = config;
  const durationSec = Math.max(1, spec.durationSec);
  const group = new THREE.Group();
  const safeName = spec.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  group.name = `stage_runner_${safeName || 'scene'}`;

  const colliders = buildStageColliders(spec.props);

  // Run deterministic AI-vs-AI battle simulation upfront with explicit standoff & colliders
  const battle = runAiCommanderBattle({
    seed: spec.seed,
    durationSec,
    alphaDoctrine: config.alphaDoctrine ?? 'blitz_aggressive',
    betaDoctrine: config.betaDoctrine ?? 'attrition_artillery',
    units: config.units ?? [],
    objectives: config.objectives ?? [],
    colliders,
    terrain: spec.terrain,
  });
  let obstacleBounds: ObstacleBounds[] = [...(config.obstacles ?? [])];

  // Shared blast bloom rig driven by the earliest scheduled impact (clamped to terrain)
  const impacts = [...(config.impacts ?? [])].sort((a, b) => a.impactSec - b.impactSec);
  const primaryImpact = impacts[0];
  const primaryGroundPos = primaryImpact
    ? clampToGroundY(primaryImpact.pos, spec.terrain, 0)
    : { x: 0, y: 0, z: 0 };

  const blastBloom: BlastBloomRig = createBlastBloomRig({
    scale: 1.0,
    seed: spec.seed,
  });
  if (primaryImpact) {
    blastBloom.group.position.set(primaryGroundPos.x, primaryGroundPos.y, primaryGroundPos.z);
  }
  group.add(blastBloom.group);

  // Pre-build deterministic craters + terrain-matched surface hit bursts (pure f(t), polygonOffset decals)
  const defaultSurface = resolveSurfaceForTerrain(spec.terrain);
  const craters: Array<ManagedCrater & { puff: BulletPuffRig }> = impacts.map((imp, idx) => {
    const surface = imp.surface ?? defaultSurface;
    const gPos = clampToGroundY(imp.pos, spec.terrain, 0.02);
    const decal = createGroundCrater(surface, imp.craterRadius);
    decal.group.position.set(gPos.x, gPos.y, gPos.z);
    decal.group.visible = false;
    group.add(decal.group);

    const puff = createSurfaceHitPuff(surface, spec.seed + idx * 19, 10);
    puff.group.position.set(gPos.x, gPos.y, gPos.z);
    puff.group.visible = false;
    group.add(puff.group);
    return { decal, puff, impactSec: imp.impactSec };
  });

  const transportDrops = config.transportDrops ?? [];

  // Optional swept ballistic projectile/tracer stopping cleanly on collider hit (zero tunneling)
  interface SweptTracer {
    launchSec: number;
    endSec: number;
    samples: Vec3[];
    meshGroup: THREE.Group;
    launchFxAnchor: THREE.Object3D;
    launchFx: ReturnType<typeof createBarrelFxRig>;
    smokeTrail: THREE.Mesh[];
    smokeMat: THREE.MeshBasicMaterial;
  }

  let tracer: SweptTracer | null = null;
  if (primaryImpact?.launchOrigin) {
    const origin = primaryImpact.launchOrigin;
    const launchSec = primaryImpact.launchSec ?? Math.max(0, primaryImpact.impactSec - 0.65);
    const target = primaryImpact.pos;
    const flightDur = Math.max(0.18, primaryImpact.impactSec - launchSec);
    const gravity = primaryImpact.launchUpwardArc ? 11.8 : 4.2;
    const fixedDt = 1 / 60;
    const steps = Math.max(12, Math.ceil(flightDur / fixedDt));

    // Exact initial velocity to arc smoothly from launchOrigin to target in flightDur
    const vx = (target.x - origin.x) / flightDur;
    const vy = (target.y - origin.y + 0.5 * gravity * flightDur * flightDur) / flightDur;
    const vz = (target.z - origin.z) / flightDur;

    const samples: Vec3[] = [{ x: origin.x, y: origin.y, z: origin.z }];
    let curPos: Vec3 = { x: origin.x, y: origin.y, z: origin.z };
    let curVy = vy;
    let endSec = launchSec + flightDur;

    for (let i = 1; i <= steps; i++) {
      const stepRes = stepSweptProjectile({
        prevPos: curPos,
        velocity: { x: vx, y: curVy, z: vz },
        dt: fixedDt,
        gravity,
        colliders,
        terrain: spec.terrain,
      });
      curPos = stepRes.nextPos;
      curVy -= gravity * fixedDt;
      samples.push({ x: curPos.x, y: curPos.y, z: curPos.z });
      if (stepRes.hit.hit) {
        endSec = launchSec + i * fixedDt;
        // Snap blast anchor cleanly to exact swept impact point
        blastBloom.group.position.set(curPos.x, Math.max(0, curPos.y), curPos.z);
        break;
      }
    }

    // Build cel-ink missile/tracer body + glowing exhaust core
    const meshGroup = new THREE.Group();
    meshGroup.name = 'swept_projectile_tracer';
    meshGroup.userData.excludeFromBounds = true;
    meshGroup.visible = false;

    const bodyGeo = new THREE.CylinderGeometry(0.06, 0.085, 0.92, 8);
    bodyGeo.rotateZ(-Math.PI / 2);
    const bodyMat = makeCelToonMaterial(0xe2e8f0);
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeo, 24), new THREE.LineBasicMaterial({ color: 0x0b1117 })));
    meshGroup.add(bodyMesh);

    const tipGeo = new THREE.ConeGeometry(0.065, 0.24, 8);
    tipGeo.rotateZ(-Math.PI / 2);
    const tipMesh = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: 0xff6b35 }));
    tipMesh.position.set(0.56, 0, 0);
    meshGroup.add(tipMesh);

    const tailGeo = new THREE.ConeGeometry(0.095, 1.35, 6);
    tailGeo.rotateZ(Math.PI / 2);
    const tailMesh = new THREE.Mesh(
      tailGeo,
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    tailMesh.position.set(-1.12, 0, 0);
    meshGroup.add(tailMesh);
    group.add(meshGroup);

    // Lightweight cel-ink smoke trail beads along the swept path
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xd8e2ec,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const puffGeo = new THREE.DodecahedronGeometry(0.22, 0);
    const puffEdgeGeo = new THREE.EdgesGeometry(puffGeo, 32);
    const puffInkMat = new THREE.LineBasicMaterial({ color: 0x0b1117, transparent: true, opacity: 0.45 });
    const smokeTrail: THREE.Mesh[] = [];
    for (let i = 0; i < 14; i++) {
      const puff = new THREE.Mesh(puffGeo, smokeMat);
      puff.add(new THREE.LineSegments(puffEdgeGeo, puffInkMat));
      puff.userData.excludeFromBounds = true;
      puff.visible = false;
      group.add(puff);
      smokeTrail.push(puff);
    }

    // Muzzle flash rig at launchOrigin oriented toward initial velocity
    const launchFxAnchor = new THREE.Object3D();
    launchFxAnchor.position.set(origin.x, origin.y, origin.z);
    const dir = new THREE.Vector3(vx, vy, vz).normalize();
    launchFxAnchor.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
    group.add(launchFxAnchor);
    const launchFx = createBarrelFxRig(launchFxAnchor, 1.15, 0xffb347);

    tracer = {
      launchSec,
      endSec,
      samples,
      meshGroup,
      launchFxAnchor,
      launchFx,
      smokeTrail,
      smokeMat,
    };
  }

  // Optional rear exhaust backblast plume behind raised SAM/TEL launch tubes
  let backblastGroup: THREE.Group | null = null;
  let backblastPuffs: THREE.Mesh[] = [];
  if (primaryImpact?.backblastOrigin) {
    const bb = primaryImpact.backblastOrigin;
    const origin = primaryImpact.launchOrigin ?? bb;
    const outDir = new THREE.Vector3(bb.x - origin.x, bb.y - origin.y, bb.z - origin.z).normalize();
    if (outDir.lengthSq() < 0.01) outDir.set(-1, -0.3, 0).normalize();
    backblastGroup = new THREE.Group();
    backblastGroup.name = 'sam_backblast_plume';
    backblastGroup.userData.excludeFromBounds = true;
    backblastGroup.position.set(bb.x, Math.max(0.15, bb.y), bb.z);
    const plumeMat = new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const dustGeo = new THREE.DodecahedronGeometry(0.28, 0);
    backblastPuffs = [];
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(dustGeo, plumeMat);
      p.userData.dir = outDir.clone();
      backblastGroup.add(p);
      backblastPuffs.push(p);
    }
    backblastGroup.visible = false;
    group.add(backblastGroup);
  }

  const destructibles: ManagedDestructible[] = [];
  const breaches: Array<{ rig: DirectionalBreachRig; update: (t: number, imp: number) => void; impactSec: number }> = [];

  function registerDestructible(params: {
    intact: THREE.Object3D;
    size: Vec3;
    colorHex: number;
    impactSec: number;
    seed?: number;
  }): number {
    const rig = createBreakableStructure({
      intact: params.intact,
      size: params.size,
      colorHex: params.colorHex,
      seed: params.seed ?? spec.seed + destructibles.length * 17,
    });
    group.add(rig.group);
    destructibles.push({ rig, impactSec: params.impactSec });
    return destructibles.length - 1;
  }

  function registerDirectionalBreach(params: {
    center: Vec3;
    size: Vec3;
    incomingWorldDir: Vec3;
    colorHex: number;
    impactSec: number;
    seed?: number;
  }): number {
    const b = createDirectionalBreachRig({
      center: params.center,
      size: params.size,
      incomingWorldDir: params.incomingWorldDir,
      colorHex: params.colorHex,
      seed: params.seed ?? spec.seed + breaches.length * 29,
    });
    group.add(b.rig.group);
    breaches.push({ rig: b.rig, update: b.update, impactSec: params.impactSec });
    return breaches.length - 1;
  }

  function setObstacles(obstacles: readonly ObstacleBounds[]): void {
    obstacleBounds = [...obstacles];
  }

  function resolveUnitCollision(pos: Vec3, radius: number): Vec3 {
    const clamped = clampToGroundY(pos, spec.terrain, 0);
    return resolveSolidCollisionIter(clamped, radius, colliders, 4);
  }

  function snapUnitToGround(pos: Vec3, sinkOffset = 0): Vec3 {
    return clampToGroundY(pos, spec.terrain, sinkOffset);
  }

  function sampleTracerPosAt(timeSec: number): Vec3 | null {
    if (!tracer || tracer.samples.length < 2) return null;
    const span = Math.max(0.05, tracer.endSec - tracer.launchSec);
    const u = Math.max(0, Math.min(1, (timeSec - tracer.launchSec) / span));
    const idxF = u * (tracer.samples.length - 1);
    const i0 = Math.min(tracer.samples.length - 2, Math.floor(idxF));
    const frac = idxF - i0;
    const p0 = tracer.samples[i0];
    const p1 = tracer.samples[i0 + 1];
    return {
      x: p0.x + (p1.x - p0.x) * frac,
      y: p0.y + (p1.y - p0.y) * frac,
      z: p0.z + (p1.z - p0.z) * frac,
    };
  }

  function computeCameraAt(localT: number): FramedShot {
    const t = Math.max(0, Math.min(durationSec, localT));
    if (primaryImpact && t >= primaryImpact.impactSec && t <= primaryImpact.impactSec + 1.45) {
      const blastRadius = Math.max(2.8, primaryImpact.craterRadius * 1.45);
      return computeMajorHitZoomOutShot({
        impactCenter: primaryImpact.pos,
        boundingRadius: blastRadius,
        t,
        impactSec: primaryImpact.impactSec,
        fovDeg: config.fovDeg ?? 44,
        shakeAmp: 0.44,
        obstacles: obstacleBounds,
        minGroundY: 0.65,
      });
    }

    // Dual-subject 9:16 portrait guard while projectile is in flight (attacker + munition + target)
    if (
      primaryImpact &&
      tracer &&
      primaryImpact.launchOrigin &&
      t >= tracer.launchSec &&
      t < primaryImpact.impactSec
    ) {
      const munitionPos = sampleTracerPosAt(t) ?? primaryImpact.launchOrigin;
      return ensureDualSubjectPortraitFraming({
        attacker: primaryImpact.launchOrigin,
        munition: munitionPos,
        target: primaryImpact.pos,
        aspect: config.aspect ?? 9 / 16,
        fovDeg: config.fovDeg ?? 42,
        obstacles: obstacleBounds,
        minGroundY: 0.65,
        clearanceFactor: 1.45,
      });
    }

    const subjects: Vec3[] = [];
    if (primaryImpact) {
      subjects.push(primaryImpact.pos);
    }
    for (const u of spec.units.slice(0, 2)) {
      subjects.push({ x: u.pos.x, y: u.pos.y, z: u.pos.z });
    }
    if (subjects.length === 0) {
      subjects.push({ x: 0, y: 0, z: 0 });
    }
    return computeDualSubjectShot({
      subjects,
      aspect: config.aspect ?? 9 / 16,
      fovDeg: config.fovDeg ?? 42,
      azimuthRad: 0.35 + Math.sin(t * 0.28) * 0.14,
      monumentalLowAngle: config.monumentalLowAngle ?? false,
      obstacles: obstacleBounds,
      minGroundY: 0.65,
      clearanceFactor: 1.45,
    });
  }

  function step(localT: number): StageRunnerFrameOutput {
    const rawT = Math.max(0, localT);
    const warp = primaryImpact
      ? evalMajorHitImpactWarp(rawT, primaryImpact.impactSec, 0.14, 0.22, 0.44)
      : {
          effectiveTime: rawT,
          hitStopActive: false,
          zoomOutActive: false,
          dtSinceImpact: -1,
          shake: { x: 0, y: 0, z: 0, active: false },
          flashAlpha: 0,
        };
    const t = warp.effectiveTime;

    // Update swept ballistic tracer + muzzle flash + trail puffs
    if (tracer) {
      const span = Math.max(0.05, tracer.endSec - tracer.launchSec);
      const u = (t - tracer.launchSec) / span;
      const inFlight = u >= 0 && u <= 1;
      tracer.meshGroup.visible = inFlight;

      if (t >= tracer.launchSec && t <= tracer.launchSec + 0.9) {
        tracer.launchFx.update(evalFiringCycle(t - tracer.launchSec, 4.0, 0, 0.02, 0.24));
      } else {
        tracer.launchFx.update({
          fireActive: false,
          cycleU: 1,
          fireU: 0,
          recoilOffset: 0,
          muzzleScale: 0,
          smokeScale: 0,
          smokeAlpha: 0,
        });
      }

      if (inFlight && tracer.samples.length >= 2) {
        const idxF = u * (tracer.samples.length - 1);
        const i0 = Math.min(tracer.samples.length - 2, Math.floor(idxF));
        const frac = idxF - i0;
        const p0 = tracer.samples[i0];
        const p1 = tracer.samples[i0 + 1];
        const px = p0.x + (p1.x - p0.x) * frac;
        const py = p0.y + (p1.y - p0.y) * frac;
        const pz = p0.z + (p1.z - p0.z) * frac;
        tracer.meshGroup.position.set(px, py, pz);
        const tangent = new THREE.Vector3(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z).normalize();
        tracer.meshGroup.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tangent);
      }

      // Fade trailing smoke puffs slightly after impact too
      const trailActive = u >= 0 && t <= tracer.endSec + 0.7;
      tracer.smokeMat.opacity = trailActive
        ? Math.max(0, 0.5 * (1 - Math.max(0, t - tracer.endSec) / 0.7))
        : 0;
      for (let i = 0; i < tracer.smokeTrail.length; i++) {
        const puff = tracer.smokeTrail[i];
        const pu = Math.min(u, 1) - (i + 1) * 0.11;
        if (!trailActive || pu < 0) {
          puff.visible = false;
          continue;
        }
        const si = Math.min(tracer.samples.length - 1, Math.floor(pu * (tracer.samples.length - 1)));
        const sp = tracer.samples[si];
        puff.visible = true;
        puff.position.set(sp.x, sp.y + i * 0.04, sp.z);
        puff.scale.setScalar(0.75 + i * 0.35 + Math.max(0, t - tracer.endSec) * 0.9);
      }
    }

    if (primaryImpact) {
      updateBlastBloomRig(blastBloom, t, primaryImpact.impactSec, 2.1);
    }

    let activeCraterCount = 0;
    for (const c of craters) {
      const visible = t >= c.impactSec;
      c.decal.group.visible = visible;
      if (visible) activeCraterCount++;
      updateSurfaceHitPuff(c.puff, t, c.impactSec, 0.85);
    }

    // Physical transport-exit infantry deployments (never teleport in)
    for (let i = 0; i < transportDrops.length; i++) {
      const drop = transportDrops[i];
      const groundedLanding = clampToGroundY(drop.landingPos, spec.terrain, 0);
      const exitState = evalTransportExitSpawn({
        t,
        dropSec: drop.dropSec,
        landSec: drop.landSec,
        getCarrierPos: drop.getCarrierPos,
        landingPos: groundedLanding,
      });
      drop.object.visible = exitState.visible;
      drop.object.position.set(exitState.pos.x, exitState.pos.y, exitState.pos.z);
    }

    // Animate rear SAM/TEL exhaust backblast plume on launch
    if (backblastGroup && tracer) {
      const bbDt = t - tracer.launchSec;
      const bbActive = bbDt >= 0 && bbDt < 0.85;
      backblastGroup.visible = bbActive;
      if (bbActive) {
        const u = bbDt / 0.85;
        for (let i = 0; i < backblastPuffs.length; i++) {
          const p = backblastPuffs[i];
          const dir = p.userData.dir as THREE.Vector3;
          const dist = (0.4 + i * 0.55) * (0.45 + u * 1.45);
          p.position.set(
            dir.x * dist,
            Math.max(0.1 - backblastGroup.position.y, dir.y * dist + i * 0.08),
            dir.z * dist + Math.sin(i * 2.1) * 0.18 * u,
          );
          p.scale.setScalar(0.75 + u * 1.85 + i * 0.18);
          (p.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.88 * (1 - u));
        }
      }
    }

    for (const d of destructibles) {
      updateBreakableStructure(d.rig, t, d.impactSec);
    }

    for (const b of breaches) {
      b.update(t, b.impactSec);
    }

    return {
      localT: rawT,
      simTimeSec: t,
      camera: computeCameraAt(rawT),
      activeCraterCount,
      hitStopActive: warp.hitStopActive,
      flashAlpha: warp.flashAlpha,
    };
  }

  function exportAudioTelemetry(sampleRateHz = 10): AudioTelemetryEnvelope {
    const sources: TrackedAudioSource[] = config.trackedAudioSources ?? impacts.map((imp) => ({
      id: imp.id,
      kind: 'impact' as const,
      eventTimeSec: imp.impactSec,
      getPos: () => imp.pos,
    }));

    return buildAudioTelemetryEnvelope({
      durationSec,
      sampleRateHz,
      getCameraPos: (timeSec) => computeCameraAt(timeSec).pos,
      sources,
    });
  }

  function dispose(): void {
    for (const c of craters) {
      c.decal.dispose();
      c.puff.dispose();
    }
    for (const b of breaches) {
      b.rig.dispose();
    }
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    group.traverse((obj) => {
      const anyObj = obj as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
      if (anyObj.geometry) geos.add(anyObj.geometry);
      if (anyObj.material) {
        if (Array.isArray(anyObj.material)) {
          for (const m of anyObj.material) mats.add(m);
        } else {
          mats.add(anyObj.material);
        }
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }

  return {
    group,
    colliders,
    battle,
    registerDestructible,
    registerDirectionalBreach,
    setObstacles,
    resolveUnitCollision,
    snapUnitToGround,
    step,
    exportAudioTelemetry,
    dispose,
  };
}
