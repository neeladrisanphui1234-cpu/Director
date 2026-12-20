import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  CATALOG_ASSETS,
  CATALOG_CATEGORY_LABELS,
  type CatalogAssetHandle,
  type CatalogCategory,
  createCatalogAsset,
} from '../sim/dioramaCatalogAll';
import {
  DIORAMA_STYLE_LAYERS,
  type DioramaStyleLayerId,
} from '../sim/dioramaEraPacks';
import {
  type StageRunnerHandle,
  createStageRunner,
} from '../sim/dioramaStageRunner';

const STYLE_IDS: readonly DioramaStyleLayerId[] = [
  'modern_tactical',
  'blood_dragon_neon',
  'ww1_sepia_mud',
  'ww2_newsreel_olive',
  'scifi_orbital_cyan',
  'ai_swarm_amber',
];

const DEMO_DURATION_SEC = 6.0;

/**
 * Self-contained Stage Lab panel testing all 173 additive v41–v50 assets,
 * 6 swappable style layers/skins, monumental low-angle framing, and the
 * unified StageRunner blast/rubble/crater/physics demo.
 *
 * Mount inside any modal/tab without altering existing Director tabs.
 */
export const StageLabPanel: React.FC<{ onClose?: () => void }> = ({ onClose }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [category, setCategory] = useState<'all' | CatalogCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(CATALOG_ASSETS[0]?.id ?? '');
  const [styleId, setStyleId] = useState<DioramaStyleLayerId>('modern_tactical');
  const [monumentalAngle, setMonumentalAngle] = useState<boolean>(false);
  const [isEligible, setIsEligible] = useState<boolean>(false);

  const [blastDemo, setBlastDemo] = useState<boolean>(false);
  const [playing, setPlaying] = useState<boolean>(true);
  const [scrubSec, setScrubSec] = useState<number>(0);

  const filteredAssets = useMemo(() => {
    if (category === 'all') return CATALOG_ASSETS;
    return CATALOG_ASSETS.filter((a) => a.category === category);
  }, [category]);

  useEffect(() => {
    if (!filteredAssets.some((a) => a.id === selectedId) && filteredAssets.length > 0) {
      setSelectedId(filteredAssets[0].id);
    }
  }, [filteredAssets, selectedId]);

  const activeIndex = Math.max(
    0,
    filteredAssets.findIndex((a) => a.id === selectedId)
  );

  const stepAsset = (delta: number) => {
    if (filteredAssets.length === 0) return;
    const nextIdx = (activeIndex + delta + filteredAssets.length) % filteredAssets.length;
    setSelectedId(filteredAssets[nextIdx].id);
  };

  // Refs for animation loop so slider/toggle updates don't tear down WebGL
  const stateRef = useRef({
    playing,
    blastDemo,
    scrubSec,
    monumentalAngle,
  });
  stateRef.current = { playing, blastDemo, scrubSec, monumentalAngle };

  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    ground: THREE.Mesh;
    grid: THREE.GridHelper;
    activeAsset: CatalogAssetHandle | null;
    runner: StageRunnerHandle | null;
    demoExtras: THREE.Group | null;
  } | null>(null);

  // One-time Three.js scene setup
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
      200
    );
    camera.position.set(6, 4.2, 7.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.0, 0);
    controls.update();

    const hemi = new THREE.HemisphereLight(0xdce8f5, 0x262c34, 0.9);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff4df, 1.35);
    sun.position.set(9, 14, 8);
    sun.castShadow = true;
    scene.add(sun);

    const groundGeo = new THREE.PlaneGeometry(48, 48);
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
    let localT = 0;

    const tick = (nowMs: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const cur = sceneRef.current;
      if (!cur) return;

      if (stateRef.current.playing) {
        localT = (localT + dt) % DEMO_DURATION_SEC;
        if (stateRef.current.blastDemo) {
          setScrubSec(localT);
        }
      } else {
        localT = stateRef.current.scrubSec;
      }

      if (cur.activeAsset) {
        cur.activeAsset.update(localT);
      }
      if (cur.runner) {
        cur.runner.step(localT);
      }

      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      const cur = sceneRef.current;
      if (cur?.activeAsset) cur.activeAsset.dispose();
      if (cur?.runner) cur.runner.dispose();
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
    const layer = DIORAMA_STYLE_LAYERS[styleId];
    cur.scene.background = new THREE.Color(layer.skyTopHex);
    cur.scene.fog = new THREE.FogExp2(layer.fogHex, layer.fogDensity);
    (cur.ground.material as THREE.MeshStandardMaterial).color.setHex(layer.groundTintHex);
  }, [styleId]);

  // Swap single asset OR mount StageRunner blast/rubble/crater demo
  useEffect(() => {
    const cur = sceneRef.current;
    if (!cur) return;

    // Clean up previous objects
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
      cur.demoExtras = null;
    }

    if (blastDemo) {
      const hasHandle = createCatalogAsset('v50:hardened_aircraft_shelter');
      hasHandle.group.position.set(0, 0, -2.5);
      const telHandle = createCatalogAsset('v48:s400_erector_tel');
      telHandle.group.position.set(-3.6, 0, 1.5);
      const extras = new THREE.Group();
      extras.add(hasHandle.group, telHandle.group);
      cur.scene.add(extras);
      cur.demoExtras = extras;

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
            impactSec: 2.0,
            pos: { x: 2.2, y: 0, z: 0 },
            surface: 'concrete',
            craterRadius: 1.65,
          },
        ],
        monumentalLowAngle: monumentalAngle,
      });

      const intactWall = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 2.1, 2.4),
        new THREE.MeshStandardMaterial({ color: 0x7a7e82, roughness: 0.9 })
      );
      intactWall.position.set(2.2, 1.05, 0);
      runner.registerDestructible({
        intact: intactWall,
        size: { x: 1.6, y: 2.1, z: 2.4 },
        colorHex: 0x7a7e82,
        impactSec: 2.0,
      });

      cur.scene.add(runner.group);
      cur.runner = runner;
      cur.camera.position.set(7.5, 4.4, 9.2);
      cur.controls.target.set(0.5, 1.0, 0);
      cur.controls.update();
      return;
    }

    if (!selectedId) return;
    const handle = createCatalogAsset(selectedId);
    handle.group.position.set(0, 0, 0);
    cur.scene.add(handle.group);
    cur.activeAsset = handle;
    setIsEligible(handle.monumentalEligible);

    // Auto-frame bounding sphere cleanly
    const box = new THREE.Box3().setFromObject(handle.group);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(0.8, size.length() * 0.5);
    const dist = Math.max(4.5, radius * 2.45);
    const useLow = monumentalAngle || handle.monumentalEligible;
    const elev = useLow ? 0.24 : 0.52;
    cur.camera.position.set(
      center.x + Math.cos(0.65) * dist,
      center.y + Math.sin(elev) * dist,
      center.z + Math.sin(0.65) * dist
    );
    cur.controls.target.copy(center);
    cur.controls.update();
  }, [selectedId, blastDemo, monumentalAngle, styleId]);

  return (
    <div className="flex flex-col w-full h-full bg-[#0b1117] text-slate-100 select-none">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-slate-950/90">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold tracking-wider uppercase text-cyan-400">
            Stage Lab · {CATALOG_ASSETS.length} Assets
          </span>
          {isEligible && !blastDemo && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
              Monumental Eligible
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setBlastDemo((v) => !v)}
            className={`text-xs font-semibold px-2.5 py-1 rounded border transition ${
              blastDemo
                ? 'bg-orange-600 text-white border-orange-400'
                : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
            }`}
          >
            {blastDemo ? '■ Exit Blast Demo' : '▶ Test Blast Demo'}
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="text-xs px-2 py-1 rounded bg-slate-800 border border-slate-700 hover:bg-slate-700"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* Controls Strip */}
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

        {!blastDemo && (
          <>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as 'all' | CatalogCategory)}
              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-100"
            >
              <option value="all">All Categories ({CATALOG_ASSETS.length})</option>
              {(Object.keys(CATALOG_CATEGORY_LABELS) as CatalogCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATALOG_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>

            <button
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

      {/* Viewport */}
      <div ref={mountRef} className="relative flex-1 min-h-[340px] w-full" />

      {/* Bottom Timeline (Blast Demo) */}
      {blastDemo && (
        <div className="flex items-center gap-3 px-3 py-2 border-t border-slate-800 bg-slate-950 text-xs">
          <button
            onClick={() => setPlaying((p) => !p)}
            className="px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-semibold"
          >
            {playing ? 'Pause' : 'Play'}
          </button>
          <input
            type="range"
            min={0}
            max={DEMO_DURATION_SEC}
            step={0.05}
            value={scrubSec}
            onChange={(e) => {
              setPlaying(false);
              setScrubSec(parseFloat(e.target.value));
            }}
            className="flex-1 accent-cyan-400"
          />
          <span className="w-12 text-right font-mono text-slate-300">
            {scrubSec.toFixed(1)}s
          </span>
        </div>
      )}
    </div>
  );
};

export default StageLabPanel;
