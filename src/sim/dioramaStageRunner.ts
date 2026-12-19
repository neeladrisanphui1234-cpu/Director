import * as THREE from 'three';
import {
  type AABBCollider,
  type Vec3,
  resolveCircleAABB,
} from './dioramaCollisionAndPhysics';
import {
  type BreakableDebrisRig,
  type ImpactSurfaceKind,
  type SurfaceCraterDecal,
  createBreakableStructure,
  createGroundCrater,
  updateBreakableStructure,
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
  computeDualSubjectShot,
} from './dioramaCameraDirector';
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
}

export interface StageRunnerConfig {
  spec: StageSpec;
  alphaDoctrine?: CommanderDoctrine;
  betaDoctrine?: CommanderDoctrine;
  units?: readonly CampaignUnitState[];
  objectives?: readonly TacticalObjectiveNode[];
  impacts?: readonly StageRunnerImpactEvent[];
  trackedAudioSources?: TrackedAudioSource[];
  aspect?: number;
  fovDeg?: number;
  monumentalLowAngle?: boolean;
}

export interface StageRunnerFrameOutput {
  localT: number;
  camera: FramedShot;
  activeCraterCount: number;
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
  resolveUnitCollision: (pos: Vec3, radius: number) => Vec3;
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

  // Run deterministic AI-vs-AI battle simulation upfront (Grok vs Gemini style campaign driver)
  const battle = runAiCommanderBattle({
    seed: spec.seed,
    durationSec,
    alphaDoctrine: config.alphaDoctrine ?? 'blitz_aggressive',
    betaDoctrine: config.betaDoctrine ?? 'attrition_artillery',
    units: config.units ?? [],
    objectives: config.objectives ?? [],
  });

  // Shared blast bloom rig driven by the earliest scheduled impact
  const impacts = [...(config.impacts ?? [])].sort((a, b) => a.impactSec - b.impactSec);
  const primaryImpact = impacts[0];
  const blastBloom: BlastBloomRig = createBlastBloomRig({
    scale: 1.0,
    seed: spec.seed,
  });
  if (primaryImpact) {
    blastBloom.group.position.set(primaryImpact.pos.x, primaryImpact.pos.y, primaryImpact.pos.z);
  }
  group.add(blastBloom.group);

  // Pre-build deterministic craters (toggled visible purely by localT >= impactSec)
  const craters: ManagedCrater[] = impacts.map((imp) => {
    const decal = createGroundCrater(imp.surface, imp.craterRadius);
    decal.group.position.set(imp.pos.x, imp.pos.y + 0.02, imp.pos.z);
    decal.group.visible = false;
    group.add(decal.group);
    return { decal, impactSec: imp.impactSec };
  });

  const destructibles: ManagedDestructible[] = [];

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

  function resolveUnitCollision(pos: Vec3, radius: number): Vec3 {
    const next: Vec3 = { x: pos.x, y: pos.y, z: pos.z };
    for (const c of colliders) {
      resolveCircleAABB(next, radius, c);
    }
    return next;
  }

  function computeCameraAt(localT: number): FramedShot {
    const t = Math.max(0, Math.min(durationSec, localT));
    const subjects: Vec3[] = [];
    if (primaryImpact) {
      subjects.push(primaryImpact.pos);
    }
    // Keep up to 2 representative unit anchors inside the dual-subject 9:16 frame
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
    });
  }

  function step(localT: number): StageRunnerFrameOutput {
    const t = Math.max(0, localT);

    if (primaryImpact) {
      updateBlastBloomRig(blastBloom, t, primaryImpact.impactSec, 2.1);
    }

    let activeCraterCount = 0;
    for (const c of craters) {
      const visible = t >= c.impactSec;
      c.decal.group.visible = visible;
      if (visible) activeCraterCount++;
    }

    for (const d of destructibles) {
      updateBreakableStructure(d.rig, t, d.impactSec);
    }

    return {
      localT: t,
      camera: computeCameraAt(t),
      activeCraterCount,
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
    resolveUnitCollision,
    step,
    exportAudioTelemetry,
    dispose,
  };
}
