/**
 * dioramaBeatEnhancer.ts
 * Additive bridge connecting JSON diorama beats (ShotCue) to the unified
 * 173-asset additive catalog (210 total with base v40), 6 swappable style
 * layers, StageRunner impact/bloom/decal playback, and hardened physics.
 *
 * Conventions: pure f(t) deterministic (zero Math.random()), +X forward,
 * y = 0 flush grounding, #0b1117 cel-ink outlines, polygonOffset decals.
 */

import * as THREE from 'three';
import {
  CATALOG_ASSETS,
  createCatalogAsset,
  type CatalogAssetHandle,
} from './dioramaCatalogAll';
import {
  DIORAMA_STYLE_LAYERS,
  type DioramaStyleLayer,
  type DioramaStyleLayerId,
} from './dioramaEraPacks';
import {
  createStageRunner,
  type StageRunnerConfig,
  type StageRunnerHandle,
} from './dioramaStageRunner';
import { clampToGroundY } from './dioramaPhysicsHardening';
import type { TerrainHeightKind } from './dioramaCollisionAndPhysics';

export interface DioramaBeatEnhancementSpec {
  /** Optional asset ID from CATALOG_ASSETS (e.g. 'v50:hardened_aircraft_shelter'). */
  catalogAssetId?: string;
  /** Optional uniform scale multiplier for the catalog asset. Defaults to 1. */
  catalogScale?: number;
  /** Optional visual era/style overlay ID from DIORAMA_STYLE_LAYERS. */
  styleLayer?: DioramaStyleLayerId;
  /** Optional full StageRunner config for multi-prop/unit impact demos & beats. */
  stageRunner?: StageRunnerConfig;
  /** Optional monumental low-angle camera tilt hint (only for eligible assets). */
  lowAngleTilt?: boolean;
  /** Optional terrain ID used when clamping catalog assets flush to y = groundY. */
  groundTerrain?: TerrainHeightKind;
}

const CATALOG_ID_SET = new Set<string>(CATALOG_ASSETS.map((a) => a.id));

export function hasCatalogAsset(id: string | undefined | null): id is string {
  return typeof id === 'string' && CATALOG_ID_SET.has(id);
}

export function resolveStyleLayer(
  id: DioramaStyleLayerId | string | undefined | null,
): DioramaStyleLayer | null {
  if (!id) return null;
  const key = id as DioramaStyleLayerId;
  return DIORAMA_STYLE_LAYERS[key] ?? null;
}

/**
 * Applies a DioramaStyleLayer tint overlay non-destructively onto a Three.js
 * group (leaving #0b1117 ink lines untouched).
 */
export function applyStyleLayerTint(
  root: THREE.Object3D,
  style: DioramaStyleLayer | null,
): void {
  if (!style) return;
  const accentColor = new THREE.Color(style.accentHex);
  const groundColor = new THREE.Color(style.groundTintHex);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshToonMaterial) {
        // Slight additive warmth/tint without washing out contrast or ink edges
        if (mat.color && mat.color.getHex() !== style.inkHex) {
          mat.color.lerp(groundColor, 0.14);
        }
        if (mat instanceof THREE.MeshStandardMaterial && mat.emissive && mat.emissiveIntensity > 0) {
          mat.emissive.lerp(accentColor, 0.35);
        }
      }
    }
  });
}

export interface EnhancedBeatSceneHandle {
  mode: 'catalog' | 'stage_runner';
  root: THREE.Group;
  styleLayer: DioramaStyleLayer | null;
  update: (localT: number) => void;
  evaluateCamera: (
    camera: THREE.PerspectiveCamera,
    localT: number,
    aspect: number,
  ) => void;
  getFocusSphere: (out: THREE.Sphere) => THREE.Sphere;
  dispose: () => void;
}

function disposeObjectResources(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose?.();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      mat?.dispose?.();
    }
  });
}

/**
 * Spawns a deterministic enhanced beat scene when a JSON ShotCue provides
 * either `stageRunner` or `catalogAssetId`. Returns null if the beat uses
 * legacy v40 ACTION_REGISTRY presets only.
 */
export function createEnhancedBeatScene(
  beat: DioramaBeatEnhancementSpec & { actionPreset?: string },
): EnhancedBeatSceneHandle | null {
  const styleLayer = resolveStyleLayer(beat.styleLayer);

  if (beat.stageRunner) {
    const runner: StageRunnerHandle = createStageRunner(beat.stageRunner);
    applyStyleLayerTint(runner.group, styleLayer);
    const box = new THREE.Box3().setFromObject(runner.group);
    const sphere = new THREE.Sphere();
    box.getBoundingSphere(sphere);
    if (!Number.isFinite(sphere.radius) || sphere.radius < 2) {
      sphere.center.set(0, 2, 0);
      sphere.radius = 12;
    }

    return {
      mode: 'stage_runner',
      root: runner.group,
      styleLayer,
      update: (localT: number) => {
        runner.step(Math.max(0, localT));
      },
      evaluateCamera: (camera: THREE.PerspectiveCamera, localT: number, aspect: number) => {
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        const frame = runner.step(Math.max(0, localT));
        const shot = frame.camera;
        camera.position.set(shot.pos.x, shot.pos.y, shot.pos.z);
        camera.lookAt(shot.target.x, shot.target.y, shot.target.z);
      },
      getFocusSphere: (out: THREE.Sphere) => out.copy(sphere),
      dispose: () => {
        runner.dispose();
      },
    };
  }

  const candidateId = hasCatalogAsset(beat.catalogAssetId)
    ? beat.catalogAssetId
    : hasCatalogAsset(beat.actionPreset)
      ? beat.actionPreset
      : null;

  if (!candidateId) return null;

  const scale = typeof beat.catalogScale === 'number' && beat.catalogScale > 0
    ? beat.catalogScale
    : 1;
  const handle: CatalogAssetHandle = createCatalogAsset(candidateId, scale);
  const root = new THREE.Group();
  root.add(handle.group);

  // Clamp y = 0 flush using hardened terrain contact helper
  const grounded = clampToGroundY({ x: 0, y: 0, z: 0 }, beat.groundTerrain ?? 'runway_tarmac');
  const groundedY = grounded.y;
  const bounds = new THREE.Box3().setFromObject(handle.group);
  if (Number.isFinite(bounds.min.y)) {
    handle.group.position.y += groundedY - bounds.min.y;
  }

  applyStyleLayerTint(handle.group, styleLayer);

  const fullBox = new THREE.Box3().setFromObject(root);
  const sphere = new THREE.Sphere();
  fullBox.getBoundingSphere(sphere);
  if (!Number.isFinite(sphere.radius) || sphere.radius < 1) {
    sphere.center.set(0, 1.5, 0);
    sphere.radius = 6;
  }

  const useLowAngle = Boolean(beat.lowAngleTilt && handle.monumentalEligible);

  return {
    mode: 'catalog',
    root,
    styleLayer,
    update: (localT: number) => {
      // Pure f(t) subtle showcase turntable so the asset reads cleanly in Reels
      handle.update(localT);
      handle.group.rotation.y = localT * 0.28;
    },
    evaluateCamera: (camera: THREE.PerspectiveCamera, localT: number, aspect: number) => {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      const dist = Math.max(6, sphere.radius * (aspect < 0.8 ? 3.2 : 2.5));
      const az = 0.65 + localT * 0.14;
      const elev = useLowAngle ? 0.14 : 0.38;
      const cx = sphere.center.x + Math.cos(az) * Math.cos(elev) * dist;
      const cy = Math.max(0.9, sphere.center.y + Math.sin(elev) * dist);
      const cz = sphere.center.z + Math.sin(az) * Math.cos(elev) * dist;
      camera.position.set(cx, cy, cz);
      camera.lookAt(sphere.center.x, sphere.center.y * (useLowAngle ? 0.85 : 1.0), sphere.center.z);
    },
    getFocusSphere: (out: THREE.Sphere) => out.copy(sphere),
    dispose: () => {
      disposeObjectResources(root);
    },
  };
}
