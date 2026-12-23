import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ShotCue } from '../capture/ProductionRenderer';
import {
  createDioramaActionScene,
  type ActionSceneController,
  type DioramaActionBeatSpec,
} from '../sim/dioramaActionComposer';
import {
  ACTION_REGISTRY,
  BACKDROP_REGISTRY,
  CAMO_REGISTRY,
  TERRAIN_REGISTRY,
  type ActionCameraMode,
  type ActionCameraSpec,
  type ActionPresetId,
  type RegisteredBackdropId,
  type RegisteredTerrainId,
} from '../sim/dioramaRegistry';
import type { CamoPresetId } from '../sim/dioramaSeaAssets';
import { WORLD_TERRAIN_ATMOSPHERE, type WorldAtmospherePreset } from '../sim/dioramaWorldAssets';
import {
  applyStyleLayerTint,
  createEnhancedBeatScene,
  resolveStyleLayer,
  type DioramaBeatEnhancementSpec,
  type EnhancedBeatSceneHandle,
} from '../sim/dioramaBeatEnhancer';

export type EnhancedShotCue = ShotCue & DioramaBeatEnhancementSpec;

export interface DioramaBeatCanvasProps {
  beat: ShotCue;
  beatIndex: number;
  beatStartTime: number;
  globalTimeRef: React.MutableRefObject<number>;
  className?: string;
}

export interface DioramaBeatCanvasHandle {
  renderAt: (
    globalT: number,
    overrideBeat?: ShotCue,
    overrideIndex?: number,
    overrideStartTime?: number,
  ) => void;
}

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const info = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(info)) return true;
    }
    const str = String(gl.getParameter(gl.RENDERER) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(str);
  } catch {
    return false;
  }
}

function resolveBeatToDioramaSpec(beat: ShotCue): DioramaActionBeatSpec {
  const rawPreset = (beat.actionPreset ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  const fallbackEntry = Object.values(ACTION_REGISTRY)[0];
  const entry = ACTION_REGISTRY[rawPreset] ?? fallbackEntry;
  const defs = entry.defaults;

  const terrainRaw = beat.world?.terrain;
  const terrain: RegisteredTerrainId =
    terrainRaw && TERRAIN_REGISTRY[terrainRaw as RegisteredTerrainId]
      ? (terrainRaw as RegisteredTerrainId)
      : defs.world.terrain;

  const backdropRaw = beat.world?.backdrop;
  const backdrop: RegisteredBackdropId =
    backdropRaw && BACKDROP_REGISTRY[backdropRaw as RegisteredBackdropId]
      ? (backdropRaw as RegisteredBackdropId)
      : defs.world.backdrop;

  const camoA: CamoPresetId =
    beat.camoA && CAMO_REGISTRY[beat.camoA as CamoPresetId]
      ? (beat.camoA as CamoPresetId)
      : defs.camoA;
  const camoB: CamoPresetId =
    beat.camoB && CAMO_REGISTRY[beat.camoB as CamoPresetId]
      ? (beat.camoB as CamoPresetId)
      : defs.camoB;

  const validCamModes = new Set<ActionCameraMode>([
    'auto',
    'orbit',
    'chase',
    'flyby',
    'topdown',
    'low_angle',
    'manual',
    'spline',
  ]);
  const keyframes =
    Array.isArray(beat.camera?.keyframes) && beat.camera!.keyframes!.length > 0
      ? beat.camera!.keyframes!
      : defs.camera?.keyframes;
  const rawMode = beat.camera?.mode as ActionCameraMode | undefined;
  const mode: ActionCameraMode =
    rawMode && validCamModes.has(rawMode)
      ? rawMode
      : keyframes && keyframes.length > 0
        ? 'spline'
        : (defs.camera?.mode ?? 'auto');

  const camera: ActionCameraSpec = {
    mode,
    ...(beat.camera?.pos ? { pos: beat.camera.pos } : defs.camera?.pos ? { pos: defs.camera.pos } : {}),
    ...(beat.camera?.target
      ? { target: beat.camera.target }
      : defs.camera?.target
        ? { target: defs.camera.target }
        : {}),
    ...(typeof beat.camera?.fov === 'number'
      ? { fov: beat.camera.fov }
      : typeof defs.camera?.fov === 'number'
        ? { fov: defs.camera.fov }
        : {}),
    ...(beat.camera?.offsetMode === 'relative' || beat.camera?.offsetMode === 'world'
      ? { offsetMode: beat.camera.offsetMode }
      : defs.camera?.offsetMode
        ? { offsetMode: defs.camera.offsetMode }
        : {}),
    ...(keyframes && keyframes.length > 0 ? { keyframes } : {}),
  };

  return {
    actionPreset: entry.id as ActionPresetId,
    duration: beat.durationSec ?? defs.duration,
    world: {
      terrain,
      backdrop,
      fireMode:
        typeof beat.world?.fireMode === 'boolean' ? beat.world.fireMode : defs.world.fireMode,
    },
    camera,
    camoA,
    camoB,
    flagA: beat.flagA ?? defs.flagA,
    flagB: beat.flagB ?? defs.flagB,
    seed: typeof beat.seed === 'number' ? beat.seed : defs.seed,
  };
}

function makeBuildKey(beatIndex: number, beat: ShotCue): string {
  return JSON.stringify({
    beatIndex,
    actionPreset: beat.actionPreset,
    durationSec: beat.durationSec,
    world: beat.world,
    camoA: beat.camoA,
    camoB: beat.camoB,
    flagA: beat.flagA,
    flagB: beat.flagB,
    camera: beat.camera,
    seed: beat.seed,
    catalogAssetId: (beat as EnhancedShotCue).catalogAssetId,
    catalogScale: (beat as EnhancedShotCue).catalogScale,
    styleLayer: (beat as EnhancedShotCue).styleLayer,
    stageRunner: (beat as EnhancedShotCue).stageRunner ? 'custom' : undefined,
    lowAngleTilt: (beat as EnhancedShotCue).lowAngleTilt,
  });
}

export const DioramaBeatCanvas = forwardRef<DioramaBeatCanvasHandle, DioramaBeatCanvasProps>(
  ({ beat, beatIndex, beatStartTime, globalTimeRef, className }, ref) => {
    const mountRef = useRef<HTMLDivElement | null>(null);

    const latestBeatRef = useRef(beat);
    latestBeatRef.current = beat;
    const latestBeatIndexRef = useRef(beatIndex);
    latestBeatIndexRef.current = beatIndex;
    const latestBeatStartRef = useRef(beatStartTime);
    latestBeatStartRef.current = beatStartTime;

    const runtimeRef = useRef<{
      renderAt: (
        globalT: number,
        overrideBeat?: ShotCue,
        overrideIndex?: number,
        overrideStartTime?: number,
      ) => void;
    } | null>(null);

    const renderAt = useCallback(
      (
        globalT: number,
        overrideBeat?: ShotCue,
        overrideIndex?: number,
        overrideStartTime?: number,
      ) => {
        runtimeRef.current?.renderAt(globalT, overrideBeat, overrideIndex, overrideStartTime);
      },
      [],
    );

    useImperativeHandle(ref, () => ({ renderAt }), [renderAt]);

    // Single persistent WebGLRenderer lifecycle (created once, disposed cleanly on unmount)
    useEffect(() => {
      const mount = mountRef.current;
      if (!mount) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          powerPreference: 'high-performance',
          alpha: true,
        });
      } catch {
        return;
      }

      const isSoftwareGl = detectSoftwareWebGL(renderer);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = false;

      const canvas = renderer.domElement;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      mount.innerHTML = '';
      mount.appendChild(canvas);

      const scene = new THREE.Scene();
      const initAtm = WORLD_TERRAIN_ATMOSPHERE.ocean;
      scene.background = new THREE.Color(initAtm.fogHex);
      scene.fog = new THREE.FogExp2(initAtm.fogHex, initAtm.fogDensity);

      let pmrem: THREE.PMREMGenerator | null = null;
      let envRT: THREE.WebGLRenderTarget | null = null;
      try {
        pmrem = new THREE.PMREMGenerator(renderer);
        envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
        scene.environment = envRT.texture;
        scene.environmentIntensity = 0.38;
      } catch {
        // Degrade gracefully without IBL if PMREM fails on constrained WebGL contexts
        try {
          envRT?.dispose();
          pmrem?.dispose();
        } catch {
          // ignore
        }
        pmrem = null;
        envRT = null;
      }

      const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.2, 500);

      const hemi = new THREE.HemisphereLight(initAtm.hemiSkyHex, initAtm.hemiGroundHex, 1.05);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(initAtm.keyHex, initAtm.keyIntensity);
      key.position.set(-18, 28, 20);
      scene.add(key);

      const rim = new THREE.DirectionalLight(0xa8dbf5, 1.28);
      rim.position.set(18, 11, -28);
      scene.add(rim);

      const skyGeo = new THREE.SphereGeometry(260, 32, 20);
      const skyUniforms = {
        uTopColor: { value: new THREE.Color(initAtm.skyTopHex) },
        uMidColor: { value: new THREE.Color(initAtm.skyMidHex) },
        uHorizonColor: { value: new THREE.Color(initAtm.skyHorizonHex) },
        uGlowColor: { value: new THREE.Color(initAtm.horizonGlowHex ?? 0xd19b63) },
      };
      const skyMat = new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uGlowColor;
          varying vec3 vDir;
          void main() {
            float h = clamp(vDir.y, 0.0, 1.0);
            vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.25, h));
            col = mix(col, uTopColor, smoothstep(0.22, 0.7, h));
            float rimBand = pow(1.0 - smoothstep(0.0, 0.16, h), 1.85);
            col = mix(col, uGlowColor, rimBand * 0.42);
            if (vDir.y < 0.0) {
              col = mix(uHorizonColor * 0.68, uTopColor * 0.75, clamp(-vDir.y * 2.4, 0.0, 1.0));
            }
            gl_FragColor = vec4(col, 1.0);
          }
        `,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      });
      const skyDome = new THREE.Mesh(skyGeo, skyMat);
      scene.add(skyDome);

      const focusSphere = new THREE.Sphere();
      let activeScene: ActionSceneController | null = null;
      let activeEnhanced: EnhancedBeatSceneHandle | null = null;
      let activeBuildKey = '';
      let lastRenderedSig = '';

      const applyAtmosphere = (atm: WorldAtmospherePreset, focusDist: number) => {
        skyUniforms.uTopColor.value.setHex(atm.skyTopHex);
        skyUniforms.uMidColor.value.setHex(atm.skyMidHex);
        skyUniforms.uHorizonColor.value.setHex(atm.skyHorizonHex);
        skyUniforms.uGlowColor.value.setHex(atm.horizonGlowHex ?? atm.skyHorizonHex);
        renderer.setClearColor(atm.fogHex, 1);
        scene.background = new THREE.Color(atm.fogHex);
        scene.fog = new THREE.FogExp2(
          atm.fogHex,
          Math.min(atm.fogDensity, 0.62 / Math.max(30, focusDist)),
        );
        hemi.color.setHex(atm.hemiSkyHex);
        hemi.groundColor.setHex(atm.hemiGroundHex);
        key.color.setHex(atm.keyHex);
        key.intensity = atm.keyIntensity;
      };

      const syncViewportSize = (): { w: number; h: number; aspect: number } => {
        const rect = mount.getBoundingClientRect();
        const w = Math.max(120, Math.floor(rect.width) || 270);
        const h = Math.max(120, Math.floor(rect.height) || 480);
        const scale = isSoftwareGl ? 0.8 : 1;
        const targetW = Math.floor(w * scale);
        const targetH = Math.floor(h * scale);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          renderer.setSize(targetW, targetH, false);
        }
        const aspect = w / h;
        if (Math.abs(camera.aspect - aspect) > 0.001) {
          camera.aspect = aspect;
          camera.updateProjectionMatrix();
        }
        return { w, h, aspect };
      };

      const ensureBeatScene = (targetIdx: number, targetBeat: ShotCue) => {
        const nextKey = makeBuildKey(targetIdx, targetBeat);
        if ((activeScene || activeEnhanced) && activeBuildKey === nextKey) return;

        if (activeScene) {
          scene.remove(activeScene.sceneRoot);
          activeScene.dispose();
          activeScene = null;
        }
        if (activeEnhanced) {
          scene.remove(activeEnhanced.root);
          activeEnhanced.dispose();
          activeEnhanced = null;
        }

        const enhancedBeat = targetBeat as EnhancedShotCue;
        const enhanced = createEnhancedBeatScene(enhancedBeat);
        if (enhanced) {
          scene.add(enhanced.root);
          enhanced.getFocusSphere(focusSphere);
          const baseAtm = WORLD_TERRAIN_ATMOSPHERE.ocean;
          const sty = enhanced.styleLayer;
          applyAtmosphere(
            sty
              ? {
                  ...baseAtm,
                  skyTopHex: sty.skyTopHex,
                  skyHorizonHex: sty.skyHorizonHex,
                  fogHex: sty.fogHex,
                  fogDensity: sty.fogDensity,
                }
              : baseAtm,
            Math.max(24, focusSphere.radius * 2.4),
          );
          activeEnhanced = enhanced;
          activeBuildKey = nextKey;
          lastRenderedSig = '';
          return;
        }

        const spec = resolveBeatToDioramaSpec(targetBeat);
        const ctrl = createDioramaActionScene(spec);
        const styleOverlay = resolveStyleLayer(enhancedBeat.styleLayer);
        if (styleOverlay) {
          applyStyleLayerTint(ctrl.sceneRoot, styleOverlay);
        }
        scene.add(ctrl.sceneRoot);
        ctrl.getCameraFocusSphere(focusSphere);

        const baseAtm = ctrl.getAtmosphere();
        applyAtmosphere(
          styleOverlay
            ? {
                ...baseAtm,
                skyTopHex: styleOverlay.skyTopHex,
                skyHorizonHex: styleOverlay.skyHorizonHex,
                fogHex: styleOverlay.fogHex,
                fogDensity: styleOverlay.fogDensity,
              }
            : baseAtm,
          Math.max(24, focusSphere.radius * 2.4),
        );

        activeScene = ctrl;
        activeBuildKey = nextKey;
        lastRenderedSig = '';
      };

      const doRenderAt = (
        globalT: number,
        overrideBeat?: ShotCue,
        overrideIndex?: number,
        overrideStartTime?: number,
      ) => {
        const beatToUse = overrideBeat ?? latestBeatRef.current;
        const idxToUse = overrideIndex ?? latestBeatIndexRef.current;
        const startToUse = overrideStartTime ?? latestBeatStartRef.current;
        if (overrideBeat) latestBeatRef.current = overrideBeat;
        if (overrideIndex !== undefined) latestBeatIndexRef.current = overrideIndex;
        if (overrideStartTime !== undefined) latestBeatStartRef.current = overrideStartTime;

        const enhancedCheck = beatToUse as EnhancedShotCue | undefined;
        if (!beatToUse?.actionPreset && !enhancedCheck?.catalogAssetId && !enhancedCheck?.stageRunner) return;

        ensureBeatScene(idxToUse, beatToUse);
        if (!activeScene && !activeEnhanced) return;

        const { aspect } = syncViewportSize();
        const localT = Math.max(0, globalT - startToUse);
        const sig = `${activeBuildKey}|${localT.toFixed(4)}|${aspect.toFixed(4)}`;
        if (sig === lastRenderedSig) return;
        lastRenderedSig = sig;

        if (activeEnhanced) {
          activeEnhanced.update(localT);
          activeEnhanced.evaluateCamera(camera, localT, aspect);
          renderer.render(scene, camera);
          return;
        }

        if (activeScene) {
          activeScene.update(localT);
          const spec = activeScene.getSpec();
          activeScene.evaluateActionCamera(camera, localT, aspect, spec.camera);
          renderer.render(scene, camera);
        }
      };

      runtimeRef.current = { renderAt: doRenderAt };

      const resizeObserver =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(() => {
              lastRenderedSig = '';
              doRenderAt(globalTimeRef.current);
            })
          : null;
      resizeObserver?.observe(mount);

      // Initial synchronous render so first frame is never blank
      doRenderAt(globalTimeRef.current);

      let cancelled = false;
      let rafId = 0;
      const watchTick = () => {
        if (cancelled) return;
        doRenderAt(globalTimeRef.current);
        rafId = window.requestAnimationFrame(watchTick);
      };
      rafId = window.requestAnimationFrame(watchTick);

      return () => {
        cancelled = true;
        window.cancelAnimationFrame(rafId);
        resizeObserver?.disconnect();
        runtimeRef.current = null;
        if (activeScene) {
          scene.remove(activeScene.sceneRoot);
          activeScene.dispose();
          activeScene = null;
        }
        skyGeo.dispose();
        skyMat.dispose();
        envRT?.dispose();
        pmrem?.dispose();
        renderer.dispose();
        if (canvas.parentElement === mount) {
          mount.removeChild(canvas);
        }
      };
    }, [globalTimeRef]);

    // Trigger immediate rebuild & render whenever beat index or beat spec props change
    useEffect(() => {
      runtimeRef.current?.renderAt(globalTimeRef.current, beat, beatIndex, beatStartTime);
    }, [beat, beatIndex, beatStartTime, globalTimeRef]);

    return (
      <div
        ref={mountRef}
        aria-label={`3D Diorama Preview: ${beat.actionPreset ?? ''}`}
        className={className}
      />
    );
  },
);

DioramaBeatCanvas.displayName = 'DioramaBeatCanvas';
