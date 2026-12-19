import * as THREE from 'three';
import { CamoPresetId, disposeSeaAssetGroup, Vec3Tuple } from './dioramaSeaAssets';
import { WorldAtmospherePreset } from './dioramaWorldAssets';
import {
  ActionBeatBuildContext,
  ActionBeatUnitHandle,
  ActionScaleOverrideMap,
  ActionTimelineEvent,
} from './dioramaActionBeats';
import {
  ACTION_REGISTRY,
  ActionCameraMode,
  ActionCameraSpec,
  ActionPresetId,
  ActionRegistryEntry,
  CREW_CANONICAL_SCALE,
  createWorldFromRegistry,
  FX_REGISTRY,
  RegisteredBackdropId,
  RegisteredTerrainId,
  UNIT_REGISTRY,
} from './dioramaRegistry';

import {
  evaluateCameraKeyframes,
  type CameraKeyframe,
  type CameraKeyframeEase,
} from './dioramaAutoFrame';

export type { ActionEventType, ActionScaleOverrideMap, ActionTimelineEvent } from './dioramaActionBeats';
export type {
  ActionCameraMode,
  ActionCameraSpec,
  ActionPresetId,
  ActionRegistryEntry,
  CameraKeyframe,
  CameraKeyframeEase,
} from './dioramaRegistry';

export interface DioramaActionBeatSpec {
  actionPreset: ActionPresetId;
  duration?: number;
  world?: {
    terrain?: RegisteredTerrainId;
    backdrop?: RegisteredBackdropId;
    fireMode?: boolean;
  };
  camera?: ActionCameraSpec;
  camoA?: CamoPresetId;
  camoB?: CamoPresetId;
  flagA?: string;
  flagB?: string;
  scaleOverride?: ActionScaleOverrideMap;
  seed?: number;
}

export interface ResolvedActionSpec {
  actionPreset: ActionPresetId;
  duration: number;
  world: {
    terrain: RegisteredTerrainId;
    backdrop: RegisteredBackdropId;
    fireMode: boolean;
  };
  camera: ActionCameraSpec;
  camoA: CamoPresetId;
  camoB: CamoPresetId;
  flagA: string;
  flagB: string;
  scaleOverride?: ActionScaleOverrideMap;
  seed: number;
}

export interface ActionSceneController {
  sceneRoot: THREE.Group;
  getSpec: () => ResolvedActionSpec;
  getPresetMeta: () => ActionRegistryEntry;
  getDuration: () => number;
  getAtmosphere: () => WorldAtmospherePreset;
  getEvents: () => ActionTimelineEvent[];
  update: (t: number) => void;
  evaluateActionCamera: (
    camera: THREE.PerspectiveCamera,
    t: number,
    aspect: number,
    cameraOverride?: ActionCameraSpec,
    outLookTarget?: THREE.Vector3,
  ) => void;
  getCameraFocusSphere: (outSphere: THREE.Sphere) => THREE.Sphere;
  dispose: () => void;
}

/** Dynamic list of registered action presets read directly from ACTION_REGISTRY */
export function getActionPresetOrder(): ActionPresetId[] {
  return Object.keys(ACTION_REGISTRY) as ActionPresetId[];
}

// Reusable scratch math helpers (zero per-frame allocations)
const _shake = new THREE.Vector3();
const _box = new THREE.Box3();
const _camDir = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _leadPos = new THREE.Vector3();
const _chaseBack = new THREE.Vector3();

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function smooth01(x: number): number {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
}

/**
 * Create a pure deterministic f(t) Action Choreography scene controller
 * driven dynamically from `ACTION_REGISTRY`, `UNIT_REGISTRY`, `TERRAIN_REGISTRY`,
 * `BACKDROP_REGISTRY`, and `FX_REGISTRY` in `dioramaRegistry.ts`.
 */
export function createDioramaActionScene(
  inputSpec: DioramaActionBeatSpec,
): ActionSceneController {
  const fallbackEntry = Object.values(ACTION_REGISTRY)[0];
  const entry = ACTION_REGISTRY[inputSpec.actionPreset] ?? fallbackEntry;
  const defaults = entry.defaults;
  const duration = Math.max(2.5, inputSpec.duration ?? defaults.duration);

  const spec: ResolvedActionSpec = {
    actionPreset: entry.id,
    duration,
    world: {
      terrain: inputSpec.world?.terrain ?? defaults.world.terrain,
      backdrop: inputSpec.world?.backdrop ?? defaults.world.backdrop,
      fireMode: inputSpec.world?.fireMode ?? defaults.world.fireMode,
    },
    camera: inputSpec.camera ?? defaults.camera ?? { mode: 'auto' },
    camoA: inputSpec.camoA ?? defaults.camoA,
    camoB: inputSpec.camoB ?? defaults.camoB,
    flagA: inputSpec.flagA ?? defaults.flagA,
    flagB: inputSpec.flagB ?? defaults.flagB,
    scaleOverride: inputSpec.scaleOverride ?? defaults.scaleOverride,
    seed: inputSpec.seed ?? defaults.seed,
  };

  const sceneRoot = new THREE.Group();
  const world = createWorldFromRegistry({
    terrain: spec.world.terrain,
    backdrop: spec.world.backdrop,
    fireMode: Boolean(spec.world.fireMode),
  });
  sceneRoot.add(world.group);

  const focusPoints: THREE.Vector3[] = [];
  const activeSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 12);

  const spawnedUnits: Array<{ dispose: () => void }> = [];
  const extraObjects: THREE.Object3D[] = [];
  const fxList: Array<{ dispose: () => void }> = [];

  const registerFx = <T extends { group: THREE.Group; dispose: () => void }>(fx: T): T => {
    sceneRoot.add(fx.group);
    fxList.push(fx);
    return fx;
  };

  const buildCtx: ActionBeatBuildContext = {
    duration,
    seed: spec.seed,
    camoA: spec.camoA,
    camoB: spec.camoB,
    flagA: spec.flagA,
    flagB: spec.flagB,
    backdrop: spec.world.backdrop,
    terrain: spec.world.terrain,
    fireMode: spec.world.fireMode,
    scaleOverride: spec.scaleOverride,
    crewCanonicalScale: CREW_CANONICAL_SCALE,
    spawnUnit: (unitId, opts): ActionBeatUnitHandle => {
      const unitEntry = UNIT_REGISTRY[unitId];
      if (!unitEntry) {
        throw new Error(`Unit "${unitId}" is not registered in UNIT_REGISTRY.`);
      }
      const inst = unitEntry.create(opts.camo, {
        flagColor: opts.flagColor,
        iffSide: opts.iffSide,
        scaleOverride: opts.scaleOverride,
        useCanonicalScale: true,
      });
      spawnedUnits.push(inst);
      return {
        group: inst.group,
        forwardAnchor: inst.forwardAnchor,
        aftAnchor: inst.aftAnchor,
        weaponAnchor: inst.weaponAnchor,
        weaponAnchorObject: inst.weaponAnchorObject,
        groundRefs: inst.groundRefs,
        animateAt: inst.animateAt,
      };
    },
    addObject: (obj) => {
      sceneRoot.add(obj);
      extraObjects.push(obj);
    },
    setWorldFireMode: (enabled) => {
      world.setFireMode(enabled);
    },
    fx: {
      muzzleFlash: () => registerFx(FX_REGISTRY.muzzleFlash.create()),
      tracerBurst: (maxCount, colorHex) =>
        registerFx(FX_REGISTRY.tracerBurst.create(maxCount, colorHex)),
      missileTrail: (maxPuffs) => registerFx(FX_REGISTRY.missileTrail.create(maxPuffs)),
      lockReticle: () => registerFx(FX_REGISTRY.lockReticle.create()),
      celExplosion: () => registerFx(FX_REGISTRY.celExplosion.create()),
      flareVolley: (count) => registerFx(FX_REGISTRY.flareVolley.create(count)),
    },
  };

  const runtime = entry.build(buildCtx);
  const D = duration;

  // Initial pose evaluation at t = 0
  runtime.update(0, focusPoints);

  const getCameraFocusSphere = (outSphere: THREE.Sphere): THREE.Sphere => {
    _box.makeEmpty();
    for (const pt of focusPoints) {
      _box.expandByPoint(pt);
    }
    if (_box.isEmpty()) {
      _box.set(new THREE.Vector3(-8, 0, -8), new THREE.Vector3(8, 5, 8));
    }
    _box.expandByScalar(4.2);
    _box.getBoundingSphere(outSphere);
    outSphere.radius = Math.max(7.5, outSphere.radius);
    return outSphere;
  };

  const evaluateActionCamera = (
    camera: THREE.PerspectiveCamera,
    t: number,
    aspect: number,
    cameraOverride?: ActionCameraSpec,
    outLookTarget?: THREE.Vector3,
  ) => {
    getCameraFocusSphere(activeSphere);
    const camSpec = cameraOverride ?? spec.camera;
    const mode: ActionCameraMode = camSpec.mode ?? 'auto';
    const safeT = Number.isFinite(t) ? t : 0;
    const hasKeyframes = Array.isArray(camSpec.keyframes) && camSpec.keyframes.length > 0;

    if ((mode === 'spline' || hasKeyframes) && camSpec.keyframes && camSpec.keyframes.length > 0) {
      const anchorOffset = camSpec.offsetMode === 'relative' ? activeSphere.center : undefined;
      if (evaluateCameraKeyframes(camera, camSpec.keyframes, safeT, _lookTarget, anchorOffset)) {
        if (outLookTarget) outLookTarget.copy(_lookTarget);
        return;
      }
    }

    camera.up.set(0, 1, 0);

    const rawAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 9 / 16;
    const safeAspect = Math.max(0.25, rawAspect);
    const isPortrait = safeAspect < 1;

    const targetFov =
      typeof camSpec.fov === 'number' && Number.isFinite(camSpec.fov)
        ? camSpec.fov
        : isPortrait
          ? 35
          : 42;
    const clampedFov = Math.max(25, Math.min(75, targetFov));
    if (Math.abs(camera.fov - clampedFov) > 0.05) {
      camera.fov = clampedFov;
      camera.updateProjectionMatrix();
    }

    const safeFovDeg = Number.isFinite(camera.fov) ? Math.max(25, Math.min(75, camera.fov)) : 42;
    const fovRad = THREE.MathUtils.degToRad(safeFovDeg);
    const hFovRad = 2 * Math.atan(Math.tan(fovRad * 0.5) * safeAspect);
    const effectiveFov = isPortrait ? Math.min(fovRad, hFovRad) : fovRad;

    const padding = (isPortrait ? 0.78 : 1.38) * runtime.cameraConfig.paddingScale;
    const baseDist = (activeSphere.radius / Math.sin(effectiveFov * 0.5)) * padding;
    const u = clamp01(safeT / D);

    const leadPt = focusPoints[0] ?? activeSphere.center;
    const secondaryPt = focusPoints[1] ?? activeSphere.center;
    _lookTarget.copy(activeSphere.center);

    if (mode === 'manual') {
      const p: Vec3Tuple = camSpec.pos ?? [
        activeSphere.center.x + baseDist * 0.45,
        activeSphere.center.y + baseDist * 0.32,
        activeSphere.center.z + baseDist * 0.84,
      ];
      const tgt: Vec3Tuple = camSpec.target ?? [
        activeSphere.center.x,
        activeSphere.center.y,
        activeSphere.center.z,
      ];
      camera.position.set(p[0], p[1], p[2]);
      _lookTarget.set(tgt[0], tgt[1], tgt[2]);
      camera.lookAt(_lookTarget);
      if (outLookTarget) outLookTarget.copy(_lookTarget);
      return;
    }

    if (mode === 'orbit') {
      const az = runtime.cameraConfig.baseAzimuth + u * Math.PI * 1.15;
      const el = isPortrait ? 0.28 : 0.32;
      _camDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
      camera.position.copy(_lookTarget).addScaledVector(_camDir, baseDist * (isPortrait ? 0.84 : 0.96));
    } else if (mode === 'chase') {
      _leadPos.copy(leadPt).lerp(secondaryPt, 0.25);
      _chaseBack.subVectors(leadPt, secondaryPt);
      if (_chaseBack.lengthSq() < 0.05) {
        _chaseBack.set(-1, 0.2, 0.4);
      }
      _chaseBack.y = Math.max(0.28, _chaseBack.y + 0.32);
      _chaseBack.normalize();
      const chaseDist = Math.max(8.5, activeSphere.radius * 1.02);
      camera.position.copy(leadPt).addScaledVector(_chaseBack, chaseDist);
      camera.position.y = Math.max(1.4, camera.position.y + 2.2);
      _lookTarget.copy(_leadPos);
    } else if (mode === 'flyby') {
      const vantageX = activeSphere.center.x + activeSphere.radius * 0.65;
      const vantageY = Math.max(2.6, activeSphere.center.y + activeSphere.radius * 0.24);
      const vantageZ = activeSphere.center.z + baseDist * 0.72;
      camera.position.set(vantageX, vantageY, vantageZ);
      _lookTarget.copy(leadPt).lerp(activeSphere.center, 0.35);
    } else if (mode === 'topdown') {
      const el = isPortrait ? 1.28 : 1.34;
      const az = runtime.cameraConfig.baseAzimuth * 0.4;
      _camDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
      camera.position.copy(_lookTarget).addScaledVector(_camDir, baseDist * (isPortrait ? 0.9 : 1.05));
    } else if (mode === 'low_angle') {
      const az = runtime.cameraConfig.baseAzimuth + (u - 0.5) * 0.28;
      const el = isPortrait ? 0.11 : 0.085;
      _camDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
      camera.position.copy(_lookTarget).addScaledVector(_camDir, baseDist * (isPortrait ? 0.78 : 0.88));
      camera.position.y = Math.max(0.85, camera.position.y);
    } else {
      // 'auto'
      const az = runtime.cameraConfig.baseAzimuth + (u - 0.5) * runtime.cameraConfig.azimuthSweep;
      const el = runtime.cameraConfig.elevation + Math.sin(u * Math.PI) * 0.04;
      const pushScale = (isPortrait ? 0.94 : 1.0) - smooth01(u) * 0.08;
      const dist = baseDist * pushScale;
      _camDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
      camera.position.copy(_lookTarget).addScaledVector(_camDir, dist);
    }

    if (runtime.cameraConfig.impactT >= 0 && runtime.cameraConfig.shakeStrength > 0) {
      FX_REGISTRY.cameraShake.evaluate(
        safeT,
        runtime.cameraConfig.impactT,
        runtime.cameraConfig.shakeStrength,
        0.55,
        _shake,
      );
      camera.position.add(_shake);
    }

    camera.lookAt(_lookTarget);
    if (outLookTarget) outLookTarget.copy(_lookTarget);
  };

  const update = (t: number) => {
    const safeT = Number.isFinite(t) ? t : 0;
    const clampedT = Math.max(0, Math.min(D, safeT));
    runtime.update(clampedT, focusPoints);
    world.update(clampedT);
  };

  const dispose = () => {
    world.dispose();
    fxList.forEach((f) => f.dispose());
    spawnedUnits.forEach((u) => u.dispose());
    extraObjects.forEach((obj) => disposeSeaAssetGroup(obj));
  };

  return {
    sceneRoot,
    getSpec: () => spec,
    getPresetMeta: () => entry,
    getDuration: () => D,
    getAtmosphere: () => world.getAtmosphere(),
    getEvents: () => runtime.events,
    update,
    evaluateActionCamera,
    getCameraFocusSphere,
    dispose,
  };
}
