import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FORGE_MAPS,
  FORGE_UNITS,
  STYLE_PRESETS,
  getCanvasDimensions,
  type AmbientTailMode,
  type AspectRatioMode,
  type BeatGrade,
  type CameraMode,
  type CameraPresetMode,
  type CaptionPositionMode,
  type CapturedClip,
  type ChartSpec,
  type Faction,
  type FactionTheme,
  type ForgeMapId,
  type ForgeUnitPreset,
  type HardwareLoadoutOverride,
  type HistoricalEra,
  type MapSpec,
  type MaterialDebrisStyle,
  NewspaperSpec,
  type OpticsMode,
  type RenderMode,
  type ScenarioId,
  type SceneSpec,
  type StylePreset,
  type OutcomeVariant,
  type VisualFilterMode,
} from '../sim/types';
import {
  COUNTRY_HARDWARE_PROFILES,
  HARDWARE_LOADOUT_OPTIONS,
  TACTICAL_LOADOUT_DOCTRINES,
  countCustomHardwareOverrides,
  normalizeHistoricalEra,
  resolveCountryHardware,
  resolveCountryHardwareKey,
  type HardwareSlotKey,
} from '../sim/countryHardware';
import { buildNewspaperSpecForScene, isNewspaperSceneId } from '../sim/newspaperRenderer';
import { buildChartSpecForScene, isChartSceneId } from '../sim/chartRenderer';
import { isThreeStageScene } from '../sim/threeStage';
import { COALITION_PRESETS, type CoalitionPreset } from '../sim/coalitionUtils';
import { WORLD_MASTER_COUNTRY_ASSETS } from '../sim/worldMasterCountryAssets';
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
  applyEraGuardrails,
  formatForgeSceneId,
  getAllCatalogScenes,
  getSceneById,
  isForgeSceneId,
  isSceneAllowedInEra,
  isSceneId,
  resolveOrComposeBeatScene,
  sanitizeSceneSpecForEra,
  scenesInGroup,
  type SceneGroup,
  type SceneId,
} from '../sim/sceneCatalog';
import {
  DEFAULT_VOX_STYLE,
  PACING_ORDER,
  PACING_PRESETS,
  activeVoCaptionChunk,
  applyPacingToShots,
  clearPooledExportCanvases,
  exportProductionMp4,
  collectTimelineExportEvents,
  downloadExportEventsJson,
  renderProductionScene,
  renderSceneThumbnail,
  renderShotList,
  resolvePacedDuration,
  resolveShotDuration,
  resolveShotThemes,
  shotListDuration,
  type FactionBadgeStyle,
  type MoodContinuityMode,
  type PacingPresetId,
  type SceneTransitionStyle,
  type ShotCue,
  type VoxStyleConfig,
} from '../capture/ProductionRenderer';
import { generateScriptAndVoiceover } from '../capture/DirectorAiClient';
import {
  copySceneAuditReport,
  downloadSceneAuditReport,
  runAllScenesAudit,
  type SceneAuditEntry,
  type SceneAuditReport,
} from '../capture/SceneAuditor';
import {
  buildDefaultYouTubeQueuePackage,
  copyYouTubeQueuePackage,
  downloadYouTubeQueuePackage,
  ensureShortsSuffix,
  serializeYouTubeQueuePackage,
  slugifyQueueFilename,
  type YouTubeQueuePackage,
} from '../capture/YouTubeQueuePackage';
import { SoundEngine, resolveSceneSfxTier, type AudioPresetId } from '../audio/SoundEngine';
import { Check, Copy, Download, FileJson, Grid, RotateCw, X } from 'lucide-react';
import {
  CONTINUOUS_CAMPAIGNS,
  STUDIO_SEQUENCE_TEMPLATES,
  getContinuousCampaignSpec,
  isContinuousCampaignSceneId,
  scheduleContinuousCampaignAudio,
  type StudioSequenceTemplate,
} from '../sim/continuousCampaigns';
import type { ContinuousCampaignId } from '../sim/KargilLevel';
import {
  BeatTimelineScrubber,
  type BeatTimelineScrubberHandle,
} from './BeatTimelineScrubber';
import {
  KargilDebugToolbar,
  type KargilDebugToolbarHandle,
  type KargilPlaybackSpeed,
} from './KargilDebugToolbar';
import { MiniFlagSvg } from './MiniFlagSvg';
import { ACTION_REGISTRY, type CameraKeyframe } from '../sim/dioramaRegistry';
import { DioramaBeatCanvas, type DioramaBeatCanvasHandle } from './DioramaBeatCanvas';
import { ErrorBoundary } from './ErrorBoundary';

const TRIDENT_3D_DEMO_JSON = JSON.stringify(
  {
    title: '3D TRIDENT DEMO',
    theaterLabel: 'NAVAL CHOKEPOINT · 3D DIORAMA',
    flags: ['INDIA', 'PAKISTAN'],
    aspectRatio: '9:16',
    beats: [
      {
        actionPreset: 'NAVAL_MISSILE_STRIKE',
        durationSec: 4.0,
        world: { terrain: 'ocean', backdrop: 'open_sea' },
        camera: { mode: 'low_angle' },
        voText: 'Fast attack craft clears open water with sea-skimming anti-ship launch.',
      },
      {
        actionPreset: 'CIWS_INTERCEPT',
        durationSec: 4.0,
        world: { terrain: 'ocean', backdrop: 'harbor_cranes' },
        camera: { mode: 'orbit' },
        voText: 'Harbor escort tracks inbound seeker and engages rotary CIWS defense.',
      },
      {
        actionPreset: 'NAVAL_MISSILE_STRIKE',
        durationSec: 4.5,
        world: { terrain: 'ocean', backdrop: 'fuel_tanks', fireMode: false },
        camera: { mode: 'chase' },
        voText: 'Terminal strike impacts coastal fuel depot and ignites storage tanks.',
      },
    ],
  },
  null,
  2,
);

const FPV_SPLINE_TEST_JSON = JSON.stringify(
  {
    title: 'FPV DRONE PASS TEST',
    theaterLabel: 'COASTAL DEPOT · FPV SPLINE',
    flags: ['INDIA', 'PAKISTAN'],
    aspectRatio: '9:16',
    beats: [
      {
        id: 'drone_pass',
        actionPreset: 'NAVAL_MISSILE_STRIKE',
        durationSec: 6.0,
        world: { terrain: 'ocean', backdrop: 'fuel_tanks', fireMode: false },
        camera: {
          mode: 'spline',
          keyframes: [
            { t: 0.0, pos: [-19.5, 3.2, 11.2], target: [-9.0, 1.4, 3.5], fov: 54, roll: -4, ease: 'smooth' },
            { t: 1.4, pos: [-11.8, 3.8, 7.6], target: [-6.5, 2.4, -3.0], fov: 58, roll: -11, ease: 'smooth' },
            { t: 2.8, pos: [-0.8, 6.6, -7.8], target: [-5.4, 3.8, -19.5], fov: 62, roll: 14, ease: 'smooth' },
            { t: 3.9, pos: [8.6, 4.8, -15.6], target: [-4.6, 4.2, -25.2], fov: 52, roll: 10, ease: 'smooth' },
            { t: 5.0, pos: [12.5, 8.8, -8.2], target: [-3.5, 3.6, -24.0], fov: 46, roll: -5, ease: 'smooth' },
            { t: 6.0, pos: [6.8, 16.5, 6.5], target: [-4.2, 2.8, -16.5], fov: 42, roll: 0, ease: 'smooth' },
          ],
        },
        voText: 'One-take FPV pass tracks launch behind the missile boat, curves over the sea-skimmer, banks past fuel tanks, and pulls up post-impact.',
      },
    ],
  },
  null,
  2,
);

const ACTION_PRESET_CATALOG_FALLBACK: Record<string, SceneId> = {
  NAVAL_MISSILE_STRIKE: 'TANKER_BLOCKADE_HALT',
  CIWS_INTERCEPT: 'CIWS_SPIN_UP',
  AIR_DOGFIGHT_PASS: 'DOGFIGHT_FLARES',
  GROUND_TANK_DUEL: 'TANK_DUEL_DESERT',
  AIR_TO_GROUND_STRIKE: 'SEAD_RADAR_LOCK',
  HELI_RAID_DEPLOY: 'BLACKHAWK_FAST_ROPE',
  ORBITAL_ASAT_INTERCEPT: 'ASAT_ORBIT_ALIGN',
};

function resolveActionPresetCatalogSceneId(actionPreset: string): SceneId {
  return ACTION_PRESET_CATALOG_FALLBACK[actionPreset] ?? 'CIWS_SPIN_UP';
}

function resolveActiveBeatAtTime(
  shotsList: ShotCue[],
  t: number,
  pacingId: PacingPresetId,
): { index: number; shot: ShotCue | null; startTime: number } {
  if (!shotsList.length) return { index: 0, shot: null, startTime: 0 };
  let cursor = 0;
  for (let i = 0; i < shotsList.length; i++) {
    const dur = resolveShotDuration(shotsList[i], pacingId);
    if (t < cursor + dur || i === shotsList.length - 1) {
      return { index: i, shot: shotsList[i], startTime: cursor };
    }
    cursor += dur;
  }
  const lastIdx = shotsList.length - 1;
  return { index: lastIdx, shot: shotsList[lastIdx], startTime: Math.max(0, cursor) };
}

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
  initialSceneRequest?: { sceneId: SceneId; nonce: number } | null;
  scenarioId?: ScenarioId;
}

type StudioTabId = 'build' | 'export';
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
  WAR_ROOM_POLITICS: 'MW4',
  TANK_DUEL: 'Armor Pack',
  AERIAL_COMBAT: 'Aerial',
  NAVAL_SHOWDOWN: 'Naval Pack',
  TRENCH_ASSAULT: 'Trench',
  SPEC_OPS_BREACH: 'Breach',
  DRONE_STRIKE: 'Drones',
  ORBITAL_STRIKE: 'Orbital',
  CYBER_WARFARE: 'Cyber Pack',
  MISSILE_LAUNCH: 'Silo/ICBM',
  WAR_ROOM: 'Bunker',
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
  { id: 'hard_cut', label: 'Hard Cut (Clean)' },
  { id: 'crossfade', label: 'Clean Crossfade' },
  { id: 'match_cut_zoom', label: 'Match-Cut Zoom (0.3s)' },
  { id: 'ink_bleed', label: 'Ink Bleed' },
  { id: 'diagonal_wipe', label: 'Diagonal Wipe' },
  { id: 'zoom_punch', label: 'Zoom Punch' },
  { id: 'glitch_cut', label: 'Glitch Cut' },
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

function normalizeAspectRatio(raw?: string): AspectRatioMode | undefined {
  if (!raw) return undefined;
  const clean = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (clean === '16:9' || clean === '16/9' || clean === '16x9' || clean === '1920x1080' || clean === 'landscape' || clean === 'widescreen') {
    return '16:9';
  }
  if (clean === '9:16' || clean === '9/16' || clean === '9x16' || clean === '1080x1920' || clean === 'portrait' || clean === 'vertical' || clean === 'shorts') {
    return '9:16';
  }
  return undefined;
}

const RENDER_MODE_STORAGE_KEY = 'director_render_mode_v1';

function readStoredRenderMode(): RenderMode {
  if (typeof window === 'undefined') return '2D';
  try {
    const saved = window.localStorage.getItem(RENDER_MODE_STORAGE_KEY);
    return saved === '3D' ? '3D' : '2D';
  } catch {
    return '2D';
  }
}

function normalizeRenderMode(raw?: string): RenderMode | undefined {
  if (!raw) return undefined;
  const clean = raw.trim().toUpperCase().replace(/[\s_-]+/g, '');
  if (clean === '3D' || clean === 'THREE' || clean === 'THREEJS' || clean === 'WEBGL') return '3D';
  if (clean === '2D' || clean === 'CANVAS') return '2D';
  return undefined;
}

const CAMERA_PRESET_OPTIONS: Array<{ id: CameraPresetMode; label: string }> = [
  { id: 'default', label: 'Cam: Default' },
  { id: 'gta_orbit', label: 'Cam: GTA Orbit' },
  { id: 'fender_cam', label: 'Cam: Fender Cam' },
  { id: 'low_chase', label: 'Cam: Low Chase' },
  { id: 'gunship_overhead', label: 'Cam: Gunship Overhead' },
  { id: 'impact_whip', label: 'Cam: Impact Whip' },
];

function normalizeCameraPreset(raw?: string): CameraPresetMode | undefined {
  if (!raw) return undefined;
  const clean = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (
    clean === 'default' ||
    clean === 'gta_orbit' ||
    clean === 'fender_cam' ||
    clean === 'low_chase' ||
    clean === 'gunship_overhead' ||
    clean === 'impact_whip'
  ) {
    return clean;
  }
  return undefined;
}

function clampBeatDuration(val: number): number {
  return Number(Math.max(0.5, Math.min(12.0, val)).toFixed(2));
}

const OUTCOME_VARIANT_OPTIONS: Array<{ id: OutcomeVariant; label: string }> = [
  { id: 'auto', label: 'Outcome: Auto' },
  { id: 'lock', label: 'Lock / Tension' },
  { id: 'pass_by', label: 'Pass By (No Hit)' },
  { id: 'abort_pre_impact', label: 'Cut Before Impact' },
  { id: 'intercepted', label: 'Intercepted' },
  { id: 'direct_hit', label: 'Direct Hit' },
  { id: 'miss', label: 'Miss / Evade' },
];

function normalizeOutcomeVariant(raw?: string): OutcomeVariant | undefined {
  const v = (raw ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (
    v === 'auto' ||
    v === 'lock' ||
    v === 'pass_by' ||
    v === 'abort_pre_impact' ||
    v === 'intercepted' ||
    v === 'direct_hit' ||
    v === 'miss'
  ) {
    return v;
  }
  return undefined;
}

function normalizeAttackerSide(raw?: string): 'A' | 'B' | undefined {
  const v = (raw ?? '').trim().toUpperCase();
  if (v === 'A' || v === 'BLUE') return 'A';
  if (v === 'B' || v === 'RED') return 'B';
  return undefined;
}

function normalizeIsoArray(raw?: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list = raw
    .map((x) => String(x ?? '').trim().toUpperCase())
    .filter((x) => Boolean(x));
  return list.length ? Array.from(new Set(list)) : undefined;
}

const COALITION_ISO_CODES = Object.keys(WORLD_MASTER_COUNTRY_ASSETS);

const VISUAL_FILTER_OPTIONS: Array<{ id: VisualFilterMode; label: string }> = [
  { id: 'none', label: 'Filter: Clean' },
  { id: 'nvg_green', label: 'Filter: NVG Green' },
  { id: 'thermal_flir', label: 'Filter: Thermal FLIR' },
  { id: 'gritty_16mm', label: 'Filter: Gritty 16mm' },
  { id: 'comic_contrast', label: 'Filter: Comic Ink' },
  { id: 'desaturated_flashback', label: 'Filter: Flashback' },
];

function normalizeVisualFilter(raw?: string): VisualFilterMode | undefined {
  if (!raw) return undefined;
  const clean = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (
    clean === 'none' ||
    clean === 'nvg_green' ||
    clean === 'thermal_flir' ||
    clean === 'gritty_16mm' ||
    clean === 'comic_contrast' ||
    clean === 'desaturated_flashback'
  ) {
    return clean;
  }
  return undefined;
}

function normalizeDebrisStyle(raw?: string): MaterialDebrisStyle | undefined {
  if (!raw) return undefined;
  const clean = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (
    clean === 'sand_clods' ||
    clean === 'concrete_chunks' ||
    clean === 'glass_shards' ||
    clean === 'steel_sparks' ||
    clean === 'water_plume'
  ) {
    return clean;
  }
  return undefined;
}

function normalizeCaptionPos(raw?: string): CaptionPositionMode | undefined {
  if (!raw) return undefined;
  const clean = raw.trim().toLowerCase();
  if (clean === 'top' || clean === 'bottom') return clean;
  return undefined;
}

function normalizeAmbientTail(raw?: string): AmbientTailMode | undefined {
  if (!raw) return undefined;
  const clean = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (clean === 'none' || clean === 'fire_burn' || clean === 'rain_storm') return clean;
  return undefined;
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
  initialSceneRequest,
  scenarioId,
}: ProductionTabProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dioramaCanvasRef = useRef<DioramaBeatCanvasHandle>(null);
  const timelineScrubberRef = useRef<BeatTimelineScrubberHandle>(null);
  const kargilToolbarRef = useRef<KargilDebugToolbarHandle>(null);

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
  const [era, setEra] = useState<HistoricalEra>('MODERN');
  const eraRef = useRef<HistoricalEra>(era);
  eraRef.current = era;
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>('9:16');
  const aspectRatioRef = useRef<AspectRatioMode>(aspectRatio);
  aspectRatioRef.current = aspectRatio;
  const [renderMode, setRenderMode] = useState<RenderMode>(() => readStoredRenderMode());
  const renderModeRef = useRef<RenderMode>(renderMode);
  renderModeRef.current = renderMode;
  const [dragBeatIdx, setDragBeatIdx] = useState<number | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetMode>('default');
  const cameraPresetRef = useRef<CameraPresetMode>(cameraPreset);
  cameraPresetRef.current = cameraPreset;
  const canvasDims = useMemo(() => getCanvasDimensions(aspectRatio), [aspectRatio]);

  const [voxStyle, setVoxStyle] = useState<VoxStyleConfig>(() => ({
    ...DEFAULT_VOX_STYLE,
    stylePreset: stylePreset ?? DEFAULT_VOX_STYLE.stylePreset,
    theaterLabel: getProductionTheater(scenarioToTheater(scenarioId)).mapHeader,
    era: 'MODERN',
    aspectRatio: '9:16',
    renderMode: readStoredRenderMode(),
    attackerSide: 'B',
    moodPalette: 'auto',
  }));

  const applyRenderMode = useCallback((nextMode: RenderMode) => {
    renderModeRef.current = nextMode;
    setRenderMode(nextMode);
    voxStyleRef.current = { ...voxStyleRef.current, renderMode: nextMode };
    setVoxStyle((prev) => ({ ...prev, renderMode: nextMode }));
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(RENDER_MODE_STORAGE_KEY, nextMode);
      } catch {
        // ignore storage quota errors
      }
    }
  }, []);

  const [shots, setShots] = useState<ShotCue[]>([]);
  const [activeBeatCursor, setActiveBeatCursor] = useState<{ index: number; startTime: number }>({
    index: 0,
    startTime: 0,
  });
  const [mode, setMode] = useState<'scene' | 'sequence'>('scene');
  const [playing, setPlaying] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<KargilPlaybackSpeed>(1);
  const playbackSpeedRef = useRef<KargilPlaybackSpeed>(playbackSpeed);
  playbackSpeedRef.current = playbackSpeed;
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
  const silentExportRef = useRef(silentExport);
  silentExportRef.current = silentExport;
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

  // In-app offscreen 180×320 scene audit state
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditRunning, setAuditRunning] = useState(false);
  const auditRunningRef = useRef(false);
  auditRunningRef.current = auditRunning;
  const [auditProgress, setAuditProgress] = useState<{ done: number; total: number; currentId: string }>({
    done: 0,
    total: SCENE_CATALOG.length,
    currentId: '',
  });
  const [auditReport, setAuditReport] = useState<SceneAuditReport | null>(null);
  const [auditCopied, setAuditCopied] = useState(false);
  const auditAbortRef = useRef<AbortController | null>(null);
  const pendingAuditSeekRef = useRef<number | null>(null);

  // Safe-zone preview overlay (A/B poll y=0.28..0.58 + raised caption safe line y=0.67) & YouTube Queue JSON export
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [queueCopied, setQueueCopied] = useState(false);
  const [queueSlug, setQueueSlug] = useState('director-short');
  const [queueTagsText, setQueueTagsText] = useState('');
  const [queuePkg, setQueuePkg] = useState<YouTubeQueuePackage>(() => ({
    title: 'Tactical Simulation Briefing',
    description: '#Shorts',
    tags: ['military analysis', 'geopolitics', 'shorts'],
    categoryId: '28',
    privacy: 'private',
  }));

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
      void previewSoundRef.current.preloadSfxManifest();
    } else {
      if (previewSoundRef.current.getContext() !== actx) {
        previewSoundRef.current.attachContext(actx, { muted: shouldMute, audioPreset });
        void previewSoundRef.current.preloadSfxManifest();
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

  const handleRunSceneAudit = useCallback(async () => {
    if (exportingRef.current || auditRunningRef.current) return;
    auditAbortRef.current?.abort();
    const controller = new AbortController();
    auditAbortRef.current = controller;

    setPlaying(false);
    stopPreviewVo(true);
    setAuditOpen(true);
    setAuditRunning(true);
    auditRunningRef.current = true;
    setAuditCopied(false);
    setAuditReport(null);
    setAuditProgress({ done: 0, total: SCENE_CATALOG.length, currentId: '' });

    try {
      const report = await runAllScenesAudit({
        themes: themesRef.current,
        voxStyle: voxStyleRef.current,
        renderMode: renderModeRef.current,
        era: eraRef.current,
        signal: controller.signal,
        onProgress: (done, count, currentId) => {
          setAuditProgress({ done, total: count, currentId });
        },
      });
      if (auditAbortRef.current === controller) {
        setAuditReport(report);
        if (report.aborted) {
          showToast('info', `Scene audit stopped (${report.passed}/${report.total} passed).`);
        } else if (report.failed === 0) {
          showToast('info', `All ${report.total} scenes passed (${report.renderMode}).`);
        } else {
          showToast('error', `Audit flagged ${report.failed} of ${report.total} scenes.`);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Scene audit failed.';
      showToast('error', msg);
    } finally {
      if (auditAbortRef.current === controller) {
        auditAbortRef.current = null;
        setAuditRunning(false);
        auditRunningRef.current = false;
      }
    }
  }, [showToast, stopPreviewVo]);

  const handleCancelSceneAudit = useCallback(() => {
    auditAbortRef.current?.abort();
  }, []);

  const handleCopyAudit = useCallback(async () => {
    if (!auditReport) return;
    const ok = await copySceneAuditReport(auditReport);
    if (ok) {
      setAuditCopied(true);
      showToast('info', 'Audit JSON report copied to clipboard.');
      window.setTimeout(() => setAuditCopied(false), 2000);
    } else {
      showToast('error', 'Clipboard blocked; use Download JSON instead.');
    }
  }, [auditReport, showToast]);

  const handleJumpToAuditScene = useCallback(
    (entry: SceneAuditEntry) => {
      const targetTime = entry.reason === 'blank_t20' ? 2.0 : 0.5;
      pendingAuditSeekRef.current = targetTime;
      setPlaying(false);
      stopPreviewVo(true);
      setMode('scene');
      setSceneId(entry.sceneId);
      timeRef.current = targetTime;
      setAuditOpen(false);
    },
    [stopPreviewVo],
  );

  useEffect(() => {
    return () => {
      stopPreviewVo(true);
      previewSoundRef.current = null;
      batchCancelledRef.current = true;
      exportAbortRef.current?.abort();
      auditAbortRef.current?.abort();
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
  const singleSceneShotList = useMemo<ShotCue[]>(
    () => [
      {
        sceneId,
        beatNumber: 1,
        durationSec: singleSceneDuration,
        explicitDuration: true,
      },
    ],
    [sceneId, singleSceneDuration],
  );

  const handleResizeTimelineBeat = useCallback((beatIndex: number, nextDurationSec: number) => {
    const clamped = clampBeatDuration(nextDurationSec);
    setShots((prev) =>
      prev.map((item, idx) =>
        idx === beatIndex ? { ...item, durationSec: clamped, explicitDuration: true } : item,
      ),
    );
  }, []);

  const handleFitBeatToVo = useCallback((beatIndex: number) => {
    setShots((prev) =>
      prev.map((item, idx) => {
        if (idx !== beatIndex || !item.voBuffer?.duration) return item;
        const targetDur = clampBeatDuration(item.voBuffer.duration + 0.25);
        return { ...item, durationSec: targetDur, explicitDuration: true };
      }),
    );
  }, []);

  const total = useMemo(
    () =>
      mode === 'sequence' && pacedShots.length
        ? shotListDuration(pacedShots, pacing)
        : singleSceneDuration,
    [mode, pacedShots, pacing, singleSceneDuration],
  );

  const activeDioramaInfo = useMemo(() => {
    if (mode !== 'sequence' || !pacedShots.length) return null;
    const clampedIdx = Math.max(0, Math.min(pacedShots.length - 1, activeBeatCursor.index));
    const shot = pacedShots[clampedIdx];
    if (!shot?.actionPreset) return null;
    return {
      index: clampedIdx,
      startTime: activeBeatCursor.startTime,
      shot,
    };
  }, [mode, pacedShots, activeBeatCursor]);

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
        const dur = resolveShotDuration(pacedShots[i], pacingRef.current);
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
        const dur = resolveShotDuration(shot, pacingRef.current);
        const beatRemaining = Math.max(0.05, dur - hitOffset);
        const buf = shot.voBuffer;
        const scheduledDelay = Math.max(0, 0.08 - hitOffset);
        const voStartOffset = Math.max(0, hitOffset - 0.08);
        const hasAnyVo = pacedShots.some((s) => Boolean(s.voBuffer));

        if (buf && voStartOffset < buf.duration - 0.04 && beatRemaining > scheduledDelay + 0.04) {
          const src = actx.createBufferSource();
          src.buffer = buf;
          src.connect(actx.destination);
          const maxPlayableDur = Math.max(
            0.04,
            Math.min(buf.duration - voStartOffset, beatRemaining - scheduledDelay),
          );
          src.start(actx.currentTime + scheduledDelay, voStartOffset, maxPlayableDur);
          previewSourceRef.current = src;
        }
        const sound = unlockPreviewSound(false);
        if (sound) {
          sound.setMuted(false);
          sound.setNoVoSfxBoost(!hasAnyVo);
          const sDef = getSceneById(shot.sceneId, shot.sceneSpec);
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
          const sfxMeta = resolveSceneSfxTier(sDef.archetype, sDef.id, inferredMapSfx);
          const effectiveTail = shot.ambientTail ?? sfxMeta.ambientTail;
          if (effectiveTail !== 'none' && remainingDur > 0.2) {
            const tailLead = hitOffset < 0.45 ? Math.min(remainingDur * 0.22, 0.45 - hitOffset) : 0.02;
            const tailDur = Math.max(0, remainingDur - tailLead);
            if (tailDur >= 0.15) {
              sound.scheduleAmbientTail(effectiveTail, actx.currentTime + 0.01 + tailLead, tailDur);
            }
          }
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
      const cycleKey = isContinuousCampaignSceneId(sDef.id)
        ? `${sceneId}:${playbackSpeedRef.current}`
        : `${sceneId}:${pacingRef.current}`;
      if (singleSfxCycleRef.current !== cycleKey) {
        singleSfxCycleRef.current = cycleKey;
        sound.stopAllSfx();
        sound.setMuted(false);
        sound.setNoVoSfxBoost(true);
        const remainingDur = Math.max(0.4, dur - t);
        if (isContinuousCampaignSceneId(sDef.id)) {
          scheduleContinuousCampaignAudio(
            sDef.id,
            sound,
            actx.currentTime + 0.01,
            remainingDur,
            t,
            playbackSpeedRef.current,
          );
          return;
        }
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
        const singleMeta = resolveSceneSfxTier(sDef.archetype, sDef.id, inferredSingleSfx);
        if (singleMeta.ambientTail !== 'none' && remainingDur > 0.2) {
          const tailLead = t < 0.45 ? Math.min(remainingDur * 0.22, 0.45 - t) : 0.02;
          const tailDur = Math.max(0, remainingDur - tailLead);
          if (tailDur >= 0.15) {
            sound.scheduleAmbientTail(singleMeta.ambientTail, actx.currentTime + 0.01 + tailLead, tailDur);
          }
        }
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
      const cur = resolveActiveBeatAtTime(pacedShots, t, pacingRef.current);
      setActiveBeatCursor((prev) =>
        prev.index === cur.index && Math.abs(prev.startTime - cur.startTime) < 0.001
          ? prev
          : { index: cur.index, startTime: cur.startTime },
      );
      if (cur.shot?.actionPreset) {
        dioramaCanvasRef.current?.renderAt(t, cur.shot, cur.index, cur.startTime);
      } else {
        renderShotList(
          ctx,
          pacedShots,
          t,
          themesRef.current,
          pacingRef.current,
          voxStyleRef.current,
          activeScenarioRef.current,
          burnInCaptions,
          eraRef.current,
          aspectRatioRef.current,
        );
      }
      syncPreviewVo(t);
    } else {
      renderProductionScene(ctx, sceneId, t, themesRef.current, {
        isBeatOne: t < 2.0,
        durationOverride: resolvePacedDuration(getSceneById(sceneId).durationSec, pacingRef.current),
        pacing: pacingRef.current,
        voxStyle: voxStyleRef.current,
        scenarioId: activeScenarioRef.current,
        burnInCaptions,
        era: eraRef.current,
        aspectRatio: aspectRatioRef.current,
        renderMode: renderModeRef.current,
        cameraPreset: cameraPresetRef.current,
        coalitionA: voxStyleRef.current.coalitionA,
        coalitionB: voxStyleRef.current.coalitionB,
        attackerSide: voxStyleRef.current.attackerSide,
        moodPalette: voxStyleRef.current.moodPalette,
        showEntryTransition: false,
      });
      syncSingleSceneSfx(t);
    }
    const playheadSec = Math.min(total, t);
    timelineScrubberRef.current?.syncPlayhead(playheadSec);
    kargilToolbarRef.current?.syncPlayhead(playheadSec);
  }, [burnInCaptions, mode, pacedShots, sceneId, syncPreviewVo, syncSingleSceneSfx, total]);

  useEffect(() => {
    timeRef.current = pendingAuditSeekRef.current ?? 0;
    pendingAuditSeekRef.current = null;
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
      if (!exportingRef.current && !auditRunningRef.current) {
        if (playingRef.current) {
          const prev = timeRef.current;
          const speedMult =
            mode === 'scene' && isContinuousCampaignSceneId(sceneId)
              ? playbackSpeedRef.current
              : 1;
          const next = (prev + dt * speedMult) % Math.max(0.5, total);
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
  }, [open, mode, sceneId, total, drawFrame, stopPreviewVo]);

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
    const nextCoalitionA = voxStyleRef.current.coalitionB;
    const nextCoalitionB = voxStyleRef.current.coalitionA;
    const nextAtk: 'A' | 'B' = (voxStyleRef.current.attackerSide ?? 'B') === 'A' ? 'B' : 'A';
    voxStyleRef.current = {
      ...voxStyleRef.current,
      coalitionA: nextCoalitionA,
      coalitionB: nextCoalitionB,
      attackerSide: nextAtk,
    };
    setVoxStyle((prev) => ({
      ...prev,
      coalitionA: nextCoalitionA,
      coalitionB: nextCoalitionB,
      attackerSide: nextAtk,
    }));
  };

  const handleSelectCoalitionPreset = (preset: CoalitionPreset) => {
    const leadA = resolveFactionTheme(preset.coalitionA[0]);
    const leadB = resolveFactionTheme(preset.coalitionB[0]);
    if (leadA && leadB) {
      applyThemesUpdate({ blue: leadA, red: leadB });
    }
    const nextLabel = preset.label.toUpperCase();
    const nextAttackerSide: 'A' | 'B' = voxStyleRef.current.attackerSide ?? 'B';
    voxStyleRef.current = {
      ...voxStyleRef.current,
      coalitionA: [...preset.coalitionA],
      coalitionB: [...preset.coalitionB],
      attackerSide: nextAttackerSide,
      theaterLabel: nextLabel,
    };
    setVoxStyle((prev) => ({
      ...prev,
      coalitionA: [...preset.coalitionA],
      coalitionB: [...preset.coalitionB],
      attackerSide: nextAttackerSide,
      theaterLabel: nextLabel,
    }));
    setStatus(`Coalition loaded: ${preset.label} (Attacker: Side ${nextAttackerSide})`);
  };

  const toggleCoalitionIso = (side: 'A' | 'B', iso: string) => {
    const normIso = iso.trim().toUpperCase();
    const curList =
      side === 'A'
        ? (voxStyleRef.current.coalitionA ?? [])
        : (voxStyleRef.current.coalitionB ?? []);
    const exists = curList.includes(normIso);
    const nextList = exists
      ? curList.filter((code) => code !== normIso)
      : [...curList, normIso];
    const leadTheme = nextList[0] ? resolveFactionTheme(nextList[0]) : undefined;
    if (leadTheme) {
      applyThemesUpdate({
        ...themesRef.current,
        [side === 'A' ? 'blue' : 'red']: leadTheme,
      });
    }
    const nextPatch =
      side === 'A'
        ? { coalitionA: nextList.length ? nextList : undefined }
        : { coalitionB: nextList.length ? nextList : undefined };
    voxStyleRef.current = { ...voxStyleRef.current, ...nextPatch };
    setVoxStyle((prev) => ({ ...prev, ...nextPatch }));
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
        era: eraRef.current,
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
      const guardrailNotes: string[] = [];
      const newShots: ShotCue[] = [];
      let nextSilent = silentExport;
      let nextThemes = themesRef.current;
      let themesChanged = false;
      let composedCount = 0;
      let sourceLabel = 'Direct Screenplay Paste';
      let activeManifestEra: HistoricalEra = eraRef.current;

      if (trimmed.startsWith('{')) {
        try {
          const manifest = JSON.parse(trimmed) as {
            title?: string;
            theaterLabel?: string;
            factionA?: string;
            factionB?: string;
            coalitionA?: string[];
            coalitionB?: string[];
            attackerSide?: string;
            moodPalette?: string;
            flags?: string[];
            theater?: string;
            stylePreset?: string;
            era?: string;
            aspectRatio?: string;
            renderMode?: string;
            cameraPreset?: string;
            silent?: boolean;
            hardwareA?: HardwareLoadoutOverride;
            hardwareB?: HardwareLoadoutOverride;
            hardware?: Partial<Record<Faction, HardwareLoadoutOverride>>;
            beats?: Array<{
              sceneId?: string;
              durationSec?: number;
              clipStartSec?: number;
              clipEndSec?: number;
              visualFilter?: string;
              outcomeVariant?: string;
              coalitionA?: string[];
              coalitionB?: string[];
              attackerSide?: string;
              debrisStyle?: string;
              captionPos?: string;
              glitch?: boolean;
              ambientTail?: string;
              videoUrl?: string;
              videoName?: string;
              cameraMode?: string;
              cameraPreset?: string;
              grade?: string;
              era?: string;
              renderMode?: string;
              voText?: string;
              narration?: string;
              flags?: string[];
              sfx?: string;
              sceneSpec?: SceneSpec;
              mapSpec?: MapSpec;
              newspaperSpec?: NewspaperSpec;
              chartSpec?: ChartSpec;
              actionPreset?: string;
              world?: { terrain?: string; backdrop?: string; fireMode?: boolean };
              camoA?: string;
              camoB?: string;
              flagA?: string;
              flagB?: string;
              camera?: {
                mode?: string;
                pos?: [number, number, number];
                target?: [number, number, number];
                fov?: number;
                offsetMode?: 'world' | 'relative';
                keyframes?: CameraKeyframe[];
              };
              seed?: number;
            }>;
          };

          const manifestStyle = normalizeStylePreset(manifest.stylePreset);
          if (manifestStyle) {
            setVoxStyle((prev) => ({ ...prev, stylePreset: manifestStyle }));
            onStylePresetChange?.(manifestStyle);
          }

          if (manifest.era) {
            const manifestEra = normalizeHistoricalEra(manifest.era);
            if (manifestEra) {
              activeManifestEra = manifestEra;
              eraRef.current = manifestEra;
              setEra(manifestEra);
              voxStyleRef.current = { ...voxStyleRef.current, era: manifestEra };
              setVoxStyle((prev) => ({ ...prev, era: manifestEra }));
            }
          }

          const manifestAspect = normalizeAspectRatio(manifest.aspectRatio);
          if (manifestAspect) {
            aspectRatioRef.current = manifestAspect;
            setAspectRatio(manifestAspect);
            voxStyleRef.current = { ...voxStyleRef.current, aspectRatio: manifestAspect };
            setVoxStyle((prev) => ({ ...prev, aspectRatio: manifestAspect }));
          }

          const manifestRenderMode = normalizeRenderMode(manifest.renderMode);
          if (manifestRenderMode) {
            applyRenderMode(manifestRenderMode);
          }

          const manifestCoalitionA = normalizeIsoArray(manifest.coalitionA);
          const manifestCoalitionB = normalizeIsoArray(manifest.coalitionB);
          const manifestAttackerSide = normalizeAttackerSide(manifest.attackerSide);
          const rawMood = (manifest.moodPalette ?? '').trim().toLowerCase();
          const manifestMood: MoodContinuityMode | undefined =
            rawMood === 'dark_dusk' || rawMood === 'midnight' || rawMood === 'auto'
              ? (rawMood as MoodContinuityMode)
              : undefined;

          const beats = Array.isArray(manifest.beats) ? manifest.beats : [];
          const firstBeatFlags =
            beats[0] && Array.isArray(beats[0].flags) && beats[0].flags.length
              ? beats[0].flags.map((f) => String(f).trim()).filter(Boolean)
              : [];

          const rootFlagA =
            manifestCoalitionA?.[0] ??
            (Array.isArray(manifest.flags) && manifest.flags[0] ? String(manifest.flags[0]) : undefined) ??
            manifest.factionA ??
            firstBeatFlags[0];
          const rootFlagB =
            manifestCoalitionB?.[0] ??
            (Array.isArray(manifest.flags) && manifest.flags[1] ? String(manifest.flags[1]) : undefined) ??
            manifest.factionB ??
            firstBeatFlags[1];

          const syncedCoalitionA =
            manifestCoalitionA ?? (manifest.factionA ? [manifest.factionA.trim().toUpperCase()] : undefined);
          const syncedCoalitionB =
            manifestCoalitionB ?? (manifest.factionB ? [manifest.factionB.trim().toUpperCase()] : undefined);

          voxStyleRef.current = {
            ...voxStyleRef.current,
            coalitionA: syncedCoalitionA,
            coalitionB: syncedCoalitionB,
            attackerSide: manifestAttackerSide ?? voxStyleRef.current.attackerSide ?? 'B',
            ...(manifestMood ? { moodPalette: manifestMood } : {}),
          };
          setVoxStyle((prev) => ({
            ...prev,
            coalitionA: syncedCoalitionA,
            coalitionB: syncedCoalitionB,
            attackerSide: manifestAttackerSide ?? prev.attackerSide ?? 'B',
            ...(manifestMood ? { moodPalette: manifestMood } : {}),
          }));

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
            silentExportRef.current = manifest.silent;
            setSilentExport(manifest.silent);
            previewMutedRef.current = manifest.silent;
            setPreviewMuted(manifest.silent);
            if (manifest.silent) {
              previewSoundRef.current?.stopAllSfx();
              previewSoundRef.current?.setMuted(true);
            }
          }

          const rootFlagPair = [rootFlagA, rootFlagB].filter((x): x is string => Boolean(x));
          for (let i = 0; i < beats.length; i++) {
            const beat = beats[i];
            const narrationText = (beat.voText ?? beat.narration)?.trim() || undefined;
            const beatFlags =
              Array.isArray(beat.flags) && beat.flags.length
                ? beat.flags.map((f) => String(f).trim()).filter(Boolean)
                : undefined;
            const beatEra = (beat.era ? normalizeHistoricalEra(beat.era) : undefined) ?? activeManifestEra;
            const guardedBeatSpec =
              beat.sceneSpec && beatEra !== 'MODERN'
                ? sanitizeSceneSpecForEra(beat.sceneSpec, beatEra)
                : beat.sceneSpec;

            const rawActionPreset =
              typeof beat.actionPreset === 'string'
                ? beat.actionPreset.trim().toUpperCase().replace(/[\s-]+/g, '_')
                : '';
            const matchedActionEntry = rawActionPreset ? ACTION_REGISTRY[rawActionPreset] : undefined;
            const resolvedInputSceneId =
              beat.sceneId ??
              (matchedActionEntry ? resolveActionPresetCatalogSceneId(matchedActionEntry.id) : undefined);

            const resolved = resolveOrComposeBeatScene({
              sceneId: resolvedInputSceneId,
              narration: narrationText,
              sceneSpec: guardedBeatSpec,
              mapSpec: beat.mapSpec,
              flags: beatFlags ?? rootFlagPair,
              cameraMode: beat.cameraMode,
              beatIndex: i,
              era: beatEra,
            });
            if (resolved.guardrailNote) {
              guardrailNotes.push(resolved.guardrailNote);
            }
            if (resolved.composedNew) {
              composedCount += 1;
            }
            const hasDur = typeof beat.durationSec === 'number' && Number.isFinite(beat.durationSec);
            const clipStartSec =
              typeof beat.clipStartSec === 'number' && Number.isFinite(beat.clipStartSec)
                ? Math.max(0, Number(beat.clipStartSec.toFixed(2)))
                : undefined;
            const clipEndSec =
              typeof beat.clipEndSec === 'number' &&
              Number.isFinite(beat.clipEndSec) &&
              beat.clipEndSec > (clipStartSec ?? 0)
                ? Number(beat.clipEndSec.toFixed(2))
                : undefined;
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
              durationSec: hasDur
                ? clampBeatDuration(beat.durationSec!)
                : clipEndSec !== undefined
                  ? clampBeatDuration(clipEndSec - (clipStartSec ?? 0))
                  : undefined,
              explicitDuration: hasDur,
              clipStartSec,
              clipEndSec,
              visualFilter: normalizeVisualFilter(beat.visualFilter),
              outcomeVariant: normalizeOutcomeVariant(beat.outcomeVariant),
              coalitionA: normalizeIsoArray(beat.coalitionA) ?? syncedCoalitionA,
              coalitionB: normalizeIsoArray(beat.coalitionB) ?? syncedCoalitionB,
              attackerSide: normalizeAttackerSide(beat.attackerSide) ?? manifestAttackerSide,
              debrisStyle: normalizeDebrisStyle(beat.debrisStyle),
              captionPos: normalizeCaptionPos(beat.captionPos) ?? 'top',
              glitch: Boolean(beat.glitch),
              ambientTail: normalizeAmbientTail(beat.ambientTail),
              videoUrl: beat.videoUrl?.trim() || undefined,
              videoName: beat.videoName?.trim() || undefined,
              cameraMode: normalizeCameraMode(beat.cameraMode) ?? beat.cameraMode,
              cameraPreset: normalizeCameraPreset(beat.cameraPreset) ?? normalizeCameraPreset(manifest.cameraPreset),
              grade: normalizeGrade(beat.grade),
              era: beat.era ? normalizeHistoricalEra(beat.era) : undefined,
              renderMode: normalizeRenderMode(beat.renderMode),
              flags: beatFlags,
              sfx: beat.sfx?.trim() || undefined,
              sceneSpec: guardedBeatSpec ?? resolved.def.sceneSpec,
              mapSpec: beat.mapSpec,
              newspaperSpec: autoNewspaperSpec,
              chartSpec: autoChartSpec,
              voText: narrationText,
              ...(matchedActionEntry
                ? {
                    actionPreset: matchedActionEntry.id,
                    world: beat.world,
                    camoA: beat.camoA,
                    camoB: beat.camoB,
                    flagA: beat.flagA,
                    flagB: beat.flagB,
                    camera: beat.camera,
                    seed: beat.seed,
                  }
                : {}),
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

          let matchedSceneId: SceneId = eraRef.current === 'WWI' ? 'DOGFIGHT_FLARES' : eraRef.current === 'WWII' ? 'FIGHTER_WING_FLYPAST' : 'AWACS_SWEEP';
          let composedSceneSpec: SceneSpec | undefined;
          if (rawTagSceneId) {
            const resolved = resolveOrComposeBeatScene({
              sceneId: rawTagSceneId,
              narration: cleanedVo || undefined,
              cameraMode,
              beatIndex: i,
              era: eraRef.current,
            });
            if (resolved.guardrailNote) guardrailNotes.push(resolved.guardrailNote);
            if (resolved.composedNew) composedCount += 1;
            matchedSceneId = resolved.def.id;
            composedSceneSpec = resolved.def.sceneSpec;
          } else {
            const found = allSceneIds.find((id) => upper.includes(id));
            if (found) {
              const guardedFound = applyEraGuardrails(found, eraRef.current, cleanedVo);
              matchedSceneId = guardedFound.sceneId;
              if (guardedFound.remappedFrom && guardedFound.reason) {
                guardrailNotes.push(`Beat ${i + 1}: ${guardedFound.reason} (${guardedFound.remappedFrom} -> ${guardedFound.sceneId})`);
              }
            } else {
              const resolved = resolveOrComposeBeatScene({
                narration: cleanedVo || line,
                cameraMode,
                beatIndex: i,
                era: eraRef.current,
              });
              if (resolved.guardrailNote) guardrailNotes.push(resolved.guardrailNote);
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
        const fallbackId: SceneId =
          eraRef.current === 'WWI'
            ? 'HOWITZER_FIRING_BATTERY'
            : eraRef.current === 'WWII'
              ? 'ARMORED_COLUMN_ADVANCE'
              : 'AWACS_SWEEP';
        newShots.push({ sceneId: fallbackId, beatNumber: 1, voText: trimmed });
      }
      if (composedCount > 0) {
        setCatalogVersion((v) => v + 1);
      }

      const missingList = Array.from(missingSet);
      setMissingSceneIds(missingList);
      setValidationNotes(guardrailNotes);
      setShots(newShots);
      setActiveBeatCursor({ index: 0, startTime: 0 });
      setMode('sequence');
      unlockPreviewSound(nextSilent);
      setPlaying(true);
      timeRef.current = 0;
      setPlanSource(sourceLabel);
      const pacedPreview = applyPacingToShots(newShots, pacing);
      const scaledTotal = shotListDuration(pacedPreview, pacing);
      setStatus(
        `Loaded ${newShots.length} beats (${scaledTotal.toFixed(1)}s${
          nextSilent ? ' · Silent' : ''
        })${composedCount > 0 ? ` · +${composedCount} custom 2.5D saved` : ''}${
          guardrailNotes.length ? ` · ${guardrailNotes.length} era-guarded` : ''
        }${missingList.length ? ` · ${missingList.length} fallback` : ''}.`,
      );
    },
    [applyThemesUpdate, onStylePresetChange, pacing, showToast, silentExport, stopPreviewVo, unlockPreviewSound],
  );

  const lastAutoJsonRef = useRef<string>('');
  const handleLoadPastedScript = () => {
    lastAutoJsonRef.current = pastedScript.trim();
    loadTimelineFromText(pastedScript);
  };
  const handleLoadTridentDemo = () => {
    lastAutoJsonRef.current = TRIDENT_3D_DEMO_JSON.trim();
    setPastedScript(TRIDENT_3D_DEMO_JSON);
    loadTimelineFromText(TRIDENT_3D_DEMO_JSON);
  };
  const handleLoadFpvSplineTest = () => {
    lastAutoJsonRef.current = FPV_SPLINE_TEST_JSON.trim();
    setPastedScript(FPV_SPLINE_TEST_JSON);
    loadTimelineFromText(FPV_SPLINE_TEST_JSON);
  };

  // Live-update persistent preview when valid JSON manifest is edited/pasted (silent while mid-typing)
  useEffect(() => {
    const trimmed = pastedScript.trim();
    if (!trimmed.startsWith('{') || trimmed === lastAutoJsonRef.current || exportingRef.current) return;
    const timer = window.setTimeout(() => {
      try {
        const parsed = JSON.parse(trimmed) as { beats?: unknown };
        if (parsed && Array.isArray(parsed.beats) && parsed.beats.length > 0) {
          lastAutoJsonRef.current = trimmed;
          loadTimelineFromText(trimmed);
        }
      } catch {
        // Incomplete JSON while user is still typing; explicit Load button reports errors
      }
    }, 380);
    return () => window.clearTimeout(timer);
  }, [pastedScript, loadTimelineFromText]);

  // Auto-load ?manifest=... passed via URL bridge
  const appliedInitialManifestRef = useRef<string | null>(null);
  useEffect(() => {
    if (!initialManifestText || appliedInitialManifestRef.current === initialManifestText) return;
    appliedInitialManifestRef.current = initialManifestText;
    lastAutoJsonRef.current = initialManifestText.trim();
    setPastedScript(initialManifestText);
    loadTimelineFromText(initialManifestText);
  }, [initialManifestText, loadTimelineFromText]);

  const appliedSceneReqNonceRef = useRef<number>(-1);
  useEffect(() => {
    if (!open || !initialSceneRequest) return;
    if (appliedSceneReqNonceRef.current === initialSceneRequest.nonce) return;
    appliedSceneReqNonceRef.current = initialSceneRequest.nonce;
    stopPreviewVo(true);
    setMode('scene');
    setSceneId(initialSceneRequest.sceneId);
    setTheaterId('ladakh');
    const continuousSpec = getContinuousCampaignSpec(initialSceneRequest.sceneId);
    if (continuousSpec) {
      applyThemesUpdate({
        blue: countryToFactionTheme(continuousSpec.defaultBlueIso),
        red: countryToFactionTheme(continuousSpec.defaultRedIso),
      });
    }
    timeRef.current = 0;
    singleSfxCycleRef.current = '';
    setPlaying(true);
  }, [open, initialSceneRequest, stopPreviewVo, applyThemesUpdate]);

  const handleOpenContinuousCampaign = useCallback(
    (campaignId: ContinuousCampaignId) => {
      const spec = CONTINUOUS_CAMPAIGNS[campaignId];
      stopPreviewVo(true);
      setMode('scene');
      setSceneId(campaignId);
      setTheaterId('ladakh');
      applyThemesUpdate({
        blue: countryToFactionTheme(spec.defaultBlueIso),
        red: countryToFactionTheme(spec.defaultRedIso),
      });
      timeRef.current = 0;
      singleSfxCycleRef.current = '';
      setPlaying(true);
      setStatus(`Loaded ${spec.title} Continuous Level (${spec.durationSec.toFixed(1)}s)`);
    },
    [stopPreviewVo, applyThemesUpdate],
  );

  const handleApplyCampaignTemplate = useCallback(
    (template: StudioSequenceTemplate) => {
      lastAutoJsonRef.current = template.manifestJson.trim();
      setPastedScript(template.manifestJson);
      loadTimelineFromText(template.manifestJson);
    },
    [loadTimelineFromText],
  );

  const handleChangeAspectRatio = useCallback((nextRatio: AspectRatioMode) => {
    aspectRatioRef.current = nextRatio;
    setAspectRatio(nextRatio);
    voxStyleRef.current = { ...voxStyleRef.current, aspectRatio: nextRatio };
    setVoxStyle((prev) => ({ ...prev, aspectRatio: nextRatio }));
  }, []);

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
        : [
            {
              sceneId,
              durationSec: singleSceneDuration,
              renderMode: renderModeRef.current,
              cameraPreset: cameraPresetRef.current,
              coalitionA: voxStyleRef.current.coalitionA,
              coalitionB: voxStyleRef.current.coalitionB,
              attackerSide: voxStyleRef.current.attackerSide,
            },
          ];
    const ctrl = new AbortController();
    exportAbortRef.current = ctrl;
    setExporting(true);
    setExportProgress(0.01);
    const exportSilent = silentExportRef.current;
    setStatus(exportSilent ? 'Starting 60fps Silent Video-Only MP4 export…' : 'Starting 60fps MP4+AAC export…');

    const ratioTag = aspectRatioRef.current === '16:9' ? '_16x9' : '';
    const filename =
      mode === 'sequence' && pacedShots.length
        ? `${theaterId}_${pacing}_${pacedShots.length}beats_60fps${ratioTag}.mp4`
        : `${String(def.index).padStart(2, '0')}_${sceneId}${ratioTag}.mp4`;

    try {
      const res = await exportProductionMp4({
        shots: activeShots,
        themes: themesRef.current,
        fps: 60,
        pacing: pacingRef.current,
        voxStyle: voxStyleRef.current,
        scenarioId: activeScenarioRef.current,
        burnInCaptions,
        silent: exportSilent,
        audioPreset,
        era: eraRef.current,
        aspectRatio: aspectRatioRef.current,
        exportName: filename,
        signal: ctrl.signal,
        onProgress: (p) => {
          setExportProgress(p.progress);
          setStatus(p.message);
        },
      });

      if (lastMp4UrlRef.current) {
        URL.revokeObjectURL(lastMp4UrlRef.current);
      }
      const url = triggerBrowserDownload(res.blob, filename);
      lastMp4UrlRef.current = url;
      setLastDownload({ url, filename });

      setStatus(
        `MP4 + events JSON ready · ${res.durationSec}s @ ${res.fps}fps · ${res.videoCodec}${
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
          silent: silentExportRef.current,
          audioPreset,
          era: eraRef.current,
          aspectRatio: aspectRatioRef.current,
          signal: ctrl.signal,
          onProgress: (p) => {
            setBatch((prev) => ({
              ...prev,
              clipProgress: p.progress,
            }));
            setExportProgress((i + p.progress) / queue.length);
          },
        });

        const thumbW = aspectRatioRef.current === '16:9' ? 480 : 270;
        const thumbH = aspectRatioRef.current === '16:9' ? 270 : 480;
        const thumbnailUrl = renderSceneThumbnail(beat.sceneId, beatThemes, thumbW, thumbH, {
          durationOverride: beatDur,
          pacing: pacingRef.current,
          voxStyle: voxStyleRef.current,
          scenarioId: activeScenarioRef.current,
          burnInCaptions,
          era: beat.era ?? eraRef.current,
          aspectRatio: aspectRatioRef.current,
          renderMode: beat.renderMode ?? renderModeRef.current,
          cameraMode: beat.cameraMode,
          grade: beat.grade,
          outcomeVariant: beat.outcomeVariant,
          coalitionA: beat.coalitionA ?? voxStyleRef.current.coalitionA,
          coalitionB: beat.coalitionB ?? voxStyleRef.current.coalitionB,
          attackerSide: beat.attackerSide ?? voxStyleRef.current.attackerSide,
          moodPalette: voxStyleRef.current.moodPalette,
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
            sfx_cues: res.events.map((ev) => ({
              t: ev.timeSec,
              type:
                ev.type === 'cannon_fire'
                  ? 'cannon_fire'
                  : ev.type === 'rifle_burst'
                    ? 'gun_burst'
                    : ev.type === 'missile_launch'
                      ? 'jet_missile'
                      : ev.type === 'chopper_crash'
                        ? 'chopper_mayday'
                        : ev.type === 'intercept_blast' || ev.type === 'rpg_hit'
                          ? 'explosion'
                          : 'breech_slam',
            })),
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

      if (!batchCancelledRef.current && completed > 0) {
        const ratioTag = aspectRatioRef.current === '16:9' ? '_16x9' : '';
        const batchName = `${theaterId}_${pacing}_${queue.length}beats_batch${ratioTag}`;
        const batchEvents = collectTimelineExportEvents(queue, pacingRef.current, eraRef.current);
        const totalDur = Number(
          queue.reduce((acc, q) => acc + (q.durationSec ?? resolvePacedDuration(getSceneById(q.sceneId).durationSec, pacingRef.current, q.voBuffer?.duration)), 0).toFixed(2),
        );
        downloadExportEventsJson(batchName, {
          version: '1.0',
          fps: 60,
          durationSec: totalDur,
          totalBeats: queue.length,
          events: batchEvents,
        });
      }

      setStatus(
        batchCancelledRef.current
          ? `Batch Grid cancelled after ${completed}/${queue.length} beats.`
          : `Batch Grid complete: ${completed}/${queue.length} beat clips added to Vault + events JSON downloaded.`,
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

        const ratioTag = aspectRatioRef.current === '16:9' ? '_16x9' : '';
        const filename = `${String(item.index).padStart(2, '0')}_${item.id}${ratioTag}.mp4`;

        const res = await exportProductionMp4({
          shots: [{ sceneId: item.id, durationSec: clipDur }],
          themes: themesRef.current,
          fps: 60,
          seed: 0x517cc1b7 + item.index * 9973,
          pacing: pacingRef.current,
          voxStyle: voxStyleRef.current,
          scenarioId: activeScenarioRef.current,
          burnInCaptions,
          silent: silentExportRef.current,
          audioPreset,
          era: eraRef.current,
          aspectRatio: aspectRatioRef.current,
          exportName: filename,
          signal: ctrl.signal,
          onProgress: (p) => {
            setBatch((prev) => ({
              ...prev,
              clipProgress: p.progress,
            }));
            setExportProgress((i + p.progress) / queue.length);
          },
        });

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

      {/* Compact Workspace View Switcher (Live Preview stays pinned at all times) */}
      <nav
        aria-label="Production Studio Panels"
        className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#070b14] px-3 py-2 sm:px-4"
      >
        <div className="grid flex-1 grid-cols-2 gap-1.5 sm:max-w-md">
          {(
            [
              { id: 'build', label: 'Build & Storyboard' },
              { id: 'export', label: 'Render & Export' },
            ] as Array<{ id: StudioTabId; label: string }>
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] whitespace-nowrap shrink-0 rounded-lg px-3 text-xs font-semibold transition ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
          <div
            role="group"
            aria-label="Render Mode"
            className="inline-flex rounded-lg border border-white/15 bg-black/50 p-0.5"
          >
            {(['2D', '3D'] as RenderMode[]).map((rm) => {
              const active = renderMode === rm;
              return (
                <button
                  key={rm}
                  type="button"
                  disabled={exporting}
                  onClick={() => applyRenderMode(rm)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? rm === '3D'
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : 'bg-sky-500 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {rm}
                </button>
              );
            })}
          </div>
          <span className="hidden sm:inline">{era}</span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">{aspectRatio}</span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden text-slate-200 sm:inline">{total.toFixed(1)}s</span>
        </div>
      </nav>

      {/* Main Responsive Workspace: Persistent Large Live Preview (Sticky on Mobile, 460-580px Column on Desktop) */}
      <div className="min-h-0 flex-1 overflow-y-auto lg:flex lg:overflow-hidden">
        <aside
          className={`sticky top-0 z-20 shrink-0 border-b border-white/10 bg-[#080d18]/95 px-3 py-2 backdrop-blur-md lg:static lg:flex lg:flex-col lg:items-center lg:gap-3 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:bg-[#070b14] lg:p-4 ${
            aspectRatio === '16:9' ? 'lg:w-[540px] xl:w-[580px]' : 'lg:w-[456px] xl:w-[480px]'
          }`}
        >
          <div className={`flex w-full items-center gap-3 lg:flex-col lg:gap-2.5 ${aspectRatio === '16:9' ? 'flex-col' : 'flex-row'}`}>
            <div className="relative inline-flex shrink-0 items-center justify-center">
              <canvas
                ref={canvasRef}
                width={canvasDims.width}
                height={canvasDims.height}
                className={
                  aspectRatio === '16:9'
                    ? 'aspect-video w-full max-w-[360px] shrink-0 rounded-xl border border-white/15 bg-black shadow-2xl lg:max-w-[540px]'
                    : 'aspect-[9/16] h-[22vh] min-h-[144px] max-h-[192px] w-auto shrink-0 rounded-xl border border-white/15 bg-black shadow-2xl lg:h-auto lg:max-h-[min(590px,calc(100vh-250px))] lg:w-auto lg:max-w-full'
                }
              />
              {activeDioramaInfo && (
                <div className="absolute inset-0 z-10 overflow-hidden rounded-xl border border-amber-400/40 bg-[#071019]">
                  <ErrorBoundary label="3D Diorama">
                    <DioramaBeatCanvas
                      ref={dioramaCanvasRef}
                      beat={activeDioramaInfo.shot}
                      beatIndex={activeDioramaInfo.index}
                      beatStartTime={activeDioramaInfo.startTime}
                      globalTimeRef={timeRef}
                      className="h-full w-full"
                    />
                  </ErrorBoundary>
                </div>
              )}
              {showSafeZone && (
                <div
                  className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-xl font-mono select-none"
                  aria-hidden="true"
                >
                  {/* A/B Poll Safe Area (y = 0.28 .. 0.58) */}
                  <div className="absolute inset-x-0 top-[28%] h-[30%] border-y border-dashed border-cyan-300/85 bg-cyan-400/10">
                    <span className="absolute top-1 left-1.5 rounded bg-slate-950/85 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-cyan-200">
                      A/B POLL SAFE (0.28–0.58)
                    </span>
                  </div>
                  {/* Raised Caption Safe Line (y = 0.67) + lower YouTube HUD danger band */}
                  <div className="absolute inset-x-0 top-[67%] bottom-0 border-t-2 border-dashed border-amber-300/90 bg-rose-500/10">
                    <span className="absolute top-1 right-1.5 rounded bg-slate-950/85 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-amber-200">
                      CAPTION SAFE LINE (0.67)
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Single Transport Bar with Audio Toggle & Quick Export Access */}
            <div className="flex min-w-0 flex-1 flex-col gap-2 lg:w-full lg:flex-none">
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={togglePlayPreview}
                  className="min-h-[38px] min-w-0 whitespace-nowrap rounded-lg bg-white/10 px-1.5 text-[11px] font-medium text-white transition hover:bg-white/20 disabled:opacity-40"
                >
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={togglePreviewMute}
                  className={`min-h-[38px] min-w-0 whitespace-nowrap rounded-lg px-1.5 text-[11px] font-medium transition disabled:opacity-40 ${
                    previewMuted
                      ? 'bg-white/5 text-slate-400 hover:bg-white/15'
                      : 'bg-sky-500/25 text-sky-200 hover:bg-sky-500/35'
                  }`}
                >
                  {previewMuted ? 'Unmute' : 'Audio On'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSafeZone((v) => !v)}
                  title="Toggle A/B poll (y=0.28..0.58) & raised caption safe line (y=0.67) overlay"
                  className={`inline-flex min-h-[38px] min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1.5 text-[11px] font-medium transition ${
                    showSafeZone
                      ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50 hover:bg-amber-500/35'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  <Grid className="h-3 w-3 shrink-0" />
                  <span>Safe</span>
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={exportPng}
                  className="min-h-[38px] min-w-0 whitespace-nowrap rounded-lg bg-white/10 px-1.5 text-[11px] font-medium text-white transition hover:bg-white/20 disabled:opacity-40"
                >
                  PNG
                </button>
              </div>

              {mode === 'scene' && isContinuousCampaignSceneId(sceneId) ? (
                <KargilDebugToolbar
                  ref={kargilToolbarRef}
                  campaignId={sceneId}
                  playing={playing}
                  speed={playbackSpeed}
                  aspectRatio={aspectRatio}
                  disabled={exporting}
                  exporting={exporting}
                  onTogglePlay={togglePlayPreview}
                  onChangeSpeed={(nextSpeed) => {
                    playbackSpeedRef.current = nextSpeed;
                    setPlaybackSpeed(nextSpeed);
                    singleSfxCycleRef.current = '';
                  }}
                  onChangeAspectRatio={handleChangeAspectRatio}
                  onScrubStart={() => {
                    setPlaying(false);
                    stopPreviewVo();
                  }}
                  onSeek={(nextTime) => {
                    const maxDur = getContinuousCampaignSpec(sceneId)?.durationSec ?? 45.5;
                    const clamped = Math.min(Math.max(0, maxDur), Math.max(0, nextTime));
                    timeRef.current = clamped;
                    singleSfxCycleRef.current = '';
                    previewSoundRef.current?.stopAllSfx();
                    drawFrame();
                  }}
                  onExportMp4={() => void exportMp4()}
                />
              ) : (
                <BeatTimelineScrubber
                  ref={timelineScrubberRef}
                  shots={mode === 'sequence' && pacedShots.length ? pacedShots : singleSceneShotList}
                  pacing={pacing}
                  totalDuration={total}
                  stageTitle={stageTitle}
                  disabled={exporting}
                  canEditBeats={mode === 'sequence' && pacedShots.length > 0}
                  onScrubStart={() => {
                    setPlaying(false);
                    stopPreviewVo();
                  }}
                  onScrubTime={(nextTime) => {
                    timeRef.current = Math.min(Math.max(0, total - 1 / 60), Math.max(0, nextTime));
                    drawFrame();
                  }}
                  onResizeBeat={handleResizeTimelineBeat}
                  onFitBeatToVo={handleFitBeatToVo}
                />
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab((prev) => (prev === 'export' ? 'build' : 'export'))}
                  className={`min-h-[34px] flex-1 whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-semibold transition ${
                    activeTab === 'export'
                      ? 'border-sky-400/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                      : 'border-emerald-500/45 bg-emerald-600/20 text-emerald-100 hover:bg-emerald-600/35'
                  }`}
                >
                  {activeTab === 'export' ? '← Back to Scenes & Beats' : 'Render & Export MP4 →'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = buildDefaultYouTubeQueuePackage({
                      topic,
                      pastedScript,
                      theaterLabel: activeTheater.label,
                      blueName: localThemes.blue.name,
                      redName: localThemes.red.name,
                      era,
                      shots: pacedShots,
                    });
                    setQueuePkg(next);
                    setQueueTagsText(next.tags.join(', '));
                    setQueueSlug(slugifyQueueFilename(next.title).replace(/\.json$/i, ''));
                    setQueueCopied(false);
                    setQueueOpen(true);
                  }}
                  title="Pre-fill & export DirectorSync/_youtube_queue/<slug>.json package"
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2.5 text-[11px] font-semibold text-cyan-100 transition hover:bg-cyan-500/20"
                >
                  <FileJson className="h-3.5 w-3.5" />
                  <span>Queue JSON</span>
                </button>
                <button
                  type="button"
                  disabled={exporting || planning || batch.active}
                  onClick={() => {
                    if (auditRunning || auditReport) {
                      setAuditOpen(true);
                    } else {
                      void handleRunSceneAudit();
                    }
                  }}
                  title="Run every scene on a 180×320 offscreen canvas at t=0.5s and t=2.0s"
                  className="min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border border-white/15 bg-white/5 px-2.5 text-[11px] font-semibold text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45 tabular-nums"
                >
                  {auditRunning
                    ? `Audit ${auditProgress.done}/${auditProgress.total}`
                    : auditReport
                      ? auditReport.failed === 0
                        ? `Audit OK (${auditReport.total})`
                        : `Audit (${auditReport.failed} fail)`
                      : 'Audit All Scenes'}
                </button>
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
                {/* One-Click Campaign Templates (Continuous Levels + Documentary Storyboards) */}
                <section className="space-y-3 rounded-xl border border-amber-400/30 bg-amber-950/15 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-amber-200">
                        One-Click Campaign Templates
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Launch an unbroken continuous battle level or pre-built multi-beat documentary storyboard
                      </p>
                    </div>
                  </div>

                  {/* Continuous Side-Scrolling Levels */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(Object.values(CONTINUOUS_CAMPAIGNS)).map((camp) => {
                      const isActive = mode === 'scene' && sceneId === camp.id;
                      return (
                        <div
                          key={camp.id}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                            isActive
                              ? 'border-amber-400/70 bg-amber-500/15'
                              : 'border-white/10 bg-black/35'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-amber-100">
                              {camp.title} · {camp.durationSec.toFixed(1)}s
                            </div>
                            <div className="truncate text-[10px] text-slate-400">
                              {camp.subtitle}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={exporting}
                            onClick={() => handleOpenContinuousCampaign(camp.id)}
                            className={`min-h-[32px] shrink-0 whitespace-nowrap rounded-md px-2.5 text-[11px] font-semibold transition ${
                              isActive
                                ? 'bg-amber-400 text-slate-950'
                                : 'border border-amber-400/45 bg-amber-500/20 text-amber-100 hover:bg-amber-500/35'
                            } disabled:opacity-40`}
                          >
                            {isActive ? 'Active' : 'Launch'}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Multi-Beat Documentary Storyboard Templates */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {STUDIO_SEQUENCE_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        disabled={exporting}
                        onClick={() => handleApplyCampaignTemplate(tpl)}
                        className="group flex flex-col justify-between gap-1 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-left transition hover:border-sky-400/45 hover:bg-sky-950/25 disabled:opacity-40"
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="truncate text-[11px] font-semibold text-slate-100 group-hover:text-sky-200">
                            {tpl.title}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-sky-300 tabular-nums">
                            {tpl.tag}
                          </span>
                        </div>
                        <span className="line-clamp-1 text-[10px] text-slate-400">
                          {tpl.summary}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>

                {/* Screenplay / JSON Manifest Paste */}
                <section className="space-y-2.5 rounded-xl border border-sky-500/30 bg-sky-950/15 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-sky-200">
                        Paste JSON Manifest or Script
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Supports root/beat flags, era (WWI/WWII/MODERN), aspectRatio (9:16/16:9), Vox mapSpec &amp; sceneSpec
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const sample = `{
  "title": "LADAKH ARMOR & BRIDGE ASSAULT",
  "theaterLabel": "INDIA vs PAKISTAN // LAC SECTOR",
  "flags": ["INDIA", "PAKISTAN"],
  "theater": "ladakh",
  "stylePreset": "BORDERLANDS_INK",
  "silent": false,
  "beats": [
    {
      "sceneId": "TANK_FENDER_CAM",
      "voText": "T-90 armor punches across the ridge line.",
      "durationSec": 3.0,
      "visualFilter": "gritty_16mm",
      "debrisStyle": "steel_sparks",
      "captionPos": "top",
      "glitch": false,
      "sfx": "tank_cannon"
    },
    {
      "sceneId": "TANK_DUEL_DESERT",
      "voText": "Direct armor engagement across open dunes.",
      "durationSec": 2.8,
      "debrisStyle": "sand_clods",
      "captionPos": "top",
      "ambientTail": "fire_burn",
      "sfx": "tank_cannon"
    },
    {
      "sceneId": "TRENCH_MORTAR_BARRAGE",
      "voText": "High-angle mortar salvo lands on forward positions.",
      "durationSec": 2.8,
      "debrisStyle": "sand_clods",
      "captionPos": "top",
      "sfx": "mortar"
    },
    {
      "sceneId": "BRIDGE_CROSSING_ASSAULT",
      "voText": "Mechanized column forces the river crossing under shellfire.",
      "durationSec": 3.2,
      "debrisStyle": "water_plume",
      "captionPos": "top",
      "sfx": "cannon_fire"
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

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadPastedScript}
                      disabled={!pastedScript.trim() || exporting}
                      className="min-h-[44px] flex-1 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
                    >
                      Load &amp; Preview Timeline
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadTridentDemo}
                      disabled={exporting}
                      className="min-h-[44px] shrink-0 rounded-xl border border-amber-400/50 bg-amber-500/20 px-3.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30 disabled:opacity-40"
                      title="Populate 3-beat 3D Trident Diorama demo JSON and preview timeline"
                    >
                      Load 3D Trident Demo
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadFpvSplineTest}
                      disabled={exporting}
                      className="min-h-[44px] shrink-0 rounded-xl border border-sky-400/50 bg-sky-500/20 px-3.5 text-xs font-semibold text-sky-100 transition hover:bg-sky-500/30 disabled:opacity-40"
                      title="Populate 6s FPV drone_pass spline camera keyframe test beat"
                    >
                      Load FPV Spline Test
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

                  {/* Multi-Nation Coalition Presets, Attacker Side & ISO Chips */}
                  <div className="space-y-2 border-t border-white/10 pt-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        Coalition Presets &amp; Attacker Side
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="flex items-center overflow-hidden rounded-lg border border-white/15 bg-black/40">
                          {(['A', 'B'] as const).map((atk) => {
                            const active = (voxStyle.attackerSide ?? 'B') === atk;
                            return (
                              <button
                                key={`proj-atk-${atk}`}
                                type="button"
                                disabled={exporting}
                                onClick={() => {
                                  voxStyleRef.current = { ...voxStyleRef.current, attackerSide: atk };
                                  setVoxStyle((prev) => ({ ...prev, attackerSide: atk }));
                                }}
                                className={`px-2 py-1 text-[10px] font-semibold whitespace-nowrap transition ${
                                  active
                                    ? atk === 'A'
                                      ? 'bg-sky-500/25 text-sky-200'
                                      : 'bg-rose-500/25 text-rose-200'
                                    : 'text-slate-400 hover:bg-white/10'
                                }`}
                              >
                                Atk: Side {atk}
                              </button>
                            );
                          })}
                        </div>
                        <select
                          value={voxStyle.moodPalette ?? 'auto'}
                          disabled={exporting}
                          onChange={(e) => {
                            const nextMood = e.target.value as MoodContinuityMode;
                            voxStyleRef.current = { ...voxStyleRef.current, moodPalette: nextMood };
                            setVoxStyle((prev) => ({ ...prev, moodPalette: nextMood }));
                          }}
                          title="Scene Lighting Continuity"
                          className="min-h-[26px] rounded-lg border border-white/15 bg-black/55 px-2 text-[10px] font-medium text-amber-200"
                        >
                          <option value="auto">Mood: Auto</option>
                          <option value="dark_dusk">Mood: Dark Dusk</option>
                          <option value="midnight">Mood: Midnight</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {COALITION_PRESETS.map((preset) => {
                        const isMatch =
                          JSON.stringify(voxStyle.coalitionA ?? []) === JSON.stringify(preset.coalitionA) &&
                          JSON.stringify(voxStyle.coalitionB ?? []) === JSON.stringify(preset.coalitionB);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={exporting}
                            onClick={() => handleSelectCoalitionPreset(preset)}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition ${
                              isMatch
                                ? 'border-amber-400/75 bg-amber-500/20 text-amber-100'
                                : 'border-white/10 bg-black/35 text-slate-300 hover:bg-white/10'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                      {(voxStyle.coalitionA?.length || voxStyle.coalitionB?.length) && (
                        <button
                          type="button"
                          disabled={exporting}
                          onClick={() => {
                            voxStyleRef.current = {
                              ...voxStyleRef.current,
                              coalitionA: undefined,
                              coalitionB: undefined,
                            };
                            setVoxStyle((prev) => ({
                              ...prev,
                              coalitionA: undefined,
                              coalitionB: undefined,
                            }));
                          }}
                          className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] text-slate-400 whitespace-nowrap hover:bg-white/15"
                        >
                          Reset 1v1
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(['A', 'B'] as const).map((side) => {
                        const selectedList = side === 'A' ? (voxStyle.coalitionA ?? []) : (voxStyle.coalitionB ?? []);
                        return (
                          <div key={`coalition-chips-${side}`} className="space-y-1">
                            <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                              <span>
                                Coalition {side} ({selectedList.length ? selectedList.join('+') : '1v1 Lead'})
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {COALITION_ISO_CODES.map((iso) => {
                                const active = selectedList.includes(iso);
                                return (
                                  <button
                                    key={`chip-${side}-${iso}`}
                                    type="button"
                                    disabled={exporting}
                                    onClick={() => toggleCoalitionIso(side, iso)}
                                    title={WORLD_MASTER_COUNTRY_ASSETS[iso]?.name ?? iso}
                                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap transition ${
                                      active
                                        ? side === 'A'
                                          ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                                          : 'border-rose-400 bg-rose-500/25 text-rose-100'
                                        : 'border-white/10 bg-black/35 text-slate-400 hover:bg-white/10 hover:text-slate-200'
                                    }`}
                                  >
                                    {iso}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Historical Era, Aspect Ratio & 2D/3D Render Mode Switchers */}
                  <div className="grid grid-cols-1 gap-2 border-t border-white/10 pt-2.5 sm:grid-cols-3">
                    <div>
                      <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        Historical Era (Silhouettes)
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            { id: 'MODERN', label: 'Modern' },
                            { id: 'WWII', label: 'WWII' },
                            { id: 'WWI', label: 'WWI' },
                          ] as Array<{ id: HistoricalEra; label: string }>
                        ).map((opt) => {
                          const active = era === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={exporting}
                              onClick={() => {
                                eraRef.current = opt.id;
                                setEra(opt.id);
                                voxStyleRef.current = { ...voxStyleRef.current, era: opt.id };
                                setVoxStyle((prev) => ({ ...prev, era: opt.id }));
                                if (opt.id !== 'MODERN') {
                                  const guarded = applyEraGuardrails(sceneId, opt.id);
                                  if (guarded.remappedFrom && guarded.sceneId !== sceneId) {
                                    setSceneId(guarded.sceneId);
                                    if (guarded.reason) {
                                      setStatus(`${opt.id} Guardrail: ${guarded.reason}`);
                                    }
                                  }
                                }
                              }}
                              className={`min-h-[36px] rounded-lg border px-2 text-xs font-semibold transition ${
                                active
                                  ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                                  : 'border-white/10 bg-black/35 text-slate-300 hover:bg-white/10'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      {era !== 'MODERN' && (
                        <div className="mt-1 rounded-md border border-amber-400/25 bg-amber-950/30 px-2 py-1 text-[10px] leading-snug text-amber-200/90">
                          {era === 'WWI'
                            ? 'WWI Guardrails (1914–1918): blocks missiles, SAMs, radar, jets, drones & cyber — auto-remaps to trench artillery, biplanes & field telegraph.'
                            : 'WWII Guardrails (1939–1945): blocks modern SAMs, FPV drones, stealth jets, ICBMs & cyber — auto-remaps to Flak 88, V-2/bombers & Enigma war room.'}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        Canvas &amp; MP4 Aspect Ratio
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {(
                          [
                            { id: '9:16', label: '9:16 Shorts (1080×1920)' },
                            { id: '16:9', label: '16:9 Wide (1920×1080)' },
                          ] as Array<{ id: AspectRatioMode; label: string }>
                        ).map((opt) => {
                          const active = aspectRatio === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={exporting}
                              onClick={() => {
                                aspectRatioRef.current = opt.id;
                                setAspectRatio(opt.id);
                                voxStyleRef.current = { ...voxStyleRef.current, aspectRatio: opt.id };
                                setVoxStyle((prev) => ({ ...prev, aspectRatio: opt.id }));
                              }}
                              className={`min-h-[36px] truncate rounded-lg border px-2 text-[11px] font-semibold transition ${
                                active
                                  ? 'border-sky-400 bg-sky-500/20 text-white'
                                  : 'border-white/10 bg-black/35 text-slate-300 hover:bg-white/10'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        Stage Render Mode (Toon 3D)
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {(
                          [
                            { id: '2D', label: '2D Ink Cel' },
                            { id: '3D', label: '3D Toon Stage' },
                          ] as Array<{ id: RenderMode; label: string }>
                        ).map((opt) => {
                          const active = renderMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={exporting}
                              onClick={() => applyRenderMode(opt.id)}
                              className={`min-h-[36px] truncate rounded-lg border px-2 text-[11px] font-semibold transition ${
                                active
                                  ? opt.id === '3D'
                                    ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                                    : 'border-sky-400 bg-sky-500/20 text-white'
                                  : 'border-white/10 bg-black/35 text-slate-300 hover:bg-white/10'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      {renderMode === '3D' && (
                        <select
                          value={cameraPreset}
                          disabled={exporting}
                          onChange={(e) => {
                            const next = e.target.value as CameraPresetMode;
                            cameraPresetRef.current = next;
                            setCameraPreset(next);
                          }}
                          className="mt-1 min-h-[30px] w-full rounded-lg border border-amber-400/35 bg-black/55 px-2 text-[11px] font-medium text-amber-100 outline-none focus:border-amber-400"
                        >
                          {CAMERA_PRESET_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      )}
                      {renderMode === '3D' && !isThreeStageScene(sceneId) && mode === 'scene' && (
                        <div className="mt-1 rounded-md border border-white/10 bg-black/30 px-2 py-1 text-[10px] leading-snug text-slate-400">
                          Maps, charts, broadsheets &amp; X-ray scenes stay 2D automatically.
                        </div>
                      )}
                    </div>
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
                          const guarded = applyEraGuardrails(forgedId, eraRef.current);
                          const targetId = guarded.sceneId;
                          const fDef = getSceneById(targetId);
                          stopPreviewVo(true);
                          unlockPreviewSound();
                          setSceneId(targetId);
                          setMode('scene');
                          setPlaying(true);
                          timeRef.current = 0;
                          triggerSustainSceneAudition(fDef);
                          if (guarded.remappedFrom && guarded.reason) {
                            setStatus(`${eraRef.current} Guardrail: ${guarded.reason}`);
                          }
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
                        const eraBlocked = era !== 'MODERN' && !isSceneAllowedInEra(d.id, era);
                        const active = d.id === sceneId && mode === 'scene';
                        return (
                          <button
                            key={`carousel-${d.id}`}
                            data-scene-id={d.id}
                            type="button"
                            disabled={exporting}
                            onClick={() => {
                              const guarded = applyEraGuardrails(d.id, eraRef.current);
                              const targetDef = getSceneById(guarded.sceneId);
                              lastCarouselSfxIdRef.current = targetDef.id;
                              stopPreviewVo(false);
                              unlockPreviewSound();
                              setSceneId(targetDef.id);
                              setMode('scene');
                              setPlaying(true);
                              timeRef.current = 0;
                              triggerSustainSceneAudition(targetDef);
                              if (guarded.remappedFrom && guarded.reason) {
                                setStatus(`${eraRef.current} Guardrail: ${guarded.reason} (${d.id} → ${targetDef.id})`);
                              }
                            }}
                            className={`flex min-w-[168px] snap-center flex-col justify-between gap-1 rounded-xl border p-2.5 text-left transition ${
                              active
                                ? 'border-sky-400 bg-sky-500/20 text-white'
                                : eraBlocked
                                  ? 'border-amber-500/30 bg-black/30 text-slate-400 hover:bg-white/10'
                                  : 'border-white/10 bg-black/40 text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-mono text-[10px] text-sky-400 tabular-nums">
                                #{String(d.index).padStart(2, '0')}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400">
                                {eraBlocked ? `${era}→` : `${d.durationSec}s`}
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
                        const eraBlocked = era !== 'MODERN' && !isSceneAllowedInEra(d.id, era);
                        const active = d.id === sceneId && mode === 'scene';
                        return (
                          <button
                            key={d.id}
                            type="button"
                            disabled={exporting}
                            onClick={() => {
                              const guarded = applyEraGuardrails(d.id, eraRef.current);
                              const targetDef = getSceneById(guarded.sceneId);
                              lastCarouselSfxIdRef.current = targetDef.id;
                              stopPreviewVo(false);
                              unlockPreviewSound();
                              setSceneId(targetDef.id);
                              setMode('scene');
                              setPlaying(true);
                              timeRef.current = 0;
                              triggerSustainSceneAudition(targetDef);
                              if (guarded.remappedFrom && guarded.reason) {
                                setStatus(`${eraRef.current} Guardrail: ${guarded.reason} (${d.id} → ${targetDef.id})`);
                              }
                            }}
                            className={`flex min-h-[42px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                              active
                                ? 'border-sky-400 bg-sky-500/20 text-white'
                                : eraBlocked
                                  ? 'border-amber-500/25 bg-black/25 text-slate-400 hover:bg-white/10'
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
                {/* Timeline Storyboard (Always clickable inline — updates persistent Live Preview immediately) */}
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
                      <button
                        type="button"
                        disabled={exporting}
                        onClick={() => {
                          setShots((prev) => [
                            ...prev,
                            {
                              sceneId: 'VIDEO_CLIP',
                              beatNumber: prev.length + 1,
                              clipStartSec: 0,
                              clipEndSec: 3.0,
                              durationSec: 3.0,
                              captionPos: 'top',
                              visualFilter: 'none',
                              glitch: false,
                            },
                          ]);
                          setMode('sequence');
                          setPlaying(true);
                          setStatus('Added VIDEO_CLIP beat — attach MP4/WebM or set clip slice below.');
                        }}
                        className="min-h-[36px] rounded-lg border border-sky-400/45 bg-sky-500/20 px-3 text-xs font-semibold text-sky-100 hover:bg-sky-500/30 disabled:opacity-45"
                      >
                        + Video Clip
                      </button>
                      {pacedShots.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            stopPreviewVo(true);
                            unlockPreviewSound();
                            setMode(mode === 'sequence' ? 'scene' : 'sequence');
                            timeRef.current = 0;
                          }}
                          className="min-h-[36px] rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-white hover:bg-white/15"
                        >
                          {mode === 'sequence' ? 'Switch to Single Scene' : `Play Sequence (${pacedShots.length})`}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTab('export')}
                        className="min-h-[36px] rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        Render &amp; Export →
                      </button>
                    </div>
                  </div>

                  {pacedShots.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/15 bg-black/30 p-3.5 text-center text-xs text-slate-400">
                      Previewing single scene <span className="font-semibold text-slate-200">{def.label}</span>. Paste a JSON manifest, click <span className="font-semibold text-sky-300">+ Video Clip</span>, or generate an AI script in Render &amp; Export.
                    </div>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {pacedShots.map((s, idx) => {
                        const sDef = getSceneById(s.sceneId, s.sceneSpec);
                        const dur = resolveShotDuration(s, pacing);
                        let beatStart = 0;
                        for (let k = 0; k < idx; k++) {
                          beatStart += resolveShotDuration(pacedShots[k], pacing);
                        }
                        const updateBeat = (patch: Partial<ShotCue>) => {
                          setShots((prev) =>
                            prev.map((item, j) => {
                              if (j !== idx) return item;
                              const next = { ...item, ...patch };
                              if (
                                typeof next.clipStartSec === 'number' &&
                                typeof next.clipEndSec === 'number' &&
                                next.clipEndSec > next.clipStartSec
                              ) {
                                next.durationSec = clampBeatDuration(next.clipEndSec - next.clipStartSec);
                              }
                              return next;
                            }),
                          );
                        };
                        const moveBeat = (toIdx: number) => {
                          if (toIdx < 0 || toIdx >= pacedShots.length || toIdx === idx) return;
                          setShots((prev) => {
                            const next = [...prev];
                            const [moved] = next.splice(idx, 1);
                            next.splice(toIdx, 0, moved);
                            return next;
                          });
                        };
                        return (
                          <div
                            key={`${s.sceneId}-${idx}`}
                            draggable={!exporting}
                            onDragStart={() => setDragBeatIdx(idx)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.preventDefault();
                              if (dragBeatIdx !== null && dragBeatIdx !== idx) {
                                setShots((prev) => {
                                  const next = [...prev];
                                  const [moved] = next.splice(dragBeatIdx, 1);
                                  next.splice(idx, 0, moved);
                                  return next;
                                });
                              }
                              setDragBeatIdx(null);
                            }}
                            onClick={() => {
                              stopPreviewVo(false);
                              unlockPreviewSound();
                              setMode('sequence');
                              setPlaying(true);
                              timeRef.current = beatStart;
                              drawFrame();
                            }}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                stopPreviewVo(false);
                                unlockPreviewSound();
                                setMode('sequence');
                                setPlaying(true);
                                timeRef.current = beatStart;
                                drawFrame();
                              }
                            }}
                            className="flex w-full cursor-pointer flex-col justify-center gap-1.5 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-left transition hover:border-sky-400/50 hover:bg-white/10"
                          >
                            <div className="flex w-full items-center justify-between gap-2 text-xs">
                              <span className="truncate font-semibold text-slate-100">
                                <span className="font-mono text-sky-400 tabular-nums">
                                  B{idx + 1}·{String(sDef.index).padStart(2, '0')}
                                </span>{' '}
                                {sDef.label}
                              </span>
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0 || exporting}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveBeat(idx - 1);
                                  }}
                                  className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-200 disabled:opacity-30"
                                  title="Move beat up"
                                >
                                  ▲
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === pacedShots.length - 1 || exporting}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveBeat(idx + 1);
                                  }}
                                  className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-200 disabled:opacity-30"
                                  title="Move beat down"
                                >
                                  ▼
                                </button>
                                <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                                  {s.voBuffer ? 'VO · ' : ''}
                                  {dur.toFixed(1)}s
                                </span>
                              </div>
                            </div>

                            <div className="line-clamp-1 text-[11px] text-slate-400">
                              {s.voText ?? (s.videoName ? `Clip: ${s.videoName}` : sDef.subtitle)}
                            </div>

                            {/* Compact Wave-1 Clip Slice / Filter / Caption Controls */}
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-1.5"
                            >
                              {s.sceneId === 'VIDEO_CLIP' && (
                                <label className="cursor-pointer rounded border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-200 hover:bg-sky-500/25">
                                  {s.videoName ? 'Replace MP4' : 'Attach MP4/WebM'}
                                  <input
                                    type="file"
                                    accept="video/mp4,video/webm,video/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      const url = URL.createObjectURL(file);
                                      updateBeat({ videoUrl: url, videoName: file.name });
                                      setMode('sequence');
                                      setPlaying(true);
                                      timeRef.current = beatStart;
                                      setStatus(`Attached ${file.name} to Beat ${idx + 1}`);
                                    }}
                                  />
                                </label>
                              )}

                              <div className="flex items-center gap-1 font-mono text-[10px] text-slate-300">
                                <span>In</span>
                                <input
                                  type="number"
                                  min={0}
                                  step={0.2}
                                  value={s.clipStartSec ?? 0}
                                  onChange={(e) => {
                                    const startVal = Math.max(0, Number(e.target.value) || 0);
                                    const endVal = s.clipEndSec && s.clipEndSec > startVal ? s.clipEndSec : startVal + dur;
                                    updateBeat({ clipStartSec: startVal, clipEndSec: Number(endVal.toFixed(2)) });
                                  }}
                                  className="w-12 rounded border border-white/15 bg-black/50 px-1 py-0.5 text-[10px] text-white"
                                />
                                <span>Out</span>
                                <input
                                  type="number"
                                  min={0.5}
                                  step={0.2}
                                  value={s.clipEndSec ?? Number(((s.clipStartSec ?? 0) + dur).toFixed(1))}
                                  onChange={(e) => {
                                    const startVal = s.clipStartSec ?? 0;
                                    const endVal = Math.max(startVal + 0.5, Number(e.target.value) || startVal + 0.5);
                                    updateBeat({ clipStartSec: startVal, clipEndSec: Number(endVal.toFixed(2)) });
                                  }}
                                  className="w-12 rounded border border-white/15 bg-black/50 px-1 py-0.5 text-[10px] text-white"
                                />
                              </div>

                              <select
                                value={s.visualFilter ?? 'none'}
                                onChange={(e) =>
                                  updateBeat({ visualFilter: e.target.value as VisualFilterMode })
                                }
                                className="rounded border border-white/15 bg-black/55 px-1.5 py-0.5 text-[10px] text-slate-200"
                              >
                                {VISUAL_FILTER_OPTIONS.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.label}
                                  </option>
                                ))}
                              </select>

                              <select
                                value={s.outcomeVariant ?? 'auto'}
                                disabled={exporting}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  updateBeat({ outcomeVariant: e.target.value as OutcomeVariant })
                                }
                                title="Choose tactical outcome for this beat"
                                className="rounded border border-white/15 bg-black/55 px-1.5 py-0.5 text-[10px] text-emerald-200"
                              >
                                {OUTCOME_VARIANT_OPTIONS.map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {o.label}
                                  </option>
                                ))}
                              </select>

                              <div
                                className="flex items-center overflow-hidden rounded border border-white/15 bg-black/55 font-mono text-[10px]"
                                title="Per-beat Attacker Side (prevents flag flips)"
                              >
                                {(['A', 'B'] as const).map((atk) => {
                                  const effAtk = s.attackerSide ?? voxStyle.attackerSide ?? 'B';
                                  const isSel = effAtk === atk;
                                  return (
                                    <button
                                      key={`beat-atk-${idx}-${atk}`}
                                      type="button"
                                      disabled={exporting}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        updateBeat({ attackerSide: atk });
                                      }}
                                      className={`px-1.5 py-0.5 whitespace-nowrap transition ${
                                        isSel
                                          ? atk === 'A'
                                            ? 'bg-sky-500/30 font-semibold text-sky-100'
                                            : 'bg-rose-500/30 font-semibold text-rose-100'
                                          : 'text-slate-400 hover:bg-white/10'
                                      }`}
                                    >
                                      Atk:{atk}
                                    </button>
                                  );
                                })}
                              </div>

                              {(() => {
                                const supports3d = isThreeStageScene(s.sceneId, {
                                  hasMapSpec: Boolean(s.mapSpec),
                                  hasNewspaperSpec: Boolean(s.newspaperSpec),
                                  hasChartSpec: Boolean(s.chartSpec),
                                });
                                return (
                                  <>
                                    <select
                                      value={supports3d ? s.renderMode ?? '' : '2D'}
                                      disabled={!supports3d || exporting}
                                      onChange={(e) => {
                                        const v = e.target.value;
                                        updateBeat({
                                          renderMode: v === '2D' || v === '3D' ? v : undefined,
                                        });
                                      }}
                                      title={
                                        supports3d
                                          ? 'Override project 2D / 3D render mode for this beat'
                                          : 'Maps, charts, broadsheets & X-ray beats always stay 2D'
                                      }
                                      className="rounded border border-white/15 bg-black/55 px-1.5 py-0.5 font-mono text-[10px] text-amber-200 disabled:text-slate-500"
                                    >
                                      {supports3d ? (
                                        <>
                                          <option value="">Mode: {renderMode}</option>
                                          <option value="2D">Force 2D</option>
                                          <option value="3D">Force 3D</option>
                                        </>
                                      ) : (
                                        <option value="2D">Always 2D</option>
                                      )}
                                    </select>
                                    {supports3d && (s.renderMode ?? renderMode) === '3D' && (
                                      <select
                                        value={s.cameraPreset ?? 'default'}
                                        disabled={exporting}
                                        onChange={(e) =>
                                          updateBeat({ cameraPreset: e.target.value as CameraPresetMode })
                                        }
                                        className="rounded border border-white/15 bg-black/55 px-1.5 py-0.5 font-mono text-[10px] text-sky-200"
                                      >
                                        {CAMERA_PRESET_OPTIONS.map((opt) => (
                                          <option key={opt.id} value={opt.id}>
                                            {opt.label}
                                          </option>
                                        ))}
                                      </select>
                                    )}
                                  </>
                                );
                              })()}

                              <button
                                type="button"
                                onClick={() =>
                                  updateBeat({
                                    captionPos: (s.captionPos ?? 'top') === 'top' ? 'bottom' : 'top',
                                  })
                                }
                                className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-200 hover:bg-white/15"
                              >
                                Cap: {(s.captionPos ?? 'top') === 'top' ? 'Top' : 'Bottom'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* RENDER & EXPORT VIEW */}
            {activeTab === 'export' && (
              <div className="space-y-4">
                {/* Render Controls & Key Toggles */}
                <section className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-emerald-200">
                        Render &amp; Export ({canvasDims.width}×{canvasDims.height} @ 60fps MP4)
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        {stageTitle} · {total.toFixed(1)}s · {era} · {aspectRatio} · {silentExport ? 'Video-Only / Silent' : 'AAC Stereo Audio'}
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
                        onChange={(e) => {
                          const checked = e.target.checked;
                          silentExportRef.current = checked;
                          setSilentExport(checked);
                          if (checked) {
                            previewMutedRef.current = true;
                            setPreviewMuted(true);
                            stopPreviewVo(true);
                          }
                        }}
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
                    <button
                      type="button"
                      onClick={() => {
                        const next = buildDefaultYouTubeQueuePackage({
                          topic,
                          pastedScript,
                          theaterLabel: activeTheater.label,
                          blueName: localThemes.blue.name,
                          redName: localThemes.red.name,
                          era,
                          shots: pacedShots,
                        });
                        setQueuePkg(next);
                        setQueueTagsText(next.tags.join(', '));
                        setQueueSlug(slugifyQueueFilename(next.title).replace(/\.json$/i, ''));
                        setQueueCopied(false);
                        setQueueOpen(true);
                      }}
                      className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/25"
                    >
                      <FileJson className="h-4 w-4" />
                      Export YouTube Queue Package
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

      {auditOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Scene Audit Report"
        >
          <div className="flex max-h-[84vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0c101a] text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold tracking-tight text-white">Audit All Scenes</h2>
                <p className="truncate font-mono text-[10px] text-slate-400">
                  180×320 offscreen · t=0.5s &amp; 2.0s · var &lt; 5 or throw ·{' '}
                  {auditReport ? `${auditReport.renderMode} / ${auditReport.era}` : `${renderMode} / ${era}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuditOpen(false)}
                aria-label="Close audit modal"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {auditRunning && (
                <div className="space-y-2 rounded-xl border border-sky-400/25 bg-sky-500/10 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-sky-200">Scanning scene catalog…</span>
                    <span className="font-mono text-[11px] text-sky-100 tabular-nums">
                      {auditProgress.done} / {auditProgress.total}
                    </span>
                  </div>
                  <progress
                    value={auditProgress.done}
                    max={Math.max(1, auditProgress.total)}
                    className="h-2 w-full overflow-hidden rounded-full bg-white/10 [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-sky-400 [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-white/10 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-sky-400"
                  />
                  {auditProgress.currentId && (
                    <p className="truncate font-mono text-[10px] text-slate-300">
                      {auditProgress.currentId}
                    </p>
                  )}
                </div>
              )}

              {auditReport && (
                <>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2">
                      <div className="font-mono text-base font-semibold text-white tabular-nums">
                        {auditReport.total}
                      </div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">
                        {auditReport.aborted ? 'Checked' : 'Total'}
                      </div>
                    </div>
                    <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2">
                      <div className="font-mono text-base font-semibold text-emerald-300 tabular-nums">
                        {auditReport.passed}
                      </div>
                      <div className="text-[10px] uppercase tracking-wider text-emerald-200/80">
                        Passed
                      </div>
                    </div>
                    <div
                      className={`rounded-xl border px-3 py-2 ${
                        auditReport.failed === 0
                          ? 'border-white/10 bg-black/30'
                          : 'border-rose-400/35 bg-rose-500/10'
                      }`}
                    >
                      <div
                        className={`font-mono text-base font-semibold tabular-nums ${
                          auditReport.failed === 0 ? 'text-slate-300' : 'text-rose-300'
                        }`}
                      >
                        {auditReport.failed}
                      </div>
                      <div
                        className={`text-[10px] uppercase tracking-wider ${
                          auditReport.failed === 0 ? 'text-slate-400' : 'text-rose-200/80'
                        }`}
                      >
                        Failed
                      </div>
                    </div>
                  </div>

                  {auditReport.failed === 0 ? (
                    <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-3 text-xs text-emerald-100">
                      {auditReport.aborted
                        ? 'No failures found before cancellation.'
                        : `All ${auditReport.total} scenes rendered cleanly with pixel variance >= 5 at both t=0.5s and t=2.0s.`}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-slate-300">
                        Failing scenes ({auditReport.failed}) — click any row to inspect on stage:
                      </p>
                      <div className="max-h-72 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-black/35 p-1.5">
                        {auditReport.failures.map((entry) => (
                          <button
                            key={entry.sceneId}
                            type="button"
                            onClick={() => handleJumpToAuditScene(entry)}
                            className="flex w-full items-start justify-between gap-2 rounded-lg border border-transparent px-2.5 py-2 text-left transition hover:border-rose-400/30 hover:bg-rose-500/10"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-mono text-[11px] font-semibold text-rose-200">
                                {entry.sceneId}
                              </div>
                              <div className="truncate text-[10px] text-slate-400">
                                {entry.error
                                  ? `ERR: ${entry.error}`
                                  : `var(0.5s)=${entry.varianceAt05 ?? '—'} · var(2.0s)=${entry.varianceAt20 ?? '—'}`}
                              </div>
                            </div>
                            <span className="shrink-0 rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-rose-200">
                              {entry.reason === 'error'
                                ? 'throw'
                                : entry.reason === 'blank_both'
                                  ? 'blank'
                                  : entry.reason === 'blank_t05'
                                    ? 't=0.5s'
                                    : 't=2.0s'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/25 px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                {auditRunning ? (
                  <button
                    type="button"
                    onClick={handleCancelSceneAudit}
                    className="min-h-[32px] rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-500/25"
                  >
                    Stop
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={exporting || planning || batch.active}
                    onClick={() => void handleRunSceneAudit()}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 text-[11px] font-semibold text-sky-100 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    Re-run
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!auditReport}
                  onClick={() => void handleCopyAudit()}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 text-[11px] font-semibold text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {auditCopied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                  {auditCopied ? 'Copied' : 'Copy JSON'}
                </button>
                <button
                  type="button"
                  disabled={!auditReport}
                  onClick={() => auditReport && downloadSceneAuditReport(auditReport)}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 text-[11px] font-semibold text-emerald-100 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download JSON
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {queueOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Export YouTube Queue Package"
        >
          <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0b111c] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Export YouTube Queue Package</h3>
                <p className="text-[11px] text-slate-400">
                  Target: <code className="text-cyan-300">DirectorSync/_youtube_queue/&lt;slug&gt;.json</code>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQueueOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-300 transition hover:bg-white/10 hover:text-white"
                aria-label="Close YouTube Queue Modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-white/10 bg-black/35 px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">categoryId</div>
                  <div className="font-mono text-xs font-semibold text-cyan-300">&quot;28&quot;</div>
                </div>
                <div className="rounded-lg border border-white/10 bg-black/35 px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">privacy</div>
                  <div className="font-mono text-xs font-semibold text-amber-300">&quot;private&quot;</div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-300">File Slug</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={queueSlug}
                    onChange={(e) => setQueueSlug(e.target.value)}
                    placeholder="director-short"
                    className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan-400"
                  />
                  <span className="font-mono text-xs text-slate-400">.json</span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-300">Title</label>
                <input
                  type="text"
                  value={queuePkg.title}
                  onChange={(e) => setQueuePkg((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-medium text-slate-300">Description</label>
                  <span className="font-mono text-[10px] text-emerald-300">Always ends with #Shorts</span>
                </div>
                <textarea
                  value={queuePkg.description}
                  onChange={(e) => setQueuePkg((prev) => ({ ...prev, description: e.target.value }))}
                  onBlur={() =>
                    setQueuePkg((prev) => ({ ...prev, description: ensureShortsSuffix(prev.description) }))
                  }
                  rows={4}
                  className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-300">Tags (comma-separated)</label>
                <input
                  type="text"
                  value={queueTagsText}
                  onChange={(e) => {
                    const text = e.target.value;
                    setQueueTagsText(text);
                    const tags = text
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean);
                    setQueuePkg((prev) => ({ ...prev, tags }));
                  }}
                  className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-medium text-slate-400">JSON Payload Preview</div>
                <pre className="max-h-36 overflow-auto rounded-lg border border-white/10 bg-black/60 p-2.5 font-mono text-[10px] text-slate-200">
                  {JSON.stringify(serializeYouTubeQueuePackage(queuePkg), null, 2)}
                </pre>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 bg-black/25 px-4 py-2.5">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyYouTubeQueuePackage(queuePkg);
                  if (ok) {
                    setQueueCopied(true);
                    setTimeout(() => setQueueCopied(false), 2000);
                  }
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-[11px] font-semibold text-slate-200 transition hover:bg-white/10"
              >
                {queueCopied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                {queueCopied ? 'Copied' : 'Copy JSON'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const savedFile = downloadYouTubeQueuePackage(queuePkg, queueSlug);
                  setStatus(`Exported YouTube Queue JSON: ${savedFile}`);
                  setQueueOpen(false);
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-3.5 text-[11px] font-semibold text-emerald-100 transition hover:bg-emerald-500/30"
              >
                <Download className="h-3.5 w-3.5" />
                Download Queue JSON
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
