import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Grid2x2,
  Pause,
  Play,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import {
  ContactSheetFrame,
  createOceanInterceptScene,
  DEFAULT_OCEAN_STAGE_PARAMS,
  OCEAN_STAGE_DURATION_SEC,
  OCEAN_STAGE_HEIGHT,
  OCEAN_STAGE_WIDTH,
  OceanCameraMove,
  OceanInterceptController,
  OceanInterceptStageParams,
  OceanStageAction,
  OceanTimeOfDay,
  resolveFlagInfo,
} from '../sim/oceanInterceptScene';

export type {
  OceanCameraMove,
  OceanInterceptStageParams,
  OceanStageAction,
  OceanTimeOfDay,
};

export interface OceanInterceptStageProps {
  width?: number;
  height?: number;
  initialTimeSec?: number;
  autoPlay?: boolean;
  params?: OceanInterceptStageParams;
  onParamsChange?: (next: Required<OceanInterceptStageParams>) => void;
  onClose?: () => void;
  className?: string;
}

export interface OceanInterceptStageHandle {
  renderAt: (timeSec: number) => void;
  captureContactSheet: (timestamps?: readonly number[]) => ContactSheetFrame[];
  setShowForwardArrows: (visible: boolean) => void;
  setParams: (next: OceanInterceptStageParams) => void;
}

const CONTACT_SHEET_TIMESTAMPS = [0, 1, 2, 3] as const;

const ACTION_PRESETS: ReadonlyArray<{ id: OceanStageAction; label: string }> = [
  { id: 'searchlight_track', label: 'Searchlight' },
  { id: 'missile_launch', label: 'Missile Launch' },
  { id: 'burning_target', label: 'Burning Target' },
  { id: 'idle_patrol', label: 'Idle Patrol' },
];

const CAMERA_PRESETS: ReadonlyArray<{ id: OceanCameraMove; label: string }> = [
  { id: 'dolly_in', label: 'Dolly In' },
  { id: 'orbit_left', label: 'Orbit Left' },
  { id: 'bow_reveal', label: 'Bow Reveal' },
  { id: 'top_down_zoom', label: 'Top-Down' },
];

const TIME_OF_DAY_PRESETS: ReadonlyArray<{ id: OceanTimeOfDay; label: string }> = [
  { id: 'night', label: 'Night' },
  { id: 'dawn', label: 'Dawn' },
  { id: 'storm', label: 'Storm' },
];

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const info = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(info);
  } catch {
    return false;
  }
}

export const OceanInterceptStage = forwardRef<
  OceanInterceptStageHandle,
  OceanInterceptStageProps
>(function OceanInterceptStage(
  {
    width = OCEAN_STAGE_WIDTH,
    height = OCEAN_STAGE_HEIGHT,
    initialTimeSec = 0,
    autoPlay = true,
    params,
    onParamsChange,
    onClose,
    className = '',
  },
  ref,
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<OceanInterceptController | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);

  // Imperative playback state (zero React setState per frame)
  const timeRef = useRef<number>(
    Math.max(0, Math.min(OCEAN_STAGE_DURATION_SEC, initialTimeSec)),
  );
  const playingRef = useRef<boolean>(autoPlay);
  const sliderRef = useRef<HTMLInputElement | null>(null);
  const timeReadoutRef = useRef<HTMLSpanElement | null>(null);

  // Merged JSON stage params (prop-driven + interactive preview bar overrides)
  const [stageParams, setStageParams] = useState<Required<OceanInterceptStageParams>>(() => ({
    ...DEFAULT_OCEAN_STAGE_PARAMS,
    ...params,
  }));

  // Sync external JSON params prop updates cleanly
  useEffect(() => {
    if (!params) return;
    setStageParams((prev) => ({
      ...DEFAULT_OCEAN_STAGE_PARAMS,
      ...prev,
      ...params,
    }));
  }, [
    params?.timeOfDay,
    params?.action,
    params?.cameraMove,
    params?.flagA,
    params?.flagB,
    params?.showSoldiers,
  ]);

  // Discrete UI state only (toggled on user clicks, never inside rAF)
  const [isPlaying, setIsPlaying] = useState<boolean>(autoPlay);
  const [showForwardArrows, setShowForwardArrows] = useState<boolean>(false);
  const [contactFrames, setContactFrames] = useState<ContactSheetFrame[] | null>(
    null,
  );
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const stageParamsRef = useRef(stageParams);
  stageParamsRef.current = stageParams;

  const flagInfoA = useMemo(() => resolveFlagInfo(stageParams.flagA, 'A'), [stageParams.flagA]);
  const flagInfoB = useMemo(() => resolveFlagInfo(stageParams.flagB, 'B'), [stageParams.flagB]);

  const syncDomTimeline = useCallback((tSec: number) => {
    if (sliderRef.current) {
      sliderRef.current.value = tSec.toFixed(3);
    }
    if (timeReadoutRef.current) {
      timeReadoutRef.current.textContent = `${tSec.toFixed(2)}s / ${OCEAN_STAGE_DURATION_SEC.toFixed(2)}s`;
    }
  }, []);

  const updateStageParams = useCallback(
    (patch: OceanInterceptStageParams) => {
      setStageParams((prev) => {
        const next: Required<OceanInterceptStageParams> = {
          ...prev,
          ...patch,
        };
        controllerRef.current?.setParams(next);
        controllerRef.current?.renderAt(timeRef.current);
        onParamsChange?.(next);
        return next;
      });
      setContactFrames((existing) =>
        existing
          ? controllerRef.current?.captureContactSheet(CONTACT_SHEET_TIMESTAMPS) ??
            existing
          : null,
      );
    },
    [onParamsChange],
  );

  // Keep Three.js controller in sync when stageParams changes externally
  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    ctrl.setParams(stageParams);
    ctrl.renderAt(timeRef.current);
  }, [stageParams]);

  useImperativeHandle(
    ref,
    () => ({
      renderAt: (tSec: number) => {
        const clamped = Math.max(0, Math.min(OCEAN_STAGE_DURATION_SEC, tSec));
        timeRef.current = clamped;
        controllerRef.current?.renderAt(clamped);
        syncDomTimeline(clamped);
      },
      captureContactSheet: (timestamps = CONTACT_SHEET_TIMESTAMPS) => {
        return controllerRef.current?.captureContactSheet(timestamps) ?? [];
      },
      setShowForwardArrows: (visible: boolean) => {
        setShowForwardArrows(visible);
        controllerRef.current?.setShowForwardArrows(visible);
        controllerRef.current?.renderAt(timeRef.current);
      },
      setParams: (next: OceanInterceptStageParams) => {
        updateStageParams(next);
      },
    }),
    [syncDomTimeline, updateStageParams],
  );

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser context.');
      return;
    }

    const isSoftwareGl = detectSoftwareWebGL(renderer);
    const renderW = isSoftwareGl ? Math.round(width * 0.5) : width;
    const renderH = isSoftwareGl ? Math.round(height * 0.5) : height;

    renderer.setPixelRatio(1);
    renderer.setSize(renderW, renderH, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = false;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.objectFit = 'contain';
    mount.innerHTML = '';
    mount.appendChild(canvas);
    rendererRef.current = renderer;

    const controller = createOceanInterceptScene(renderer, stageParamsRef.current);
    controllerRef.current = controller;

    controller.renderAt(timeRef.current);
    syncDomTimeline(timeRef.current);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('WebGL context lost. Waiting to restore...');
    };
    const handleContextRestored = () => {
      setWebglError(null);
      controller.renderAt(timeRef.current);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    let cancelled = false;
    let rafId = 0;
    let timerId = 0;
    let lastPerfMs = performance.now();

    const gl2 = renderer.getContext() as WebGL2RenderingContext;
    const scheduleNext = (fn: () => void) => {
      if (cancelled) return;
      if (isSoftwareGl && typeof gl2.fenceSync === 'function') {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
        const pollFence = () => {
          if (cancelled) {
            if (sync) gl2.deleteSync(sync);
            return;
          }
          if (!sync || gl2.clientWaitSync(sync, 0, 0) !== gl2.TIMEOUT_EXPIRED) {
            if (sync) gl2.deleteSync(sync);
            timerId = window.setTimeout(() => {
              rafId = window.requestAnimationFrame(fn);
            }, 80);
          } else {
            timerId = window.setTimeout(pollFence, 16);
          }
        };
        timerId = window.setTimeout(pollFence, 16);
      } else {
        rafId = window.requestAnimationFrame(fn);
      }
    };

    const tick = () => {
      if (cancelled) return;
      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0, (now - lastPerfMs) / 1000));
      lastPerfMs = now;

      if (playingRef.current) {
        const nextT = (timeRef.current + rawDt) % OCEAN_STAGE_DURATION_SEC;
        timeRef.current = nextT;
        controller.renderAt(nextT);
        syncDomTimeline(nextT);
      }

      scheduleNext(tick);
    };

    scheduleNext(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      controller.dispose();
      renderer.dispose();
      if (canvas.parentElement === mount) {
        mount.removeChild(canvas);
      }
      controllerRef.current = null;
      rendererRef.current = null;
    };
  }, [width, height, syncDomTimeline]);

  const handleTogglePlay = useCallback(() => {
    const next = !playingRef.current;
    playingRef.current = next;
    setIsPlaying(next);
  }, []);

  const handleReset = useCallback(() => {
    timeRef.current = 0;
    controllerRef.current?.renderAt(0);
    syncDomTimeline(0);
  }, [syncDomTimeline]);

  const handleScrub = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const t = parseFloat(e.target.value);
      if (Number.isNaN(t)) return;
      playingRef.current = false;
      setIsPlaying(false);
      timeRef.current = t;
      controllerRef.current?.renderAt(t);
      syncDomTimeline(t);
    },
    [syncDomTimeline],
  );

  const handleToggleForwardArrows = useCallback(() => {
    setShowForwardArrows((prev) => {
      const next = !prev;
      controllerRef.current?.setShowForwardArrows(next);
      controllerRef.current?.renderAt(timeRef.current);
      setContactFrames((existing) =>
        existing
          ? controllerRef.current?.captureContactSheet(CONTACT_SHEET_TIMESTAMPS) ??
            existing
          : null,
      );
      return next;
    });
  }, []);

  const handleToggleContactSheet = useCallback(() => {
    setContactFrames((prev) => {
      if (prev) return null;
      const frames =
        controllerRef.current?.captureContactSheet(CONTACT_SHEET_TIMESTAMPS) ?? [];
      return frames;
    });
  }, []);

  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#071019] text-slate-100 select-none ${className}`}
    >
      {/* Top stage bar with quick preset controls for action, cameraMove & timeOfDay */}
      <div className="pointer-events-auto absolute top-2.5 right-4 left-4 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5 border border-slate-700/60 bg-[#0b1724]/94 px-3 py-1.5">
          <span className="text-xs font-semibold tracking-wider text-slate-100 uppercase">
            OceanInterceptStage
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            9:16 · {width}×{height} · 60fps
          </span>
          <span className="h-3 w-px bg-slate-700/80" />
          <span className="flex items-center gap-1.5 font-mono text-[11px] text-slate-200">
            <span
              className="inline-block h-2 w-2"
              style={{ backgroundColor: flagInfoA.cssColor }}
            />
            {flagInfoA.label}
          </span>
          <span className="text-[10px] text-slate-500">vs</span>
          <span className="flex items-center gap-1.5 font-mono text-[11px] text-slate-200">
            <span
              className="inline-block h-2 w-2"
              style={{ backgroundColor: flagInfoB.cssColor }}
            />
            {flagInfoB.label}
          </span>
        </div>

        {/* Quick Preset Strip for immediate testing */}
        <div className="flex flex-wrap items-center gap-2 border border-slate-700/60 bg-[#0b1724]/94 px-2.5 py-1">
          <div className="flex items-center gap-1">
            <span className="pr-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Action
            </span>
            {ACTION_PRESETS.map((preset) => {
              const active = stageParams.action === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => updateStageParams({ action: preset.id })}
                  className={`border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-amber-400/90 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <span className="h-3.5 w-px bg-slate-700/70" />

          <div className="flex items-center gap-1">
            <span className="pr-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Cam
            </span>
            {CAMERA_PRESETS.map((preset) => {
              const active = stageParams.cameraMove === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => updateStageParams({ cameraMove: preset.id })}
                  className={`border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-sky-400/90 bg-sky-500/20 text-sky-200'
                      : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <span className="h-3.5 w-px bg-slate-700/70" />

          <div className="flex items-center gap-1">
            {TIME_OF_DAY_PRESETS.map((preset) => {
              const active = stageParams.timeOfDay === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => updateStageParams({ timeOfDay: preset.id })}
                  className={`border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-cyan-400/90 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 border border-slate-700/70 bg-[#0b1724]/94 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-[#132537] hover:text-white"
            aria-label="Close Ocean Intercept Stage"
          >
            <X className="h-3.5 w-3.5" />
            Close
          </button>
        )}
      </div>

      {/* Main 9:16 Stage Viewport */}
      <div className="relative flex h-full w-full items-center justify-center p-4 pt-16 pb-20">
        <div
          className="relative h-full max-h-full border border-slate-700/60 bg-[#0b1724] shadow-2xl"
          style={{ aspectRatio: `${width} / ${height}` }}
        >
          <div ref={mountRef} className="h-full w-full" />

          {webglError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b1724] p-6 text-center">
              <p className="text-sm font-medium text-amber-300">{webglError}</p>
              <p className="mt-1 text-xs text-slate-400">
                Enable hardware acceleration to view the live 3D stage.
              </p>
            </div>
          )}
        </div>

        {/* 4-Frame Deterministic Contact Sheet Overlay (t = 0s, 1s, 2s, 3s) */}
        {contactFrames && contactFrames.length > 0 && (
          <div className="absolute inset-4 top-16 bottom-20 z-30 flex flex-col border border-slate-600/80 bg-[#08121c]/96 p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-700/70 pb-2">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold tracking-wider text-sky-200 uppercase">
                  Deterministic 4-Frame Contact Sheet
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  {stageParams.action} · {stageParams.cameraMove} · {stageParams.timeOfDay}
                </span>
              </div>
              <button
                type="button"
                onClick={handleToggleContactSheet}
                className="flex items-center gap-1 border border-slate-700 bg-[#102030] px-2.5 py-1 text-xs text-slate-200 hover:border-slate-500 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
                Return to Live Stage
              </button>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
              {contactFrames.map((frame) => (
                <button
                  key={frame.timeSec}
                  type="button"
                  onClick={() => {
                    playingRef.current = false;
                    setIsPlaying(false);
                    timeRef.current = frame.timeSec;
                    controllerRef.current?.renderAt(frame.timeSec);
                    syncDomTimeline(frame.timeSec);
                    setContactFrames(null);
                  }}
                  className="group relative flex min-h-0 flex-col items-center justify-center overflow-hidden border border-slate-700/80 bg-[#0b1724] p-1.5 text-left transition-colors hover:border-sky-400/80"
                  title={`Jump live stage to t = ${frame.timeSec.toFixed(1)}s`}
                >
                  <img
                    src={frame.dataUrl}
                    alt={`OceanInterceptStage frame at t=${frame.timeSec}s`}
                    className="h-full max-h-full w-auto max-w-full object-contain"
                  />
                  <span className="absolute top-2.5 left-2.5 border border-slate-700/80 bg-[#0b1724]/95 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
                    t = {frame.timeSec.toFixed(1)}s
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Bottom Control Dock (no backdrop-blur over WebGL) */}
      <div className="pointer-events-auto absolute right-4 bottom-3 left-4 z-20 mx-auto max-w-4xl">
        {dockCollapsed ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setDockCollapsed(false)}
              className="flex items-center gap-1.5 border border-slate-700/70 bg-[#0b1724]/94 px-3 py-1 text-xs text-slate-200 hover:border-slate-500 hover:text-white"
            >
              <ChevronUp className="h-3.5 w-3.5" />
              Stage Controls
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 border border-slate-700/70 bg-[#0b1724]/94 px-3 py-2 shadow-xl">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="flex items-center gap-1.5 border border-slate-600/80 bg-[#152a3b] px-2.5 py-1 text-xs font-medium text-slate-100 transition-colors hover:border-sky-400/70 hover:bg-[#1b354a]"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Play
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="flex items-center justify-center border border-slate-700/80 bg-[#10202e] p-1.5 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
              title="Reset to t = 0.00s"
              aria-label="Reset timeline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <div className="flex min-w-[150px] flex-1 items-center gap-2.5">
              <input
                ref={sliderRef}
                type="range"
                min={0}
                max={OCEAN_STAGE_DURATION_SEC}
                step={0.016}
                defaultValue={timeRef.current}
                onChange={handleScrub}
                className="h-1.5 flex-1 cursor-pointer accent-amber-400"
                aria-label="Timeline scrub seconds"
              />
              <span
                ref={timeReadoutRef}
                className="w-24 text-right font-mono text-[11px] text-slate-300"
              >
                0.00s / 4.00s
              </span>
            </div>

            <div className="h-4 w-px bg-slate-700/70" />

            <button
              type="button"
              onClick={() => updateStageParams({ showSoldiers: !stageParams.showSoldiers })}
              className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-colors ${
                stageParams.showSoldiers
                  ? 'border-emerald-400/70 bg-emerald-950/60 text-emerald-200'
                  : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
              title="Toggle 2D deck soldier sprites"
            >
              <Users className="h-3.5 w-3.5" />
              Crew
            </button>

            <button
              type="button"
              onClick={handleToggleContactSheet}
              className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-colors ${
                contactFrames
                  ? 'border-sky-400/80 bg-sky-950/80 text-sky-200'
                  : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
              title="Render deterministic 4-frame contact sheet at t = 0s, 1s, 2s, 3s"
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              4-Frame Sheet
            </button>

            <button
              type="button"
              onClick={handleToggleForwardArrows}
              className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium transition-colors ${
                showForwardArrows
                  ? 'border-amber-400/80 bg-amber-950/60 text-amber-200'
                  : 'border-slate-700/80 bg-[#10202e] text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
              title="Toggle +X forward orientation arrows on vessels and missiles"
            >
              <Compass className="h-3.5 w-3.5" />
              +X Arrows
            </button>

            <button
              type="button"
              onClick={() => setDockCollapsed(true)}
              className="flex items-center justify-center border border-slate-700/80 bg-[#10202e] p-1.5 text-slate-400 transition-colors hover:border-slate-500 hover:text-white"
              title="Collapse control dock"
              aria-label="Collapse control dock"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
});

export default OceanInterceptStage;
