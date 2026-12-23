import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import {
  Activity,
  Anchor,
  Camera,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Crosshair,
  Eye,
  EyeOff,
  Film,
  Flame,
  Globe,
  Layers,
  Orbit,
  Pause,
  Plane,
  Play,
  Radio,
  Shield,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Square,
  Target,
  Video,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { SoundEngine } from './audio/SoundEngine';
import {
  downloadClipsZip,
  recordDeterministicClip,
  ScreenWakeLockManager,
  triggerClipDownload,
  triggerTelemetryDownload,
} from './capture/ClipRecorder';
import { ClipVaultDrawer } from './components/ClipVaultDrawer';
import { DioramaPreviewShell, type PreviewShellTab } from './components/DioramaPreviewShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FbReelsQueuePanel } from './components/FbReelsQueuePanel';
import { OceanInterceptStage } from './components/OceanInterceptStage';
import { ProductionTab } from './components/ProductionTab';
import {
  FB_REELS_HEIGHT,
  FB_REELS_WIDTH,
  fireReelSfxTag,
  getTriggeredReelSfxCues,
  loadFbReelsQueue,
  renderFbReelFrame,
  type FbReelQueueEntry,
} from './engine2d/fbReelsBatchLoader';
import { FactionColorPicker } from './components/FactionColorPicker';
import { MiniFlagSvg } from './components/MiniFlagSvg';
import { BattleEngine, CANVAS_H, CANVAS_W } from './sim/BattleEngine';
import { DEFAULT_FACTION_THEMES, getFlagDescriptorForTheme } from './sim/factionThemes';
import { BattleRenderer } from './sim/Renderer';
import { SCENARIOS, SCENARIO_ORDER } from './sim/scenarios';
import { formatForgeSceneId, type SceneId } from './sim/sceneCatalog';
import {
  FORGE_MAPS,
  FORGE_UNITS,
  STYLE_PRESETS,
  type CameraMode,
  type CapturedClip,
  type DropTool,
  type Faction,
  type FactionTheme,
  type ForgeMapId,
  type ForgeUnitPreset,
  type HeroCutsceneMode,
  type OpticsMode,
  type ScenarioId,
  type SimHudSnapshot,
  type StylePreset,
  type TacticalPresetId,
} from './sim/types';

const FACTION_THEME_STORAGE_KEY = 'compute_iron_faction_themes_v1';

function loadSavedFactionThemes(): Record<Faction, FactionTheme> {
  try {
    const raw = window.localStorage.getItem(FACTION_THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_FACTION_THEMES;
    const parsed = JSON.parse(raw) as Partial<Record<Faction, FactionTheme>>;
    if (parsed.blue?.primary && parsed.red?.primary) {
      return { blue: parsed.blue, red: parsed.red };
    }
  } catch {
    // ignore invalid storage
  }
  return DEFAULT_FACTION_THEMES;
}

function loadInitialManifestFromUrl(): string | null {
  try {
    const raw = new URLSearchParams(window.location.search).get('manifest');
    if (!raw) return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('%7B') || trimmed.startsWith('%7b')) {
      return decodeURIComponent(trimmed);
    }
    return trimmed;
  } catch {
    return null;
  }
}

const HERO_MODES: Array<{ id: HeroCutsceneMode; label: string }> = [
  { id: 'COOLDOWN_12S', label: 'COOLDOWN_12S' },
  { id: 'MANUAL_ONLY', label: 'MANUAL_ONLY' },
  { id: 'OFF', label: 'OFF' },
];

const CAMERA_MODES: Array<{ id: CameraMode; label: string }> = [
  { id: 'PAN_CLASH', label: 'PAN_CLASH' },
  { id: 'TACTICAL_MAP', label: 'TACTICAL_MAP' },
  { id: 'BIRDS_EYE_OVERWATCH', label: 'BIRDS_EYE_OVERWATCH' },
  { id: 'TANK_TURRET_GIMBAL', label: 'TANK_TURRET_GIMBAL' },
  { id: 'SHELL_FOLLOW_CAM', label: 'SHELL_FOLLOW_CAM' },
  { id: 'SOLDIER_RUN_RELOAD', label: 'SOLDIER_RUN_RELOAD' },
  { id: 'JET_CLOSEUP', label: 'JET_CLOSEUP' },
  { id: 'TRENCH_POV', label: 'TRENCH_POV' },
  { id: 'MISSILE_TRACK', label: 'MISSILE_TRACK' },
  { id: 'LOCKED_WIDE', label: 'LOCKED_WIDE' },
];

const OPTICS_MODES: Array<{ id: OpticsMode; label: string }> = [
  { id: 'TAC_COLOR', label: 'TAC_COLOR' },
  { id: 'FLIR_WHOT', label: 'FLIR_WHOT' },
  { id: 'NVG_GREEN', label: 'NVG_GREEN' },
];

interface DirectorShotConfig {
  mode: CameraMode;
  opticsMode: OpticsMode;
  frames: number;
  tag: string;
  heroCutscene?: boolean;
}

const AUTO_DIRECTOR_CYCLE: DirectorShotConfig[] = [
  { mode: 'BIRDS_EYE_OVERWATCH', opticsMode: 'FLIR_WHOT', frames: 270, tag: 'BIRDS_EYE_FLIR' },
  { mode: 'TANK_TURRET_GIMBAL', opticsMode: 'TAC_COLOR', frames: 270, tag: 'TANK_TURRET_GIMBAL' },
  { mode: 'SHELL_FOLLOW_CAM', opticsMode: 'TAC_COLOR', frames: 270, tag: 'SHELL_FOLLOW_CAM' },
  { mode: 'SOLDIER_RUN_RELOAD', opticsMode: 'NVG_GREEN', frames: 270, tag: 'SOLDIER_NVG' },
  { mode: 'JET_CLOSEUP', opticsMode: 'TAC_COLOR', frames: 270, tag: 'JET_CLOSEUP' },
  { mode: 'TRENCH_POV', opticsMode: 'TAC_COLOR', frames: 270, tag: 'TRENCH_POV' },
  { mode: 'PAN_CLASH', opticsMode: 'TAC_COLOR', frames: 300, tag: 'HERO_CUTSCENE', heroCutscene: true },
];

const BIOME_SHORT_LABELS: Record<ScenarioId, string> = {
  city_skyline: 'City',
  hormuz: 'Hormuz',
  taiwan: 'Taiwan',
  antarctica: 'Antarctica',
  ladakh: 'Ladakh',
};

const DROP_TOOLS: Array<{ id: DropTool; label: string }> = [
  { id: 'infantry', label: 'Infantry' },
  { id: 'tank', label: 'Tank' },
  { id: 'sam_dome', label: 'SAM Dome' },
  { id: 'drone_swarm', label: 'Drones' },
  { id: 'nuclear_silo', label: 'Nuke Silo' },
  { id: 'tactical_nuke', label: 'Nuke Strike' },
];

const TACTICAL_PRESETS: Array<{ id: TacticalPresetId; label: string }> = [
  { id: 'armor_column', label: 'Armor Column' },
  { id: 'infantry_wave', label: 'Infantry Wave' },
  { id: 'drone_blitz', label: 'Drone Blitz' },
  { id: 'air_assault', label: 'Air Assault' },
  { id: 'sam_umbrella', label: 'SAM Defense' },
];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const engineRef = useRef<BattleEngine | null>(null);
  const rendererRef = useRef<BattleRenderer | null>(null);
  const wakeLockRef = useRef<ScreenWakeLockManager | null>(null);

  const pausedRef = useRef(false);
  const autoCaptureRef = useRef(false);
  const isRecordingRef = useRef(false);
  const glitchEnabledRef = useRef(true);
  const activeCancelRef = useRef<(() => void) | null>(null);
  const directorStopRef = useRef(false);

  const [hudVisible, setHudVisible] = useState(true);
  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [forgeOpen, setForgeOpen] = useState(false);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [forgeMapId, setForgeMapId] = useState<ForgeMapId>('MOUNTAIN_RIDGE');
  const [forgeUnitA, setForgeUnitA] = useState<ForgeUnitPreset>('TANK_COLUMN');
  const [forgeUnitB, setForgeUnitB] = useState<ForgeUnitPreset>('SAM_BATTERY');
  const [stylePreset, setStylePreset] = useState<StylePreset>('BORDERLANDS_INK');
  const [factionThemes, setFactionThemes] = useState<Record<Faction, FactionTheme>>(
    loadSavedFactionThemes
  );
  const [activeDropTool, setActiveDropTool] = useState<DropTool | null>('infantry');
  const [dropFaction, setDropFaction] = useState<Faction>('blue');
  const [glitchEnabled, setGlitchEnabled] = useState(true);

  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [autoCapture, setAutoCapture] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [recordingMode, setRecordingMode] = useState<'idle' | 'manual' | 'auto' | 'pack'>('idle');
  const [directorPackActive, setDirectorPackActive] = useState(false);
  const [directorShotIdx, setDirectorShotIdx] = useState(0);
  const [recordProgress, setRecordProgress] = useState(0);
  const [recordFrame, setRecordFrame] = useState(0);
  const [recordTotalFrames, setRecordTotalFrames] = useState(300);
  const [initialManifestText, setInitialManifestText] = useState<string | null>(
    loadInitialManifestFromUrl
  );
  const [clips, setClips] = useState<CapturedClip[]>([]);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [productionOpen, setProductionOpen] = useState(() => Boolean(loadInitialManifestFromUrl()));
  const [oceanStageOpen, setOceanStageOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('oceanStage') === '1';
  });
  const [dioramaShellTab, setDioramaShellTab] = useState<PreviewShellTab | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    if (params.get('actionViewer') === '1' || params.get('diorama') === '1') return 'action';
    if (params.get('seaAssets') === '1') return 'sea';
    if (params.get('airAssets') === '1') return 'air';
    if (params.get('groundAssets') === '1') return 'ground';
    if (params.get('spaceAssets') === '1') return 'space';
    if (params.get('worldAssets') === '1') return 'world';
    return null;
  });
  const [legacyViewerOpen, setLegacyViewerOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return Boolean(
      loadInitialManifestFromUrl() ||
        params.get('legacy') === '1' ||
        params.get('oceanStage') === '1' ||
        params.get('actionViewer') === '1' ||
        params.get('diorama') === '1' ||
        params.get('seaAssets') === '1' ||
        params.get('airAssets') === '1' ||
        params.get('groundAssets') === '1' ||
        params.get('spaceAssets') === '1' ||
        params.get('worldAssets') === '1'
    );
  });
  const legacyViewerRef = useRef(legacyViewerOpen);
  legacyViewerRef.current = legacyViewerOpen;

  // Default 2D FB Reels Story Queue state (auto-selects first queue entry)
  const [storyEntries] = useState<FbReelQueueEntry[]>(() => loadFbReelsQueue());
  const [activeStoryId, setActiveStoryId] = useState<string | null>(() => {
    const list = loadFbReelsQueue();
    return list[0]?.id ?? null;
  });
  const activeStoryEntry =
    storyEntries.find((e) => e.id === activeStoryId) ?? storyEntries[0] ?? null;
  const storyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const storySoundRef = useRef<SoundEngine | null>(null);
  const storyTimeRef = useRef(0);
  const storyLastSfxRef = useRef(-0.001);
  const storyVoUrlRef = useRef<string | null>(null);
  const storyVoAudioRef = useRef<HTMLAudioElement | null>(null);
  const [storyPlaying, setStoryPlaying] = useState(true);
  const [storyBurnCaptions, setStoryBurnCaptions] = useState(true);
  const [storyMuted, setStoryMuted] = useState(true);
  const [storyExporting, setStoryExporting] = useState(false);
  const [storyTimeSec, setStoryTimeSec] = useState(0);
  const [storyToast, setStoryToast] = useState<{ kind: 'info' | 'error'; message: string } | null>(null);

  const [productionSceneRequest, setProductionSceneRequest] = useState<{
    sceneId: SceneId;
    nonce: number;
  } | null>(null);
  const [captureNotice, setCaptureNotice] = useState<string | null>(null);

  const initialId = SCENARIO_ORDER[0];
  const [hud, setHud] = useState<SimHudSnapshot>(() => ({
    scenarioId: initialId,
    scenarioName: SCENARIOS[initialId].name,
    scenarioSubtitle: SCENARIOS[initialId].subtitle,
    cameraMode: 'PAN_CLASH',
    opticsMode: 'TAC_COLOR',
    stylePreset: 'BORDERLANDS_INK',
    forgeActive: false,
    forgePhase: 'DEPLOY',
    forgeMapId: undefined,
    scenarioElapsed: 0,
    scenarioDuration: SCENARIOS[initialId].durationSec,
    blueAlive: 10,
    redAlive: 10,
    intensity: 0,
    sequenceActive: false,
    sequencePhase: 'IDLE',
    heroCutsceneMode: 'COOLDOWN_12S',
    heroCutsceneActive: false,
    heroCutsceneKind: 'IDLE',
    heroCutsceneCooldown: 0,
  }));

  const showNotice = useCallback((msg: string) => {
    setCaptureNotice(msg);
    window.setTimeout(() => {
      setCaptureNotice((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const startClipCapture = useCallback(
    async (
      isAuto: boolean,
      isSequenceClip = false,
      customFrames?: number,
      shotTag?: string,
      isPackShot = false
    ): Promise<CapturedClip | null> => {
      const canvas = canvasRef.current;
      const engine = engineRef.current;
      const renderer = rendererRef.current;
      const sound = soundRef.current;
      if (!canvas || !engine || !renderer || isRecordingRef.current) return null;

      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      const capturingSequence = Boolean(isSequenceClip || engine.sequence.active);
      const targetFrames = customFrames ?? (capturingSequence ? 480 : 300);

      isRecordingRef.current = true;
      setRecordingMode(isPackShot ? 'pack' : isAuto ? 'auto' : 'manual');
      setRecordProgress(0);
      setRecordFrame(0);
      setRecordTotalFrames(targetFrames);

      const wasMuted = sound?.isMuted() ?? true;
      if (!wasMuted) {
        sound?.setMuted(true);
      }

      const { promise, cancel } = recordDeterministicClip({
        canvas,
        scenarioId: engine.scenario.id,
        scenarioName: capturingSequence
          ? `${engine.scenario.name} · Nuke Sequence`
          : engine.scenario.name,
        cameraMode: engine.cameraMode,
        opticsMode: engine.opticsMode,
        shotTag,
        autoCaptured: isAuto,
        totalFrames: targetFrames,
        fps: 60,
        shouldStop: capturingSequence ? () => !engine.sequence.active : undefined,
        stepAndRenderFrame: (fixedDt) => {
          engine.update(fixedDt);
          renderer.render(ctx, engine, glitchEnabledRef.current);
          return {
            camX: Number(engine.camera.x.toFixed(1)),
            camY: Number(engine.camera.y.toFixed(1)),
            zoom: Number(engine.camera.zoom.toFixed(3)),
            blueAlive: engine.units.filter((u) => u.alive && u.faction === 'blue').length,
            redAlive: engine.units.filter((u) => u.alive && u.faction === 'red').length,
            projectiles: engine.projectiles.length,
            explosions: engine.explosionCountThisFrame,
            sequencePhase: engine.sequence.phase,
            heroCutscene: engine.heroCutscene.kind,
            sfxCues: engine.consumeSfxCues(),
          };
        },
        onProgress: (p, frameIdx) => {
          setRecordProgress(p);
          setRecordFrame(frameIdx);
        },
      });

      activeCancelRef.current = cancel;

      try {
        const clip = await promise;
        setClips((prev) => [clip, ...prev]);
        setHud(engine.getHudSnapshot());
        if (!isAuto || isPackShot) {
          triggerClipDownload(clip);
          triggerTelemetryDownload(clip);
          showNotice(
            isPackShot
              ? `Saved ${shotTag ?? clip.cameraMode} (.${clip.extension} + JSON)`
              : `Saved ${clip.durationSec.toFixed(1)}s 60fps .${clip.extension} + JSON`
          );
        } else {
          showNotice(
            `Auto-captured ${clip.durationSec.toFixed(1)}s ${clip.scenarioName} (.${clip.extension})`
          );
        }
        return clip;
      } catch {
        return null;
      } finally {
        if (!wasMuted) {
          sound?.setMuted(false);
        }
        isRecordingRef.current = false;
        activeCancelRef.current = null;
        setRecordingMode('idle');
        setRecordProgress(0);
        setRecordFrame(0);
        setRecordTotalFrames(300);
      }
    },
    [showNotice]
  );

  const stopDirectorPack = useCallback(() => {
    directorStopRef.current = true;
    activeCancelRef.current?.();
    setDirectorPackActive(false);
    setDirectorShotIdx(0);
    showNotice('Auto-Record Pack stopped');
  }, [showNotice]);

  const startAutoDirectorPack = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || isRecordingRef.current || directorPackActive) return;

    directorStopRef.current = false;
    setDirectorPackActive(true);
    setSandboxOpen(false);
    setColorPickerOpen(false);
    const prevAutoCycle = engine.autoCycleEnabled;
    const prevOpticsMode = engine.opticsMode;
    engine.autoCycleEnabled = false;

    try {
      for (let i = 0; i < AUTO_DIRECTOR_CYCLE.length; i++) {
        if (directorStopRef.current) break;
        const shot = AUTO_DIRECTOR_CYCLE[i];
        setDirectorShotIdx(i + 1);

        engine.setCameraMode(shot.mode);
        engine.setOpticsMode(shot.opticsMode);
        if (shot.heroCutscene) {
          if (engine.scenario.id === 'hormuz' || engine.scenario.id === 'taiwan') {
            engine.triggerShipSinkingCutscene(undefined, true);
          } else {
            engine.triggerChopperMaydayCutscene(undefined, true);
          }
        }
        setHud(engine.getHudSnapshot());

        const clip = await startClipCapture(false, false, shot.frames, shot.tag, true);
        if (!clip || directorStopRef.current) break;

        // 300ms pause between shots for mobile RAM garbage collection
        await new Promise((resolve) => window.setTimeout(resolve, 300));
      }

      if (!directorStopRef.current) {
        showNotice(`Auto-Record Pack complete (${AUTO_DIRECTOR_CYCLE.length}/${AUTO_DIRECTOR_CYCLE.length} 60fps MP4 + JSON)`);
      }
    } finally {
      engine.autoCycleEnabled = prevAutoCycle;
      engine.setOpticsMode(prevOpticsMode);
      setHud(engine.getHudSnapshot());
      setDirectorPackActive(false);
      setDirectorShotIdx(0);
      directorStopRef.current = false;
    }
  }, [directorPackActive, showNotice, startClipCapture]);

  useEffect(() => {
    const sound = new SoundEngine();
    const renderer = new BattleRenderer();
    const wakeLock = new ScreenWakeLockManager();
    const engine = new BattleEngine(sound, (nextScenario) => {
      setHud((prev) => ({
        ...prev,
        scenarioId: nextScenario.id,
        scenarioName: nextScenario.name,
        scenarioSubtitle: nextScenario.subtitle,
        scenarioDuration: nextScenario.durationSec,
        scenarioElapsed: 0,
      }));
    });

    soundRef.current = sound;
    rendererRef.current = renderer;
    engineRef.current = engine;
    wakeLockRef.current = wakeLock;

    const initialThemes = loadSavedFactionThemes();
    engine.setFactionTheme('blue', initialThemes.blue);
    engine.setFactionTheme('red', initialThemes.red);

    const handleVisibility = () => {
      void wakeLock.handleVisibilityChange();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!isRecordingRef.current && legacyViewerRef.current) {
        if (!pausedRef.current) {
          engine.update(dt);
        }

        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            renderer.render(ctx, engine, glitchEnabledRef.current);
          }
        }

        if (
          autoCaptureRef.current &&
          !pausedRef.current &&
          !engine.sequence.active &&
          !engine.peakRecordedThisScenario &&
          engine.scenarioElapsed >= 2.6 &&
          engine.scenarioElapsed <= engine.scenario.durationSec - 4.8 &&
          (engine.intensityScore >= 16 || engine.scenarioElapsed >= 4.2)
        ) {
          engine.peakRecordedThisScenario = true;
          void startClipCapture(true);
        }

        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.12) {
          hudSyncAccum = 0;
          setHud(engine.getHudSnapshot());
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
      activeCancelRef.current?.();
      void wakeLock.disable();
    };
  }, [startClipCapture]);

  // 2D Story Reels preview loop (runs when landing view is active)
  useEffect(() => {
    if (legacyViewerOpen || !activeStoryEntry || storyExporting) return;

    const canvas = storyCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastNow = performance.now();
    let uiAccum = 0;

    const renderAtTime = (t: number) => {
      renderFbReelFrame(ctx, activeStoryEntry, t, undefined, {
        burnInCaptions: storyBurnCaptions,
      });
    };

    renderAtTime(storyTimeRef.current);

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      if (storyPlaying) {
        const prevT = storyTimeRef.current;
        const nextT = (prevT + dt) % Math.max(0.5, activeStoryEntry.durationSec);
        storyTimeRef.current = nextT;

        if (!storyMuted && storySoundRef.current) {
          const cues = getTriggeredReelSfxCues(activeStoryEntry, storyLastSfxRef.current, nextT);
          cues.forEach((cue) => fireReelSfxTag(storySoundRef.current!, cue.tag));
          storyLastSfxRef.current = nextT;
        }

        if (nextT < prevT && storyVoAudioRef.current) {
          storyVoAudioRef.current.currentTime = 0;
          if (!storyMuted) void storyVoAudioRef.current.play().catch(() => {});
        }
      }

      renderAtTime(storyTimeRef.current);

      uiAccum += dt;
      if (uiAccum >= 0.08 || !storyPlaying) {
        uiAccum = 0;
        setStoryTimeSec(storyTimeRef.current);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [legacyViewerOpen, activeStoryEntry, storyPlaying, storyBurnCaptions, storyMuted, storyExporting]);

  useEffect(() => {
    const vo = storyVoAudioRef.current;
    if (!vo) return;
    vo.muted = storyMuted;
    if (storyPlaying && !legacyViewerOpen && !storyExporting && !storyMuted) {
      vo.currentTime = storyTimeRef.current;
      void vo.play().catch(() => {});
    } else {
      vo.pause();
    }
  }, [storyPlaying, storyMuted, legacyViewerOpen, storyExporting]);

  useEffect(() => {
    return () => {
      if (storyVoUrlRef.current) {
        URL.revokeObjectURL(storyVoUrlRef.current);
        storyVoUrlRef.current = null;
      }
      if (storyVoAudioRef.current) {
        storyVoAudioRef.current.pause();
        storyVoAudioRef.current = null;
      }
    };
  }, []);

  const showStoryToast = useCallback((kind: 'info' | 'error', message: string) => {
    setStoryToast({ kind, message });
    window.setTimeout(() => {
      setStoryToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  const handleStoryVoChange = useCallback((data: ArrayBuffer | null) => {
    if (storyVoAudioRef.current) {
      storyVoAudioRef.current.pause();
      storyVoAudioRef.current = null;
    }
    if (storyVoUrlRef.current) {
      URL.revokeObjectURL(storyVoUrlRef.current);
      storyVoUrlRef.current = null;
    }
    if (!data) return;
    const blob = new Blob([data]);
    const url = URL.createObjectURL(blob);
    storyVoUrlRef.current = url;
    const audio = new Audio(url);
    storyVoAudioRef.current = audio;
  }, []);

  const toggleStoryMute = () => {
    const nextMuted = !storyMuted;
    if (!nextMuted && !storySoundRef.current) {
      storySoundRef.current = new SoundEngine({ startMuted: false });
    }
    if (storySoundRef.current) {
      storySoundRef.current.setMuted(nextMuted);
      if (!nextMuted) storySoundRef.current.unlock();
    }
    setStoryMuted(nextMuted);
  };

  const togglePause = () => {
    const next = !paused;
    pausedRef.current = next;
    setPaused(next);
  };

  const handleNextScenario = () => {
    engineRef.current?.nextScenario();
    if (engineRef.current) {
      setHud(engineRef.current.getHudSnapshot());
    }
  };

  const handleSelectScenario = (id: ScenarioId) => {
    engineRef.current?.selectScenario(id);
    if (engineRef.current) {
      setHud(engineRef.current.getHudSnapshot());
    }
  };

  const handleSelectCameraMode = (mode: CameraMode) => {
    engineRef.current?.setCameraMode(mode);
    if (engineRef.current) {
      setHud(engineRef.current.getHudSnapshot());
    }
    showNotice(`Camera: ${mode}`);
  };

  const handleSelectOpticsMode = (mode: OpticsMode) => {
    engineRef.current?.setOpticsMode(mode);
    if (engineRef.current) {
      setHud(engineRef.current.getHudSnapshot());
    }
    showNotice(`Optics: ${mode}`);
  };

  const handleSelectStylePreset = useCallback(
    (preset: StylePreset) => {
      setStylePreset(preset);
      engineRef.current?.setStylePreset(preset);
      if (engineRef.current) {
        setHud(engineRef.current.getHudSnapshot());
      }
      const meta = STYLE_PRESETS.find((p) => p.id === preset);
      showNotice(`Style: ${meta?.label ?? preset}`);
    },
    [showNotice]
  );

  const handleStageForgeVignette = () => {
    soundRef.current?.unlock();
    const engine = engineRef.current;
    if (!engine) return;
    engine.startForgeVignette(forgeMapId, forgeUnitA, forgeUnitB, {
      stylePreset,
    });
    setHud(engine.getHudSnapshot());
    const mapLabel = FORGE_MAPS.find((m) => m.id === forgeMapId)?.label ?? forgeMapId;
    showNotice(`Forge staged: ${mapLabel}`);
  };

  const handleExitForgeMode = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.stopForgeMode();
    setHud(engine.getHudSnapshot());
    showNotice('Returned to standard theater cycle');
  };

  const handleSendForgeToStudio = () => {
    const theaterForMap =
      forgeMapId === 'NAVAL_STRAIT' || forgeMapId === 'COASTAL_BEACHHEAD'
        ? 'taiwan'
        : forgeMapId === 'ARCTIC_OUTPOST'
          ? 'arctic'
          : forgeMapId === 'DESERT_CORRIDOR'
            ? 'hormuz'
            : forgeMapId === 'MOUNTAIN_RIDGE'
              ? 'ladakh'
              : 'global_custom';
    const forgedId = formatForgeSceneId(forgeMapId, forgeUnitA, forgeUnitB);
    const mapLabel = FORGE_MAPS.find((m) => m.id === forgeMapId)?.label ?? forgeMapId;
    const manifest = {
      title: `${mapLabel.toUpperCase()} FLASHPOINT`,
      factionA: factionThemes.blue.id.toUpperCase(),
      factionB: factionThemes.red.id.toUpperCase(),
      theater: theaterForMap,
      stylePreset,
      silent: false,
      beats: [
        {
          sceneId: forgedId,
          durationSec: 4.5,
          cameraMode: hud.cameraMode,
          grade:
            hud.opticsMode === 'NVG_GREEN'
              ? 'NVG_GREEN'
              : hud.opticsMode === 'FLIR_WHOT'
                ? 'FLIR_WHOT'
                : 'STANDARD',
        },
      ],
    };
    setInitialManifestText(JSON.stringify(manifest, null, 2));
    setForgeOpen(false);
    setProductionOpen(true);
  };

  const handleSelectHeroMode = (mode: HeroCutsceneMode) => {
    engineRef.current?.setHeroCutsceneMode(mode);
    if (engineRef.current) {
      setHud(engineRef.current.getHudSnapshot());
    }
    showNotice(`HERO_CUTSCENES: ${mode}`);
  };

  const handleTriggerMaydayCutscene = () => {
    soundRef.current?.unlock();
    const engine = engineRef.current;
    if (!engine) return;
    engine.triggerChopperMaydayCutscene(undefined, true);
    setHud(engine.getHudSnapshot());
    showNotice('CHOPPER_MAYDAY (5.0s)');
  };

  const handleTriggerShipCutscene = () => {
    soundRef.current?.unlock();
    const engine = engineRef.current;
    if (!engine) return;
    engine.triggerShipSinkingCutscene(undefined, true);
    setHud(engine.getHudSnapshot());
    showNotice('SHIP_SINKING (5.0s)');
  };

  const handleTriggerOrbitCutscene = () => {
    soundRef.current?.unlock();
    const engine = engineRef.current;
    if (!engine) return;
    engine.triggerSatelliteOrbitCutscene();
    setHud(engine.getHudSnapshot());
    showNotice('SATELLITE_ORBIT_LOCK (5.0s)');
  };

  const handleTriggerTankCrewCutscene = () => {
    soundRef.current?.unlock();
    const engine = engineRef.current;
    if (!engine) return;
    engine.triggerTankCrewCutscene();
    setHud(engine.getHudSnapshot());
    showNotice('TANK_INTERIOR_CREW (5.0s)');
  };

  const handleTriggerMedicCutscene = () => {
    soundRef.current?.unlock();
    const engine = engineRef.current;
    if (!engine) return;
    engine.triggerMedicEvacCutscene();
    setHud(engine.getHudSnapshot());
    showNotice('MEDIC_CPR_EVAC (5.0s)');
  };

  const handleTriggerSoldierCutscene = () => {
    soundRef.current?.unlock();
    const engine = engineRef.current;
    if (!engine) return;
    engine.triggerSoldierAdvanceCutscene();
    setHud(engine.getHudSnapshot());
    showNotice('SOLDIER_ADVANCE_RELOAD (5.0s)');
  };

  const handleTriggerWarhead = () => {
    soundRef.current?.unlock();
    const engine = engineRef.current;
    if (!engine) return;
    engine.triggerSustainedSequence();
    setHud(engine.getHudSnapshot());
    if (autoCaptureRef.current && !isRecordingRef.current) {
      showNotice('8.0s Nuke Cutaway + Auto-Capture active');
      void startClipCapture(true, true);
    } else {
      showNotice('8.0s 4-Act Nuke Cutaway initiated');
    }
  };

  const toggleGlitch = () => {
    const next = !glitchEnabled;
    glitchEnabledRef.current = next;
    setGlitchEnabled(next);
  };

  const toggleSound = () => {
    const sound = soundRef.current;
    if (!sound) return;
    const nextMuted = !muted;
    sound.setMuted(nextMuted);
    if (!nextMuted) {
      sound.unlock();
    }
    setMuted(nextMuted);
  };

  const toggleAutoCapture = async () => {
    const next = !autoCapture;
    autoCaptureRef.current = next;
    setAutoCapture(next);

    if (next) {
      const ok = await wakeLockRef.current?.enable();
      setWakeLockActive(Boolean(ok));
      showNotice(ok ? 'Auto-Clip & WakeLock ON' : 'Auto-Clip ON');
    } else {
      await wakeLockRef.current?.disable();
      setWakeLockActive(false);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    soundRef.current?.unlock();
    const canvas = canvasRef.current;
    const engine = engineRef.current;

    if (
      engine &&
      engine.cameraMode === 'TACTICAL_MAP' &&
      !engine.mapZoomTransition.active &&
      recordingMode === 'idle' &&
      canvas
    ) {
      const rect = canvas.getBoundingClientRect();
      const canvasAspect = CANVAS_W / CANVAS_H;
      const rectAspect = rect.width / rect.height;
      let renderW = rect.width;
      let renderH = rect.height;
      let offsetX = 0;
      let offsetY = 0;
      if (rectAspect > canvasAspect) {
        renderW = rect.height * canvasAspect;
        offsetX = (rect.width - renderW) * 0.5;
      } else {
        renderH = rect.width / canvasAspect;
        offsetY = (rect.height - renderH) * 0.5;
      }
      const canvasX = ((e.clientX - rect.left - offsetX) / renderW) * CANVAS_W;
      const canvasY = ((e.clientY - rect.top - offsetY) / renderH) * CANVAS_H;
      const pin = engine.findMapPinAtCanvasPoint(canvasX, canvasY);
      if (pin) {
        engine.triggerMapPinZoom(pin);
        setHud(engine.getHudSnapshot());
        showNotice(`Zooming to ${pin.label}`);
        return;
      }
    }

    if (
      hudVisible &&
      sandboxOpen &&
      activeDropTool &&
      recordingMode === 'idle' &&
      canvas &&
      engine
    ) {
      const rect = canvas.getBoundingClientRect();
      // Compute object-contain rendered width inside rect
      const canvasAspect = CANVAS_W / CANVAS_H;
      const rectAspect = rect.width / rect.height;
      let renderW = rect.width;
      let offsetX = 0;
      if (rectAspect > canvasAspect) {
        renderW = rect.height * canvasAspect;
        offsetX = (rect.width - renderW) * 0.5;
      }
      const normX = Math.max(0, Math.min(1, (e.clientX - rect.left - offsetX) / renderW));
      const screenX = normX * CANVAS_W;
      const worldX = engine.screenToWorldX(screenX);
      engine.dropUnitAtWorldX(activeDropTool, worldX, dropFaction);
      setHud(engine.getHudSnapshot());
      if (activeDropTool === 'tactical_nuke' && autoCaptureRef.current && !isRecordingRef.current) {
        void startClipCapture(true, true);
      }
      return;
    }

    setHudVisible((v) => !v);
  };

  const handleQuickLoadPreset = (preset: { id: TacticalPresetId; label: string }) => {
    soundRef.current?.unlock();
    const engine = engineRef.current;
    if (!engine) return;
    engine.spawnTacticalPreset(preset.id, dropFaction);
    setHud(engine.getHudSnapshot());
    showNotice(`Deployed ${preset.label} (${factionThemes[dropFaction].name})`);
  };

  const handleDeleteClip = (id: string) => {
    setClips((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((c) => c.id !== id);
    });
  };

  const handleClearAllClips = () => {
    setClips((prev) => {
      prev.forEach((c) => URL.revokeObjectURL(c.url));
      return [];
    });
  };

  const handleChangeFactionTheme = (faction: Faction, theme: FactionTheme) => {
    setFactionThemes((prev) => {
      const next = { ...prev, [faction]: theme };
      try {
        window.localStorage.setItem(FACTION_THEME_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage failure
      }
      return next;
    });
    engineRef.current?.setFactionTheme(faction, theme);
  };

  const handleResetFactionThemes = () => {
    setFactionThemes(DEFAULT_FACTION_THEMES);
    try {
      window.localStorage.removeItem(FACTION_THEME_STORAGE_KEY);
    } catch {
      // ignore
    }
    engineRef.current?.setFactionTheme('blue', DEFAULT_FACTION_THEMES.blue);
    engineRef.current?.setFactionTheme('red', DEFAULT_FACTION_THEMES.red);
    showNotice('Reset colors to Cyan/Gold & Crimson');
  };

  const handleProductionFactionThemesChange = useCallback(
    (nextThemes: Record<Faction, FactionTheme>) => {
      setFactionThemes(nextThemes);
      try {
        window.localStorage.setItem(FACTION_THEME_STORAGE_KEY, JSON.stringify(nextThemes));
      } catch {
        // ignore storage failure
      }
      engineRef.current?.setFactionTheme('blue', nextThemes.blue);
      engineRef.current?.setFactionTheme('red', nextThemes.red);
    },
    []
  );

  const handleAddClipToVault = useCallback((clip: CapturedClip) => {
    setClips((prev) => [clip, ...prev]);
  }, []);

  const handleDownloadAllClips = useCallback(() => {
    if (clips.length === 0) return;
    void downloadClipsZip(clips);
  }, [clips]);

  const scenarioProgressPct = Math.min(100, (hud.scenarioElapsed / hud.scenarioDuration) * 100);
  const recordPct = Math.round(recordProgress * 100);
  const showPalette = hudVisible && sandboxOpen && recordingMode === 'idle';
  const showForge = hudVisible && forgeOpen && recordingMode === 'idle';
  const showColorPicker = hudVisible && colorPickerOpen && recordingMode === 'idle';
  const isZoomedCloseUp =
    !showPalette &&
    !showForge &&
    !showColorPicker &&
    (hud.cameraMode === 'TANK_TURRET_GIMBAL' ||
      hud.cameraMode === 'JET_CLOSEUP' ||
      hud.cameraMode === 'TRENCH_POV' ||
      hud.cameraMode === 'SHELL_FOLLOW_CAM' ||
      hud.cameraMode === 'SOLDIER_RUN_RELOAD' ||
      hud.heroCutsceneActive ||
      hud.sequenceActive);
  const peripheralHudFadeClass = isZoomedCloseUp
    ? 'opacity-20 hover:opacity-100 focus-within:opacity-100 transition-opacity duration-300'
    : 'opacity-100 transition-opacity duration-300';

  if (!legacyViewerOpen) {
    const duration = Math.max(0.5, activeStoryEntry?.durationSec ?? 15);
    return (
      <div className="min-h-[100dvh] bg-[#060911] text-slate-100">
        <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#070b14]/95 px-4 py-3 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Film className="h-4 w-4 shrink-0 text-amber-400" />
                <h1 className="truncate text-sm font-bold tracking-wide text-white sm:text-base">
                  2D Story Reels Studio
                </h1>
              </div>
              <p className="truncate font-mono text-[11px] text-slate-400">
                1080×1920 · 6-Layer Puppet Engine · {activeStoryEntry?.title ?? 'Ready'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setLegacyViewerOpen(true)}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:bg-slate-800 hover:text-white cursor-pointer"
              title="Open Legacy Battle / Diorama Viewer"
            >
              <Layers className="h-3.5 w-3.5 text-slate-400" />
              Legacy Viewer
            </button>
          </div>
        </header>

        {storyToast && (
          <div className="mx-auto max-w-6xl px-4 pt-3">
            <div
              className={`rounded-lg border px-3.5 py-2 text-xs font-medium ${
                storyToast.kind === 'error'
                  ? 'border-rose-500/50 bg-rose-950/70 text-rose-100'
                  : 'border-cyan-500/40 bg-cyan-950/60 text-cyan-100'
              }`}
            >
              {storyToast.message}
            </div>
          </div>
        )}

        <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 p-4 lg:grid-cols-[380px_1fr] lg:items-start">
          {/* 9:16 Live Preview Column */}
          <section className="space-y-3 rounded-xl border border-slate-800 bg-[#0b1120] p-3.5 lg:sticky lg:top-20">
            <div className="mx-auto aspect-[9/16] w-full max-w-[340px] overflow-hidden rounded-xl border border-slate-800 bg-black shadow-2xl">
              <canvas
                ref={storyCanvasRef}
                width={FB_REELS_WIDTH}
                height={FB_REELS_HEIGHT}
                className="block h-full w-full object-contain"
              />
            </div>

            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={duration}
                step={0.05}
                disabled={storyExporting}
                value={Math.min(duration, storyTimeSec)}
                onChange={(e) => {
                  const nextT = Number(e.target.value);
                  storyTimeRef.current = nextT;
                  storyLastSfxRef.current = Math.max(-0.001, nextT - 0.01);
                  setStoryTimeSec(nextT);
                  if (storyVoAudioRef.current) {
                    storyVoAudioRef.current.currentTime = nextT;
                  }
                  const ctx = storyCanvasRef.current?.getContext('2d');
                  if (ctx && activeStoryEntry) {
                    renderFbReelFrame(ctx, activeStoryEntry, nextT, undefined, {
                      burnInCaptions: storyBurnCaptions,
                    });
                  }
                }}
                aria-label="Preview timeline scrubber"
                className="w-full accent-amber-400"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={storyExporting}
                    onClick={() => setStoryPlaying((p) => !p)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    {storyPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {storyPlaying ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    onClick={toggleStoryMute}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium cursor-pointer ${
                      storyMuted
                        ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                        : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                    }`}
                  >
                    {storyMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                    {storyMuted ? 'Muted' : 'SFX On'}
                  </button>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-400">
                  {storyTimeSec.toFixed(1)}s / {duration.toFixed(1)}s
                </span>
              </div>
            </div>
          </section>

          {/* Primary 2D Reels Queue & Export Panel */}
          <FbReelsQueuePanel
            entries={storyEntries}
            activeId={activeStoryEntry?.id ?? null}
            themes={{ blue: factionThemes.blue, red: factionThemes.red }}
            playing={storyPlaying}
            burnInCaptions={storyBurnCaptions}
            previewCanvasRef={storyCanvasRef}
            onTogglePlay={() => setStoryPlaying((p) => !p)}
            onBurnInCaptionsChange={setStoryBurnCaptions}
            onSelectEntry={(entry, autoPlay) => {
              setActiveStoryId(entry.id);
              storyTimeRef.current = 0;
              storyLastSfxRef.current = -0.001;
              setStoryTimeSec(0);
              if (autoPlay) setStoryPlaying(true);
            }}
            onSeek={(tSec) => {
              const clamped = Math.max(0, Math.min(duration, tSec));
              storyTimeRef.current = clamped;
              storyLastSfxRef.current = Math.max(-0.001, clamped - 0.01);
              setStoryTimeSec(clamped);
              if (storyVoAudioRef.current) {
                storyVoAudioRef.current.currentTime = clamped;
              }
              const ctx = storyCanvasRef.current?.getContext('2d');
              if (ctx && activeStoryEntry) {
                renderFbReelFrame(ctx, activeStoryEntry, clamped, undefined, {
                  burnInCaptions: storyBurnCaptions,
                });
              }
            }}
            onVoiceoverChange={(data) => handleStoryVoChange(data)}
            onToast={showStoryToast}
            onExportingChange={setStoryExporting}
          />
        </main>
      </div>
    );
  }

  return (
    <main className="relative w-full h-[100dvh] bg-[#06080e] flex items-center justify-center overflow-hidden">
      {/* 9:16 1080x1920 Battle Canvas Frame */}
      <div className="relative h-full max-h-[100dvh] aspect-[9/16] max-w-full flex items-center justify-center bg-black shadow-2xl">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onClick={handleCanvasClick}
          className={`w-full h-full object-contain block ${
            showPalette && activeDropTool ? 'cursor-crosshair' : 'cursor-pointer'
          }`}
        />

        {/* Top Theater Header + 5 Biomes + 4 Camera Rig Modes (hidden in HUD-Free Mode) */}
        {hudVisible && (
          <header
            className={`pointer-events-none absolute top-0 inset-x-0 px-3 sm:px-4 pt-3 pb-5 bg-gradient-to-b from-black/80 via-black/45 to-transparent flex flex-col gap-2 ${peripheralHudFadeClass}`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setLegacyViewerOpen(false)}
                    className="pointer-events-auto shrink-0 rounded-md border border-amber-400/50 bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-400/25 cursor-pointer"
                  >
                    ← 2D Reels Studio
                  </button>
                  <h1 className="font-display text-lg sm:text-xl font-bold tracking-wide text-white truncate drop-shadow">
                    {hud.scenarioName}
                  </h1>
                  {hud.forgeActive && (
                    <span className="shrink-0 rounded border border-amber-400/60 bg-amber-500/20 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-amber-200">
                      FORGE · {hud.forgePhase}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-300/90 truncate">{hud.scenarioSubtitle}</p>
              </div>

              <button
                type="button"
                onClick={() => setColorPickerOpen((v) => !v)}
                className="pointer-events-auto flex items-center gap-1.5 rounded-lg bg-black/55 hover:bg-black/75 border border-white/10 px-2 py-1 font-mono-tabular text-xs text-slate-200 shrink-0 transition-colors cursor-pointer"
                title="Change factions & flags"
              >
                <MiniFlagSvg
                  flag={getFlagDescriptorForTheme(factionThemes.blue)}
                  fallbackPrimary={factionThemes.blue.primary}
                  fallbackAccent={factionThemes.blue.highlight}
                  className="h-3.5 w-5 shrink-0 rounded-[2px] ring-1 ring-white/25"
                />
                <span className="max-w-[54px] truncate text-[10px] font-semibold uppercase tracking-wide text-slate-200">
                  {factionThemes.blue.name}
                </span>
                <span className="font-bold" style={{ color: factionThemes.blue.highlight }}>
                  {hud.blueAlive}
                </span>
                <span className="text-slate-500 text-[10px]">vs</span>
                <span className="font-bold" style={{ color: factionThemes.red.highlight }}>
                  {hud.redAlive}
                </span>
                <span className="max-w-[54px] truncate text-[10px] font-semibold uppercase tracking-wide text-slate-200">
                  {factionThemes.red.name}
                </span>
                <MiniFlagSvg
                  flag={getFlagDescriptorForTheme(factionThemes.red)}
                  fallbackPrimary={factionThemes.red.primary}
                  fallbackAccent={factionThemes.red.highlight}
                  className="h-3.5 w-5 shrink-0 rounded-[2px] ring-1 ring-white/25"
                />
              </button>
            </div>

            {/* Scenario Timeline & 5 Swappable Biomes */}
            <div className="pointer-events-auto flex flex-col gap-1.5">
              <div className="w-full h-1 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-150 ease-linear"
                  style={{ width: `${scenarioProgressPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-1 shrink-0">
                  {SCENARIO_ORDER.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSelectScenario(id)}
                      className={`h-7 px-2 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        hud.scenarioId === id
                          ? 'bg-amber-400 text-slate-950 font-semibold'
                          : 'bg-black/55 text-slate-300 hover:bg-black/80 border border-slate-700/60'
                      }`}
                    >
                      {BIOME_SHORT_LABELS[id]}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 Dynamic Camera Rig Modes */}
              <div className="flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-1 shrink-0">
                  <Camera className="w-3.5 h-3.5 text-slate-400 mr-0.5 shrink-0" />
                  {CAMERA_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => handleSelectCameraMode(mode.id)}
                      className={`h-7 px-2 rounded-md text-[10px] font-mono-tabular font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        hud.cameraMode === mode.id
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-black/55 text-slate-300 hover:bg-black/80 border border-slate-700/60'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* OPTICS_MODE & HERO_CUTSCENES Mode Selectors */}
              <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-1 shrink-0">
                  <Eye className="w-3.5 h-3.5 text-emerald-400 mr-0.5 shrink-0" />
                  <span className="text-[10px] font-mono-tabular text-slate-400 mr-0.5 whitespace-nowrap shrink-0">
                    OPTICS:
                  </span>
                  {OPTICS_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => handleSelectOpticsMode(mode.id)}
                      className={`h-6 px-2 rounded-md text-[10px] font-mono-tabular font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        hud.opticsMode === mode.id
                          ? mode.id === 'NVG_GREEN'
                            ? 'bg-[#39ff14] text-slate-950'
                            : mode.id === 'FLIR_WHOT'
                              ? 'bg-slate-100 text-slate-950'
                              : 'bg-emerald-400 text-slate-950'
                          : 'bg-black/55 text-slate-300 hover:bg-black/80 border border-slate-700/60'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Clapperboard className="w-3.5 h-3.5 text-amber-400 mr-0.5 shrink-0" />
                  <span className="text-[10px] font-mono-tabular text-slate-400 mr-0.5 whitespace-nowrap shrink-0">
                    HERO:
                  </span>
                  {HERO_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => handleSelectHeroMode(mode.id)}
                      className={`h-6 px-2 rounded-md text-[10px] font-mono-tabular font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        hud.heroCutsceneMode === mode.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-black/55 text-slate-300 hover:bg-black/80 border border-slate-700/60'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                  {hud.heroCutsceneMode === 'COOLDOWN_12S' && hud.heroCutsceneCooldown > 0.1 && (
                    <span className="text-[10px] font-mono-tabular text-amber-300/90 ml-1 whitespace-nowrap shrink-0">
                      CD {hud.heroCutsceneCooldown.toFixed(0)}s
                    </span>
                  )}
                </div>
              </div>

              {/* 4-Theme Style Pack Switcher Row */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                <Sparkles className="w-3.5 h-3.5 text-sky-400 mr-0.5 shrink-0" />
                <span className="text-[10px] font-mono-tabular text-slate-400 mr-0.5 whitespace-nowrap shrink-0">
                  STYLE:
                </span>
                {STYLE_PRESETS.map((preset) => {
                  const active = (hud.stylePreset ?? stylePreset) === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectStylePreset(preset.id)}
                      title={preset.description}
                      className={`h-6 px-2 rounded-md text-[10px] font-mono-tabular font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-black/55 text-slate-300 hover:bg-black/80 border border-slate-700/60'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full border border-black/40 shrink-0"
                        style={{ backgroundColor: preset.swatches[1] }}
                      />
                      <span>{preset.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Unmissable Mobile-First 3D Diorama Quick-Launch Strip */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-0.5">
                <button
                  type="button"
                  onClick={() => setDioramaShellTab('action')}
                  className="h-7 px-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                  title="Open 2D-in-3D Action Choreography Studio"
                >
                  <Clapperboard className="w-3.5 h-3.5" />
                  <span>Action</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDioramaShellTab('sea')}
                  className="h-7 px-2.5 rounded-full bg-black/60 hover:bg-black/85 border border-slate-700/70 text-teal-200 text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Anchor className="w-3 h-3" />
                  <span>Sea</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDioramaShellTab('air')}
                  className="h-7 px-2.5 rounded-full bg-black/60 hover:bg-black/85 border border-slate-700/70 text-sky-200 text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plane className="w-3 h-3" />
                  <span>Air</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDioramaShellTab('ground')}
                  className="h-7 px-2.5 rounded-full bg-black/60 hover:bg-black/85 border border-slate-700/70 text-emerald-200 text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Shield className="w-3 h-3" />
                  <span>Ground</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDioramaShellTab('space')}
                  className="h-7 px-2.5 rounded-full bg-black/60 hover:bg-black/85 border border-slate-700/70 text-cyan-200 text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Orbit className="w-3 h-3" />
                  <span>Space</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDioramaShellTab('world')}
                  className="h-7 px-2.5 rounded-full bg-black/60 hover:bg-black/85 border border-slate-700/70 text-amber-200 text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Globe className="w-3 h-3" />
                  <span>World</span>
                </button>
              </div>
            </div>
          </header>
        )}

        {/* Toast Notification */}
        {hudVisible && captureNotice && (
          <div
            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-lg bg-[#0d121c]/95 border border-slate-700 text-xs font-medium text-slate-100 shadow-lg whitespace-nowrap ${
              showPalette || showColorPicker ? 'bottom-56' : 'bottom-36'
            }`}
          >
            {captureNotice}
          </div>
        )}

        {/* Bottom Sandbox Drop Palette + Main Floating Control Bar (auto-hidden during recording or HUD-Free Mode) */}
        {hudVisible && (
          <div
            className={`absolute bottom-3 inset-x-2 sm:inset-x-3 flex flex-col items-center gap-2 pointer-events-none ${peripheralHudFadeClass}`}
          >
            {/* Collapsible Faction Color Customization Picker */}
            {showColorPicker && (
              <FactionColorPicker
                themes={factionThemes}
                onChangeTheme={handleChangeFactionTheme}
                onReset={handleResetFactionThemes}
                onClose={() => setColorPickerOpen(false)}
              />
            )}

            {/* Collapsible FORGE Mode Vignette Staging Drawer */}
            {showForge && (
              <section
                aria-label="Forge Vignette Stager"
                className="pointer-events-auto w-full max-w-[98%] p-2.5 rounded-2xl bg-[#0b1019]/94 backdrop-blur-md border border-amber-500/45 shadow-2xl flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <Layers className="w-3.5 h-3.5" />
                    <span>FORGE Vignette Stage (3600px Arena)</span>
                    {hud.forgeActive && (
                      <span className="rounded bg-amber-500/20 border border-amber-400/50 px-1.5 py-0.5 font-mono-tabular text-[10px] text-amber-200">
                        {hud.forgePhase}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {hud.forgeActive && (
                      <button
                        type="button"
                        onClick={handleExitForgeMode}
                        className="h-6 px-2 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-medium text-slate-300 cursor-pointer"
                      >
                        Exit Forge
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setForgeOpen(false)}
                      className="h-6 px-2 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-medium text-slate-300 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>

                {/* 6 Forge Maps */}
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                  {FORGE_MAPS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setForgeMapId(m.id)}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        forgeMapId === m.id
                          ? 'bg-amber-400 text-slate-950 font-semibold'
                          : 'bg-slate-800/85 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Side A & Side B Unit Presets */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <label className="flex items-center gap-2 rounded-lg border border-sky-400/30 bg-black/45 px-2 py-1">
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: factionThemes.blue.primary }}
                    />
                    <span className="text-[10px] font-semibold text-sky-300 shrink-0 max-w-[70px] truncate">
                      {factionThemes.blue.name}
                    </span>
                    <select
                      value={forgeUnitA}
                      onChange={(e) => setForgeUnitA(e.target.value as ForgeUnitPreset)}
                      className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none"
                    >
                      {FORGE_UNITS.map((u) => (
                        <option key={u.id} value={u.id} className="bg-slate-900 text-white">
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex items-center gap-2 rounded-lg border border-rose-400/30 bg-black/45 px-2 py-1">
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: factionThemes.red.primary }}
                    />
                    <span className="text-[10px] font-semibold text-rose-300 shrink-0 max-w-[70px] truncate">
                      {factionThemes.red.name}
                    </span>
                    <select
                      value={forgeUnitB}
                      onChange={(e) => setForgeUnitB(e.target.value as ForgeUnitPreset)}
                      className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none"
                    >
                      {FORGE_UNITS.map((u) => (
                        <option key={u.id} value={u.id} className="bg-slate-900 text-white">
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="hidden sm:inline font-mono-tabular text-[10px] text-slate-400 truncate">
                    {formatForgeSceneId(forgeMapId, forgeUnitA, forgeUnitB)}
                  </span>
                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={handleSendForgeToStudio}
                      className="h-8 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      Send to Studio
                    </button>
                    <button
                      type="button"
                      onClick={handleStageForgeVignette}
                      className="h-8 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
                    >
                      Stage &amp; Run Vignette
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Collapsible Tap-to-Drop Sandbox Palette (auto-hidden when RECORDING is active) */}
            {showPalette && (
              <section
                aria-label="Tap-to-Drop Sandbox Palette"
                className="pointer-events-auto w-full max-w-[98%] p-2 rounded-2xl bg-[#0b1019]/92 backdrop-blur-md border border-slate-700/80 shadow-2xl flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300 whitespace-nowrap">
                    <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                    <span>Tap canvas to drop unit</span>
                  </div>

                  {/* Faction Toggle */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDropFaction('blue')}
                      className={`h-6 px-2 rounded text-[11px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                        dropFaction === 'blue'
                          ? 'bg-slate-100 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 rounded-xs shrink-0">
                        <rect width="12" height="12" fill={factionThemes.blue.primary} />
                      </svg>
                      <span>{factionThemes.blue.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDropFaction('red')}
                      className={`h-6 px-2 rounded text-[11px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                        dropFaction === 'red'
                          ? 'bg-slate-100 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 rounded-xs shrink-0">
                        <rect width="12" height="12" fill={factionThemes.red.primary} />
                      </svg>
                      <span>{factionThemes.red.name}</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                  {DROP_TOOLS.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => setActiveDropTool(tool.id)}
                      className={`h-8 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeDropTool === tool.id
                          ? 'bg-amber-400 text-slate-950 font-semibold'
                          : 'bg-slate-800/85 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      {tool.label}
                    </button>
                  ))}
                </div>

                {/* Quick-Load Tactical Presets */}
                <div className="flex items-center gap-1.5 border-t border-slate-800/90 pt-1.5 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-1 text-[10px] font-mono-tabular font-semibold text-slate-400 uppercase tracking-wider shrink-0 pr-0.5">
                    <Zap className="w-3 h-3 text-amber-400" />
                    <span>Quick-Load</span>
                  </div>
                  {TACTICAL_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleQuickLoadPreset(preset)}
                      title={`Instant spawn ${preset.label} for ${factionThemes[dropFaction].name}`}
                      className="h-7 px-2.5 rounded-lg text-[11px] font-semibold bg-slate-900/90 hover:bg-slate-800 text-slate-100 border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      style={{ borderColor: `${factionThemes[dropFaction].highlight}66` }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* 7 Sustained Cutaway Triggers Row */}
            {recordingMode === 'idle' && (
              <div
                aria-label="Sustained cutaways"
                className="pointer-events-auto flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#0b1019]/90 backdrop-blur-md border border-slate-700/70 shadow-xl max-w-full overflow-x-auto no-scrollbar"
              >
                <button
                  type="button"
                  onClick={handleTriggerMaydayCutscene}
                  disabled={hud.sequenceActive || hud.heroCutsceneActive}
                  title="Trigger 5.0s Chopper Mayday Cockpit Cutaway"
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    hud.heroCutsceneActive && hud.heroCutsceneKind === 'CHOPPER_MAYDAY'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800/85 hover:bg-slate-700 disabled:opacity-50 text-amber-300 border border-amber-500/35'
                  }`}
                >
                  <Plane className="w-3.5 h-3.5" />
                  <span>Mayday</span>
                </button>

                <button
                  type="button"
                  onClick={handleTriggerShipCutscene}
                  disabled={hud.sequenceActive || hud.heroCutsceneActive}
                  title="Trigger 5.0s Warship Hull Breach & Sinking Cutaway"
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    hud.heroCutsceneActive && hud.heroCutsceneKind === 'SHIP_SINKING'
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-slate-800/85 hover:bg-slate-700 disabled:opacity-50 text-sky-300 border border-sky-500/35'
                  }`}
                >
                  <Anchor className="w-3.5 h-3.5" />
                  <span>Ship Hit</span>
                </button>

                <button
                  type="button"
                  onClick={handleTriggerOrbitCutscene}
                  disabled={hud.sequenceActive || hud.heroCutsceneActive}
                  title="Trigger 5.0s Orbital Satellite Target Lock Cutaway"
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    hud.heroCutsceneActive && hud.heroCutsceneKind === 'SATELLITE_ORBIT_LOCK'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-slate-800/85 hover:bg-slate-700 disabled:opacity-50 text-emerald-300 border border-emerald-500/35'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Orbit Lock</span>
                </button>

                <button
                  type="button"
                  onClick={handleTriggerTankCrewCutscene}
                  disabled={hud.sequenceActive || hud.heroCutsceneActive}
                  title="Trigger 5.0s Tank Interior Crew & Breech Loader Cutaway"
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    hud.heroCutsceneActive && hud.heroCutsceneKind === 'TANK_INTERIOR_CREW'
                      ? 'bg-orange-400 text-slate-950'
                      : 'bg-slate-800/85 hover:bg-slate-700 disabled:opacity-50 text-orange-300 border border-orange-500/35'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Tank Crew</span>
                </button>

                <button
                  type="button"
                  onClick={handleTriggerMedicCutscene}
                  disabled={hud.sequenceActive || hud.heroCutsceneActive}
                  title="Trigger 5.0s Flare-Lit Medic CPR & Evac Cutaway"
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    hud.heroCutsceneActive && hud.heroCutsceneKind === 'MEDIC_CPR_EVAC'
                      ? 'bg-rose-400 text-slate-950'
                      : 'bg-slate-800/85 hover:bg-slate-700 disabled:opacity-50 text-rose-300 border border-rose-500/35'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Medic CPR</span>
                </button>

                <button
                  type="button"
                  onClick={handleTriggerSoldierCutscene}
                  disabled={hud.sequenceActive || hud.heroCutsceneActive}
                  title="Trigger 5.0s Soldier Advance & Tactical Reload Cutaway"
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    hud.heroCutsceneActive && hud.heroCutsceneKind === 'SOLDIER_ADVANCE_RELOAD'
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-slate-800/85 hover:bg-slate-700 disabled:opacity-50 text-cyan-300 border border-cyan-500/35'
                  }`}
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>Reload Solo</span>
                </button>

                <button
                  type="button"
                  onClick={handleTriggerWarhead}
                  disabled={hud.sequenceActive}
                  title="Trigger 8.0s 4-Act Cinematic Nuke Cutaway"
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    hud.sequenceActive
                      ? 'bg-rose-700 text-white'
                      : 'bg-rose-600 hover:bg-rose-500 text-white'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>
                    {hud.sequenceActive
                      ? hud.sequencePhase.replace(/_.*$/, '')
                      : 'Nuke Seq'}
                  </span>
                </button>
              </div>
            )}

            {/* Main Control Bar */}
            <nav
              aria-label="Simulation controls"
              className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-2xl bg-[#0b1019]/92 backdrop-blur-md border border-slate-700/70 shadow-2xl max-w-full"
            >
              {recordingMode === 'idle' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setForgeOpen((v) => !v);
                      setSandboxOpen(false);
                      setColorPickerOpen(false);
                    }}
                    title="Forge Controlled 2.5D Combat Vignette"
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      forgeOpen || hud.forgeActive
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800/85 hover:bg-slate-700 text-amber-200 border border-amber-500/35'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Forge</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSandboxOpen((v) => !v);
                      setForgeOpen(false);
                      setColorPickerOpen(false);
                    }}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      sandboxOpen
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800/85 hover:bg-slate-700 text-slate-100'
                    }`}
                  >
                    {sandboxOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronUp className="w-3.5 h-3.5" />
                    )}
                    <span>Drop Units</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setColorPickerOpen((v) => !v);
                      setSandboxOpen(false);
                      setForgeOpen(false);
                    }}
                    title="Customize Faction Highlight Colors"
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      colorPickerOpen
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800/85 hover:bg-slate-700 text-slate-100'
                    }`}
                  >
                    <svg viewBox="0 0 20 14" className="w-4 h-3 rounded-xs shrink-0 border border-black/40">
                      <rect x="0" y="0" width="10" height="14" fill={factionThemes.blue.primary} />
                      <rect x="10" y="0" width="10" height="14" fill={factionThemes.red.primary} />
                    </svg>
                    <span>Colors</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={toggleGlitch}
                title="Toggle Cracked Glass & Signal Lost Glitch Overlay"
                className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  glitchEnabled
                    ? 'bg-slate-800/85 hover:bg-slate-700 text-amber-300 border border-amber-500/40'
                    : 'bg-slate-800/70 hover:bg-slate-700 text-slate-400'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{glitchEnabled ? 'Glitch ON' : 'Glitch OFF'}</span>
              </button>

              <button
                type="button"
                onClick={handleNextScenario}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-100 text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Next</span>
              </button>

              <button
                type="button"
                onClick={togglePause}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-100 text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{paused ? 'Play' : 'Pause'}</span>
              </button>

              <button
                type="button"
                onClick={() => setHudVisible(false)}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-100 text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Hide UI</span>
              </button>

              <button
                type="button"
                onClick={() => void startClipCapture(false, hud.sequenceActive)}
                disabled={recordingMode !== 'idle' || directorPackActive}
                title={
                  recordingMode !== 'idle'
                    ? `Encoding 60.00fps (${recordPct}%)`
                    : hud.sequenceActive
                      ? 'Record remaining 4-Act Nuke Sequence (60.00fps MP4 + JSON)'
                      : 'Record 5s 60.00fps MP4 + telemetry JSON'
                }
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  recordingMode !== 'idle'
                    ? 'bg-rose-600 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span className="font-mono-tabular">
                  {recordingMode !== 'idle'
                    ? `60fps ${recordFrame}/${recordTotalFrames}`
                    : hud.sequenceActive
                      ? 'Rec Nuke'
                      : 'Rec 5s'}
                </span>
              </button>

              {directorPackActive ? (
                <div className="flex items-center gap-1.5">
                  <span className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/60 text-sky-300 text-xs font-mono-tabular font-semibold flex items-center whitespace-nowrap shrink-0">
                    Clip {directorShotIdx} / {AUTO_DIRECTOR_CYCLE.length}
                  </span>
                  <button
                    type="button"
                    onClick={stopDirectorPack}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>STOP</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void startAutoDirectorPack()}
                  disabled={recordingMode !== 'idle'}
                  title={`Sequentially record ${AUTO_DIRECTOR_CYCLE.length} Arma 3 camera & cutscene MP4 clips + JSON telemetry`}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Clapperboard className="w-3.5 h-3.5" />
                  <span>Auto-Record Pack ({AUTO_DIRECTOR_CYCLE.length} Clips)</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleSound}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  muted
                    ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
                    : 'bg-sky-600 hover:bg-sky-500 text-white'
                }`}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{muted ? 'Muted' : 'Audio'}</span>
              </button>

              <button
                type="button"
                onClick={() => void toggleAutoCapture()}
                title={
                  wakeLockActive
                    ? 'Auto-Capture 5s Clips ON (WakeLock active)'
                    : 'Auto-Capture 5s peak firefight clips'
                }
                className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  autoCapture
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>{autoCapture ? 'Auto ON' : 'Auto 5s'}</span>
              </button>

              <button
                type="button"
                onClick={() => setVaultOpen(true)}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-100 text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Film className="w-3.5 h-3.5" />
                <span className="font-mono-tabular">Vault ({clips.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProductionSceneRequest((prev) => ({
                    sceneId: 'SIM_KARGIL_1999',
                    nonce: (prev?.nonce ?? 0) + 1,
                  }));
                  setProductionOpen(true);
                }}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-amber-400/90 hover:bg-amber-300 text-slate-950 text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Target className="w-3.5 h-3.5" />
                <span>Kargil 1999</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProductionSceneRequest((prev) => ({
                    sceneId: 'SIM_LONGEWALA_1971',
                    nonce: (prev?.nonce ?? 0) + 1,
                  }));
                  setProductionOpen(true);
                }}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-orange-400/90 hover:bg-orange-300 text-slate-950 text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Target className="w-3.5 h-3.5" />
                <span>Longewala 1971</span>
              </button>
              <button
                type="button"
                onClick={() => setOceanStageOpen(true)}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-cyan-500/90 hover:bg-cyan-400 text-slate-950 text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Open standalone 9:16 2D-in-3D OceanInterceptStage"
              >
                <Anchor className="w-3.5 h-3.5" />
                <span>Ocean 3D</span>
              </button>
              <button
                type="button"
                onClick={() => setDioramaShellTab('action')}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Open unified 3D Diorama Action & Asset Registry Studio"
              >
                <Clapperboard className="w-3.5 h-3.5" />
                <span>Action Studio</span>
              </button>
              <button
                type="button"
                onClick={() => setProductionOpen(true)}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-100 text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Film className="w-3.5 h-3.5" />
                <span>Production</span>
              </button>
            </nav>
          </div>
        )}
      </div>

      <ErrorBoundary label="Production">
        <ProductionTab
          open={productionOpen}
          onClose={() => setProductionOpen(false)}
          factionThemes={factionThemes}
          onFactionThemesChange={handleProductionFactionThemesChange}
          stylePreset={stylePreset}
          onStylePresetChange={handleSelectStylePreset}
          onAddClipToVault={handleAddClipToVault}
          onOpenVault={() => setVaultOpen(true)}
          onDownloadAllClips={handleDownloadAllClips}
          vaultClipCount={clips.length}
          initialManifestText={initialManifestText}
          initialSceneRequest={productionSceneRequest}
          scenarioId={hud.scenarioId}
        />
      </ErrorBoundary>

      {/* Clip Vault Drawer */}
      <ClipVaultDrawer
        open={vaultOpen}
        clips={clips}
        onClose={() => setVaultOpen(false)}
        onDeleteClip={handleDeleteClip}
        onClearAll={handleClearAllClips}
      />

      {oceanStageOpen && (
        <div className="fixed inset-0 z-50 bg-[#071019]">
          <ErrorBoundary label="Ocean 3D" onReset={() => setOceanStageOpen(false)}>
            <OceanInterceptStage onClose={() => setOceanStageOpen(false)} />
          </ErrorBoundary>
        </div>
      )}

      {dioramaShellTab && (
        <div className="fixed inset-0 z-50 bg-[#071019]">
          <ErrorBoundary label="Action Studio" onReset={() => setDioramaShellTab(null)}>
            <DioramaPreviewShell
              initialTab={dioramaShellTab}
              onClose={() => setDioramaShellTab(null)}
            />
          </ErrorBoundary>
        </div>
      )}
    </main>
  );
}
