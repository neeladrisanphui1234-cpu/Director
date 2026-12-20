import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  CATALOG_ASSETS,
  CATALOG_CATEGORY_LABELS,
  CATALOG_CATEGORY_ORDER,
  CATALOG_ERA_LABELS,
  CATALOG_ERA_ORDER,
  type CatalogAssetHandle,
  type CatalogCategory,
  type CatalogEra,
  createCatalogAsset,
} from '../sim/dioramaCatalogAll';
import {
  DIORAMA_STYLE_LAYERS,
  type DioramaStyleLayerId,
} from '../sim/dioramaEraPacks';
import {
  type StageRunnerHandle,
  type StageTransportDrop,
  createStageRunner,
} from '../sim/dioramaStageRunner';
import {
  CAMERA_PRESET_OPTIONS,
  type CameraShotPreset,
  DOCTRINE_OPTIONS,
  STARTER_BATTLES,
  parseStageScriptToSandbox,
  type SandboxConfig,
  type SandboxItemTeam,
  type SandboxPlacementItem,
  TERRAIN_OPTIONS,
  buildStageExportJson,
  cloneSandboxConfig,
  compileSandboxPlan,
  evaluateSandboxCamera,
  getCatalogLabel,
  resolveSandboxSpacing,
} from '../sim/dioramaBattleSandbox';
import { createSculptedDioramaTerrain } from '../sim/dioramaTerrainLoader';
import type { TerrainHeightKind } from '../sim/dioramaCollisionAndPhysics';
import {
  type CampaignUnitState,
  type CommanderDoctrine,
  getStandoffProfile,
} from '../sim/dioramaAiCommanderSim';
import { collectObstacleBounds } from '../sim/dioramaCameraDirector';
import {
  type UnitDestructionRig,
  createUnitDestructionRig,
  getWorldWeaponAnchor,
  resolveCombatClass,
  updateUnitDestructionRig,
} from '../sim/dioramaWeaponHardpoints';
import {
  COUNTRY_FLAG_OPTIONS,
  applyUniversalFlagDecals,
  updateFlagDecals,
} from '../sim/dioramaFlagDecals';

function combatClassToCampaignKind(catalogId: string): CampaignUnitState['kind'] {
  const cls = resolveCombatClass(catalogId);
  switch (cls) {
    case 'sam_tel':
      return 'sam';
    case 'artillery':
      return 'artillery';
    case 'tank':
      return 'tank';
    case 'ifv':
      return 'ifv';
    case 'aircraft':
      return 'fighter_jet';
    case 'infantry':
      return 'infantry_squad';
    default:
      return 'ifv';
  }
}

const STYLE_IDS: readonly DioramaStyleLayerId[] = [
  'modern_tactical',
  'blood_dragon_neon',
  'ww1_sepia_mud',
  'ww2_newsreel_olive',
  'scifi_orbital_cyan',
  'ai_swarm_amber',
];

const DEMO_DURATION_SEC = 6.0;
const GRID_XS = [-10, -7.5, -5, -2.5, 0, 2.5, 5, 7.5, 10] as const;
const GRID_ZS = [-6, -3, 0, 3, 6] as const;

type LabMode = 'inspector' | 'sandbox';

interface SandboxUnitActor {
  item: SandboxPlacementItem;
  handle: CatalogAssetHandle;
  ring: THREE.Mesh;
  baseX: number;
  baseZ: number;
  baseYaw: number;
  isDestructibleProp: boolean;
}

function disposeThreeObj(root: THREE.Object3D): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  root.traverse((obj) => {
    const anyObj = obj as {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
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

/**
 * Stage Lab Panel — strictly 1 active WebGL canvas at a time with clean disposal:
 *  - Mode 1: Asset Inspector (225 modular assets, 6 skins, Era + Domain filters, Blast Demo)
 *  - Mode 2: Battle Sandbox + Multi-Shot Cinematic Camera Cut Director + Stage JSON export
 */
export const StageLabPanel: React.FC<{
  onClose?: () => void;
  safeZoneVisible?: boolean;
}> = ({ onClose, safeZoneVisible: externalSafeZone }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [localSafeZone, setLocalSafeZone] = useState<boolean>(false);
  const showSafeZone = externalSafeZone || localSafeZone;

  const [mode, setMode] = useState<LabMode>('inspector');
  const [era, setEra] = useState<'all' | CatalogEra>('all');
  const [category, setCategory] = useState<'all' | CatalogCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(CATALOG_ASSETS[0]?.id ?? '');
  const [styleId, setStyleId] = useState<DioramaStyleLayerId>('modern_tactical');
  const [blueCountry, setBlueCountry] = useState<string>('IN');
  const [redCountry, setRedCountry] = useState<string>('RU');
  const [monumentalAngle, setMonumentalAngle] = useState<boolean>(false);
  const [isEligible, setIsEligible] = useState<boolean>(false);

  const [blastDemo, setBlastDemo] = useState<boolean>(false);
  const [playing, setPlaying] = useState<boolean>(true);
  const [scrubSec, setScrubSec] = useState<number>(0);

  // Battle Sandbox state (seeded with starter battle #1 immediately ready)
  const [sandbox, setSandbox] = useState<SandboxConfig>(() =>
    cloneSandboxConfig(STARTER_BATTLES[0]),
  );
  const [placeTeam, setPlaceTeam] = useState<SandboxItemTeam>('blue');
  const [placeX, setPlaceX] = useState<number>(-5);
  const [placeZ, setPlaceZ] = useState<number>(0);
  const [cameraPreset, setCameraPreset] = useState<CameraShotPreset>('auto');
  const [activeShotLabel, setActiveShotLabel] = useState<string>('Wide Establishing');
  const [hitStopUi, setHitStopUi] = useState<boolean>(false);
  const [flashAlphaUi, setFlashAlphaUi] = useState<number>(0);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const [battleOutcome, setBattleOutcome] = useState<string>('');
  const [showBuilder, setShowBuilder] = useState<boolean>(true);
  const [showPasteScript, setShowPasteScript] = useState<boolean>(false);
  const [scriptText, setScriptText] = useState<string>('');
  const [scriptError, setScriptError] = useState<string>('');
  const nextUidRef = useRef<number>(1);

  const eraCounts = useMemo(() => {
    const counts: Record<'all' | CatalogEra, number> = {
      all: CATALOG_ASSETS.length,
      modern: 0,
      ww1: 0,
      ww2: 0,
      scifi: 0,
    };
    for (const a of CATALOG_ASSETS) counts[a.era]++;
    return counts;
  }, []);

  const eraPool = useMemo(() => {
    if (era === 'all') return CATALOG_ASSETS;
    return CATALOG_ASSETS.filter((a) => a.era === era);
  }, [era]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CatalogCategory, number> = {
      ground: 0,
      infantry: 0,
      air: 0,
      sea: 0,
      space: 0,
      interiors_hq: 0,
      ai_grid: 0,
      obstacles_props: 0,
    };
    for (const a of eraPool) counts[a.category]++;
    return counts;
  }, [eraPool]);

  const filteredAssets = useMemo(() => {
    if (category === 'all') return eraPool;
    return eraPool.filter((a) => a.category === category);
  }, [eraPool, category]);

  useEffect(() => {
    if (!filteredAssets.some((a) => a.id === selectedId) && filteredAssets.length > 0) {
      setSelectedId(filteredAssets[0].id);
    }
  }, [filteredAssets, selectedId]);

  const activeIndex = Math.max(
    0,
    filteredAssets.findIndex((a) => a.id === selectedId),
  );

  const stepAsset = (delta: number) => {
    if (filteredAssets.length === 0) return;
    const nextIdx = (activeIndex + delta + filteredAssets.length) % filteredAssets.length;
    setSelectedId(filteredAssets[nextIdx].id);
  };

  const sandboxPlan = useMemo(() => compileSandboxPlan(sandbox), [sandbox]);
  const activeStyleId: DioramaStyleLayerId =
    mode === 'sandbox' ? sandbox.styleLayer : styleId;
  const activeDuration = mode === 'sandbox' ? sandboxPlan.spec.durationSec : DEMO_DURATION_SEC;

  // Refs synced cleanly for the single rAF loop (zero WebGL teardown on slider/toggle)
  const stateRef = useRef({
    mode,
    playing,
    blastDemo,
    scrubSec,
    monumentalAngle,
    cameraPreset,
    durationSec: activeDuration,
    sandboxPlan,
  });
  stateRef.current = {
    mode,
    playing,
    blastDemo,
    scrubSec,
    monumentalAngle,
    cameraPreset,
    durationSec: activeDuration,
    sandboxPlan,
  };

  const localTRef = useRef<number>(0);

  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    ground: THREE.Mesh;
    grid: THREE.GridHelper;
    activeAsset: CatalogAssetHandle | null;
    runner: StageRunnerHandle | null;
    demoExtras: THREE.Group | null;
    demoHandles: CatalogAssetHandle[];
    sandboxRoot: THREE.Group | null;
    sandboxActors: SandboxUnitActor[];
    destructionRigs: Array<{ rig: UnitDestructionRig; hitSec: number }>;
  } | null>(null);

  const disposeActiveSceneObjects = (cur: NonNullable<typeof sceneRef.current>) => {
    if (cur.activeAsset) {
      cur.scene.remove(cur.activeAsset.group);
      cur.activeAsset.dispose();
      cur.activeAsset = null;
    }
    if (cur.runner) {
      cur.scene.remove(cur.runner.group);
      cur.runner.dispose();
      cur.runner = null;
    }
    if (cur.demoExtras) {
      cur.scene.remove(cur.demoExtras);
      cur.demoHandles.forEach((h) => h.dispose());
      cur.demoHandles = [];
      cur.demoExtras = null;
    }
    if (cur.sandboxRoot) {
      cur.scene.remove(cur.sandboxRoot);
      cur.destructionRigs.forEach((d) => d.rig.dispose());
      cur.destructionRigs = [];
      cur.sandboxActors.forEach((a) => {
        a.handle.dispose();
        disposeThreeObj(a.ring);
      });
      cur.sandboxActors = [];
      cur.sandboxRoot = null;
    }
  };

  // One-time Three.js WebGL setup (strictly 1 canvas)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 480);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initLayer = DIORAMA_STYLE_LAYERS.modern_tactical;
    scene.background = new THREE.Color(initLayer.skyTopHex);
    scene.fog = new THREE.FogExp2(initLayer.fogHex, initLayer.fogDensity);

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 640) / Math.max(1, container.clientHeight || 480),
      0.1,
      200,
    );
    camera.position.set(6, 4.2, 7.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.0, 0);
    controls.update();

    const hemi = new THREE.HemisphereLight(0xdce8f5, 0x262c34, 0.95);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff4df, 1.45);
    sun.position.set(9, 14, 8);
    sun.castShadow = true;
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.55);
    rim.position.set(-10, 8, -9);
    scene.add(rim);

    const groundGeo = new THREE.PlaneGeometry(56, 56);
    const groundMat = new THREE.MeshStandardMaterial({
      color: initLayer.groundTintHex,
      roughness: 0.92,
      metalness: 0.05,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = new THREE.GridHelper(36, 36, 0x3b4858, 0x1f2733);
    grid.position.y = 0.005;
    scene.add(grid);

    sceneRef.current = {
      scene,
      camera,
      controls,
      ground,
      grid,
      activeAsset: null,
      runner: null,
      demoExtras: null,
      demoHandles: [],
      sandboxRoot: null,
      sandboxActors: [],
      destructionRigs: [],
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = Math.max(1, container.clientHeight || 480);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let lastMs = performance.now();
    let uiThrottle = 0;
    let lastShotName = '';
    let lastHitStop = false;
    let lastFlash = 0;

    const tick = (nowMs: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const cur = sceneRef.current;
      if (!cur) return;
      const st = stateRef.current;

      if (st.playing) {
        localTRef.current = (localTRef.current + dt) % st.durationSec;
      } else {
        localTRef.current = Math.max(0, Math.min(st.durationSec, st.scrubSec));
      }
      const localT = localTRef.current;

      if (st.mode === 'sandbox' && cur.runner) {
        const plan = st.sandboxPlan;
        // Track hero + target live positions through hardened physics
        let heroPos = { x: -7, y: 0, z: 0 };
        let targetPos = { x: 4, y: 0, z: 0 };

        // Evaluate camera shot first so hit-stop slow-mo warps the whole frame cleanly
        for (const a of cur.sandboxActors) {
          if (a.item.team === 'blue' && a.item.id === plan.primaryAttacker?.id) {
            heroPos = { x: a.handle.group.position.x, y: a.handle.group.position.y, z: a.handle.group.position.z };
          }
          if (a.item.id === plan.primaryTarget?.id) {
            targetPos = { x: a.handle.group.position.x, y: a.handle.group.position.y, z: a.handle.group.position.z };
          }
        }

        const aspect = cur.camera.aspect || 16 / 9;
        const preObstacles = collectObstacleBounds(
          cur.sandboxActors
            .filter((a) => a.handle.group.visible)
            .map((a) => a.handle.group),
        );
        const camFrame = evaluateSandboxCamera({
          plan,
          preset: st.cameraPreset,
          localT,
          aspect,
          heroPos,
          targetPos,
          monumentalLowAngle: st.monumentalAngle,
          obstacles: preObstacles,
        });
        const simT = camFrame.simTimeSec;

        // Move units deterministically with layered standoff profiles, aircraft altitude, and obstacle/peer separation
        const advanceT = Math.max(0, Math.min(plan.spec.durationSec, simT));
        for (let i = 0; i < cur.sandboxActors.length; i++) {
          const actor = cur.sandboxActors[i];
          const grp = actor.handle.group;
          actor.handle.update(simT);
          updateFlagDecals(grp, simT);

          const kind = combatClassToCampaignKind(actor.item.catalogId);
          const profile = getStandoffProfile(kind);

          if (actor.item.team === 'blue') {
            if (profile.cruiseAltitude > 0) {
              // Aircraft hold safe flyby cruise altitude above terrain/obstacles
              const orbitX = actor.baseX + Math.sin(advanceT * 0.48 + i) * 4.5;
              const orbitZ = actor.baseZ + Math.cos(advanceT * 0.36 + i) * 3.8;
              const grounded = cur.runner.snapUnitToGround({ x: orbitX, y: 0, z: orbitZ }, 0);
              const flyY = Math.max(grounded.y + profile.cruiseAltitude, profile.cruiseAltitude);
              grp.position.set(orbitX, flyY, orbitZ);
              grp.rotation.y = Math.atan2(-(targetPos.z - orbitZ), targetPos.x - orbitX);
              actor.ring.position.set(orbitX, grounded.y + 0.025, orbitZ);
            } else {
              const dx = targetPos.x - actor.baseX;
              const dz = targetPos.z - actor.baseZ;
              const dist = Math.max(0.1, Math.hypot(dx, dz));
              // Stop strictly at class standoff range (SAM/Artillery hold far back; Tanks halt on firing line; IFVs flank)
              const holdRange = Math.max(profile.minStandoff, profile.preferredRange * 0.82);
              const desiredAdvance =
                dist > holdRange
                  ? Math.min(dist - holdRange, advanceT * profile.moveSpeed * 0.42)
                  : -Math.min(2.2, (holdRange - dist) * 0.45 * Math.min(1, advanceT * 0.6));
              const flankLat =
                kind === 'ifv' ? Math.sin(advanceT * 0.65 + i) * 1.4 : 0;
              const perpX = -dz / dist;
              const perpZ = dx / dist;
              const raw = {
                x: actor.baseX + (dx / dist) * desiredAdvance + perpX * flankLat,
                y: 0,
                z: actor.baseZ + (dz / dist) * desiredAdvance + perpZ * flankLat,
              };
              const grounded = cur.runner.snapUnitToGround(raw, 0);
              let resolved = cur.runner.resolveUnitCollision(grounded, profile.collisionRadius);
              // Deterministic peer separation so friendly/enemy units never overlap
              for (let j = 0; j < cur.sandboxActors.length; j++) {
                if (j === i || cur.sandboxActors[j].isDestructibleProp) continue;
                const peer = cur.sandboxActors[j].handle.group.position;
                const pdx = resolved.x - peer.x;
                const pdz = resolved.z - peer.z;
                const pd = Math.hypot(pdx, pdz);
                const minSep = profile.collisionRadius + 1.35;
                if (pd > 1e-4 && pd < minSep) {
                  const push = (minSep - pd) * 0.55;
                  resolved = {
                    x: resolved.x + (pdx / pd) * push,
                    y: resolved.y,
                    z: resolved.z + (pdz / pd) * push,
                  };
                }
              }
              grp.position.set(resolved.x, resolved.y, resolved.z);
              grp.rotation.y = Math.atan2(-(targetPos.z - resolved.z), targetPos.x - resolved.x);
              actor.ring.position.set(resolved.x, resolved.y + 0.025, resolved.z);
            }
          } else if (actor.item.team === 'red') {
            if (profile.cruiseAltitude > 0) {
              const grounded = cur.runner.snapUnitToGround({ x: actor.baseX, y: 0, z: actor.baseZ }, 0);
              const flyY = Math.max(grounded.y + profile.cruiseAltitude, profile.cruiseAltitude);
              grp.position.set(actor.baseX, flyY, actor.baseZ);
              grp.rotation.y = actor.baseYaw + Math.sin(simT * 0.7 + i) * 0.08;
              actor.ring.position.set(actor.baseX, grounded.y + 0.025, actor.baseZ);
            } else {
              const grounded = cur.runner.snapUnitToGround({ x: actor.baseX, y: 0, z: actor.baseZ }, 0);
              const resolved = cur.runner.resolveUnitCollision(grounded, profile.collisionRadius);
              grp.position.set(resolved.x, resolved.y, resolved.z);
              grp.rotation.y = actor.baseYaw + Math.sin(simT * 0.7 + i) * 0.06;
              actor.ring.position.set(resolved.x, resolved.y + 0.025, resolved.z);
            }
          } else if (actor.isDestructibleProp) {
            // Hide intact catalog prop on impact so StageRunner directional breach takes over seamlessly
            const intactVisible = simT < plan.impactSec;
            grp.visible = intactVisible;
            actor.ring.visible = intactVisible;
          }
        }

        // Step class-specific detachable part destruction rigs (pure f(t))
        for (let i = 0; i < cur.destructionRigs.length; i++) {
          const entry = cur.destructionRigs[i];
          updateUnitDestructionRig(entry.rig, simT, entry.hitSec);
        }

        // Recompute real Box3 obstacle spheres for camera anti-clipping clearance
        const obstacles = collectObstacleBounds(
          cur.sandboxActors
            .filter((a) => a.handle.group.visible)
            .map((a) => a.handle.group),
        );
        cur.runner.setObstacles(obstacles);

        // Update hero position for camera cut right after stepping units
        if (plan.primaryAttacker) {
          const heroActor = cur.sandboxActors.find((a) => a.item.id === plan.primaryAttacker?.id);
          if (heroActor) {
            const p = heroActor.handle.group.position;
            heroPos = { x: p.x, y: p.y, z: p.z };
          }
        }
        const finalCam = evaluateSandboxCamera({
          plan,
          preset: st.cameraPreset,
          localT,
          aspect,
          heroPos,
          targetPos,
          monumentalLowAngle: st.monumentalAngle,
          obstacles,
        });

        cur.runner.step(simT);
        for (let i = 0; i < cur.sandboxActors.length; i++) {
          const actor = cur.sandboxActors[i];
          if (!actor.isDestructibleProp) {
            actor.ring.visible = actor.handle.group.visible;
            actor.ring.position.set(
              actor.handle.group.position.x,
              Math.max(0.025, actor.handle.group.position.y > 0.5 ? 0.025 : actor.handle.group.position.y + 0.025),
              actor.handle.group.position.z,
            );
          }
        }

        // Hard/snappy beat-synced camera cuts (never lazy floating orbit unless Free Orbit)
        if (st.cameraPreset !== 'free') {
          cur.controls.enabled = false;
          cur.camera.position.set(finalCam.shot.pos.x, finalCam.shot.pos.y, finalCam.shot.pos.z);
          cur.camera.fov = finalCam.shot.fov;
          cur.camera.updateProjectionMatrix();
          cur.camera.lookAt(finalCam.shot.target.x, finalCam.shot.target.y, finalCam.shot.target.z);
          cur.controls.target.set(finalCam.shot.target.x, finalCam.shot.target.y, finalCam.shot.target.z);
        } else {
          cur.controls.enabled = true;
          cur.controls.update();
        }

        // Throttled UI state sync (~15Hz) so React stays silky fast
        uiThrottle += dt;
        if (
          st.playing &&
          (uiThrottle > 0.065 ||
            finalCam.shotLabel !== lastShotName ||
            finalCam.hitStopActive !== lastHitStop)
        ) {
          uiThrottle = 0;
          lastShotName = finalCam.shotLabel;
          lastHitStop = finalCam.hitStopActive;
          lastFlash = finalCam.flashAlpha;
          setScrubSec(localT);
          setActiveShotLabel(finalCam.shotLabel);
          setHitStopUi(finalCam.hitStopActive);
          setFlashAlphaUi(finalCam.flashAlpha);
        } else if (
          !st.playing &&
          (finalCam.shotLabel !== lastShotName ||
            finalCam.hitStopActive !== lastHitStop ||
            Math.abs(finalCam.flashAlpha - lastFlash) > 0.01)
        ) {
          lastShotName = finalCam.shotLabel;
          lastHitStop = finalCam.hitStopActive;
          lastFlash = finalCam.flashAlpha;
          setActiveShotLabel(finalCam.shotLabel);
          setHitStopUi(finalCam.hitStopActive);
          setFlashAlphaUi(finalCam.flashAlpha);
        }
      } else {
        cur.controls.enabled = true;
        if (cur.activeAsset) {
          cur.activeAsset.update(localT);
          updateFlagDecals(cur.activeAsset.group, localT);
        }
        for (let i = 0; i < cur.demoHandles.length; i++) {
          cur.demoHandles[i].update(localT);
          updateFlagDecals(cur.demoHandles[i].group, localT);
        }
        if (cur.runner) cur.runner.step(localT);
        if (st.playing && st.blastDemo) {
          uiThrottle += dt;
          if (uiThrottle > 0.065) {
            uiThrottle = 0;
            setScrubSec(localT);
          }
        }
        cur.controls.update();
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      const cur = sceneRef.current;
      if (cur) disposeActiveSceneObjects(cur);
      controls.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      renderer.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Apply style layer / skin preset live
  useEffect(() => {
    const cur = sceneRef.current;
    if (!cur) return;
    const layer = DIORAMA_STYLE_LAYERS[activeStyleId];
    cur.scene.background = new THREE.Color(layer.skyTopHex);
    cur.scene.fog = new THREE.FogExp2(layer.fogHex, layer.fogDensity);
    (cur.ground.material as THREE.MeshStandardMaterial).color.setHex(layer.groundTintHex);
  }, [activeStyleId]);

  // Swap single Inspector asset, Blast Demo, OR Battle Sandbox scene cleanly on the 1 canvas
  useEffect(() => {
    const cur = sceneRef.current;
    if (!cur) return;

    disposeActiveSceneObjects(cur);
    setFlashAlphaUi(0);
    setHitStopUi(false);

    if (mode === 'sandbox') {
      const plan = sandboxPlan;
      localTRef.current = 0;
      setScrubSec(0);

      const root = new THREE.Group();
      root.name = 'battle_sandbox_root';
      const actors: SandboxUnitActor[] = [];
      const destructionRigs: Array<{ rig: UnitDestructionRig; hitSec: number }> = [];

      // Mount Fix-B sculpted cel-ink terrain slab matching sandbox.terrain
      const sculptedTerrain = createSculptedDioramaTerrain(sandbox.terrain);
      root.add(sculptedTerrain.group);
      cur.grid.visible = false;

      // Deterministic 6-pass Box3 spacing so vehicles never collide or congest
      const spacedItems = resolveSandboxSpacing(sandbox.items, 1.65, 6);

      // Instantiate actors first so we can sample REAL world-space weapon hardpoints & backblast anchors
      for (const item of spacedItems) {
        const handle = createCatalogAsset(item.catalogId);
        const kind = combatClassToCampaignKind(item.catalogId);
        const profile = getStandoffProfile(kind);
        const baseY = profile.cruiseAltitude > 0 ? profile.cruiseAltitude : 0;
        handle.group.position.set(item.x, baseY, item.z);
        handle.group.rotation.y = item.yawRad ?? (item.team === 'red' ? Math.PI : 0);
        handle.update(0);
        applyUniversalFlagDecals({
          group: handle.group,
          catalogId: handle.id,
          domain: handle.category,
          countryKey: item.team === 'red' ? redCountry : blueCountry,
          side: item.team === 'red' ? 'red' : 'blue',
        });

        const ringColor =
          item.team === 'blue' ? 0x38bdf8 : item.team === 'red' ? 0xef4444 : 0xf59e0b;
        const ringGeo = new THREE.RingGeometry(1.18, 1.44, 24);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
          color: ringColor,
          transparent: true,
          opacity: item.team === 'prop' ? 0.35 : 0.72,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(item.x, 0.025, item.z);
        ring.userData.excludeFromBounds = true;

        const isDestructibleProp = plan.destructibleProp?.id === item.id;
        root.add(handle.group, ring);
        actors.push({
          item,
          handle,
          ring,
          baseX: item.x,
          baseZ: item.z,
          baseYaw: item.yawRad ?? (item.team === 'red' ? Math.PI : 0),
          isDestructibleProp,
        });
      }

      // Bind live world-space weapon hardpoint & rear backblast anchor from primary attacker mesh
      const liveImpacts = plan.impacts.map((imp, idx) => {
        if (idx !== 0 || !plan.primaryAttacker) return imp;
        const heroActor = actors.find((a) => a.item.id === plan.primaryAttacker?.id);
        if (!heroActor) return imp;
        const cls = resolveCombatClass(heroActor.item.catalogId);
        const isSamTel = cls === 'sam_tel';
        const muzzle = getWorldWeaponAnchor(
          heroActor.handle.group,
          heroActor.item.catalogId,
          isSamTel ? 'tube' : 'muzzle',
          0,
        );
        const backblast = isSamTel
          ? getWorldWeaponAnchor(heroActor.handle.group, heroActor.item.catalogId, 'backblast', 0)
          : undefined;
        return {
          ...imp,
          launchOrigin: muzzle.pos,
          backblastOrigin: backblast?.pos,
          launchUpwardArc: isSamTel,
        };
      });

      // Wire physical transport-exit spawns so infantry disembark from same-team IFVs/APCs/halftracks/aircraft
      const transportDrops: StageTransportDrop[] = [];
      for (const actor of actors) {
        if (actor.item.team === 'prop') continue;
        const actorClass = resolveCombatClass(actor.item.catalogId);
        if (actorClass !== 'infantry') continue;
        const carrier = actors.find((cand) => {
          if (cand === actor || cand.item.team !== actor.item.team) return false;
          const cc = resolveCombatClass(cand.item.catalogId);
          return cc === 'ifv' || cc === 'aircraft' || cand.item.catalogId.includes('halftrack') || cand.item.catalogId.includes('apc');
        });
        if (!carrier) continue;
        const carrierY = resolveCombatClass(carrier.item.catalogId) === 'aircraft' ? 3.2 : 0.45;
        transportDrops.push({
          id: `drop_${actor.item.id}`,
          object: actor.handle.group,
          dropSec: 0.65,
          landSec: 2.1,
          getCarrierPos: () => ({
            x: carrier.handle.group.position.x,
            y: Math.max(carrierY, carrier.handle.group.position.y + 0.35),
            z: carrier.handle.group.position.z,
          }),
          landingPos: { x: actor.baseX, y: 0, z: actor.baseZ },
        });
      }

      const initialObstacles = collectObstacleBounds(actors.map((a) => a.handle.group));
      const runner = createStageRunner({
        spec: plan.spec,
        alphaDoctrine: sandbox.blueDoctrine,
        betaDoctrine: sandbox.redDoctrine,
        units: plan.campaignUnits,
        objectives: plan.objectives,
        impacts: liveImpacts,
        transportDrops,
        aspect: cur.camera.aspect || 16 / 9,
        monumentalLowAngle: monumentalAngle,
        obstacles: initialObstacles,
      });

      // Ground actors cleanly onto hardened terrain, register directional breach & detachable part rigs
      for (const actor of actors) {
        const kind = combatClassToCampaignKind(actor.item.catalogId);
        const profile = getStandoffProfile(kind);
        const grounded = runner.snapUnitToGround({ x: actor.baseX, y: 0, z: actor.baseZ }, 0);
        const posY =
          profile.cruiseAltitude > 0
            ? Math.max(grounded.y + profile.cruiseAltitude, profile.cruiseAltitude)
            : grounded.y;
        actor.handle.group.position.set(grounded.x, posY, grounded.z);
        actor.ring.position.set(grounded.x, grounded.y + 0.025, grounded.z);

        if (actor.isDestructibleProp) {
          runner.registerDirectionalBreach({
            center: { x: grounded.x, y: grounded.y, z: grounded.z },
            size: { x: 2.3, y: 2.2, z: 2.4 },
            incomingWorldDir: { x: 1, y: 0, z: 0 },
            colorHex: 0x7c8691,
            impactSec: plan.impactSec,
            seed: sandbox.seed + 13,
          });
        }

        if (actor.item.team === 'red') {
          const rig = createUnitDestructionRig({
            unitGroup: actor.handle.group,
            combatClass: resolveCombatClass(actor.item.catalogId),
            incomingWorldDir: { x: 1, y: -0.15, z: 0 },
            unitYawRad: actor.baseYaw,
            seed: sandbox.seed + 29,
          });
          destructionRigs.push({ rig, hitSec: plan.impactSec + 0.08 });
        }
      }

      runner.setObstacles(collectObstacleBounds(actors.map((a) => a.handle.group)));
      cur.scene.add(root, runner.group);
      cur.sandboxRoot = root;
      cur.sandboxActors = actors;
      cur.destructionRigs = destructionRigs;
      cur.runner = runner;
      setBattleOutcome(
        `${runner.battle.winner.toUpperCase()} (${runner.battle.alphaAlive}B vs ${runner.battle.betaAlive}R · ${runner.battle.orders.length} AI orders)`,
      );
      return;
    }

    // Inspector mode: Blast Demo
    if (blastDemo) {
      const hasHandle = createCatalogAsset('v50:hardened_aircraft_shelter');
      hasHandle.group.position.set(0, 0, -2.5);
      applyUniversalFlagDecals({
        group: hasHandle.group,
        catalogId: hasHandle.id,
        domain: hasHandle.category,
        countryKey: redCountry,
        side: 'red',
      });
      const telHandle = createCatalogAsset('v48:s400_erector_tel');
      telHandle.group.position.set(-3.6, 0, 1.5);
      telHandle.update(0);
      applyUniversalFlagDecals({
        group: telHandle.group,
        catalogId: telHandle.id,
        domain: telHandle.category,
        countryKey: blueCountry,
        side: 'blue',
      });
      const extras = new THREE.Group();
      extras.add(hasHandle.group, telHandle.group);
      cur.scene.add(extras);
      cur.demoExtras = extras;
      cur.demoHandles = [hasHandle, telHandle];

      const telTube = getWorldWeaponAnchor(telHandle.group, 'v48:s400_erector_tel', 'tube', 0);
      const telBackblast = getWorldWeaponAnchor(telHandle.group, 'v48:s400_erector_tel', 'backblast', 0);

      const runner = createStageRunner({
        spec: {
          version: '1.0',
          title: 'Stage Lab Blast Demo',
          durationSec: DEMO_DURATION_SEC,
          seed: 42,
          terrain: 'runway_tarmac',
          styleLayer: styleId,
          props: [
            { id: 'wall_target', assetId: 'bunker', pos: { x: 2.2, y: 0, z: 0 }, size: { x: 1.6, y: 2.1, z: 2.4 }, solid: true },
          ],
          units: [
            { id: 'tel_alpha', faction: 'blue', role: 'sam', assetId: 's400_erector_tel', pos: { x: -3.6, y: 0, z: 1.5 }, hp: 100, speed: 4, range: 12, dps: 25 },
          ],
          cameraCuts: [],
        },
        impacts: [
          {
            id: 'demo_hit_1',
            launchOrigin: telTube.pos,
            backblastOrigin: telBackblast.pos,
            launchUpwardArc: true,
            launchSec: 1.35,
            impactSec: 2.0,
            pos: { x: 2.2, y: 0.9, z: 0 },
            surface: 'concrete',
            craterRadius: 1.65,
          },
        ],
        monumentalLowAngle: monumentalAngle,
      });

      runner.registerDirectionalBreach({
        center: { x: 2.2, y: 0, z: 0 },
        size: { x: 1.6, y: 2.1, z: 2.4 },
        incomingWorldDir: { x: 1, y: 0, z: 0 },
        colorHex: 0x7a8590,
        impactSec: 2.0,
        seed: 42,
      });

      cur.scene.add(runner.group);
      cur.runner = runner;
      cur.camera.position.set(7.5, 4.4, 9.2);
      cur.controls.target.set(0.5, 1.0, 0);
      cur.controls.update();
      return;
    }

    // Inspector mode: single active asset
    if (!selectedId) return;
    const handle = createCatalogAsset(selectedId);
    handle.group.position.set(0, 0, 0);
    handle.update(0);
    applyUniversalFlagDecals({
      group: handle.group,
      catalogId: handle.id,
      domain: handle.category,
      countryKey: blueCountry,
      side: 'blue',
    });
    cur.scene.add(handle.group);
    cur.activeAsset = handle;
    setIsEligible(handle.monumentalEligible);

    const box = new THREE.Box3().setFromObject(handle.group);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(0.8, size.length() * 0.5);
    const dist = Math.max(4.5, radius * 2.45);
    const useLow = monumentalAngle || handle.monumentalEligible;
    const elev = useLow ? 0.24 : 0.52;
    cur.camera.fov = 42;
    cur.camera.updateProjectionMatrix();
    cur.camera.position.set(
      center.x + Math.cos(0.65) * dist,
      center.y + Math.sin(elev) * dist,
      center.z + Math.sin(0.65) * dist,
    );
    cur.controls.target.copy(center);
    cur.controls.update();
  }, [mode, selectedId, blastDemo, monumentalAngle, styleId, blueCountry, redCountry, sandbox, sandboxPlan]);

  // Sandbox placement helpers
  const placeAssetAt = (x: number, z: number) => {
    if (!selectedId) return;
    const uid = `item_${nextUidRef.current++}`;
    setSandbox((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: uid,
          catalogId: selectedId,
          team: placeTeam,
          x,
          z,
          yawRad: placeTeam === 'red' ? Math.PI : 0,
        },
      ],
    }));
  };

  const removeSandboxItem = (id: string) => {
    setSandbox((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== id),
    }));
  };

  const handleRunPastedScript = () => {
    const res = parseStageScriptToSandbox(scriptText);
    if (res.error || !res.config) {
      setScriptError(res.error ?? 'Failed to parse script.');
      return;
    }
    setScriptError(res.warnings ? res.warnings.join(' · ') : '');
    setSandbox(cloneSandboxConfig(res.config));
    setCameraPreset('auto');
    localTRef.current = 0;
    setScrubSec(0);
    setPlaying(true);
    setShowPasteScript(false);
  };

  const loadStarter = (idx: number) => {
    setSandbox(cloneSandboxConfig(STARTER_BATTLES[idx]));
    setCameraPreset('auto');
    localTRef.current = 0;
    setScrubSec(0);
    setPlaying(true);
  };

  const handleCopyStageJson = async () => {
    try {
      const json = buildStageExportJson(sandbox, sandboxPlan, sceneRef.current?.runner ?? null);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(json);
      } else {
        const ta = document.createElement('textarea');
        ta.value = json;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopyStatus('copied');
      window.setTimeout(() => setCopyStatus('idle'), 2200);
    } catch {
      setCopyStatus('error');
      window.setTimeout(() => setCopyStatus('idle'), 2500);
    }
  };

  const beatColors: Record<string, string> = {
    wide: 'bg-sky-500/40',
    low_hero: 'bg-cyan-400/50',
    chase: 'bg-amber-400/55',
    impact: 'bg-orange-500/65',
    aftermath: 'bg-indigo-400/45',
  };

  return (
    <div className="flex flex-col w-full h-full bg-[#0b1117] text-slate-100 select-none overflow-hidden">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-slate-950/90">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded border border-slate-700 overflow-hidden text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode('inspector')}
              className={`px-2.5 py-1 transition ${
                mode === 'inspector'
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              Asset Inspector
            </button>
            <button
              type="button"
              onClick={() => {
                setBlastDemo(false);
                setMode('sandbox');
                setPlaying(true);
              }}
              className={`px-2.5 py-1 transition ${
                mode === 'sandbox'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              Battle Sandbox
            </button>
          </div>
          <span className="text-[11px] font-semibold tracking-wider uppercase text-cyan-400 hidden sm:inline">
            {CATALOG_ASSETS.length} Assets
          </span>
          {mode === 'inspector' && isEligible && !blastDemo && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
              Monumental Eligible
            </span>
          )}
          {mode === 'sandbox' && battleOutcome && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700 hidden md:inline">
              {battleOutcome}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {mode === 'sandbox' ? (
            <>
              {STARTER_BATTLES.map((battle, idx) => (
                <button
                  key={battle.id}
                  type="button"
                  onClick={() => loadStarter(idx)}
                  className={`text-[11px] font-medium px-2 py-1 rounded border transition ${
                    sandbox.id === battle.id
                      ? 'bg-emerald-600/30 text-emerald-200 border-emerald-500/60'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  {battle.title}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowBuilder((v) => !v)}
                className="text-[11px] px-2 py-1 rounded bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-200"
              >
                {showBuilder ? 'Hide Builder' : 'Edit Units'}
              </button>
              <button
                type="button"
                onClick={handleCopyStageJson}
                className={`text-[11px] font-semibold px-2.5 py-1 rounded border transition ${
                  copyStatus === 'copied'
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : copyStatus === 'error'
                      ? 'bg-red-700 text-white border-red-400'
                      : 'bg-cyan-700 text-white border-cyan-500 hover:bg-cyan-600'
                }`}
              >
                {copyStatus === 'copied'
                  ? '✓ Copied JSON'
                  : copyStatus === 'error'
                    ? 'Copy Failed'
                    : 'Copy Stage JSON'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setScriptError('');
                  setShowPasteScript((v) => !v);
                }}
                className="text-[11px] font-semibold px-2.5 py-1 rounded border bg-indigo-700 text-white border-indigo-500 hover:bg-indigo-600 transition"
              >
                {showPasteScript ? 'Close Script' : 'Paste & Run'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setBlastDemo((v) => !v)}
              className={`text-xs font-semibold px-2.5 py-1 rounded border transition ${
                blastDemo
                  ? 'bg-orange-600 text-white border-orange-400'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {blastDemo ? '■ Exit Blast Demo' : '▶ Test Blast Demo'}
            </button>
          )}
          {mode === 'sandbox' && showPasteScript && (
            <div className="w-full mt-2 p-2 rounded bg-slate-900/95 border border-indigo-500/50 flex flex-col gap-1.5">
              <textarea
                value={scriptText}
                onChange={(e) => setScriptText(e.target.value)}
                placeholder="Paste StageSpec v1.0 JSON or SandboxConfig JSON here..."
                rows={4}
                className="w-full text-[11px] font-mono bg-slate-950 text-slate-100 border border-slate-700 rounded p-2 focus:outline-none focus:border-indigo-400"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-amber-300 truncate">{scriptError}</span>
                <button
                  type="button"
                  onClick={handleRunPastedScript}
                  className="text-[11px] font-semibold px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400 shrink-0"
                >
                  ▶ Run Script
                </button>
              </div>
            </div>
          )}
          {externalSafeZone === undefined && (
            <button
              type="button"
              onClick={() => setLocalSafeZone((v) => !v)}
              className={`text-[11px] font-semibold px-2 py-1 rounded border transition ${
                showSafeZone
                  ? 'bg-rose-950/75 text-rose-200 border-rose-400/80'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
              title="Toggle YouTube Shorts Safe Zone overlay (top 10%, bottom 22%, right 14%)"
            >
              Safe Zone
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-xs px-2 py-1 rounded bg-slate-800 border border-slate-700 hover:bg-slate-700"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* Era Filter Bar (shared across Inspector & Sandbox asset picker) */}
      {(mode === 'sandbox' ? showBuilder : !blastDemo) && (
        <div className="flex flex-wrap items-center gap-1 px-3 py-1.5 border-b border-slate-800 bg-slate-950/75 text-xs">
          <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-1">
            Era
          </span>
          {(['all', ...CATALOG_ERA_ORDER] as const).map((eraKey) => {
            const active = era === eraKey;
            const label = eraKey === 'all' ? 'All' : CATALOG_ERA_LABELS[eraKey];
            return (
              <button
                key={eraKey}
                type="button"
                onClick={() => setEra(eraKey)}
                className={`px-2.5 py-0.5 rounded border text-xs font-medium transition ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/70'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-slate-100'
                }`}
              >
                {label} <span className="opacity-65">{eraCounts[eraKey]}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Inspector Controls Strip */}
      {mode === 'inspector' && (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-slate-800 bg-slate-900/80 text-xs">
          <select
            value={styleId}
            onChange={(e) => setStyleId(e.target.value as DioramaStyleLayerId)}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
            title="Style Layer / Skin"
          >
            {STYLE_IDS.map((id) => (
              <option key={id} value={id}>
                Skin: {DIORAMA_STYLE_LAYERS[id].label}
              </option>
            ))}
          </select>

          <select
            value={blueCountry}
            onChange={(e) => setBlueCountry(e.target.value)}
            className="bg-slate-950 border border-sky-700/70 rounded px-2 py-1 text-sky-200"
            title="Country / Flag Livery"
          >
            {COUNTRY_FLAG_OPTIONS.map((c) => (
              <option key={c.key} value={c.key}>
                Flag: {c.label}
              </option>
            ))}
          </select>

          {!blastDemo && (
            <>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'all' | CatalogCategory)}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
              >
                <option value="all">All Domains ({eraPool.length})</option>
                {CATALOG_CATEGORY_ORDER.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATALOG_CATEGORY_LABELS[cat]} ({categoryCounts[cat]})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => stepAsset(-1)}
                className="px-2 py-1 rounded bg-slate-800 border border-slate-700 hover:bg-slate-700"
              >
                ‹ Prev
              </button>

              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 max-w-[220px]"
              >
                {filteredAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => stepAsset(1)}
                className="px-2 py-1 rounded bg-slate-800 border border-slate-700 hover:bg-slate-700"
              >
                Next ›
              </button>

              <span className="text-slate-400">
                {activeIndex + 1} / {filteredAssets.length}
              </span>
            </>
          )}

          <label className="flex items-center gap-1 ml-auto text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={monumentalAngle}
              onChange={(e) => setMonumentalAngle(e.target.checked)}
            />
            Low-Angle Tilt
          </label>
        </div>
      )}

      {/* Battle Sandbox Compact Builder Panel */}
      {mode === 'sandbox' && showBuilder && (
        <div className="flex flex-col gap-2 px-3 py-2 border-b border-slate-800 bg-slate-900/90 text-xs">
          {/* Row 1: Terrain, Skin, Doctrines, Duration */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sandbox.terrain}
              onChange={(e) =>
                setSandbox((p) => ({ ...p, terrain: e.target.value as TerrainHeightKind }))
              }
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
              title="Terrain"
            >
              {TERRAIN_OPTIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  Terrain: {t.label}
                </option>
              ))}
            </select>

            <select
              value={sandbox.styleLayer}
              onChange={(e) =>
                setSandbox((p) => ({ ...p, styleLayer: e.target.value as DioramaStyleLayerId }))
              }
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
              title="Style Layer / Skin"
            >
              {STYLE_IDS.map((id) => (
                <option key={id} value={id}>
                  Skin: {DIORAMA_STYLE_LAYERS[id].label}
                </option>
              ))}
            </select>

            <select
              value={sandbox.blueDoctrine}
              onChange={(e) =>
                setSandbox((p) => ({ ...p, blueDoctrine: e.target.value as CommanderDoctrine }))
              }
              className="bg-slate-950 border border-sky-700/70 rounded px-2 py-1 text-sky-200"
              title="Blue Doctrine"
            >
              {DOCTRINE_OPTIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  Blue: {d.label}
                </option>
              ))}
            </select>

            <select
              value={sandbox.redDoctrine}
              onChange={(e) =>
                setSandbox((p) => ({ ...p, redDoctrine: e.target.value as CommanderDoctrine }))
              }
              className="bg-slate-950 border border-red-700/70 rounded px-2 py-1 text-red-200"
              title="Red Doctrine"
            >
              {DOCTRINE_OPTIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  Red: {d.label}
                </option>
              ))}
            </select>

            <select
              value={blueCountry}
              onChange={(e) => {
                const v = e.target.value;
                setBlueCountry(v);
                setSandbox((p) => ({ ...p, blueCountry: v }));
              }}
              className="bg-slate-950 border border-sky-700/70 rounded px-2 py-1 text-sky-200"
              title="Blue Country / Flag"
            >
              {COUNTRY_FLAG_OPTIONS.map((c) => (
                <option key={c.key} value={c.key}>
                  Blue Flag: {c.label}
                </option>
              ))}
            </select>

            <select
              value={redCountry}
              onChange={(e) => {
                const v = e.target.value;
                setRedCountry(v);
                setSandbox((p) => ({ ...p, redCountry: v }));
              }}
              className="bg-slate-950 border border-red-700/70 rounded px-2 py-1 text-red-200"
              title="Red Country / Flag"
            >
              {COUNTRY_FLAG_OPTIONS.map((c) => (
                <option key={c.key} value={c.key}>
                  Red Flag: {c.label}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-1.5 text-slate-300">
              <span>Dur</span>
              <input
                type="range"
                min={4}
                max={12}
                step={0.5}
                value={sandbox.durationSec}
                onChange={(e) =>
                  setSandbox((p) => ({ ...p, durationSec: parseFloat(e.target.value) }))
                }
                className="w-20 accent-amber-400"
              />
              <span className="font-mono w-8">{sandbox.durationSec.toFixed(1)}s</span>
            </label>

            <label className="flex items-center gap-1 ml-auto text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={monumentalAngle}
                onChange={(e) => setMonumentalAngle(e.target.checked)}
              />
              Low-Angle
            </label>

            <button
              type="button"
              onClick={() => setSandbox((p) => ({ ...p, items: [] }))}
              className="px-2 py-1 rounded bg-slate-800 border border-slate-700 hover:bg-red-900/60 hover:border-red-500/60 text-slate-200"
            >
              Clear
            </button>
          </div>

          {/* Row 2: Asset Placement Controls + Clickable (X, Z) Tactical Grid */}
          <div className="flex flex-wrap items-start gap-3">
            <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-[260px]">
              <div className="inline-flex rounded border border-slate-700 overflow-hidden">
                {(
                  [
                    ['blue', 'Blue Unit', 'bg-sky-600'],
                    ['red', 'Red Unit', 'bg-red-600'],
                    ['prop', 'Obstacle', 'bg-amber-600'],
                  ] as const
                ).map(([t, label, activeBg]) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPlaceTeam(t)}
                    className={`px-2 py-1 text-[11px] font-medium ${
                      placeTeam === t ? `${activeBg} text-white` : 'bg-slate-950 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'all' | CatalogCategory)}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
              >
                <option value="all">All Domains ({eraPool.length})</option>
                {CATALOG_CATEGORY_ORDER.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATALOG_CATEGORY_LABELS[cat]} ({categoryCounts[cat]})
                  </option>
                ))}
              </select>

              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100 max-w-[200px]"
              >
                {filteredAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                <span>X:{placeX.toFixed(1)}</span>
                <input
                  type="range"
                  min={-10}
                  max={10}
                  step={0.5}
                  value={placeX}
                  onChange={(e) => setPlaceX(parseFloat(e.target.value))}
                  className="w-16 accent-cyan-400"
                />
                <span>Z:{placeZ.toFixed(1)}</span>
                <input
                  type="range"
                  min={-6}
                  max={6}
                  step={0.5}
                  value={placeZ}
                  onChange={(e) => setPlaceZ(parseFloat(e.target.value))}
                  className="w-16 accent-cyan-400"
                />
                <button
                  type="button"
                  onClick={() => placeAssetAt(placeX, placeZ)}
                  className="px-2 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-semibold"
                >
                  + Place
                </button>
              </div>

              {/* Placed item chips (click × to remove) */}
              <div className="flex flex-wrap gap-1 w-full max-h-[46px] overflow-y-auto pt-0.5">
                {sandbox.items.length === 0 && (
                  <span className="text-[11px] text-slate-500">
                    Click any grid slot or &ldquo;+ Place&rdquo; to deploy units &amp; obstacles.
                  </span>
                )}
                {sandbox.items.map((it) => (
                  <span
                    key={it.id}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border ${
                      it.team === 'blue'
                        ? 'bg-sky-950/70 border-sky-600/60 text-sky-200'
                        : it.team === 'red'
                          ? 'bg-red-950/70 border-red-600/60 text-red-200'
                          : 'bg-amber-950/70 border-amber-600/60 text-amber-200'
                    }`}
                  >
                    {getCatalogLabel(it.catalogId)} ({it.x},{it.z})
                    <button
                      type="button"
                      onClick={() => removeSandboxItem(it.id)}
                      className="opacity-75 hover:opacity-100 font-bold ml-0.5"
                      title="Remove"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Mini Clickable (X, Z) Placement Grid */}
            <div className="flex flex-col gap-0.5 shrink-0">
              <div className="text-[9px] uppercase tracking-wider text-slate-500">
                Click Grid to Place ({placeTeam})
              </div>
              <div className="grid grid-cols-9 gap-0.5 p-1 rounded bg-slate-950 border border-slate-800">
                {GRID_ZS.map((gz) =>
                  GRID_XS.map((gx) => {
                    const occupant = sandbox.items.find(
                      (it) => Math.abs(it.x - gx) <= 1.25 && Math.abs(it.z - gz) <= 1.45,
                    );
                    const cellColor = occupant
                      ? occupant.team === 'blue'
                        ? 'bg-sky-500 border-sky-300'
                        : occupant.team === 'red'
                          ? 'bg-red-500 border-red-300'
                          : 'bg-amber-500 border-amber-300'
                      : 'bg-slate-800/70 border-slate-700/60 hover:bg-slate-700';
                    return (
                      <button
                        key={`${gx}_${gz}`}
                        type="button"
                        onClick={() => {
                          setPlaceX(gx);
                          setPlaceZ(gz);
                          placeAssetAt(gx, gz);
                        }}
                        title={`Place at X=${gx}, Z=${gz}`}
                        className={`w-4 h-3.5 rounded-[2px] border transition ${cellColor}`}
                      />
                    );
                  }),
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Single Shared WebGL Viewport */}
      <div className="relative flex-1 min-h-[300px] w-full overflow-hidden">
        <div ref={mountRef} className="w-full h-full" />

        {/* Sandbox Active Shot Cut Tag */}
        {mode === 'sandbox' && (
          <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-slate-950/85 border border-cyan-500/50 text-[10px] font-bold uppercase tracking-wider text-cyan-200">
              CAM · {activeShotLabel}
            </span>
            {hitStopUi && (
              <span className="px-2 py-0.5 rounded bg-orange-600/90 border border-amber-300 text-[10px] font-bold uppercase tracking-wider text-white">
                HIT-STOP
              </span>
            )}
          </div>
        )}

        {/* Deterministic Impact Flash Overlay */}
        {mode === 'sandbox' && flashAlphaUi > 0.01 && (
          <div
            className="pointer-events-none absolute inset-0 bg-amber-100"
            style={{ opacity: Math.min(0.6, flashAlphaUi) }}
          />
        )}

        {/* YouTube Shorts Safe Zone Overlay (top 10%, bottom 22%, right 14%) */}
        {showSafeZone && (
          <div className="pointer-events-none absolute inset-0 z-20">
            <div className="absolute inset-x-0 top-0 h-[10%] border-b border-dashed border-rose-400/75 bg-rose-500/10 flex items-end justify-center pb-0.5">
              <span className="font-mono text-[9px] font-semibold text-rose-300/90">
                YT TOP HUD (10%)
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 h-[22%] border-t border-dashed border-rose-400/75 bg-rose-500/10 flex items-start justify-center pt-1">
              <span className="font-mono text-[9px] font-semibold text-rose-300/90">
                YT CAPTIONS &amp; TITLE (22%)
              </span>
            </div>
            <div className="absolute top-[10%] right-0 bottom-[22%] w-[14%] border-l border-dashed border-rose-400/75 bg-rose-500/10 flex items-center justify-center">
              <span className="-rotate-90 font-mono text-[9px] font-semibold whitespace-nowrap text-rose-300/90">
                LIKE / SHARE (14%)
              </span>
            </div>
            <div className="absolute top-[10%] right-[14%] bottom-[22%] left-0 border border-dashed border-cyan-300/55">
              <span className="absolute bottom-1 left-1.5 font-mono text-[9px] text-cyan-200/80">
                CLEAR ACTION ZONE
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Camera Cut Director + Timeline (Sandbox) OR Blast Demo Scrub */}
      {(mode === 'sandbox' || blastDemo) && (
        <div className="flex flex-col gap-1.5 px-3 py-2 border-t border-slate-800 bg-slate-950 text-xs">
          {mode === 'sandbox' && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-1">
                Shot
              </span>
              {CAMERA_PRESET_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCameraPreset(opt.id)}
                  className={`px-2 py-0.5 rounded border text-[11px] font-medium transition ${
                    cameraPreset === opt.id
                      ? 'bg-amber-500/25 text-amber-200 border-amber-400/70'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-semibold"
            >
              {playing ? 'Pause' : 'Play'}
            </button>

            <div className="relative flex-1 flex items-center">
              {mode === 'sandbox' && (
                <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-2.5 rounded overflow-hidden flex opacity-80">
                  {sandboxPlan.shots.map((s) => {
                    const widthPct =
                      ((s.endSec - s.startSec) / Math.max(0.1, activeDuration)) * 100;
                    return (
                      <div
                        key={s.id}
                        title={`${s.label} (${s.startSec}s–${s.endSec}s)`}
                        style={{ width: `${widthPct}%` }}
                        className={`h-full border-r border-slate-950/80 ${beatColors[s.id] ?? 'bg-slate-700'}`}
                      />
                    );
                  })}
                </div>
              )}
              <input
                type="range"
                min={0}
                max={activeDuration}
                step={0.05}
                value={Math.min(activeDuration, scrubSec)}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setPlaying(false);
                  localTRef.current = val;
                  setScrubSec(val);
                }}
                className="relative z-10 w-full accent-cyan-400 bg-transparent"
              />
            </div>

            <span className="w-20 text-right font-mono text-slate-300">
              {scrubSec.toFixed(1)}s / {activeDuration.toFixed(1)}s
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default StageLabPanel;
