import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FORGE_MAPS,
  FORGE_UNITS,
  STYLE_PRESETS,
  type BeatGrade,
  type CameraMode,
  type CapturedClip,
  type ChartSpec,
  type Faction,
  type FactionTheme,
  type ForgeMapId,
  type ForgeUnitPreset,
  type HardwareLoadoutOverride,
  type MapSpec,
  NewspaperSpec,
  type OpticsMode,
  type ScenarioId,
  type SceneSpec,
  type StylePreset,
} from '../sim/types';
import {
  COUNTRY_HARDWARE_PROFILES,
  HARDWARE_LOADOUT_OPTIONS,
  TACTICAL_LOADOUT_DOCTRINES,
  countCustomHardwareOverrides,
  resolveCountryHardware,
  resolveCountryHardwareKey,
  type HardwareSlotKey,
} from '../sim/countryHardware';
import { buildNewspaperSpecForScene, isNewspaperSceneId } from '../sim/newspaperRenderer';
import { buildChartSpecForScene, isChartSceneId } from '../sim/chartRenderer';
import {
  COUNTRIES,
  FACTION_PRESETS,
  NAMED_FACTION_OPTIONS,
  PRODUCTION_THEATERS,
  countryToFactionTheme,
  getCountryByThemeId,
  getFlagDescriptorForTheme,
  getProductionTheater,
  resolveFactionTheme,
  resolveProductionTheater,
  searchCountries,
  type CountryPreset,
  type CountryRegion,
  type ProductionTheaterId,
} from '../sim/factionThemes';
import {
  SCENE_CATALOG,
  SCENE_GROUP_LABELS,
  SCENE_GROUP_ORDER,
  formatForgeSceneId,
  getAllCatalogScenes,
  getSceneById,
  isForgeSceneId,
  isSceneId,
  resolveOrComposeBeatScene,
  scenesInGroup,
  type SceneGroup,
  type SceneId,
} from '../sim/sceneCatalog';
import {
  DEFAULT_VOX_STYLE,
  PACING_ORDER,
  PACING_PRESETS,
  PRODUCTION_H,
  PRODUCTION_W,
  activeVoCaptionChunk,
  applyPacingToShots,
  clearPooledExportCanvases,
  exportProductionMp4,
  renderProductionScene,
  renderSceneThumbnail,
  renderShotList,
  resolvePacedDuration,
  resolveShotThemes,
  shotListDuration,
  type FactionBadgeStyle,
  type PacingPresetId,
  type SceneTransitionStyle,
  type ShotCue,
  type VoxStyleConfig,
} from '../capture/ProductionRenderer';
import { generateScriptAndVoiceover } from '../capture/DirectorAiClient';
import { SoundEngine, type AudioPresetId } from '../audio/SoundEngine';
import { MiniFlagSvg } from './MiniFlagSvg';

interface ProductionTabProps {
  open: boolean;
  onClose: () => void;
  factionThemes: Record<Faction, FactionTheme>;
  onFactionThemesChange?: (themes: Record<Faction, FactionTheme>) => void;
  stylePreset?: StylePreset;
  onStylePresetChange?: (preset: StylePreset) => void;
  onAddClipToVault?: (clip: CapturedClip) => void;
  onOpenVault?: () => void;
  onDownloadAllClips?: () => void;
  vaultClipCount?: number;
  initialManifestText?: string | null;
  scenarioId?: ScenarioId;
}

type StudioTabId = 'build' | 'preview' | 'export';
type SceneFilterGroup = 'ALL' | SceneGroup;

const GROUP_SHORT_LABELS: Record<SceneGroup, string> = {
  AIR_ORBITAL: 'Air',
  NAVAL: 'Naval',
  ARMOR_MOUNTAIN: 'Armor',
  INFANTRY_SPECOPS: 'Spec-Ops',
  CYBER_ECONOMY: 'Cyber',
  MARCHES: 'Marches',
  BORDER_MOBILIZATION: 'Border',
  WAR_ROOMS: 'War Rooms',
  INDUSTRY_SCRAMBLE: 'Industry',
  MEDIA_CYBER: 'Media',
  MEDICAL_CIVILIAN: 'Medical',
  AFTERMATH_CEASEFIRE: 'Aftermath',
  STRATEGIC_CIVIC: 'Civic',
  MODERN_ESCALATION: 'Escalation',
  DIRECTOR_CUTSCENES: 'Cutscenes',
  SLICE_OF_LIFE: 'Life',
  LIVE_SIM: 'Live Sim',
};

const REGIONS: Array<CountryRegion | 'All' | 'Tactical'> = [
  'All',
  'Asia',
  'Europe',
  'Middle East',
  'Americas',
  'Africa',
  'Oceania',
  'Tactical',
];

const BADGE_OPTIONS: Array<{ id: FactionBadgeStyle; label: string }> = [
  { id: 'vox_pill', label: 'Vox Pill' },
  { id: 'minimal_flag', label: 'Minimal Flag Tag' },
  { id: 'military_hud', label: 'Military HUD' },
  { id: 'off', label: 'Off' },
];

const TRANSITION_OPTIONS: Array<{ id: SceneTransitionStyle; label: string }> = [
  { id: 'match_cut_zoom', label: 'Match-Cut Zoom (0.3s)' },
  { id: 'ink_bleed', label: 'Ink Bleed' },
  { id: 'diagonal_wipe', label: 'Diagonal Wipe' },
  { id: 'zoom_punch', label: 'Zoom Punch' },
  { id: 'glitch_cut', label: 'Glitch Cut' },
  { id: 'crossfade', label: 'Crossfade' },
];

function scenarioToTheater(scenarioId?: ScenarioId): ProductionTheaterId {
  if (scenarioId === 'ladakh') return 'ladakh';
  if (scenarioId === 'hormuz') return 'hormuz';
  if (scenarioId === 'taiwan') return 'taiwan';
  if (scenarioId === 'antarctica') return 'arctic';
  return 'global_custom';
}

function triggerBrowserDownload(blob: Blob, filename: string): string {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return url;
}

const VALID_CAMERA_MODE_SET = new Set<string>([
  'PAN_CLASH',
  'TACTICAL_MAP',
  'TRENCH_POV',
  'MISSILE_TRACK',
  'LOCKED_WIDE',
  'BIRDS_EYE_OVERWATCH',
  'TANK_TURRET_GIMBAL',
  'SHELL_FOLLOW_CAM',
  'JET_CLOSEUP',
  'SOLDIER_RUN_RELOAD',
]);

const VALID_GRADE_SET = new Set<string>([
  'STANDARD',
  'NVG_GREEN',
  'FLIR_WHOT',
  'NOIR_BORDER',
]);

const VALID_STYLE_PRESET_SET = new Set<string>([
  'BORDERLANDS_INK',
  'WAR_DOC_MUTED',
  'BLOOD_DRAGON_NEON',
  'FLIR_RECON',
]);

function normalizeStylePreset(raw?: string): StylePreset | undefined {
  if (!raw) return undefined;
  const upper = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  return VALID_STYLE_PRESET_SET.has(upper) ? (upper as StylePreset) : undefined;
}

function normalizeGrade(raw?: string): BeatGrade | undefined {
  if (!raw) return undefined;
  const upper = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  return VALID_GRADE_SET.has(upper) ? (upper as BeatGrade) : undefined;
}

function normalizeCameraMode(raw?: string): CameraMode | undefined {
  if (!raw) return undefined;
  const upper = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  return VALID_CAMERA_MODE_SET.has(upper) ? (upper as CameraMode) : undefined;
}

function clampBeatDuration(val: number): number {
  return Number(Math.max(1.2, Math.min(6.0, val)).toFixed(2));
}

interface BatchProgressState {
  active: boolean;
  mode: 'catalog' | 'grid';
  paused: boolean;
  currentIndex: number;
  total: number;
  currentLabel: string;
  clipProgress: number;
  completedCount: number;
}

export function ProductionTab({
  open,
  onClose,
  factionThemes,
  onFactionThemesChange,
  stylePreset,
  onStylePresetChange,
  onAddClipToVault,
  onOpenVault,
  onDownloadAllClips,
  vaultClipCount = 0,
  initialManifestText,
  scenarioId,
}: ProductionTabProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrubberRef = useRef<HTMLInputElement>(null);

  // Mobile-first 3-step studio navigation
  const [activeTab, setActiveTab] = useState<StudioTabId>('build');
  const [showAdvancedBuild, setShowAdvancedBuild] = useState(false);
  const [showLoadoutPanels, setShowLoadoutPanels] = useState(true);
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [sceneQuery, setSceneQuery] = useState('');
  const [sceneGroupFilter, setSceneGroupFilter] = useState<SceneFilterGroup>('ALL');
  const [forgeMapId, setForgeMapId] = useState<ForgeMapId>('MOUNTAIN_RIDGE');
  const [forgeUnitA, setForgeUnitA] = useState<ForgeUnitPreset>('TANK_COLUMN');
  const [forgeUnitB, setForgeUnitB] = useState<ForgeUnitPreset>('SAM_BATTERY');

  const [sceneId, setSceneId] = useState<SceneId>('AWACS_SWEEP');
  const [theaterId, setTheaterId] = useState<ProductionTheaterId>(() => scenarioToTheater(scenarioId));
  const [localThemes, setLocalThemes] = useState<Record<Faction, FactionTheme>>(() => factionThemes);
  const [countryPickerSide, setCountryPickerSide] = useState<Faction | null>(null);
  const [countryQuery, setCountryQuery] = useState('');
  const [countryRegion, setCountryRegion] = useState<CountryRegion | 'All' | 'Tactical'>('All');

  const [pacing, setPacing] = useState<PacingPresetId>('standard');
  const [voxStyle, setVoxStyle] = useState<VoxStyleConfig>(() => ({
    ...DEFAULT_VOX_STYLE,
    stylePreset: stylePreset ?? DEFAULT_VOX_STYLE.stylePreset,
    theaterLabel: getProductionTheater(scenarioToTheater(scenarioId)).mapHeader,
  }));

  const [shots, setShots] = useState<ShotCue[]>([]);
  const [mode, setMode] = useState<'scene' | 'sequence'>('scene');
  const [playing, setPlaying] = useState(true);
  const [topic, setTopic] = useState('');
  const [pastedScript, setPastedScript] = useState('');
  const [missingSceneIds, setMissingSceneIds] = useState<string[]>([]);
  const [copiedMissing, setCopiedMissing] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [planSource, setPlanSource] = useState<string>('');
  const [validationNotes, setValidationNotes] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [toast, setToast] = useState<{ kind: 'error' | 'info'; message: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [burnInCaptions, setBurnInCaptions] = useState(false);
  const [silentExport, setSilentExport] = useState(false);
  const [audioPreset, setAudioPreset] = useState<AudioPresetId>('cinematic');
  const [voVolume, setVoVolume] = useState(1.0);
  const [sfxVolume, setSfxVolume] = useState(1.0);
  const [masterVolume, setMasterVolume] = useState(1.0);
  const [lastDownload, setLastDownload] = useState<{ url: string; filename: string } | null>(null);

  const carouselRef = useRef<HTMLDivElement>(null);
  const lastCarouselSfxIdRef = useRef<string>('');
  const scrollSfxDebounceRef = useRef<number | null>(null);

  const showToast = useCallback((kind: 'error' | 'info', message: string) => {
    setToast({ kind, message });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 6500);
  }, []);

  useEffect(() => {
    previewSoundRef.current?.setVoVolume(voVolume);
  }, [voVolume]);

  useEffect(() => {
    previewSoundRef.current?.setSfxVolume(sfxVolume);
  }, [sfxVolume]);

  useEffect(() => {
    previewSoundRef.current?.setMasterVolume(masterVolume);
  }, [masterVolume]);

  // Batch extraction state (All scenes, Current Group, or Per-Beat Grid -> Clip Vault)
  const [batchScope, setBatchScope] = useState<'all' | 'group'>('all');
  const [batchGroup, setBatchGroup] = useState<SceneGroup>('AIR_ORBITAL');
  const [batch, setBatch] = useState<BatchProgressState>({
    active: false,
    mode: 'catalog',
    paused: false,
    currentIndex: 0,
    total: 0,
    currentLabel: '',
    clipProgress: 0,
    completedCount: 0,
  });

  const timeRef = useRef(0);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const exportingRef = useRef(exporting);
  exportingRef.current = exporting;
  const themesRef = useRef(localThemes);
  themesRef.current = localThemes;
  const pacingRef = useRef(pacing);
  pacingRef.current = pacing;
  const voxStyleRef = useRef(voxStyle);
  voxStyleRef.current = voxStyle;

  const exportAbortRef = useRef<AbortController | null>(null);
  const batchPausedRef = useRef(false);
  const batchCancelledRef = useRef(false);
  const lastMp4UrlRef = useRef<string | null>(null);

  // Live preview audio context & SoundEngine for Orus VO + procedural SFX sync
  const [previewMuted, setPreviewMuted] = useState(false);
  const previewMutedRef = useRef(previewMuted);
  previewMutedRef.current = previewMuted;
  const previewAudioCtxRef = useRef<AudioContext | null>(null);
  const previewSoundRef = useRef<SoundEngine | null>(null);
  const previewSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const activeVoBeatRef = useRef<number>(-1);
  const singleSfxCycleRef = useRef<string>('');

  const activeTheater = useMemo(() => getProductionTheater(theaterId), [theaterId]);
  const activeScenarioRef = useRef<ScenarioId>(activeTheater.scenarioId);
  activeScenarioRef.current = activeTheater.scenarioId;
  const manifestTheaterLockedRef = useRef(false);

  useEffect(() => {
    if (!scenarioId || manifestTheaterLockedRef.current) return;
    const mapped = scenarioToTheater(scenarioId);
    setTheaterId(mapped);
    setVoxStyle((prev) => ({ ...prev, theaterLabel: getProductionTheater(mapped).mapHeader }));
  }, [scenarioId]);

  const applyThemesUpdate = useCallback(
    (next: Record<Faction, FactionTheme>) => {
      setLocalThemes(next);
      themesRef.current = next;
      onFactionThemesChange?.(next);
    },
    [onFactionThemesChange],
  );

  // Keep synced with simulator themes & style preset when updated externally in App.tsx
  useEffect(() => {
    if (
      factionThemes.blue.id !== localThemes.blue.id ||
      factionThemes.blue.primary !== localThemes.blue.primary ||
      factionThemes.red.id !== localThemes.red.id ||
      factionThemes.red.primary !== localThemes.red.primary
    ) {
      setLocalThemes(factionThemes);
    }
  }, [factionThemes, localThemes.blue.id, localThemes.blue.primary, localThemes.red.id, localThemes.red.primary]);

  useEffect(() => {
    if (!stylePreset) return;
    setVoxStyle((prev) =>
      prev.stylePreset === stylePreset ? prev : { ...prev, stylePreset },
    );
  }, [stylePreset]);

  const handleSelectStylePreset = useCallback(
    (preset: StylePreset) => {
      setVoxStyle((prev) => ({ ...prev, stylePreset: preset }));
      onStylePresetChange?.(preset);
    },
    [onStylePresetChange],
  );

  // Keep batch group synced when picking a scene
  useEffect(() => {
    setBatchGroup(getSceneById(sceneId).group);
  }, [sceneId]);

  useEffect(() => {
    previewSoundRef.current?.setAudioPreset(audioPreset);
  }, [audioPreset]);

  const unlockPreviewSound = useCallback((mutedOverride?: boolean) => {
    if (typeof AudioContext === 'undefined') return null;
    if (!previewAudioCtxRef.current) {
      previewAudioCtxRef.current = new AudioContext();
    }
    const actx = previewAudioCtxRef.current;
    const shouldMute = mutedOverride ?? previewMutedRef.current;
    if (!shouldMute && actx.state === 'suspended') {
      void actx.resume();
    }
    if (!previewSoundRef.current) {
      previewSoundRef.current = new SoundEngine({
        context: actx,
        startMuted: shouldMute,
        audioPreset,
      });
    } else {
      if (previewSoundRef.current.getContext() !== actx) {
        previewSoundRef.current.attachContext(actx, { muted: shouldMute, audioPreset });
      } else {
        previewSoundRef.current.setMuted(shouldMute);
        previewSoundRef.current.setAudioPreset(audioPreset);
        if (!shouldMute) previewSoundRef.current.unlock();
      }
    }
    return previewSoundRef.current;
  }, [audioPreset]);

  const stopPreviewVo = useCallback((silenceSfx = true) => {
    if (previewSourceRef.current) {
      try {
        previewSourceRef.current.stop();
        previewSourceRef.current.disconnect();
      } catch {
        // ignore stopped source
      }
      previewSourceRef.current = null;
    }
    activeVoBeatRef.current = -1;
    singleSfxCycleRef.current = '';
    if (previewSoundRef.current) {
      previewSoundRef.current.stopAllSfx();
      if (silenceSfx) {
        previewSoundRef.current.setMuted(true);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      stopPreviewVo(true);
      previewSoundRef.current = null;
      batchCancelledRef.current = true;
      exportAbortRef.current?.abort();
      clearPooledExportCanvases();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (scrollSfxDebounceRef.current !== null) {
        window.clearTimeout(scrollSfxDebounceRef.current);
      }
      if (lastMp4UrlRef.current) {
        URL.revokeObjectURL(lastMp4UrlRef.current);
        lastMp4UrlRef.current = null;
      }
      if (previewAudioCtxRef.current) {
        void previewAudioCtxRef.current.close().catch(() => {});
        previewAudioCtxRef.current = null;
      }
    };
  }, [stopPreviewVo]);

  const def = getSceneById(sceneId);
  const pacedShots = useMemo(() => applyPacingToShots(shots, pacing), [shots, pacing]);
  const singleSceneDuration = useMemo(
    () => resolvePacedDuration(def.durationSec, pacing),
    [def.durationSec, pacing],
  );
  const total = useMemo(
    () =>
      mode === 'sequence' && pacedShots.length
        ? shotListDuration(pacedShots, pacing)
        : singleSceneDuration,
    [mode, pacedShots, pacing, singleSceneDuration],
  );

  const allCatalogScenes = useMemo(() => {
    void catalogVersion;
    return getAllCatalogScenes();
  }, [catalogVersion]);

  const filteredScenes = useMemo(() => {
    const q = sceneQuery.trim().toLowerCase();
    return allCatalogScenes.filter((item) => {
      if (sceneGroupFilter !== 'ALL' && item.group !== sceneGroupFilter) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        String(item.index).padStart(2, '0').includes(q) ||
        item.subtitle.toLowerCase().includes(q)
      );
    });
  }, [allCatalogScenes, sceneGroupFilter, sceneQuery]);

  /** Fires a crisp scene SFX cue immediately when tapping or scrolling through Sustain Scenes. */
  const triggerSustainSceneAudition = useCallback(
    (item: { id: SceneId; archetype: string }, customSfx?: string) => {
      if (previewMutedRef.current) return;
      const sound = unlockPreviewSound(false);
      if (!sound) return;
      sound.setNoVoSfxBoost(true);
      sound.playSceneTapCue(item.archetype, item.id, customSfx);
    },
    [unlockPreviewSound],
  );

  const syncPreviewVo = useCallback(
    (t: number) => {
      if (!open || !playingRef.current || exportingRef.current || mode !== 'sequence' || !pacedShots.length) {
        if (previewSourceRef.current) stopPreviewVo(true);
        return;
      }
      let start = 0;
      let hitIdx = -1;
      let hitOffset = 0;
      for (let i = 0; i < pacedShots.length; i++) {
        const dur =
          pacedShots[i].durationSec ??
          resolvePacedDuration(
            getSceneById(pacedShots[i].sceneId).durationSec,
            pacingRef.current,
            pacedShots[i].voBuffer?.duration,
          );
        if (t < start + dur) {
          hitIdx = i;
          hitOffset = t - start;
          break;
        }
        start += dur;
      }
      if (hitIdx === -1) {
        stopPreviewVo(true);
        return;
      }
      if (activeVoBeatRef.current !== hitIdx) {
        const actx = previewAudioCtxRef.current;
        if (previewMutedRef.current) {
          activeVoBeatRef.current = hitIdx;
          return;
        }
        if (!actx || actx.state !== 'running') {
          if (actx && actx.state === 'suspended') {
            void actx.resume();
          }
          return;
        }
        stopPreviewVo(false);
        activeVoBeatRef.current = hitIdx;
        const shot = pacedShots[hitIdx];
        const buf = shot.voBuffer;
        const voStartOffset = Math.max(0, hitOffset - 0.08);
        const hasAnyVo = pacedShots.some((s) => Boolean(s.voBuffer));

        if (buf && voStartOffset < buf.duration - 0.08) {
          const src = actx.createBufferSource();
          src.buffer = buf;
          src.connect(actx.destination);
          src.start(0, voStartOffset);
          previewSourceRef.current = src;
        }
        const sound = unlockPreviewSound(false);
        if (sound) {
          sound.setMuted(false);
          sound.setNoVoSfxBoost(!hasAnyVo);
          const sDef = getSceneById(shot.sceneId, shot.sceneSpec);
          const dur =
            shot.durationSec ??
            resolvePacedDuration(sDef.durationSec, pacingRef.current, buf?.duration);
          const remainingDur = Math.max(0.4, dur - hitOffset);
          const inferredMapSfx =
            !shot.sfx && shot.mapSpec
              ? shot.mapSpec.unit === 'missile'
                ? 'missile_launch'
                : shot.mapSpec.unit === 'carrier'
                  ? 'naval_horn'
                  : shot.mapSpec.unit === 'radar_sweep'
                    ? 'radar_ping'
                    : 'jet_flyby'
              : !shot.sfx && isNewspaperSceneId(sDef.id)
                ? 'breaking_news'
                : !shot.sfx && isChartSceneId(sDef.id)
                  ? 'defcon'
                  : shot.sfx;
          sound.scheduleSceneSfx(
            sDef.archetype,
            sDef.id,
            actx.currentTime + 0.01,
            remainingDur,
            hitIdx === 0 && hitOffset < 0.35,
            inferredMapSfx,
          );
        }
      }
    },
    [mode, open, pacedShots, stopPreviewVo, unlockPreviewSound],
  );

  const syncSingleSceneSfx = useCallback(
    (t: number) => {
      if (!open || !playingRef.current || exportingRef.current || mode !== 'scene') return;
      if (previewMutedRef.current) return;
      const actx = previewAudioCtxRef.current;
      const sound = previewSoundRef.current;
      if (!actx || !sound) return;
      if (actx.state !== 'running') {
        if (actx.state === 'suspended') void actx.resume();
        return;
      }
      const sDef = getSceneById(sceneId);
      const dur = resolvePacedDuration(sDef.durationSec, pacingRef.current);
      const cycleKey = `${sceneId}:${pacingRef.current}`;
      if (singleSfxCycleRef.current !== cycleKey) {
        singleSfxCycleRef.current = cycleKey;
        sound.stopAllSfx();
        sound.setMuted(false);
        sound.setNoVoSfxBoost(true);
        const remainingDur = Math.max(0.4, dur - t);
        const inferredSingleSfx = isNewspaperSceneId(sDef.id)
          ? 'breaking_news'
          : isChartSceneId(sDef.id)
            ? 'defcon'
            : undefined;
        sound.scheduleSceneSfx(
          sDef.archetype,
          sDef.id,
          actx.currentTime + 0.01,
          remainingDur,
          t < 0.25,
          inferredSingleSfx,
        );
      }
    },
    [mode, open, sceneId],
  );

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const t = timeRef.current;
    if (mode === 'sequence' && pacedShots.length) {
      renderShotList(
        ctx,
        pacedShots,
        t,
        themesRef.current,
        pacingRef.current,
        voxStyleRef.current,
        activeScenarioRef.current,
        burnInCaptions,
      );
      syncPreviewVo(t);
    } else {
      renderProductionScene(ctx, sceneId, t, themesRef.current, {
        isBeatOne: t < 2.0,
        durationOverride: resolvePacedDuration(getSceneById(sceneId).durationSec, pacingRef.current),
        pacing: pacingRef.current,
        voxStyle: voxStyleRef.current,
        scenarioId: activeScenarioRef.current,
        burnInCaptions,
        showEntryTransition: true,
      });
      syncSingleSceneSfx(t);
    }
    if (scrubberRef.current) {
      scrubberRef.current.value = Math.min(total, t).toFixed(2);
    }
  }, [burnInCaptions, mode, pacedShots, sceneId, syncPreviewVo, syncSingleSceneSfx, total]);

  useEffect(() => {
    timeRef.current = 0;
    stopPreviewVo(!open || !playingRef.current);
  }, [open, sceneId, mode, stopPreviewVo]);

  useEffect(() => {
    if (!playing || exporting || !open) {
      stopPreviewVo(true);
    }
  }, [playing, exporting, open, stopPreviewVo]);

  useEffect(() => {
    if (!open) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!exportingRef.current) {
        if (playingRef.current) {
          const prev = timeRef.current;
          const next = (prev + dt) % Math.max(0.5, total);
          if (next < prev) {
            stopPreviewVo(false);
          }
          timeRef.current = next;
        }
        drawFrame();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [open, total, drawFrame, stopPreviewVo]);

  const handleSelectTheater = (id: ProductionTheaterId) => {
    manifestTheaterLockedRef.current = false;
    const t = getProductionTheater(id);
    setTheaterId(id);
    setVoxStyle((prev) => ({ ...prev, theaterLabel: t.mapHeader }));
    if (t.defaultBlueIso && t.defaultRedIso) {
      applyThemesUpdate({
        blue: countryToFactionTheme(t.defaultBlueIso),
        red: countryToFactionTheme(t.defaultRedIso),
      });
    }
  };

  const handleSwapSides = () => {
    applyThemesUpdate({ blue: themesRef.current.red, red: themesRef.current.blue });
  };

  const handlePickCountry = (country: CountryPreset) => {
    if (!countryPickerSide) return;
    applyThemesUpdate({
      ...themesRef.current,
      [countryPickerSide]: countryToFactionTheme(country),
    });
    setCountryPickerSide(null);
    setCountryQuery('');
  };

  const handlePickTacticalPreset = (preset: FactionTheme) => {
    if (!countryPickerSide) return;
    applyThemesUpdate({
      ...themesRef.current,
      [countryPickerSide]: preset,
    });
    setCountryPickerSide(null);
    setCountryQuery('');
  };

  const handleHardwareSlotChange = (side: Faction, slot: HardwareSlotKey, value: string) => {
    const current = themesRef.current[side];
    const nativeHw = COUNTRY_HARDWARE_PROFILES[resolveCountryHardwareKey(current)];
    const nextHardware: HardwareLoadoutOverride = { ...(current.hardware ?? {}) };
    if (value === nativeHw[slot]) {
      delete nextHardware[slot];
    } else {
      (nextHardware as Record<HardwareSlotKey, string>)[slot] = value;
    }
    const hasAny = Object.keys(nextHardware).length > 0;
    applyThemesUpdate({
      ...themesRef.current,
      [side]: {
        ...current,
        hardware: hasAny ? nextHardware : undefined,
      },
    });
  };

  const handleApplyDoctrine = (side: Faction, loadout: HardwareLoadoutOverride) => {
    const current = themesRef.current[side];
    const nativeHw = COUNTRY_HARDWARE_PROFILES[resolveCountryHardwareKey(current)];
    const cleaned: HardwareLoadoutOverride = {};
    (Object.keys(loadout) as HardwareSlotKey[]).forEach((slot) => {
      const val = loadout[slot];
      if (val && val !== nativeHw[slot]) {
        (cleaned as Record<HardwareSlotKey, string>)[slot] = val;
      }
    });
    const hasAny = Object.keys(cleaned).length > 0;
    applyThemesUpdate({
      ...themesRef.current,
      [side]: {
        ...current,
        hardware: hasAny ? cleaned : undefined,
      },
    });
  };

  const handleResetHardware = (side: Faction) => {
    const current = themesRef.current[side];
    if (!current.hardware) return;
    applyThemesUpdate({
      ...themesRef.current,
      [side]: {
        ...current,
        hardware: undefined,
      },
    });
  };

  const filteredCountries = useMemo(
    () =>
      countryRegion === 'Tactical'
        ? []
        : searchCountries(countryQuery, countryRegion === 'All' ? 'All' : countryRegion),
    [countryQuery, countryRegion],
  );

  const runGenerateScriptAndVo = async () => {
    const blueName = localThemes.blue.name;
    const redName = localThemes.red.name;
    const briefText =
      topic.trim() || `${blueName} vs ${redName} — ${activeTheater.promptHint}`;
    if (!topic.trim()) setTopic(briefText);
    stopPreviewVo(true);
    setPlanning(true);
    setValidationNotes([]);
    setMissingSceneIds([]);
    setStatus('Generating script & VO…');
    try {
      const plan = await generateScriptAndVoiceover(briefText, {
        scenarioId: activeTheater.scenarioId,
        maxShots: 8,
        onProgress: (msg, prog) => {
          setExportProgress(prog);
          setStatus(msg);
        },
      });
      setShots(plan.shots);
      setMode('sequence');
      unlockPreviewSound();
      setPlaying(true);
      timeRef.current = 0;
      setValidationNotes(plan.validationNotes);
      setPlanSource(`${plan.source.toUpperCase()} · VO: ${plan.ttsSource.toUpperCase()}`);
      const scaledTotal = shotListDuration(applyPacingToShots(plan.shots, pacing), pacing);
      if (plan.ttsError) {
        showToast('error', `Orus VO unavailable: ${plan.ttsError}`);
      }
      setStatus(
        `${plan.shots.length} beats (${scaledTotal.toFixed(1)}s · ${PACING_PRESETS[pacing].label}) via ${plan.source} · VO ${
          plan.ttsSource === 'orus' ? 'ready' : 'off'
        }${plan.note ? ` — ${plan.note}` : ''}`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'unknown error';
      showToast('error', `Script/VO generation failed: ${msg}`);
      setStatus(`Generation failed: ${msg}`);
    } finally {
      setPlanning(false);
      setExportProgress(0);
    }
  };

  const loadTimelineFromText = useCallback(
    (rawInput: string) => {
      const trimmed = rawInput.trim();
      if (!trimmed) return;
      stopPreviewVo(true);
      setCopiedMissing(false);
      setValidationNotes([]);

      const missingSet = new Set<string>();
      const newShots: ShotCue[] = [];
      let nextSilent = silentExport;
      let nextThemes = themesRef.current;
      let themesChanged = false;
      let composedCount = 0;
      let sourceLabel = 'Direct Screenplay Paste';

      if (trimmed.startsWith('{')) {
        try {
          const manifest = JSON.parse(trimmed) as {
            title?: string;
            theaterLabel?: string;
            factionA?: string;
            factionB?: string;
            flags?: string[];
            theater?: string;
            stylePreset?: string;
            silent?: boolean;
            hardwareA?: HardwareLoadoutOverride;
            hardwareB?: HardwareLoadoutOverride;
            hardware?: Partial<Record<Faction, HardwareLoadoutOverride>>;
            beats?: Array<{
              sceneId?: string;
              durationSec?: number;
              cameraMode?: string;
              grade?: string;
              voText?: string;
              narration?: string;
              flags?: string[];
              sfx?: string;
              sceneSpec?: SceneSpec;
              mapSpec?: MapSpec;
              newspaperSpec?: NewspaperSpec;
              chartSpec?: ChartSpec;
            }>;
          };

          const manifestStyle = normalizeStylePreset(manifest.stylePreset);
          if (manifestStyle) {
            setVoxStyle((prev) => ({ ...prev, stylePreset: manifestStyle }));
            onStylePresetChange?.(manifestStyle);
          }

          const beats = Array.isArray(manifest.beats) ? manifest.beats : [];
          const firstBeatFlags =
            beats[0] && Array.isArray(beats[0].flags) && beats[0].flags.length
              ? beats[0].flags.map((f) => String(f).trim()).filter(Boolean)
              : [];

          const rootFlagA =
            (Array.isArray(manifest.flags) && manifest.flags[0] ? String(manifest.flags[0]) : undefined) ??
            manifest.factionA ??
            firstBeatFlags[0];
          const rootFlagB =
            (Array.isArray(manifest.flags) && manifest.flags[1] ? String(manifest.flags[1]) : undefined) ??
            manifest.factionB ??
            firstBeatFlags[1];

          const manifestHwA = manifest.hardwareA ?? manifest.hardware?.blue;
          const manifestHwB = manifest.hardwareB ?? manifest.hardware?.red;

          if (rootFlagA) {
            const resolvedA = resolveFactionTheme(rootFlagA);
            if (resolvedA) {
              const keepExistingHw =
                !manifestHwA && resolvedA.id === themesRef.current.blue.id
                  ? themesRef.current.blue.hardware
                  : undefined;
              nextThemes = {
                ...nextThemes,
                blue: {
                  ...resolvedA,
                  hardware: manifestHwA ?? keepExistingHw,
                },
              };
              themesChanged = true;
            }
          } else if (manifestHwA) {
            nextThemes = {
              ...nextThemes,
              blue: { ...nextThemes.blue, hardware: manifestHwA },
            };
            themesChanged = true;
          }
          if (rootFlagB) {
            const resolvedB = resolveFactionTheme(rootFlagB);
            if (resolvedB) {
              const keepExistingHw =
                !manifestHwB && resolvedB.id === themesRef.current.red.id
                  ? themesRef.current.red.hardware
                  : undefined;
              nextThemes = {
                ...nextThemes,
                red: {
                  ...resolvedB,
                  hardware: manifestHwB ?? keepExistingHw,
                },
              };
              themesChanged = true;
            }
          } else if (manifestHwB) {
            nextThemes = {
              ...nextThemes,
              red: { ...nextThemes.red, hardware: manifestHwB },
            };
            themesChanged = true;
          }

          const resolvedBannerLabel = manifest.theaterLabel?.trim() || manifest.title?.trim();

          if (manifest.theater) {
            const resolvedTheater = resolveProductionTheater(manifest.theater);
            if (resolvedTheater) {
              setTheaterId(resolvedTheater);
              const tDef = getProductionTheater(resolvedTheater);
              if (resolvedBannerLabel) {
                manifestTheaterLockedRef.current = true;
              }
              const nextBanner = resolvedBannerLabel || tDef.mapHeader;
              voxStyleRef.current = { ...voxStyleRef.current, theaterLabel: nextBanner };
              setVoxStyle((prev) => ({
                ...prev,
                theaterLabel: nextBanner,
              }));
              if (!rootFlagA && tDef.defaultBlueIso) {
                nextThemes = {
                  ...nextThemes,
                  blue: {
                    ...countryToFactionTheme(tDef.defaultBlueIso),
                    hardware: manifestHwA,
                  },
                };
                themesChanged = true;
              }
              if (!rootFlagB && tDef.defaultRedIso) {
                nextThemes = {
                  ...nextThemes,
                  red: {
                    ...countryToFactionTheme(tDef.defaultRedIso),
                    hardware: manifestHwB,
                  },
                };
                themesChanged = true;
              }
            } else {
              manifestTheaterLockedRef.current = true;
              setTheaterId('global_custom');
              const nextBanner =
                resolvedBannerLabel ||
                `${nextThemes.blue.name.toUpperCase()} VS ${nextThemes.red.name.toUpperCase()}`;
              voxStyleRef.current = { ...voxStyleRef.current, theaterLabel: nextBanner };
              setVoxStyle((prev) => ({
                ...prev,
                theaterLabel: nextBanner,
              }));
            }
          } else if (resolvedBannerLabel || rootFlagA || rootFlagB) {
            manifestTheaterLockedRef.current = true;
            setTheaterId('global_custom');
            const nextBanner =
              resolvedBannerLabel ||
              `${nextThemes.blue.name.toUpperCase()} VS ${nextThemes.red.name.toUpperCase()}`;
            voxStyleRef.current = { ...voxStyleRef.current, theaterLabel: nextBanner };
            setVoxStyle((prev) => ({
              ...prev,
              theaterLabel: nextBanner,
            }));
          }

          if (themesChanged) {
            applyThemesUpdate(nextThemes);
          }

          if (typeof manifest.silent === 'boolean') {
            nextSilent = manifest.silent;
            setSilentExport(manifest.silent);
          }

          const rootFlagPair = [rootFlagA, rootFlagB].filter((x): x is string => Boolean(x));
          for (let i = 0; i < beats.length; i++) {
            const beat = beats[i];
            const narrationText = (beat.voText ?? beat.narration)?.trim() || undefined;
            const beatFlags =
              Array.isArray(beat.flags) && beat.flags.length
                ? beat.flags.map((f) => String(f).trim()).filter(Boolean)
                : undefined;

            const resolved = resolveOrComposeBeatScene({
              sceneId: beat.sceneId,
              narration: narrationText,
              sceneSpec: beat.sceneSpec,
              mapSpec: beat.mapSpec,
              flags: beatFlags ?? rootFlagPair,
              cameraMode: beat.cameraMode,
              beatIndex: i,
            });
            if (resolved.composedNew) {
              composedCount += 1;
            }
            const hasDur = typeof beat.durationSec === 'number' && Number.isFinite(beat.durationSec);
            const autoNewspaperSpec =
              beat.newspaperSpec ??
              (isNewspaperSceneId(resolved.def.id)
                ? buildNewspaperSpecForScene(resolved.def.id, narrationText)
                : undefined);
            const autoChartSpec =
              beat.chartSpec ??
              (isChartSceneId(resolved.def.id)
                ? buildChartSpecForScene(resolved.def.id, narrationText, undefined, nextThemes)
                : undefined);
            newShots.push({
              sceneId: resolved.def.id,
              beatNumber: i + 1,
              durationSec: hasDur ? clampBeatDuration(beat.durationSec!) : undefined,
              explicitDuration: hasDur,
              cameraMode: normalizeCameraMode(beat.cameraMode) ?? beat.cameraMode,
              grade: normalizeGrade(beat.grade),
              flags: beatFlags,
              sfx: beat.sfx?.trim() || undefined,
              sceneSpec: beat.sceneSpec ?? resolved.def.sceneSpec,
              mapSpec: beat.mapSpec,
              newspaperSpec: autoNewspaperSpec,
              chartSpec: autoChartSpec,
              voText: narrationText,
            });
          }

          sourceLabel = resolvedBannerLabel
            ? `JSON · ${resolvedBannerLabel}`
            : 'JSON Manifest';
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'invalid JSON';
          showToast('error', `Manifest JSON parse failed: ${msg}`);
          setStatus(`Manifest JSON parse failed: ${msg}`);
          return;
        }
      } else {
        const lines = trimmed
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        const allSceneIds = getAllCatalogScenes().map((s) => s.id);

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const upper = line.toUpperCase();
          let rawTagSceneId: string | null = null;
          let customDuration: number | undefined;
          let cameraMode: CameraMode | undefined;
          let grade: BeatGrade | undefined;

          const bracketMatch = /\[([^\]]+)\]/.exec(line);
          if (bracketMatch) {
            const tokens = bracketMatch[1]
              .split('|')
              .map((t) => t.trim())
              .filter(Boolean);

            for (const tok of tokens) {
              const durMatch = /^(\d+(?:\.\d+)?)\s*s?$/i.exec(tok);
              if (durMatch) {
                customDuration = clampBeatDuration(Number(durMatch[1]));
                continue;
              }
              const g = normalizeGrade(tok);
              if (g) {
                grade = g;
                continue;
              }
              const cam = normalizeCameraMode(tok);
              if (cam) {
                cameraMode = cam;
                continue;
              }
              const normalizedId = tok.toUpperCase().replace(/[\s-]+/g, '_');
              if (
                !rawTagSceneId &&
                (isForgeSceneId(normalizedId) || /^[A-Z0-9_]+$/.test(normalizedId))
              ) {
                rawTagSceneId = normalizedId;
              }
            }
          }

          const cleanedVo = line
            .replace(/^\s*(?:beat\s*\d+|#\d+)\s*/i, '')
            .replace(/\[[^\]]*\]\s*:?\s*/i, '')
            .trim();

          let matchedSceneId: SceneId = 'AWACS_SWEEP';
          let composedSceneSpec: SceneSpec | undefined;
          if (rawTagSceneId) {
            const resolved = resolveOrComposeBeatScene({
              sceneId: rawTagSceneId,
              narration: cleanedVo || undefined,
              cameraMode,
              beatIndex: i,
            });
            if (resolved.composedNew) composedCount += 1;
            matchedSceneId = resolved.def.id;
            composedSceneSpec = resolved.def.sceneSpec;
          } else {
            const found = allSceneIds.find((id) => upper.includes(id));
            if (found) {
              matchedSceneId = found;
            } else {
              const resolved = resolveOrComposeBeatScene({
                narration: cleanedVo || line,
                cameraMode,
                beatIndex: i,
              });
              if (resolved.composedNew) composedCount += 1;
              matchedSceneId = resolved.def.id;
              composedSceneSpec = resolved.def.sceneSpec;
            }
          }

          newShots.push({
            sceneId: matchedSceneId,
            beatNumber: i + 1,
            durationSec: customDuration,
            explicitDuration: customDuration !== undefined,
            cameraMode,
            grade,
            sceneSpec: composedSceneSpec,
            newspaperSpec: isNewspaperSceneId(matchedSceneId)
              ? buildNewspaperSpecForScene(matchedSceneId, cleanedVo || undefined)
              : undefined,
            chartSpec: isChartSceneId(matchedSceneId)
              ? buildChartSpecForScene(matchedSceneId, cleanedVo || undefined, undefined, nextThemes)
              : undefined,
            voText: cleanedVo || undefined,
          });
        }
      }

      if (newShots.length === 0) {
        newShots.push({ sceneId: 'AWACS_SWEEP', beatNumber: 1, voText: trimmed });
      }
      if (composedCount > 0) {
        setCatalogVersion((v) => v + 1);
      }

      const missingList = Array.from(missingSet);
      setMissingSceneIds(missingList);
      setShots(newShots);
      setMode('sequence');
      unlockPreviewSound();
      setPlaying(true);
      timeRef.current = 0;
      setPlanSource(sourceLabel);
      setActiveTab('preview');
      const pacedPreview = applyPacingToShots(newShots, pacing);
      const scaledTotal = shotListDuration(pacedPreview, pacing);
      setStatus(
        `Loaded ${newShots.length} beats (${scaledTotal.toFixed(1)}s${
          nextSilent ? ' · Silent' : ''
        })${composedCount > 0 ? ` · +${composedCount} custom 2.5D saved` : ''}${
          missingList.length ? ` · ${missingList.length} fallback` : ''
        }.`,
      );
    },
    [applyThemesUpdate, onStylePresetChange, pacing, showToast, silentExport, stopPreviewVo, unlockPreviewSound],
  );

  const handleLoadPastedScript = () => {
    loadTimelineFromText(pastedScript);
  };

  // Auto-load ?manifest=... passed via URL bridge
  const appliedInitialManifestRef = useRef<string | null>(null);
  useEffect(() => {
    if (!initialManifestText || appliedInitialManifestRef.current === initialManifestText) return;
    appliedInitialManifestRef.current = initialManifestText;
    setPastedScript(initialManifestText);
    setActiveTab('preview');
    loadTimelineFromText(initialManifestText);
  }, [initialManifestText, loadTimelineFromText]);

  const togglePlayPreview = () => {
    const next = !playing;
    if (next) {
      singleSfxCycleRef.current = '';
      activeVoBeatRef.current = -1;
      unlockPreviewSound();
    } else {
      stopPreviewVo(true);
    }
    setPlaying(next);
  };

  const togglePreviewMute = () => {
    const nextMuted = !previewMuted;
    setPreviewMuted(nextMuted);
    previewMutedRef.current = nextMuted;
    if (nextMuted) {
      stopPreviewVo(true);
    } else {
      singleSfxCycleRef.current = '';
      activeVoBeatRef.current = -1;
      unlockPreviewSound(false);
    }
  };

  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${String(def.index).padStart(2, '0')}_${sceneId.toLowerCase()}.png`;
    a.click();
  };

  const cancelExport = () => {
    batchCancelledRef.current = true;
    batchPausedRef.current = false;
    exportAbortRef.current?.abort();
  };

  const toggleBatchPause = () => {
    const next = !batchPausedRef.current;
    batchPausedRef.current = next;
    setBatch((prev) => ({ ...prev, paused: next }));
    setStatus(next ? 'Batch paused — finishing current clip…' : 'Resuming batch extraction…');
  };

  const exportMp4 = async () => {
    if (exportingRef.current) return;
    stopPreviewVo();
    const activeShots: ShotCue[] =
      mode === 'sequence' && pacedShots.length
        ? pacedShots
        : [{ sceneId, durationSec: singleSceneDuration }];
    const ctrl = new AbortController();
    exportAbortRef.current = ctrl;
    setExporting(true);
    setExportProgress(0.01);
    setStatus(silentExport ? 'Starting 60fps Silent Video-Only MP4 export…' : 'Starting 60fps MP4+AAC export…');

    try {
      const res = await exportProductionMp4({
        shots: activeShots,
        themes: themesRef.current,
        fps: 60,
        pacing: pacingRef.current,
        voxStyle: voxStyleRef.current,
        scenarioId: activeScenarioRef.current,
        burnInCaptions,
        silent: silentExport,
        audioPreset,
        signal: ctrl.signal,
        onProgress: (p) => {
          setExportProgress(p.progress);
          setStatus(p.message);
        },
      });

      if (lastMp4UrlRef.current) {
        URL.revokeObjectURL(lastMp4UrlRef.current);
      }
      const filename =
        mode === 'sequence' && pacedShots.length
          ? `${theaterId}_${pacing}_${pacedShots.length}beats_60fps.mp4`
          : `${String(def.index).padStart(2, '0')}_${sceneId}.mp4`;
      const url = triggerBrowserDownload(res.blob, filename);
      lastMp4UrlRef.current = url;
      setLastDownload({ url, filename });

      setStatus(
        `MP4 ready · ${res.durationSec}s @ ${res.fps}fps · ${res.videoCodec}${
          res.audioCodec ? ` + ${res.audioCodec}` : ' (silent)'
        } · ${(res.blob.size / (1024 * 1024)).toFixed(2)} MB`,
      );
    } catch (err) {
      setStatus(
        ctrl.signal.aborted
          ? 'Export cancelled.'
          : `MP4 export failed: ${err instanceof Error ? err.message : 'WebCodecs error'}`,
      );
    } finally {
      exportAbortRef.current = null;
      setExporting(false);
    }
  };

  /**
   * Render Batch Grid (Per-Beat Clips):
   * Encodes every beat in the active N-beat timeline individually at 1080x1920 @ 60fps
   * and saves each beat into ClipVaultDrawer for preview or Download All (.zip).
   */
  const runRenderBatchGrid = async () => {
    if (exportingRef.current) return;
    stopPreviewVo();

    const queue: ShotCue[] =
      pacedShots.length > 0
        ? pacedShots
        : [{ sceneId, beatNumber: 1, durationSec: singleSceneDuration }];
    if (!queue.length) return;

    batchCancelledRef.current = false;
    batchPausedRef.current = false;
    setExporting(true);
    setBatch({
      active: true,
      mode: 'grid',
      paused: false,
      currentIndex: 1,
      total: queue.length,
      currentLabel: getSceneById(queue[0].sceneId).label,
      clipProgress: 0,
      completedCount: 0,
    });

    let completed = 0;
    try {
      for (let i = 0; i < queue.length; i++) {
        while (batchPausedRef.current && !batchCancelledRef.current) {
          setStatus(`Batch Grid paused at Beat ${i + 1}/${queue.length}`);
          await new Promise<void>((r) => setTimeout(r, 200));
        }
        if (batchCancelledRef.current) break;

        const beat = queue[i];
        const sDef = getSceneById(beat.sceneId);
        const beatDur =
          beat.durationSec ??
          resolvePacedDuration(sDef.durationSec, pacingRef.current, beat.voBuffer?.duration);
        const ctrl = new AbortController();
        exportAbortRef.current = ctrl;

        setBatch({
          active: true,
          mode: 'grid',
          paused: batchPausedRef.current,
          currentIndex: i + 1,
          total: queue.length,
          currentLabel: sDef.label,
          clipProgress: 0,
          completedCount: completed,
        });
        setStatus(`Rendering Batch Grid: Beat ${i + 1}/${queue.length} — ${sDef.label}`);

        const beatThemes = resolveShotThemes(beat, themesRef.current);
        const res = await exportProductionMp4({
          shots: [{ ...beat, durationSec: beatDur }],
          themes: beatThemes,
          fps: 60,
          seed: 0x517cc1b7 + (i + 1) * 7919,
          pacing: pacingRef.current,
          voxStyle: voxStyleRef.current,
          scenarioId: activeScenarioRef.current,
          burnInCaptions,
          silent: silentExport,
          audioPreset,
          signal: ctrl.signal,
          onProgress: (p) => {
            setBatch((prev) => ({
              ...prev,
              clipProgress: p.progress,
            }));
            setExportProgress((i + p.progress) / queue.length);
          },
        });

        const thumbnailUrl = renderSceneThumbnail(beat.sceneId, beatThemes, 270, 480, {
          durationOverride: beatDur,
          pacing: pacingRef.current,
          voxStyle: voxStyleRef.current,
          scenarioId: activeScenarioRef.current,
          burnInCaptions,
          cameraMode: beat.cameraMode,
          grade: beat.grade,
          sceneSpec: beat.sceneSpec,
          mapSpec: beat.mapSpec,
          newspaperSpec: beat.newspaperSpec,
          chartSpec: beat.chartSpec,
          titleOverride: beat.voText ? activeVoCaptionChunk(beat.voText, beatDur * 0.4, beatDur) : '',
          subtitleOverride: '',
        });

        const camMode = normalizeCameraMode(beat.cameraMode) ?? 'PAN_CLASH';
        const opticsMode: OpticsMode =
          beat.grade === 'NVG_GREEN'
            ? 'NVG_GREEN'
            : beat.grade === 'FLIR_WHOT'
              ? 'FLIR_WHOT'
              : 'TAC_COLOR';
        const clip: CapturedClip = {
          id: `beat_${String(i + 1).padStart(2, '0')}_${beat.sceneId}_${Date.now()}_${Math.random()
            .toString(36)
            .slice(2, 6)}`,
          scenarioId: activeScenarioRef.current,
          scenarioName: `Beat ${i + 1}/${queue.length} · ${sDef.label}`,
          cameraMode: camMode,
          opticsMode,
          shotTag: `B${String(i + 1).padStart(2, '0')}_${beat.sceneId}`,
          createdAt: Date.now(),
          durationSec: res.durationSec,
          sizeBytes: res.blob.size,
          blob: res.blob,
          url: URL.createObjectURL(res.blob),
          thumbnailUrl,
          autoCaptured: false,
          extension: 'mp4',
          fps: 60,
          telemetry: {
            version: '2.0',
            biomeId: activeScenarioRef.current,
            biomeName: sDef.label,
            cameraMode: camMode,
            opticsMode,
            fps: 60,
            totalFrames: res.totalFrames,
            durationSec: res.durationSec,
            recordedAt: new Date().toISOString(),
            sfx_cues: [],
            telemetry_025s: [],
            frames: [],
          },
        };

        onAddClipToVault?.(clip);
        completed += 1;
        clearPooledExportCanvases();
        exportAbortRef.current = null;

        setBatch((prev) => ({
          ...prev,
          completedCount: completed,
          clipProgress: 1,
        }));

        if (i + 1 < queue.length && !batchCancelledRef.current) {
          await new Promise<void>((r) => setTimeout(r, 140));
        }
      }

      setStatus(
        batchCancelledRef.current
          ? `Batch Grid cancelled after ${completed}/${queue.length} beats.`
          : `Batch Grid complete: ${completed}/${queue.length} beat clips added to Vault.`,
      );
    } catch (err) {
      setStatus(
        batchCancelledRef.current
          ? `Batch Grid cancelled after ${completed}/${queue.length} beats.`
          : `Batch Grid failed at Beat ${completed + 1}: ${err instanceof Error ? err.message : 'WebCodecs error'}`,
      );
    } finally {
      exportAbortRef.current = null;
      batchPausedRef.current = false;
      clearPooledExportCanvases();
      setBatch((prev) => ({ ...prev, active: false, paused: false }));
      setExporting(false);
      setExportProgress(0);
    }
  };

  /**
   * Auto-Batch Sequential Scene Extractor (All catalog scenes or Current Group):
   * Encodes one clip at a time on the pooled canvas, downloads it immediately,
   * revokes its blob URL, clears pooled buffers, and yields 220ms between clips
   * so Android Chrome / mobile browsers never exhaust memory.
   */
  const runBatchExtract = async (scope: 'all' | 'group') => {
    if (exportingRef.current) return;
    stopPreviewVo();

    const queue = scope === 'all' ? getAllCatalogScenes() : scenesInGroup(batchGroup);
    if (!queue.length) return;

    batchCancelledRef.current = false;
    batchPausedRef.current = false;
    setExporting(true);
    setBatch({
      active: true,
      mode: 'catalog',
      paused: false,
      currentIndex: 1,
      total: queue.length,
      currentLabel: queue[0].label,
      clipProgress: 0,
      completedCount: 0,
    });

    let completed = 0;
    try {
      for (let i = 0; i < queue.length; i++) {
        while (batchPausedRef.current && !batchCancelledRef.current) {
          setStatus(`Paused at Scene ${i + 1} / ${queue.length} — ${queue[i].label}`);
          await new Promise<void>((r) => setTimeout(r, 200));
        }
        if (batchCancelledRef.current) break;

        const item = queue[i];
        const clipDur = resolvePacedDuration(item.durationSec, pacingRef.current);
        const ctrl = new AbortController();
        exportAbortRef.current = ctrl;

        setBatch({
          active: true,
          mode: 'catalog',
          paused: batchPausedRef.current,
          currentIndex: i + 1,
          total: queue.length,
          currentLabel: item.label,
          clipProgress: 0,
          completedCount: completed,
        });
        setStatus(`Scene ${i + 1} / ${queue.length} — ${item.label}`);

        const res = await exportProductionMp4({
          shots: [{ sceneId: item.id, durationSec: clipDur }],
          themes: themesRef.current,
          fps: 60,
          seed: 0x517cc1b7 + item.index * 9973,
          pacing: pacingRef.current,
          voxStyle: voxStyleRef.current,
          scenarioId: activeScenarioRef.current,
          burnInCaptions,
          silent: silentExport,
          audioPreset,
          signal: ctrl.signal,
          onProgress: (p) => {
            setBatch((prev) => ({
              ...prev,
              clipProgress: p.progress,
            }));
            setExportProgress((i + p.progress) / queue.length);
          },
        });

        const filename = `${String(item.index).padStart(2, '0')}_${item.id}.mp4`;
        const url = triggerBrowserDownload(res.blob, filename);
        completed += 1;

        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        clearPooledExportCanvases();
        exportAbortRef.current = null;

        setBatch((prev) => ({
          ...prev,
          completedCount: completed,
          clipProgress: 1,
        }));

        if (i + 1 < queue.length && !batchCancelledRef.current) {
          await new Promise<void>((r) => setTimeout(r, 220));
        }
      }

      setStatus(
        batchCancelledRef.current
          ? `Batch cancelled after ${completed} / ${queue.length} clips.`
          : `Extracted ${completed} / ${queue.length} MP4 clips successfully.`,
      );
    } catch (err) {
      setStatus(
        batchCancelledRef.current
          ? `Batch cancelled after ${completed} / ${queue.length} clips.`
          : `Batch stopped at clip ${completed + 1}: ${err instanceof Error ? err.message : 'WebCodecs error'}`,
      );
    } finally {
      exportAbortRef.current = null;
      batchPausedRef.current = false;
      clearPooledExportCanvases();
      setBatch((prev) => ({ ...prev, active: false, paused: false }));
      setExporting(false);
      setExportProgress(0);
    }
  };

  if (!open) return null;

  const blueCountry = getCountryByThemeId(localThemes.blue.id);
  const redCountry = getCountryByThemeId(localThemes.red.id);
  const blueFlag = getFlagDescriptorForTheme(localThemes.blue);
  const redFlag = getFlagDescriptorForTheme(localThemes.red);
  const currentGroupScenes = scenesInGroup(batchGroup);

  const stageTitle =
    mode === 'sequence' && pacedShots.length
      ? `Sequence · ${pacedShots.length} beats`
      : `${String(def.index).padStart(2, '0')} · ${def.label}`;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#060911]/98 text-slate-100 backdrop-blur-md">
      {/* Compact Header */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#080c16] px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <h2 className="truncate text-sm font-semibold tracking-wide text-white whitespace-nowrap">
            Production Studio
          </h2>
          <span className="hidden truncate text-xs text-slate-400 sm:inline">
            {allCatalogScenes.length} Scenes · {localThemes.blue.name} vs {localThemes.red.name}
            {planSource ? ` · ${planSource}` : ''}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] shrink-0 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-slate-200 transition hover:bg-white/15"
        >
          Close
        </button>
      </header>

      {/* Inline Toast (Missing GEMINI_API_KEY / API Errors) */}
      {toast && (
        <div
          role="alert"
          className={`flex items-center justify-between gap-2 border-b px-3 py-2 text-xs sm:px-4 ${
            toast.kind === 'error'
              ? 'border-rose-500/40 bg-rose-950/90 text-rose-100'
              : 'border-sky-500/40 bg-sky-950/90 text-sky-100'
          }`}
        >
          <span className="min-w-0 flex-1 break-words">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss message"
            className="shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold hover:bg-white/15"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3-Step Mobile-First Navigation Bar */}
      <nav
        aria-label="Production Studio Steps"
        className="grid shrink-0 grid-cols-3 gap-1.5 border-b border-white/10 bg-[#070b14] p-2 sm:px-4"
      >
        {(
          [
            { id: 'build', label: '1. Paste / Scenes' },
            { id: 'preview', label: '2. Live Preview' },
            { id: 'export', label: '3. Render & Export' },
          ] as Array<{ id: StudioTabId; label: string }>
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] truncate rounded-lg px-2 text-xs font-semibold transition ${
                active
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Main Responsive Workspace: Desktop 2-column (stage always accessible), Mobile focused per-step */}
      <div className="min-h-0 flex-1 overflow-y-auto lg:flex lg:overflow-hidden">
        {/* Live Preview Stage (Focused in Step 2 on Mobile, Always visible Left Column on Desktop; kept mounted so drawFrame never drops) */}
        <aside
          className={
            activeTab === 'preview'
              ? 'shrink-0 border-b border-white/10 bg-[#080d18] px-3 py-2.5 lg:flex lg:w-[356px] lg:flex-col lg:items-center lg:gap-3 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:bg-[#070b14] lg:p-4'
              : 'hidden lg:flex lg:w-[356px] lg:shrink-0 lg:flex-col lg:items-center lg:gap-3 lg:overflow-y-auto lg:border-r lg:border-white/10 lg:bg-[#070b14] lg:p-4'
          }
        >
          <div className="flex w-full flex-col items-center gap-2.5">
            <canvas
              ref={canvasRef}
              width={PRODUCTION_W}
              height={PRODUCTION_H}
              className="aspect-[9/16] h-[36vh] min-h-[200px] max-h-[340px] w-auto shrink-0 rounded-xl border border-white/15 bg-black shadow-2xl lg:h-auto lg:max-h-[470px] lg:w-full lg:max-w-[264px]"
            />

            {/* Single Transport Bar with ONE Audio Mute/Unmute toggle */}
            <div className="flex w-full min-w-0 flex-col gap-2">
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={togglePlayPreview}
                  className="min-h-[40px] min-w-0 truncate rounded-lg bg-white/10 px-2 text-xs font-medium text-white transition hover:bg-white/20 disabled:opacity-40"
                >
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={togglePreviewMute}
                  className={`min-h-[40px] min-w-0 truncate rounded-lg px-2 text-xs font-medium transition disabled:opacity-40 ${
                    previewMuted
                      ? 'bg-white/5 text-slate-400 hover:bg-white/15'
                      : 'bg-sky-500/25 text-sky-200 hover:bg-sky-500/35'
                  }`}
                >
                  {previewMuted ? 'Unmute' : 'Audio On'}
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={exportPng}
                  className="min-h-[40px] min-w-0 truncate rounded-lg bg-white/10 px-2 text-xs font-medium text-white transition hover:bg-white/20 disabled:opacity-40"
                >
                  PNG
                </button>
              </div>

              <div className="space-y-1">
                <input
                  ref={scrubberRef}
                  type="range"
                  min={0}
                  max={total}
                  step={0.02}
                  defaultValue={0}
                  disabled={exporting}
                  onChange={(e) => {
                    setPlaying(false);
                    stopPreviewVo();
                    timeRef.current = Number(e.target.value);
                    drawFrame();
                  }}
                  className="w-full accent-sky-400"
                  aria-label="Timeline Scrubber"
                />
                <div className="flex items-center justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                  <span className="truncate">{stageTitle}</span>
                  <span className="shrink-0">{total.toFixed(1)}s</span>
                </div>
              </div>

              {(exporting || planning) && exportProgress > 0 && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-150"
                    style={{ width: `${Math.round(exportProgress * 100)}%` }}
                  />
                </div>
              )}

              {status && (
                <p className="truncate text-center font-mono text-[10px] text-slate-300 tabular-nums lg:whitespace-normal">
                  {status}
                </p>
              )}
            </div>
          </div>
        </aside>

        {/* Right / Main Step Content */}
        <main className="flex min-w-0 flex-1 flex-col lg:overflow-y-auto">
          <div className="flex-1 space-y-4 p-3 pb-8 sm:p-4">
            {/* STEP 1: PASTE JSON / PICK SCENES */}
            {activeTab === 'build' && (
              <div className="space-y-4">
                {/* Screenplay / JSON Manifest Paste */}
                <section className="space-y-2.5 rounded-xl border border-sky-500/30 bg-sky-950/15 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-sky-200">
                        Paste JSON Manifest or Script
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Supports root/beat flags, Vox mapSpec globe beats, self-built sceneSpec, sfx &amp; cameraMode
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const sample = `{
  "title": "LADAKH AIR & ARMOR CORRIDOR",
  "theaterLabel": "INDIA vs PAKISTAN // LAC SECTOR",
  "flags": ["INDIA", "PAKISTAN"],
  "theater": "ladakh",
  "stylePreset": "BORDERLANDS_INK",
  "silent": false,
  "beats": [
    {
      "mapSpec": { "from": "INDIA", "to": "PAKISTAN", "unit": "troop_jet", "label": "TEJAS / RAFALE SCRAMBLE CORRIDOR" },
      "durationSec": 2.6,
      "sfx": "jet_flyby"
    },
    { "sceneId": "DOGFIGHT_FLARES", "durationSec": 2.4, "cameraMode": "JET_CLOSEUP", "sfx": "jet_flyby" },
    { "sceneId": "SAM_DISH_LOCK", "durationSec": 2.5, "cameraMode": "MISSILE_TRACK", "sfx": "missile_launch" },
    {
      "sceneId": "HIGH_PASS_ARTILLERY_CREW",
      "narration": "Crews load howitzers along the frozen mountain ridge at dusk.",
      "sceneSpec": {
        "environment": "mountain",
        "light": "dusk",
        "actors": [
          { "kind": "person", "side": "blue", "x": 0.32, "y": 0.72, "pose": "aim", "label": "SPOTTER" },
          { "kind": "tank", "side": "blue", "x": 0.56, "y": 0.74 },
          { "kind": "jet", "side": "blue", "x": 0.75, "y": 0.30 }
        ],
        "fx": ["smoke", "radar_ring", "sparks"]
      },
      "durationSec": 2.8,
      "cameraMode": "PAN_CLASH",
      "sfx": "tank_cannon"
    }
  ]
}`;
                        setPastedScript(sample);
                      }}
                      className="min-h-[34px] rounded border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/20"
                    >
                      Insert Sample JSON
                    </button>
                  </div>

                  <textarea
                    value={pastedScript}
                    onChange={(e) => setPastedScript(e.target.value)}
                    placeholder={`Paste JSON manifest ({ "flags": ["INDIA", "PAKISTAN"], "beats": [...] }) or script lines...`}
                    className="h-24 w-full rounded-xl border border-white/15 bg-black/45 p-3 font-mono text-xs text-white placeholder:text-slate-400 outline-none focus:border-sky-400"
                  />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadPastedScript}
                      disabled={!pastedScript.trim() || exporting}
                      className="min-h-[44px] flex-1 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
                    >
                      Load &amp; Preview Timeline
                    </button>
                  </div>

                  {missingSceneIds.length > 0 && (
                    <div className="space-y-1.5 rounded-xl border border-amber-400/50 bg-amber-950/35 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-amber-200">
                          Fallback Scenes ({missingSceneIds.length})
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(missingSceneIds.join(', '));
                            setCopiedMissing(true);
                            window.setTimeout(() => setCopiedMissing(false), 1800);
                          }}
                          className="rounded-md border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-500/30"
                        >
                          {copiedMissing ? 'Copied!' : 'Copy Missing IDs'}
                        </button>
                      </div>
                      <div className="select-all break-words rounded-lg bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-amber-300">
                        {missingSceneIds.join(', ')}
                      </div>
                    </div>
                  )}
                </section>

                {/* Matchup Countries & Style Bar (Compact + Expandable) */}
                <section className="space-y-3 rounded-xl border border-white/10 bg-slate-900/55 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-200">
                      Flags, Theater &amp; Style
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowAdvancedBuild((v) => !v)}
                      className="min-h-[34px] rounded-lg border border-white/15 bg-white/5 px-2.5 text-[11px] font-medium text-slate-300 hover:bg-white/15"
                    >
                      {showAdvancedBuild ? 'Hide Options' : 'More Style / Pacing'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => {
                        setCountryPickerSide('blue');
                        setCountryQuery('');
                      }}
                      className="flex min-h-[46px] items-center justify-between gap-2 rounded-xl border border-sky-400/35 bg-sky-950/35 px-3 py-1.5 text-left transition hover:bg-sky-900/40 disabled:opacity-45"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <MiniFlagSvg
                          flag={blueFlag}
                          fallbackPrimary={localThemes.blue.primary}
                          fallbackAccent={localThemes.blue.armorHighlight}
                        />
                        <div className="min-w-0">
                          <div className="text-[10px] font-medium text-sky-300">
                            {blueCountry?.iso ?? (localThemes.blue.id === 'nato' ? 'NATO' : 'SIDE A')}
                          </div>
                          <div className="truncate text-xs font-semibold text-white">
                            {localThemes.blue.name}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">Pick</span>
                    </button>

                    <button
                      type="button"
                      disabled={exporting}
                      onClick={handleSwapSides}
                      className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-semibold text-slate-100 transition hover:bg-white/15 disabled:opacity-45"
                    >
                      <span aria-hidden="true">⇄</span>
                      <span>Swap</span>
                    </button>

                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => {
                        setCountryPickerSide('red');
                        setCountryQuery('');
                      }}
                      className="flex min-h-[46px] items-center justify-between gap-2 rounded-xl border border-rose-400/35 bg-rose-950/35 px-3 py-1.5 text-left transition hover:bg-rose-900/40 disabled:opacity-45"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <MiniFlagSvg
                          flag={redFlag}
                          fallbackPrimary={localThemes.red.primary}
                          fallbackAccent={localThemes.red.armorHighlight}
                        />
                        <div className="min-w-0">
                          <div className="text-[10px] font-medium text-rose-300">
                            {redCountry?.iso ?? (localThemes.red.id === 'nato' ? 'NATO' : 'SIDE B')}
                          </div>
                          <div className="truncate text-xs font-semibold text-white">
                            {localThemes.red.name}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">Pick</span>
                    </button>
                  </div>

                  {/* Quick-Pick Country & Alliance Flag Presets */}
                  <div className="grid grid-cols-1 gap-2 border-t border-white/10 pt-2 sm:grid-cols-2">
                    {(['blue', 'red'] as Faction[]).map((side) => (
                      <div key={side} className="space-y-1">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                          {side === 'blue' ? 'Force A' : 'Force B'} Quick Flags
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {NAMED_FACTION_OPTIONS.map((opt) => {
                            const selected = localThemes[side].id === opt.theme.id;
                            return (
                              <button
                                key={`${side}-${opt.key}`}
                                type="button"
                                disabled={exporting}
                                onClick={() =>
                                  applyThemesUpdate({
                                    ...themesRef.current,
                                    [side]: opt.theme,
                                  })
                                }
                                className={`flex h-7 items-center gap-1 rounded-md border px-1.5 text-[11px] font-medium transition ${
                                  selected
                                    ? 'border-sky-400 bg-sky-500/20 text-white'
                                    : 'border-white/10 bg-black/35 text-slate-300 hover:bg-white/10'
                                }`}
                              >
                                <MiniFlagSvg
                                  flag={opt.flag}
                                  fallbackPrimary={opt.theme.primary}
                                  fallbackAccent={opt.theme.armorHighlight}
                                  className="h-3 w-4 shrink-0 rounded-[1px]"
                                />
                                <span>{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  {showAdvancedBuild && (
                    <div className="space-y-3 border-t border-white/10 pt-3">
                      <div>
                        <div className="mb-1.5 text-[11px] font-medium text-slate-300">Theater</div>
                        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                          {PRODUCTION_THEATERS.map((th) => {
                            const active = theaterId === th.id;
                            return (
                              <button
                                key={th.id}
                                type="button"
                                disabled={exporting}
                                onClick={() => handleSelectTheater(th.id)}
                                className={`min-h-[38px] truncate rounded-lg border px-2 text-xs font-medium transition ${
                                  active
                                    ? 'border-amber-400/75 bg-amber-500/20 text-amber-100'
                                    : 'border-white/10 bg-black/30 text-slate-300 hover:bg-white/10'
                                }`}
                              >
                                {th.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1.5 text-[11px] font-medium text-slate-300">4-Theme Style Pack</div>
                        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                          {STYLE_PRESETS.map((preset) => {
                            const active = (voxStyle.stylePreset ?? 'BORDERLANDS_INK') === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                disabled={exporting}
                                onClick={() => handleSelectStylePreset(preset.id)}
                                className={`flex min-h-[42px] items-center gap-2 rounded-lg border px-2.5 text-left text-xs transition ${
                                  active
                                    ? 'border-sky-400 bg-sky-500/20 text-white'
                                    : 'border-white/10 bg-black/35 text-slate-200 hover:bg-white/10'
                                }`}
                              >
                                <span
                                  className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/25"
                                  style={{ backgroundColor: preset.swatches[1] ?? preset.swatches[0] }}
                                />
                                <span className="truncate font-medium">{preset.shortLabel}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <div className="mb-1 text-[11px] font-medium text-slate-300">
                            Pacing ({PACING_PRESETS[pacing].rangeLabel})
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {PACING_ORDER.map((id) => {
                              const p = PACING_PRESETS[id];
                              const active = pacing === id;
                              return (
                                <button
                                  key={id}
                                  type="button"
                                  disabled={exporting}
                                  onClick={() => setPacing(id)}
                                  className={`min-h-[36px] truncate rounded-lg border px-1.5 text-[11px] font-medium transition ${
                                    active
                                      ? 'border-sky-400/80 bg-sky-500/20 text-white'
                                      : 'border-white/10 bg-black/30 text-slate-300 hover:bg-white/10'
                                  }`}
                                >
                                  {p.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <div className="mb-1 text-[11px] font-medium text-slate-300">Badge &amp; Transition</div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <select
                              value={voxStyle.badgeStyle}
                              disabled={exporting}
                              onChange={(e) =>
                                setVoxStyle((prev) => ({
                                  ...prev,
                                  badgeStyle: e.target.value as FactionBadgeStyle,
                                }))
                              }
                              className="min-h-[36px] rounded-lg border border-white/15 bg-black/55 px-2 text-xs text-white"
                            >
                              {BADGE_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <select
                              value={voxStyle.transitionStyle}
                              disabled={exporting}
                              onChange={(e) =>
                                setVoxStyle((prev) => ({
                                  ...prev,
                                  transitionStyle: e.target.value as SceneTransitionStyle,
                                }))
                              }
                              className="min-h-[36px] rounded-lg border border-white/15 bg-black/55 px-2 text-xs text-white"
                            >
                              {TRANSITION_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </section>

                {/* Custom Unit Loadout Customization Panels */}
                <section className="space-y-3 rounded-xl border border-white/10 bg-slate-900/55 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-xs font-semibold text-slate-200">
                        Custom Unit Loadout Panels
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        {`${localThemes.blue.name}: ${
                          countCustomHardwareOverrides(localThemes.blue) > 0
                            ? `${countCustomHardwareOverrides(localThemes.blue)} custom`
                            : 'native'
                        } · ${localThemes.red.name}: ${
                          countCustomHardwareOverrides(localThemes.red) > 0
                            ? `${countCustomHardwareOverrides(localThemes.red)} custom`
                            : 'native'
                        }`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowLoadoutPanels((v) => !v)}
                      className="min-h-[34px] rounded-lg border border-white/15 bg-white/5 px-2.5 text-[11px] font-medium text-slate-300 hover:bg-white/15"
                    >
                      {showLoadoutPanels ? 'Hide Loadouts' : 'Customize Hardware'}
                    </button>
                  </div>

                  {showLoadoutPanels && (
                    <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                      {(['blue', 'red'] as Faction[]).map((side) => {
                        const theme = localThemes[side];
                        const flag = side === 'blue' ? blueFlag : redFlag;
                        const activeHw = resolveCountryHardware(theme);
                        const nativeHw = COUNTRY_HARDWARE_PROFILES[resolveCountryHardwareKey(theme)];
                        const overrideCount = countCustomHardwareOverrides(theme);
                        const isBlue = side === 'blue';

                        const slotConfigs: Array<{
                          slot: HardwareSlotKey;
                          label: string;
                          options: Array<{ id: string; label: string }>;
                        }> = [
                          { slot: 'fighter', label: 'Fighter Jet', options: HARDWARE_LOADOUT_OPTIONS.fighter },
                          { slot: 'tank', label: 'Main Battle Tank', options: HARDWARE_LOADOUT_OPTIONS.tank },
                          { slot: 'sam', label: 'Air Defense (SAM)', options: HARDWARE_LOADOUT_OPTIONS.sam },
                          { slot: 'missile', label: 'Strike Missile', options: HARDWARE_LOADOUT_OPTIONS.missile },
                          { slot: 'ship', label: 'Capital Ship', options: HARDWARE_LOADOUT_OPTIONS.ship },
                          { slot: 'sub', label: 'Submarine', options: HARDWARE_LOADOUT_OPTIONS.sub },
                          { slot: 'bomber', label: 'Heavy Bomber', options: HARDWARE_LOADOUT_OPTIONS.bomber },
                        ];

                        return (
                          <div
                            key={side}
                            className={`space-y-2.5 rounded-xl border p-3 ${
                              isBlue
                                ? 'border-sky-400/25 bg-sky-950/20'
                                : 'border-rose-400/25 bg-rose-950/20'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <MiniFlagSvg
                                  flag={flag}
                                  fallbackPrimary={theme.primary}
                                  fallbackAccent={theme.armorHighlight}
                                  className="h-4 w-6 shrink-0 rounded-[2px]"
                                />
                                <div className="min-w-0">
                                  <div
                                    className={`text-[10px] font-semibold uppercase tracking-wider ${
                                      isBlue ? 'text-sky-300' : 'text-rose-300'
                                    }`}
                                  >
                                    {isBlue ? 'Force A Deployment' : 'Force B Deployment'}
                                  </div>
                                  <div className="truncate text-xs font-semibold text-white">
                                    {theme.name} · {overrideCount > 0 ? `${overrideCount} custom` : 'Native arsenal'}
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={exporting || overrideCount === 0}
                                onClick={() => handleResetHardware(side)}
                                className="min-h-[30px] rounded-lg border border-white/15 bg-black/35 px-2.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
                              >
                                Reset Native
                              </button>
                            </div>

                            <div className="flex flex-wrap gap-1">
                              {TACTICAL_LOADOUT_DOCTRINES.map((doctrine) => {
                                const isNativeDoctrine = doctrine.id === 'native';
                                const isDoctrineMatch = isNativeDoctrine
                                  ? overrideCount === 0
                                  : (Object.keys(doctrine.loadout) as HardwareSlotKey[]).every(
                                      (k) => activeHw[k] === doctrine.loadout[k],
                                    );
                                return (
                                  <button
                                    key={`${side}-${doctrine.id}`}
                                    type="button"
                                    disabled={exporting}
                                    onClick={() => handleApplyDoctrine(side, doctrine.loadout)}
                                    className={`min-h-[28px] rounded-md border px-2 text-[10px] font-medium transition ${
                                      isDoctrineMatch
                                        ? isBlue
                                          ? 'border-sky-400/70 bg-sky-500/20 text-white'
                                          : 'border-rose-400/70 bg-rose-500/20 text-white'
                                        : 'border-white/10 bg-black/35 text-slate-300 hover:bg-white/10'
                                    }`}
                                  >
                                    {doctrine.label}
                                  </button>
                                );
                              })}
                            </div>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {slotConfigs.map(({ slot, label, options }) => {
                                const currentVal = activeHw[slot];
                                const isCustomized = currentVal !== nativeHw[slot];
                                return (
                                  <label key={`${side}-${slot}`} className="block space-y-1">
                                    <div className="flex items-center justify-between gap-1 text-[10px] font-medium text-slate-300">
                                      <span>{label}</span>
                                      {isCustomized && (
                                        <span className={isBlue ? 'text-sky-300' : 'text-rose-300'}>
                                          Custom
                                        </span>
                                      )}
                                    </div>
                                    <select
                                      value={currentVal}
                                      disabled={exporting}
                                      onChange={(e) => handleHardwareSlotChange(side, slot, e.target.value)}
                                      className={`min-h-[36px] w-full rounded-lg border px-2 text-[11px] text-white outline-none transition ${
                                        isCustomized
                                          ? isBlue
                                            ? 'border-sky-400/60 bg-slate-950/90'
                                            : 'border-rose-400/60 bg-slate-950/90'
                                          : 'border-white/15 bg-black/55'
                                      }`}
                                    >
                                      {options.map((opt) => (
                                        <option key={opt.id} value={opt.id}>
                                          {opt.id === nativeHw[slot] ? `${opt.label} ★` : opt.label}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Forge Vignette Builder */}
                <section className="space-y-2 rounded-xl border border-amber-500/35 bg-amber-950/15 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-amber-200">
                      Forge Vignette Builder (2.5D Live Sim)
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={exporting}
                        onClick={() => {
                          const forgedId = formatForgeSceneId(forgeMapId, forgeUnitA, forgeUnitB);
                          const fDef = getSceneById(forgedId);
                          stopPreviewVo(true);
                          unlockPreviewSound();
                          setSceneId(forgedId);
                          setMode('scene');
                          setPlaying(true);
                          timeRef.current = 0;
                          triggerSustainSceneAudition(fDef);
                          setActiveTab('preview');
                        }}
                        className="min-h-[34px] rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30 disabled:opacity-45"
                      >
                        Preview Forge
                      </button>
                      <button
                        type="button"
                        disabled={exporting}
                        onClick={() => {
                          const forgedId = formatForgeSceneId(forgeMapId, forgeUnitA, forgeUnitB);
                          const fDef = getSceneById(forgedId);
                          setShots((prev) => [
                            ...prev,
                            {
                              sceneId: forgedId,
                              beatNumber: prev.length + 1,
                              durationSec: 4.5,
                              explicitDuration: true,
                              cameraMode: 'PAN_CLASH',
                              grade: 'STANDARD',
                            },
                          ]);
                          setMode('sequence');
                          unlockPreviewSound();
                          setPlaying(true);
                          timeRef.current = 0;
                          triggerSustainSceneAudition(fDef);
                          setStatus(`Added Forge beat: ${fDef.label}`);
                        }}
                        className="min-h-[34px] rounded-lg bg-amber-500 px-2.5 text-[11px] font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-45"
                      >
                        + Add Beat
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                    <label className="flex flex-col gap-1 text-[10px] text-slate-400">
                      <span>Map</span>
                      <select
                        value={forgeMapId}
                        onChange={(e) => setForgeMapId(e.target.value as ForgeMapId)}
                        className="min-h-[36px] rounded-lg border border-white/15 bg-black/55 px-2 text-xs text-white outline-none focus:border-amber-400"
                      >
                        {FORGE_MAPS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-[10px] text-sky-300">
                      <span>Side A ({localThemes.blue.name})</span>
                      <select
                        value={forgeUnitA}
                        onChange={(e) => setForgeUnitA(e.target.value as ForgeUnitPreset)}
                        className="min-h-[36px] rounded-lg border border-sky-400/35 bg-black/55 px-2 text-xs text-white outline-none focus:border-sky-400"
                      >
                        {FORGE_UNITS.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-[10px] text-rose-300">
                      <span>Side B ({localThemes.red.name})</span>
                      <select
                        value={forgeUnitB}
                        onChange={(e) => setForgeUnitB(e.target.value as ForgeUnitPreset)}
                        className="min-h-[36px] rounded-lg border border-rose-400/35 bg-black/55 px-2 text-xs text-white outline-none focus:border-rose-400"
                      >
                        {FORGE_UNITS.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </section>

                {/* Sustain Scenes Browser + Swipe Carousel (Fires mapped SFX on tap OR scroll!) */}
                <section className="space-y-3 rounded-xl border border-white/10 bg-slate-900/55 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-200">
                      Sustain Scenes ({filteredScenes.length})
                    </h3>
                    <span className="text-[10px] text-slate-400">
                      Tap or scroll to audition SFX
                    </span>
                  </div>

                  {/* Horizontal Snap Carousel with Scroll + Tap SFX Audition */}
                  {filteredScenes.length > 0 && (
                    <div
                      ref={carouselRef}
                      onPointerDown={() => {
                        if (!previewMutedRef.current) {
                          unlockPreviewSound(false);
                        }
                      }}
                      onScroll={() => {
                        const container = carouselRef.current;
                        if (!container || exportingRef.current) return;
                        if (scrollSfxDebounceRef.current !== null) {
                          window.clearTimeout(scrollSfxDebounceRef.current);
                        }
                        scrollSfxDebounceRef.current = window.setTimeout(() => {
                          const cRect = container.getBoundingClientRect();
                          const centerX = cRect.left + cRect.width * 0.5;
                          let bestId: string | null = null;
                          let bestDist = Infinity;
                          const cards = container.querySelectorAll<HTMLElement>('[data-scene-id]');
                          cards.forEach((el) => {
                            const r = el.getBoundingClientRect();
                            const dist = Math.abs(r.left + r.width * 0.5 - centerX);
                            if (dist < bestDist) {
                              bestDist = dist;
                              bestId = el.dataset.sceneId ?? null;
                            }
                          });
                          if (bestId && isSceneId(bestId) && lastCarouselSfxIdRef.current !== bestId) {
                            lastCarouselSfxIdRef.current = bestId;
                            const sDef = getSceneById(bestId);
                            setSceneId(sDef.id);
                            setMode('scene');
                            timeRef.current = 0;
                            triggerSustainSceneAudition(sDef);
                          }
                        }, 110);
                      }}
                      className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                      {filteredScenes.map((d) => {
                        const active = d.id === sceneId && mode === 'scene';
                        return (
                          <button
                            key={`carousel-${d.id}`}
                            data-scene-id={d.id}
                            type="button"
                            disabled={exporting}
                            onClick={() => {
                              lastCarouselSfxIdRef.current = d.id;
                              stopPreviewVo(false);
                              unlockPreviewSound();
                              setSceneId(d.id);
                              setMode('scene');
                              setPlaying(true);
                              timeRef.current = 0;
                              triggerSustainSceneAudition(d);
                            }}
                            className={`flex min-w-[168px] snap-center flex-col justify-between gap-1 rounded-xl border p-2.5 text-left transition ${
                              active
                                ? 'border-sky-400 bg-sky-500/20 text-white'
                                : 'border-white/10 bg-black/40 text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-mono text-[10px] text-sky-400 tabular-nums">
                                #{String(d.index).padStart(2, '0')}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400">
                                {d.durationSec}s
                              </span>
                            </div>
                            <div className="truncate text-xs font-semibold">{d.label}</div>
                            <div className="line-clamp-1 text-[10px] text-slate-400">{d.subtitle}</div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Compact Search Input */}
                  <div className="relative">
                    <input
                      type="search"
                      value={sceneQuery}
                      onChange={(e) => setSceneQuery(e.target.value)}
                      placeholder={`Search ${allCatalogScenes.length} scenes...`}
                      className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/45 px-3.5 pr-10 text-sm text-white placeholder:text-slate-400 outline-none focus:border-sky-400"
                    />
                    {sceneQuery && (
                      <button
                        type="button"
                        onClick={() => setSceneQuery('')}
                        aria-label="Clear scene search"
                        className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-xs text-slate-300 hover:bg-white/10"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {/* Horizontal Group Filter Row */}
                  <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <button
                      type="button"
                      onClick={() => setSceneGroupFilter('ALL')}
                      className={`min-h-[36px] shrink-0 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition ${
                        sceneGroupFilter === 'ALL'
                          ? 'bg-sky-600 text-white'
                          : 'bg-white/5 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      All ({allCatalogScenes.length})
                    </button>
                    {SCENE_GROUP_ORDER.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setSceneGroupFilter(g)}
                        className={`min-h-[36px] shrink-0 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition ${
                          sceneGroupFilter === g
                            ? 'bg-sky-600 text-white'
                            : 'bg-white/5 text-slate-300 hover:bg-white/15'
                        }`}
                      >
                        {GROUP_SHORT_LABELS[g]}
                      </button>
                    ))}
                  </div>

                  {/* Scene Grid */}
                  {filteredScenes.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No scenes matched "{sceneQuery}".
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-4">
                      {filteredScenes.map((d) => {
                        const active = d.id === sceneId && mode === 'scene';
                        return (
                          <button
                            key={d.id}
                            type="button"
                            disabled={exporting}
                            onClick={() => {
                              lastCarouselSfxIdRef.current = d.id;
                              stopPreviewVo(false);
                              unlockPreviewSound();
                              setSceneId(d.id);
                              setMode('scene');
                              setPlaying(true);
                              timeRef.current = 0;
                              triggerSustainSceneAudition(d);
                            }}
                            className={`flex min-h-[42px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                              active
                                ? 'border-sky-400 bg-sky-500/20 text-white'
                                : 'border-white/10 bg-black/30 text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            <span className="shrink-0 font-mono text-[10px] text-slate-400 tabular-nums">
                              {String(d.index).padStart(2, '0')}
                            </span>
                            <span className="truncate font-medium">{d.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* STEP 2: LIVE PREVIEW & BEAT STORYBOARD */}
            {activeTab === 'preview' && (
              <div className="space-y-4">
                <section className="space-y-3 rounded-xl border border-white/10 bg-slate-900/55 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-slate-200">
                        {mode === 'sequence' && pacedShots.length
                          ? `Timeline Storyboard (${pacedShots.length} Beats · ${total.toFixed(1)}s)`
                          : `Single Scene Preview · ${def.label}`}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        {localThemes.blue.name} vs {localThemes.red.name} · {voxStyle.theaterLabel || activeTheater.mapHeader}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {pacedShots.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            stopPreviewVo(true);
                            unlockPreviewSound();
                            setMode(mode === 'sequence' ? 'scene' : 'sequence');
                            timeRef.current = 0;
                          }}
                          className="min-h-[38px] rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-white hover:bg-white/15"
                        >
                          {mode === 'sequence' ? 'Switch to Single Scene' : `Play Sequence (${pacedShots.length})`}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTab('export')}
                        className="min-h-[38px] rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        Go to Export →
                      </button>
                    </div>
                  </div>

                  {pacedShots.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/15 bg-black/30 p-4 text-center text-xs text-slate-400">
                      Previewing single scene <span className="font-semibold text-slate-200">{def.label}</span>. Paste a JSON manifest in Step 1 or generate an AI script in Step 3 to preview a multi-beat sequence.
                    </div>
                  ) : (
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {pacedShots.map((s, idx) => {
                        const sDef = getSceneById(s.sceneId);
                        const dur =
                          s.durationSec ??
                          resolvePacedDuration(sDef.durationSec, pacing, s.voBuffer?.duration);
                        let beatStart = 0;
                        for (let k = 0; k < idx; k++) {
                          beatStart +=
                            pacedShots[k].durationSec ??
                            resolvePacedDuration(
                              getSceneById(pacedShots[k].sceneId).durationSec,
                              pacing,
                              pacedShots[k].voBuffer?.duration,
                            );
                        }
                        return (
                          <button
                            key={`${s.sceneId}-${idx}`}
                            type="button"
                            onClick={() => {
                              stopPreviewVo(false);
                              unlockPreviewSound();
                              setMode('sequence');
                              setPlaying(true);
                              timeRef.current = beatStart;
                              drawFrame();
                            }}
                            className="flex min-h-[48px] w-full flex-col justify-center gap-0.5 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-left transition hover:border-sky-400/50 hover:bg-white/10"
                          >
                            <div className="flex w-full items-center justify-between gap-2 text-xs">
                              <span className="truncate font-semibold text-slate-100">
                                <span className="font-mono text-sky-400 tabular-nums">
                                  B{idx + 1}·{String(sDef.index).padStart(2, '0')}
                                </span>{' '}
                                {sDef.label}
                              </span>
                              <span className="shrink-0 font-mono text-[11px] text-amber-300 tabular-nums">
                                {s.voBuffer ? 'VO · ' : ''}
                                {dur.toFixed(1)}s
                              </span>
                            </div>
                            {(s.cameraMode || (s.grade && s.grade !== 'STANDARD') || s.flags?.length || s.sfx) && (
                              <div className="flex flex-wrap items-center gap-1 font-mono text-[9px] text-sky-300/90">
                                {s.cameraMode && <span>{s.cameraMode}</span>}
                                {s.grade && s.grade !== 'STANDARD' && (
                                  <span className="text-emerald-300">· {s.grade}</span>
                                )}
                                {s.flags?.length && (
                                  <span className="text-amber-300">· {s.flags.join(' vs ')}</span>
                                )}
                                {s.sfx && <span className="text-slate-400">· sfx:{s.sfx}</span>}
                              </div>
                            )}
                            <div className="line-clamp-1 text-[11px] text-slate-400">
                              {s.voText ?? sDef.subtitle}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* STEP 3: RENDER & EXPORT */}
            {activeTab === 'export' && (
              <div className="space-y-4">
                {/* Render Controls & Key Toggles */}
                <section className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-emerald-200">
                        Render &amp; Export (1080×1920 @ 60fps MP4)
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        {stageTitle} · {total.toFixed(1)}s · {silentExport ? 'Video-Only / Silent' : 'AAC Stereo Audio'}
                      </p>
                    </div>
                    {lastDownload && !exporting && (
                      <a
                        href={lastDownload.url}
                        download={lastDownload.filename}
                        className="min-h-[34px] rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1.5 font-mono text-[11px] text-emerald-300 transition hover:bg-emerald-500/25"
                      >
                        Download {lastDownload.filename}
                      </a>
                    )}
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-black/35 p-3 select-none">
                      <input
                        type="checkbox"
                        checked={silentExport}
                        disabled={exporting}
                        onChange={(e) => setSilentExport(e.target.checked)}
                        className="h-4 w-4 rounded border-white/25 bg-black/50 text-sky-500 accent-sky-500"
                      />
                      <div>
                        <div className="text-xs font-medium text-slate-200">Video-Only / Silent</div>
                        <div className="text-[10px] text-slate-400">
                          Skip AAC audio mixing for clean video-only MP4
                        </div>
                      </div>
                    </label>

                    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-black/35 p-3 select-none">
                      <input
                        type="checkbox"
                        checked={burnInCaptions}
                        disabled={exporting}
                        onChange={(e) => setBurnInCaptions(e.target.checked)}
                        className="h-4 w-4 rounded border-white/25 bg-black/50 text-emerald-500 accent-emerald-500"
                      />
                      <div>
                        <div className="text-xs font-medium text-slate-200">Burn-In Captions</div>
                        <div className="text-[10px] text-slate-400">
                          Overlay VO captions onto MP4 frames (default OFF)
                        </div>
                      </div>
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={exporting || planning}
                      onClick={exportMp4}
                      className="min-h-[46px] flex-1 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
                    >
                      {exporting && !batch.active
                        ? `Rendering MP4 (${Math.round(exportProgress * 100)}%)…`
                        : silentExport
                          ? 'Render Silent MP4'
                          : 'Render 60fps MP4'}
                    </button>
                    {exporting && !batch.active && (
                      <button
                        type="button"
                        onClick={cancelExport}
                        className="min-h-[46px] rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </section>

                {/* AI Director Script + Orus TTS */}
                <section className="space-y-3 rounded-xl border border-white/10 bg-slate-900/55 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-200">
                      AI Script &amp; Orus Voiceover ({pacedShots.length || 8} Beats)
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      {activeTheater.label} · {localThemes.blue.name} vs {localThemes.red.name}
                    </span>
                  </div>

                  <textarea
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder={`Topic brief (e.g. ${localThemes.blue.name} vs ${localThemes.red.name}: ${activeTheater.promptHint})`}
                    className="h-20 w-full rounded-xl border border-white/15 bg-black/45 p-3 text-sm text-white placeholder:text-slate-400 outline-none focus:border-sky-400"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={runGenerateScriptAndVo}
                      disabled={planning || exporting}
                      className="min-h-[44px] flex-1 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-40 sm:flex-none"
                    >
                      {planning ? 'Generating Script + VO…' : 'Generate Script + Orus VO'}
                    </button>
                    {pacedShots.length > 0 && (
                      <span className="ml-auto font-mono text-xs text-amber-300 tabular-nums">
                        {shotListDuration(pacedShots, pacing).toFixed(1)}s
                      </span>
                    )}
                  </div>

                  {validationNotes.length > 0 && (
                    <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 font-mono text-[11px] text-amber-200">
                      {validationNotes.join(' · ')}
                    </div>
                  )}
                </section>

                {/* Clean Audio Mix Preset & Levels (No Debug Sound Test Grid) */}
                <section className="space-y-3 rounded-xl border border-white/10 bg-slate-900/55 p-3.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                    <span>Audio Mix Preset &amp; Levels</span>
                    <span className="font-mono text-[10px] text-emerald-400">
                      {pacedShots.filter((s) => s.voBuffer).length > 0
                        ? `${pacedShots.filter((s) => s.voBuffer).length}/${pacedShots.length} VO Loaded`
                        : '+4 dB SFX Auto-Boost Active'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(['cinematic', 'combat_heavy', 'dialogue_focus'] as AudioPresetId[]).map((id) => {
                      const active = audioPreset === id;
                      const label = id === 'cinematic' ? 'Cinematic' : id === 'combat_heavy' ? 'Combat Heavy' : 'Dialogue';
                      return (
                        <button
                          key={id}
                          type="button"
                          disabled={exporting}
                          onClick={() => setAudioPreset(id)}
                          className={`min-h-[40px] rounded-lg border px-2 text-xs font-medium transition ${
                            active
                              ? 'border-emerald-400/85 bg-emerald-500/20 text-white'
                              : 'border-white/10 bg-black/30 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid gap-2 border-t border-white/10 pt-2.5 text-[11px] text-slate-400 sm:grid-cols-3">
                    <label className="block">
                      <div className="mb-1 flex justify-between">
                        <span>VO Level</span>
                        <span className="font-mono text-slate-200">{Math.round(voVolume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={0.05}
                        value={voVolume}
                        onChange={(e) => setVoVolume(Number(e.target.value))}
                        className="w-full accent-emerald-400"
                      />
                    </label>
                    <label className="block">
                      <div className="mb-1 flex justify-between">
                        <span>SFX Level</span>
                        <span className="font-mono text-slate-200">{Math.round(sfxVolume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={0.05}
                        value={sfxVolume}
                        onChange={(e) => setSfxVolume(Number(e.target.value))}
                        className="w-full accent-emerald-400"
                      />
                    </label>
                    <label className="block">
                      <div className="mb-1 flex justify-between">
                        <span>Master</span>
                        <span className="font-mono text-slate-200">{Math.round(masterVolume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={0.05}
                        value={masterVolume}
                        onChange={(e) => setMasterVolume(Number(e.target.value))}
                        className="w-full accent-emerald-400"
                      />
                    </label>
                  </div>
                </section>

                {/* Batch Grid & Catalog Extract */}
                <section className="space-y-3 rounded-xl border border-white/10 bg-slate-900/55 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-slate-200">
                        Batch Extract &amp; Per-Beat Vault
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Export per-beat clips to Vault or batch-download scenes
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {vaultClipCount > 0 && onDownloadAllClips && (
                        <button
                          type="button"
                          onClick={onDownloadAllClips}
                          className="min-h-[34px] rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30"
                        >
                          Download All ({vaultClipCount})
                        </button>
                      )}
                      {onOpenVault && (
                        <button
                          type="button"
                          onClick={onOpenVault}
                          className="min-h-[34px] rounded-lg border border-white/15 bg-white/5 px-2.5 text-[11px] font-medium text-slate-200 hover:bg-white/15"
                        >
                          Vault ({vaultClipCount})
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg bg-black/45 p-1">
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => setBatchScope('all')}
                      className={`min-h-[36px] flex-1 rounded-md px-2.5 text-xs font-medium transition ${
                        batchScope === 'all'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      All {allCatalogScenes.length} Scenes
                    </button>
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => setBatchScope('group')}
                      className={`min-h-[36px] flex-1 rounded-md px-2.5 text-xs font-medium transition ${
                        batchScope === 'group'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Group ({currentGroupScenes.length})
                    </button>
                  </div>

                  {batchScope === 'group' && (
                    <label className="block text-xs text-slate-400">
                      <span className="mb-1 block">Target Group</span>
                      <select
                        value={batchGroup}
                        disabled={exporting}
                        onChange={(e) => setBatchGroup(e.target.value as SceneGroup)}
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/50 px-3 text-xs text-slate-100 outline-none focus:border-emerald-400"
                      >
                        {SCENE_GROUP_ORDER.map((g) => (
                          <option key={g} value={g}>
                            {SCENE_GROUP_LABELS[g]} ({scenesInGroup(g).length} clips)
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {!batch.active ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        disabled={exporting || planning}
                        onClick={runRenderBatchGrid}
                        className="min-h-[44px] w-full rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-40"
                      >
                        Render Batch Grid ({pacedShots.length > 0 ? `${pacedShots.length} Beats` : '1 Clip'})
                      </button>
                      <button
                        type="button"
                        disabled={exporting || planning}
                        onClick={() => runBatchExtract(batchScope)}
                        className="min-h-[44px] w-full rounded-xl border border-emerald-500/45 bg-emerald-600/20 px-4 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-600/35 disabled:opacity-40"
                      >
                        {batchScope === 'all'
                          ? `Extract All ${allCatalogScenes.length} (MP4)`
                          : `Extract ${currentGroupScenes.length} Group (MP4)`}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5 rounded-xl border border-emerald-400/25 bg-black/45 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs tabular-nums">
                        <span className="font-semibold text-emerald-200">
                          {batch.mode === 'grid' ? 'Beat' : 'Scene'} {batch.currentIndex}/{batch.total} — {batch.currentLabel}
                        </span>
                        <span className="text-slate-300">
                          {Math.round(batch.clipProgress * 100)}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-emerald-400 transition-all duration-150"
                          style={{
                            width: `${Math.round(
                              ((batch.currentIndex - 1 + batch.clipProgress) /
                                Math.max(1, batch.total)) *
                                100,
                            )}%`,
                          }}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={toggleBatchPause}
                          className="min-h-[40px] rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30"
                        >
                          {batch.paused ? 'Resume' : 'Pause'}
                        </button>
                        <button
                          type="button"
                          onClick={cancelExport}
                          className="min-h-[40px] rounded-lg bg-rose-600/85 px-3 text-xs font-semibold text-white transition hover:bg-rose-500"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Searchable Worldwide Country Picker Modal / Mobile Sheet */}
      {countryPickerSide && (
        <div
          className="fixed inset-0 z-60 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setCountryPickerSide(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-t-2xl border border-white/15 bg-[#0b111e] shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Select {countryPickerSide === 'blue' ? 'Blue' : 'Red'} Side Country
                </h3>
                <p className="text-xs text-slate-400">
                  {COUNTRIES.length} countries + tactical color presets
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCountryPickerSide(null)}
                className="min-h-[40px] rounded-lg border border-white/15 px-3 text-xs font-medium text-slate-200 hover:bg-white/10"
              >
                Done
              </button>
            </div>

            <div className="space-y-2.5 border-b border-white/10 p-3.5">
              <input
                type="search"
                autoFocus
                value={countryQuery}
                onChange={(e) => setCountryQuery(e.target.value)}
                placeholder="Search any country or ISO code (e.g. India, US, JP, France)…"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-black/50 px-3.5 text-sm text-white outline-none focus:border-sky-400"
              />
              <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {REGIONS.map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setCountryRegion(reg)}
                    className={`min-h-[36px] shrink-0 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition ${
                      countryRegion === reg
                        ? 'bg-sky-600 text-white'
                        : 'bg-white/5 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    {reg}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5">
              {countryRegion === 'Tactical' ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {FACTION_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePickTacticalPreset(preset)}
                      className="flex min-h-[48px] items-center gap-2.5 rounded-xl border border-white/10 bg-black/35 px-3 text-left transition hover:border-sky-400/60 hover:bg-white/10"
                    >
                      <MiniFlagSvg
                        flag={getFlagDescriptorForTheme(preset)}
                        fallbackPrimary={preset.primary}
                        fallbackAccent={preset.armorHighlight}
                      />
                      <span className="truncate text-xs font-medium text-slate-100">
                        {preset.name}
                      </span>
                    </button>
                  ))}
                </div>
              ) : filteredCountries.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  No countries matched "{countryQuery}".
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {filteredCountries.map((c) => {
                    const isSelected = localThemes[countryPickerSide].id === `country:${c.iso}`;
                    return (
                      <button
                        key={c.iso}
                        type="button"
                        onClick={() => handlePickCountry(c)}
                        className={`flex min-h-[48px] items-center justify-between gap-2.5 rounded-xl border px-3 text-left transition ${
                          isSelected
                            ? 'border-sky-400 bg-sky-500/20 text-white'
                            : 'border-white/10 bg-black/30 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <MiniFlagSvg
                            flag={c.flag}
                            fallbackPrimary={c.primary}
                            fallbackAccent={c.highlight}
                          />
                          <span className="truncate text-sm font-medium">{c.name}</span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-slate-400">
                          {c.iso}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
