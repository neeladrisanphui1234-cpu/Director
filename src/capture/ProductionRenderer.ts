import {
  getCanvasDimensions,
  type AmbientTailMode,
  type AspectRatioMode,
  type BeatGrade,
  type CameraMode,
  type CameraPresetMode,
  type CaptionPositionMode,
  type ChartSpec,
  type Faction,
  type FactionTheme,
  type HistoricalEra,
  type MapSpec,
  type MaterialDebrisStyle,
  type NewspaperSpec,
  type RenderMode,
  type ScenarioId,
  type SceneSpec,
  type SfxTier,
  type StylePreset,
  type OutcomeVariant,
  type VisualFilterMode,
} from '../sim/types';
import { buildNewspaperSpecForScene, isNewspaperSceneId, renderNewspaperBroadsheet } from '../sim/newspaperRenderer';
import { buildChartSpecForScene, isChartSceneId, renderAnimatedChartBeat } from '../sim/chartRenderer';
import { ArrayBufferTarget as Mp4ArrayBufferTarget, Muxer as Mp4Muxer } from 'mp4-muxer';
import {
  SFX_TIER_GAINS,
  SoundEngine,
  resolveSceneSfxTier,
  type AudioPresetId,
} from '../audio/SoundEngine';
import { drawStaticFlagRect, withAlpha } from '../sim/factionFlags';
import { getCountryByThemeId, resolveFactionTheme } from '../sim/factionThemes';
import { SCENE_H, SCENE_W, drawArchetype, type SceneRenderOptions } from '../sim/sceneArchetypes';
import {
  applyVisualFilterPass,
  easeInOutCubic,
  easeOutCubic,
  spawnMaterialDebris,
  springDamped,
} from '../sim/smart2d';
import { applyCinematicGrade, drawCameraBreath } from '../sim/cinematicPolish';
import { isThreeStageScene, renderThreeStageFrame } from '../sim/threeStage';
import {
  SCENE_CATALOG,
  applyEraGuardrails,
  getSceneById,
  sanitizeSceneSpecForEra,
  type SceneId,
} from '../sim/sceneCatalog';
import { computeVoxGlobeCamera, renderVoxGlobeMapBeat } from '../sim/worldMapData';
import {
  getContinuousCampaignSpec,
  isContinuousCampaignSceneId,
  scheduleContinuousCampaignAudio,
} from '../sim/continuousCampaigns';
import { disposeLiveSimCache, isLiveSimScene, renderLiveSimScene } from './LiveSimBridge';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createDioramaActionScene,
  type ActionEventType,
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
  type CameraKeyframe,
  type RegisteredBackdropId,
  type RegisteredTerrainId,
} from '../sim/dioramaRegistry';
import type { CamoPresetId } from '../sim/dioramaSeaAssets';
import { WORLD_TERRAIN_ATMOSPHERE, type WorldAtmospherePreset } from '../sim/dioramaWorldAssets';

export type ProductionThemes = Record<Faction, FactionTheme>;
export type { SceneRenderOptions };

// ============================================================================
// Pacing Presets
// ============================================================================

export type PacingPresetId = 'blitz' | 'docu_fast' | 'standard' | 'cinematic';

export interface PacingPreset {
  id: PacingPresetId;
  label: string;
  rangeLabel: string;
  minSec: number;
  maxSec: number;
  motionScale: number;
}

export const PACING_ORDER: PacingPresetId[] = ['blitz', 'docu_fast', 'standard', 'cinematic'];

export const PACING_PRESETS: Record<PacingPresetId, PacingPreset> = {
  blitz: {
    id: 'blitz',
    label: 'Blitz',
    rangeLabel: '1.8s–2.5s',
    minSec: 1.8,
    maxSec: 2.5,
    motionScale: 1.38,
  },
  docu_fast: {
    id: 'docu_fast',
    label: 'Docu-Fast',
    rangeLabel: '3s–4.5s',
    minSec: 3.0,
    maxSec: 4.5,
    motionScale: 1.15,
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    rangeLabel: '5s–6s',
    minSec: 5.0,
    maxSec: 6.0,
    motionScale: 1.0,
  },
  cinematic: {
    id: 'cinematic',
    label: 'Cinematic',
    rangeLabel: '7s–8s',
    minSec: 7.0,
    maxSec: 8.0,
    motionScale: 0.86,
  },
};

/**
 * Maps a scene's base catalog duration cleanly into the selected pacing range,
 * while never shortening a shot below its attached voiceover buffer duration
 * so audio and captions stay tightly synchronized.
 */
export function resolvePacedDuration(
  baseDurationSec: number,
  pacing: PacingPresetId = 'standard',
  voBufferDurationSec?: number,
): number {
  if (baseDurationSec >= 40.0) {
    return baseDurationSec;
  }
  const preset = PACING_PRESETS[pacing] ?? PACING_PRESETS.standard;
  const norm = Math.max(0, Math.min(1, (baseDurationSec - 5) / 3));
  let target = preset.minSec + norm * (preset.maxSec - preset.minSec);
  if (voBufferDurationSec && voBufferDurationSec > 0) {
    target = Math.max(target, voBufferDurationSec + 0.28);
  }
  return Number(target.toFixed(2));
}

export function resolveShotDuration(shot: ShotCue, pacing: PacingPresetId = 'standard'): number {
  const continuousSpec = getContinuousCampaignSpec(shot.sceneId);
  if (continuousSpec) {
    return continuousSpec.durationSec;
  }
  const voMin =
    shot.voBuffer?.duration && shot.voBuffer.duration > 0 ? shot.voBuffer.duration + 0.25 : 0;
  if (shot.explicitDuration && typeof shot.durationSec === 'number') {
    const clamped = Math.max(0.5, Math.min(12.0, shot.durationSec));
    return Number(Math.max(clamped, voMin).toFixed(2));
  }
  if (
    typeof shot.clipStartSec === 'number' &&
    typeof shot.clipEndSec === 'number' &&
    shot.clipEndSec > shot.clipStartSec
  ) {
    const slice = Math.max(0.5, Math.min(12.0, shot.clipEndSec - shot.clipStartSec));
    return Number(Math.max(slice, voMin).toFixed(2));
  }
  if (typeof shot.durationSec === 'number') {
    return Number(Math.max(0.5, shot.durationSec, voMin).toFixed(2));
  }
  const actionEntry = resolveActionRegistryEntry(shot.actionPreset);
  if (actionEntry) {
    return Number(Math.max(0.5, actionEntry.defaults.duration, voMin).toFixed(2));
  }
  const def = getSceneById(shot.sceneId, shot.sceneSpec);
  return resolvePacedDuration(def.durationSec, pacing, shot.voBuffer?.duration);
}

export function applyPacingToShots(shots: ShotCue[], pacing: PacingPresetId): ShotCue[] {
  return shots.map((shot) => {
    const continuousSpec = getContinuousCampaignSpec(shot.sceneId);
    if (continuousSpec) {
      return { ...shot, durationSec: continuousSpec.durationSec, explicitDuration: true };
    }
    if (shot.explicitDuration && typeof shot.durationSec === 'number') {
      const clamped = Math.max(0.5, Math.min(12.0, shot.durationSec));
      const finalDur =
        shot.voBuffer?.duration && shot.voBuffer.duration > 0
          ? Math.max(clamped, Number((shot.voBuffer.duration + 0.25).toFixed(2)))
          : Number(clamped.toFixed(2));
      return { ...shot, durationSec: finalDur };
    }
    if (
      typeof shot.clipStartSec === 'number' &&
      typeof shot.clipEndSec === 'number' &&
      shot.clipEndSec > shot.clipStartSec
    ) {
      return { ...shot, durationSec: resolveShotDuration(shot, pacing) };
    }
    const def = getSceneById(shot.sceneId, shot.sceneSpec);
    const dur = resolvePacedDuration(def.durationSec, pacing, shot.voBuffer?.duration);
    return { ...shot, durationSec: dur };
  });
}

// ============================================================================
// Vox-Style Layout & Transition Configuration
// ============================================================================

export type MapArrowStyle = 'curved_dashed' | 'bold_solid' | 'glowing_neon' | 'hidden';
export type FactionBadgeStyle = 'vox_pill' | 'minimal_flag' | 'military_hud' | 'off';
export type SceneTransitionStyle =
  | 'hard_cut'
  | 'ink_bleed'
  | 'diagonal_wipe'
  | 'zoom_punch'
  | 'match_cut_zoom'
  | 'glitch_cut'
  | 'crossfade';

export type MoodContinuityMode = 'auto' | 'dark_dusk' | 'midnight';

export interface VoxStyleConfig {
  arrowStyle: MapArrowStyle;
  badgeStyle: FactionBadgeStyle;
  transitionStyle: SceneTransitionStyle;
  stylePreset?: StylePreset;
  theaterLabel?: string;
  era?: HistoricalEra;
  aspectRatio?: AspectRatioMode;
  renderMode?: RenderMode;
  coalitionA?: string[];
  coalitionB?: string[];
  attackerSide?: 'A' | 'B';
  moodPalette?: MoodContinuityMode;
}

export const DEFAULT_VOX_STYLE: VoxStyleConfig = {
  arrowStyle: 'hidden',
  badgeStyle: 'vox_pill',
  transitionStyle: 'hard_cut',
  stylePreset: 'BORDERLANDS_INK',
  era: 'MODERN',
  aspectRatio: '9:16',
  renderMode: '2D',
  moodPalette: 'auto',
};

export interface ProductionRenderOptions extends SceneRenderOptions {
  titleOverride?: string;
  subtitleOverride?: string;
  durationOverride?: number;
  pacing?: PacingPresetId;
  voxStyle?: VoxStyleConfig;
  scenarioId?: ScenarioId;
  /** Play an opening transition bleed-in during the first 0.42s of a single scene preview. */
  showEntryTransition?: boolean;
  burnInCaptions?: boolean;
  cameraMode?: CameraMode | string;
  /** Previous shot's camera mode for smooth eased camera transition on beat entry. */
  prevCameraMode?: CameraMode | string;
  cameraPreset?: CameraPresetMode;
  camFov?: number;
  camOffset?: [number, number, number];
  grade?: BeatGrade;
  stylePreset?: StylePreset;
  era?: HistoricalEra;
  aspectRatio?: AspectRatioMode;
  renderMode?: RenderMode;
  sceneSpec?: SceneSpec;
  mapSpec?: MapSpec;
  newspaperSpec?: NewspaperSpec;
  chartSpec?: ChartSpec;
  narration?: string;
  clipStartSec?: number;
  clipEndSec?: number;
  visualFilter?: VisualFilterMode;
  outcomeVariant?: OutcomeVariant;
  coalitionA?: string[];
  flagOverride?: string;
  coalitionB?: string[];
  attackerSide?: 'A' | 'B';
  debrisStyle?: MaterialDebrisStyle;
  captionPos?: CaptionPositionMode;
  glitch?: boolean;
  videoUrl?: string;
  videoName?: string;
  /** Zero-based beat index for offscreen 3D Diorama rebuild tracking. */
  beatIndex?: number;
  /** Optional 29-unit 3D Diorama action preset ID (from ACTION_REGISTRY). */
  actionPreset?: string;
  /** Optional 3D Diorama world preset override. */
  world?: { terrain?: string; backdrop?: string; fireMode?: boolean };
  /** Optional 3D Diorama camo overrides for Side A and Side B. */
  camoA?: string;
  camoB?: string;
  /** Optional 3D Diorama flag color overrides for Side A and Side B. */
  flagA?: string;
  flagB?: string;
  /** Optional 3D Diorama camera configuration override. */
  camera?: {
    mode?: string;
    pos?: [number, number, number];
    target?: [number, number, number];
    fov?: number;
    offsetMode?: 'world' | 'relative';
    keyframes?: CameraKeyframe[];
  };
  /** Optional deterministic seed for 3D Diorama action choreography. */
  seed?: number;
}

export interface ShotCue {
  sceneId: SceneId;
  /** Beat index (1-based) in a multi-beat sequence. */
  beatNumber?: number;
  /** Optional override; defaults to the catalog duration or Orus VO duration. */
  durationSec?: number;
  /** Preserves custom per-beat timing (0.5s–12.0s) when explicitly specified in script/manifest. */
  explicitDuration?: boolean;
  /** Optional timeline / clip start offset in seconds (allows playing any slice of a longer clip). */
  clipStartSec?: number;
  /** Optional timeline / clip end offset in seconds (so impacts/events complete before beat cut). */
  clipEndSec?: number;
  /** Optional post visual filter override ("none" | "nvg_green" | "thermal_flir" | "gritty_16mm" | "comic_contrast" | "desaturated_flashback"). */
  visualFilter?: VisualFilterMode;
  outcomeVariant?: OutcomeVariant;
  coalitionA?: string[];
  flagOverride?: string;
  coalitionB?: string[];
  attackerSide?: 'A' | 'B';
  /** Optional material-specific debris style override. */
  debrisStyle?: MaterialDebrisStyle;
  /** Caption placement: defaults strictly to "top" (y=0.15 below HUD) rather than "bottom". */
  captionPos?: CaptionPositionMode;
  /** Strictly false by default — random CRT/glitch flicker only renders when explicitly true. */
  glitch?: boolean;
  /** Optional 4-5s post-beat ambient bed ("none" | "fire_burn" | "rain_storm"). */
  ambientTail?: AmbientTailMode;
  /** Optional attached local MP4/WebM object URL for VIDEO_CLIP beats. */
  videoUrl?: string;
  /** Display filename for an attached local VIDEO_CLIP asset. */
  videoName?: string;
  /** Optional per-beat camera mode override (e.g. JET_CLOSEUP, BIRDS_EYE_OVERWATCH). */
  cameraMode?: CameraMode | string;
  /** Optional 3D GTA-style camera angle preset ("default" | "gta_orbit" | "fender_cam" | "low_chase" | "gunship_overhead" | "impact_whip"). */
  cameraPreset?: CameraPresetMode;
  /** Optional per-beat color/optics grade. */
  grade?: BeatGrade;
  /** Optional per-beat historical era override (WWI | WWII | MODERN). */
  era?: HistoricalEra;
  /** Optional per-beat 2D | 3D render mode override (maps/charts/newspapers/X-ray stay 2D). */
  renderMode?: RenderMode;
  /** Optional per-beat country/faction override pair (e.g. ["INDIA", "PAKISTAN"]). */
  flags?: string[];
  /** Optional explicit SFX hint from JSON manifest (e.g. "tank_cannon", "jet_flyby", "radar_ping"). */
  sfx?: string;
  /** Optional structured 2.5D self-built scene specification. */
  sceneSpec?: SceneSpec;
  /** Optional Vox-style animated globe map beat specification. */
  mapSpec?: MapSpec;
  /** Optional Call of War / National Herald broadsheet newspaper cutout. */
  newspaperSpec?: NewspaperSpec;
  /** Optional 60fps animated data chart specification. */
  chartSpec?: ChartSpec;
  /** Optional custom hook label shown during Beat 1. */
  hookLabel?: string;
  /** Documentary voiceover line synchronized with this beat. */
  voText?: string;
  /** Decoded Orus TTS AudioBuffer backing this beat's VO. */
  voBuffer?: AudioBuffer;
  /** Optional 29-unit 3D Diorama action preset ID (from ACTION_REGISTRY). */
  actionPreset?: string;
  /** Optional 3D Diorama world preset override. */
  world?: { terrain?: string; backdrop?: string; fireMode?: boolean };
  /** Optional 3D Diorama camo overrides for Side A and Side B. */
  camoA?: string;
  camoB?: string;
  /** Optional 3D Diorama flag color overrides for Side A and Side B. */
  flagA?: string;
  flagB?: string;
  /** Optional 3D Diorama camera configuration override. */
  camera?: {
    mode?: string;
    pos?: [number, number, number];
    target?: [number, number, number];
    fov?: number;
    offsetMode?: 'world' | 'relative';
    keyframes?: CameraKeyframe[];
  };
  /** Optional deterministic seed for 3D Diorama action choreography. */
  seed?: number;
}

export function resolveShotThemes(
  shot: ShotCue | undefined,
  fallback: ProductionThemes,
): ProductionThemes {
  if (!shot?.flags?.length) return fallback;
  const resolvedBlue = shot.flags[0] ? resolveFactionTheme(String(shot.flags[0])) : undefined;
  const resolvedRed = shot.flags[1] ? resolveFactionTheme(String(shot.flags[1])) : undefined;
  if (!resolvedBlue && !resolvedRed) return fallback;
  const blue =
    resolvedBlue && resolvedBlue.id === fallback.blue.id && fallback.blue.hardware
      ? { ...resolvedBlue, hardware: fallback.blue.hardware }
      : resolvedBlue ?? fallback.blue;
  const red =
    resolvedRed && resolvedRed.id === fallback.red.id && fallback.red.hardware
      ? { ...resolvedRed, hardware: fallback.red.hardware }
      : resolvedRed ?? fallback.red;
  return { blue, red };
}

export interface Mp4ExportProgress {
  phase: 'audio' | 'encoding' | 'finalizing';
  progress: number;
  frame: number;
  totalFrames: number;
  message: string;
}

export type TimelineEventType =
  | 'beat_cut'
  | 'cannon_fire'
  | 'rifle_burst'
  | 'missile_launch'
  | 'intercept_blast'
  | 'rpg_hit'
  | 'chopper_crash'
  | 'flag_plant'
  | 'newspaper_slam';

export interface TimelineExportEvent {
  timeSec: number;
  type: TimelineEventType;
  beatIndex: number;
  sceneId: string;
  sfxTier: SfxTier;
  sfxGain: number;
  ambientTail: AmbientTailMode;
  detail?: string;
}

export interface ExportEventsManifest {
  version: '1.0';
  fps: number;
  durationSec: number;
  totalBeats: number;
  events: TimelineExportEvent[];
  ambientTails?: Array<{
    beatIndex: number;
    sceneId: string;
    ambientTail: AmbientTailMode;
    startSec: number;
    endSec: number;
  }>;
}

export interface Mp4ExportOptions {
  shots: ShotCue[];
  themes: ProductionThemes;
  fps?: number;
  sampleRate?: number;
  seed?: number;
  pacing?: PacingPresetId;
  voxStyle?: VoxStyleConfig;
  scenarioId?: ScenarioId;
  burnInCaptions?: boolean;
  silent?: boolean;
  audioPreset?: AudioPresetId;
  era?: HistoricalEra;
  aspectRatio?: AspectRatioMode;
  /** Optional output filename (with or without .mp4) used to auto-download `<export_name>_events.json`. */
  exportName?: string;
  signal?: AbortSignal;
  onProgress?: (p: Mp4ExportProgress) => void;
}

export interface Mp4ExportResult {
  blob: Blob;
  durationSec: number;
  fps: number;
  totalFrames: number;
  videoCodec: string;
  audioCodec: string | null;
  sampleRate: number;
  events: TimelineExportEvent[];
  eventsManifest: ExportEventsManifest;
}

export const PRODUCTION_W = SCENE_W;
export const PRODUCTION_H = SCENE_H;
const INK = '#090d16';

/**
 * Resets all mutable CanvasRenderingContext2D state (transform, alpha, composite op,
 * filter, shadow, line dash, smoothing, and path) so visuals or filters from one scene
 * (e.g. media/TV anchor overlays) can never bleed into the next scene.
 * When `clear` is true, also resets the save/clip stack (where supported) and clears pixels.
 */
export function resetCanvasContext(
  ctx: CanvasRenderingContext2D,
  w?: number,
  h?: number,
  clear = true,
): void {
  const cw = w ?? ctx.canvas.width;
  const ch = h ?? ctx.canvas.height;
  if (clear) {
    const resettable = ctx as CanvasRenderingContext2D & { reset?: () => void };
    if (typeof resettable.reset === 'function') {
      resettable.reset();
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  if ('filter' in ctx) {
    ctx.filter = 'none';
  }
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  ctx.imageSmoothingEnabled = true;
  ctx.beginPath();
  if (clear && cw > 0 && ch > 0) {
    ctx.clearRect(0, 0, cw, ch);
  }
}

let pooledTransitionCanvas: HTMLCanvasElement | null = null;
let pooledTransitionCtx: CanvasRenderingContext2D | null = null;

function getPooledCanvas(
  w = PRODUCTION_W,
  h = PRODUCTION_H,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!pooledTransitionCanvas) {
    pooledTransitionCanvas = document.createElement('canvas');
  }
  if (pooledTransitionCanvas.width !== w || pooledTransitionCanvas.height !== h) {
    pooledTransitionCanvas.width = w;
    pooledTransitionCanvas.height = h;
    pooledTransitionCtx = pooledTransitionCanvas.getContext('2d');
  }
  if (!pooledTransitionCtx) {
    pooledTransitionCtx = pooledTransitionCanvas.getContext('2d');
  }
  if (!pooledTransitionCtx) return null;
  resetCanvasContext(pooledTransitionCtx, w, h, true);
  return { canvas: pooledTransitionCanvas, ctx: pooledTransitionCtx };
}

let pooledTransitionInCanvas: HTMLCanvasElement | null = null;
let pooledTransitionInCtx: CanvasRenderingContext2D | null = null;

function getTransitionInCanvas(
  w = PRODUCTION_W,
  h = PRODUCTION_H,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!pooledTransitionInCanvas) {
    pooledTransitionInCanvas = document.createElement('canvas');
  }
  if (pooledTransitionInCanvas.width !== w || pooledTransitionInCanvas.height !== h) {
    pooledTransitionInCanvas.width = w;
    pooledTransitionInCanvas.height = h;
    pooledTransitionInCtx = pooledTransitionInCanvas.getContext('2d');
  }
  if (!pooledTransitionInCtx) {
    pooledTransitionInCtx = pooledTransitionInCanvas.getContext('2d');
  }
  if (!pooledTransitionInCtx) return null;
  resetCanvasContext(pooledTransitionInCtx, w, h, true);
  return { canvas: pooledTransitionInCanvas, ctx: pooledTransitionInCtx };
}

let pooledExportCanvas: HTMLCanvasElement | null = null;
let pooledExportCtx: CanvasRenderingContext2D | null = null;

function getExportCanvas(
  w = PRODUCTION_W,
  h = PRODUCTION_H,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!pooledExportCanvas) {
    pooledExportCanvas = document.createElement('canvas');
  }
  if (pooledExportCanvas.width !== w || pooledExportCanvas.height !== h) {
    pooledExportCanvas.width = w;
    pooledExportCanvas.height = h;
    pooledExportCtx = pooledExportCanvas.getContext('2d');
  }
  if (!pooledExportCtx) {
    pooledExportCtx = pooledExportCanvas.getContext('2d');
  }
  if (!pooledExportCtx) return null;
  resetCanvasContext(pooledExportCtx, w, h, true);
  return { canvas: pooledExportCanvas, ctx: pooledExportCtx };
}

let pooledArchetypeStageCanvas: HTMLCanvasElement | null = null;
let pooledArchetypeStageCtx: CanvasRenderingContext2D | null = null;

function getArchetypeStageCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  if (!pooledArchetypeStageCanvas) {
    pooledArchetypeStageCanvas = document.createElement('canvas');
    pooledArchetypeStageCanvas.width = SCENE_W;
    pooledArchetypeStageCanvas.height = SCENE_H;
    pooledArchetypeStageCtx = pooledArchetypeStageCanvas.getContext('2d');
  }
  if (!pooledArchetypeStageCtx) {
    pooledArchetypeStageCtx = pooledArchetypeStageCanvas.getContext('2d');
  }
  if (!pooledArchetypeStageCtx) return null;
  resetCanvasContext(pooledArchetypeStageCtx, SCENE_W, SCENE_H, true);
  return { canvas: pooledArchetypeStageCanvas, ctx: pooledArchetypeStageCtx };
}

let pooledPortraitScaleCanvas: HTMLCanvasElement | null = null;
let pooledPortraitScaleCtx: CanvasRenderingContext2D | null = null;

function getPortraitScaleCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  if (!pooledPortraitScaleCanvas) {
    pooledPortraitScaleCanvas = document.createElement('canvas');
    pooledPortraitScaleCanvas.width = PRODUCTION_W;
    pooledPortraitScaleCanvas.height = PRODUCTION_H;
    pooledPortraitScaleCtx = pooledPortraitScaleCanvas.getContext('2d');
  }
  if (!pooledPortraitScaleCtx) {
    pooledPortraitScaleCtx = pooledPortraitScaleCanvas.getContext('2d');
  }
  if (!pooledPortraitScaleCtx) return null;
  resetCanvasContext(pooledPortraitScaleCtx, PRODUCTION_W, PRODUCTION_H, true);
  return { canvas: pooledPortraitScaleCanvas, ctx: pooledPortraitScaleCtx };
}

function compositeArchetypeStageWidescreen(
  stageCanvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  const sy = 250;
  const sh = 1220;
  const scale = h / sh;
  const destW = Math.round(SCENE_W * scale);
  const destX = Math.round((w - destW) * 0.5);
  const edgeSlice = 72;

  ctx.save();
  try {
    resetCanvasContext(ctx, w, h, false);
    ctx.clearRect(0, 0, w, h);
    if (destX > 0) {
      ctx.drawImage(stageCanvas, 0, sy, edgeSlice, sh, 0, 0, destX + 2, h);
      ctx.drawImage(
        stageCanvas,
        SCENE_W - edgeSlice,
        sy,
        edgeSlice,
        sh,
        destX + destW - 2,
        0,
        w - (destX + destW) + 2,
        h,
      );
      const leftShade = ctx.createLinearGradient(0, 0, destX, 0);
      leftShade.addColorStop(0, 'rgba(6, 10, 18, 0.52)');
      leftShade.addColorStop(1, 'rgba(6, 10, 18, 0)');
      ctx.fillStyle = leftShade;
      ctx.fillRect(0, 0, destX, h);

      const rightShade = ctx.createLinearGradient(destX + destW, 0, w, 0);
      rightShade.addColorStop(0, 'rgba(6, 10, 18, 0)');
      rightShade.addColorStop(1, 'rgba(6, 10, 18, 0.52)');
      ctx.fillStyle = rightShade;
      ctx.fillRect(destX + destW, 0, w - (destX + destW), h);
    }
    ctx.drawImage(stageCanvas, 0, sy, SCENE_W, sh, destX, 0, destW, h);
  } finally {
    ctx.restore();
    resetCanvasContext(ctx, w, h, false);
  }
}

/** Clears pooled offscreen export/transition surfaces and live sim caches between batch clips so mobile RAM stays lean. */
export function clearPooledExportCanvases(): void {
  if (pooledExportCanvas && pooledExportCtx) {
    resetCanvasContext(pooledExportCtx, pooledExportCanvas.width, pooledExportCanvas.height, true);
  }
  if (pooledTransitionCanvas && pooledTransitionCtx) {
    resetCanvasContext(
      pooledTransitionCtx,
      pooledTransitionCanvas.width,
      pooledTransitionCanvas.height,
      true,
    );
  }
  if (pooledTransitionInCanvas && pooledTransitionInCtx) {
    resetCanvasContext(
      pooledTransitionInCtx,
      pooledTransitionInCanvas.width,
      pooledTransitionInCanvas.height,
      true,
    );
  }
  if (pooledArchetypeStageCanvas && pooledArchetypeStageCtx) {
    resetCanvasContext(pooledArchetypeStageCtx, SCENE_W, SCENE_H, true);
  }
  if (pooledPortraitScaleCanvas && pooledPortraitScaleCtx) {
    resetCanvasContext(pooledPortraitScaleCtx, PRODUCTION_W, PRODUCTION_H, true);
  }
  if (pooledThumbCanvas && pooledThumbCtx) {
    resetCanvasContext(pooledThumbCtx, pooledThumbCanvas.width, pooledThumbCanvas.height, true);
  }
  disposeLiveSimCache();
  disposeDioramaExportRuntime();
}

// ============================================================================
// Persistent Offscreen WebGL Renderer for 3D Diorama Offline Export
// ============================================================================

interface DioramaExportRuntime {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  hemi: THREE.HemisphereLight;
  key: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  skyGeo: THREE.SphereGeometry;
  skyMat: THREE.ShaderMaterial;
  skyUniforms: {
    uTopColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uGlowColor: { value: THREE.Color };
  };
  pmrem: THREE.PMREMGenerator;
  envRT: THREE.WebGLRenderTarget;
  focusSphere: THREE.Sphere;
  activeScene: ActionSceneController | null;
  activeBuildKey: string;
  width: number;
  height: number;
}

let dioramaExportGl: DioramaExportRuntime | null = null;
let dioramaExportActive = false;
const VALID_DIORAMA_CAMERA_MODES = new Set<ActionCameraMode>([
  'auto',
  'orbit',
  'chase',
  'flyby',
  'topdown',
  'low_angle',
  'manual',
  'spline',
]);

function resolveActionRegistryEntry(actionPreset?: string) {
  if (!actionPreset) return undefined;
  const norm = actionPreset.trim().toUpperCase().replace(/[\s-]+/g, '_');
  return ACTION_REGISTRY[norm];
}

function buildDioramaSpecFromFields(fields: {
  actionPreset?: string;
  durationSec?: number;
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
}): DioramaActionBeatSpec | null {
  const entry = resolveActionRegistryEntry(fields.actionPreset);
  if (!entry) return null;
  const defs = entry.defaults;

  const terrainRaw = fields.world?.terrain;
  const terrain: RegisteredTerrainId =
    terrainRaw && TERRAIN_REGISTRY[terrainRaw as RegisteredTerrainId]
      ? (terrainRaw as RegisteredTerrainId)
      : defs.world.terrain;

  const backdropRaw = fields.world?.backdrop;
  const backdrop: RegisteredBackdropId =
    backdropRaw && BACKDROP_REGISTRY[backdropRaw as RegisteredBackdropId]
      ? (backdropRaw as RegisteredBackdropId)
      : defs.world.backdrop;

  const camoA: CamoPresetId =
    fields.camoA && CAMO_REGISTRY[fields.camoA as CamoPresetId]
      ? (fields.camoA as CamoPresetId)
      : defs.camoA;
  const camoB: CamoPresetId =
    fields.camoB && CAMO_REGISTRY[fields.camoB as CamoPresetId]
      ? (fields.camoB as CamoPresetId)
      : defs.camoB;

  const keyframes =
    Array.isArray(fields.camera?.keyframes) && fields.camera!.keyframes!.length > 0
      ? fields.camera!.keyframes!
      : defs.camera?.keyframes;
  const rawMode = fields.camera?.mode as ActionCameraMode | undefined;
  const mode: ActionCameraMode =
    rawMode && VALID_DIORAMA_CAMERA_MODES.has(rawMode)
      ? rawMode
      : keyframes && keyframes.length > 0
        ? 'spline'
        : (defs.camera?.mode ?? 'auto');

  const camera: ActionCameraSpec = {
    mode,
    ...(fields.camera?.pos ? { pos: fields.camera.pos } : defs.camera?.pos ? { pos: defs.camera.pos } : {}),
    ...(fields.camera?.target
      ? { target: fields.camera.target }
      : defs.camera?.target
        ? { target: defs.camera.target }
        : {}),
    ...(typeof fields.camera?.fov === 'number'
      ? { fov: fields.camera.fov }
      : typeof defs.camera?.fov === 'number'
        ? { fov: defs.camera.fov }
        : {}),
    ...(fields.camera?.offsetMode === 'relative' || fields.camera?.offsetMode === 'world'
      ? { offsetMode: fields.camera.offsetMode }
      : defs.camera?.offsetMode
        ? { offsetMode: defs.camera.offsetMode }
        : {}),
    ...(keyframes && keyframes.length > 0 ? { keyframes } : {}),
  };

  return {
    actionPreset: entry.id as ActionPresetId,
    duration: fields.durationSec ?? defs.duration,
    world: {
      terrain,
      backdrop,
      fireMode:
        typeof fields.world?.fireMode === 'boolean' ? fields.world.fireMode : defs.world.fireMode,
    },
    camera,
    camoA,
    camoB,
    flagA: fields.flagA ?? defs.flagA,
    flagB: fields.flagB ?? defs.flagB,
    seed: typeof fields.seed === 'number' ? fields.seed : defs.seed,
  };
}

export function disposeDioramaExportRuntime(): void {
  if (!dioramaExportGl) return;
  const rt = dioramaExportGl;
  dioramaExportGl = null;
  if (rt.activeScene) {
    try {
      rt.scene.remove(rt.activeScene.sceneRoot);
      rt.activeScene.dispose();
    } catch {
      // ignore disposal errors during teardown
    }
    rt.activeScene = null;
  }
  rt.activeBuildKey = '';
  try {
    rt.skyGeo.dispose();
    rt.skyMat.dispose();
    rt.envRT.dispose();
    rt.pmrem.dispose();
    rt.renderer.dispose();
  } catch {
    // ignore WebGL cleanup errors
  }
}

function getOrCreateDioramaExportRuntime(w: number, h: number): DioramaExportRuntime | null {
  if (typeof document === 'undefined' || !dioramaExportActive) return null;
  if (!dioramaExportGl) {
    let renderer: THREE.WebGLRenderer | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
        preserveDrawingBuffer: true,
      });

      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = false;

      const scene = new THREE.Scene();
      const initAtm = WORLD_TERRAIN_ATMOSPHERE.ocean;
      scene.background = new THREE.Color(initAtm.fogHex);
      scene.fog = new THREE.FogExp2(initAtm.fogHex, initAtm.fogDensity);

      pmrem = new THREE.PMREMGenerator(renderer);
      envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.38;

      const camera = new THREE.PerspectiveCamera(42, w / Math.max(1, h), 0.2, 500);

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

      dioramaExportGl = {
        renderer,
        scene,
        camera,
        hemi,
        key,
        rim,
        skyGeo,
        skyMat,
        skyUniforms,
        pmrem,
        envRT,
        focusSphere: new THREE.Sphere(),
        activeScene: null,
        activeBuildKey: '',
        width: w,
        height: h,
      };
    } catch {
      try {
        envRT?.dispose();
        pmrem?.dispose();
        renderer?.dispose();
      } catch {
        // ignore partial WebGL teardown errors
      }
      return null;
    }
  }

  if (dioramaExportGl.width !== w || dioramaExportGl.height !== h) {
    dioramaExportGl.width = w;
    dioramaExportGl.height = h;
    dioramaExportGl.renderer.setSize(w, h, false);
    dioramaExportGl.camera.aspect = w / Math.max(1, h);
    dioramaExportGl.camera.updateProjectionMatrix();
  }
  return dioramaExportGl;
}

function applyDioramaAtmosphere(
  rt: DioramaExportRuntime,
  atm: WorldAtmospherePreset,
  focusDist: number,
): void {
  rt.skyUniforms.uTopColor.value.setHex(atm.skyTopHex);
  rt.skyUniforms.uMidColor.value.setHex(atm.skyMidHex);
  rt.skyUniforms.uHorizonColor.value.setHex(atm.skyHorizonHex);
  rt.skyUniforms.uGlowColor.value.setHex(atm.horizonGlowHex ?? atm.skyHorizonHex);
  rt.renderer.setClearColor(atm.fogHex, 1);
  rt.scene.background = new THREE.Color(atm.fogHex);
  rt.scene.fog = new THREE.FogExp2(
    atm.fogHex,
    Math.min(atm.fogDensity, 0.62 / Math.max(30, focusDist)),
  );
  rt.hemi.color.setHex(atm.hemiSkyHex);
  rt.hemi.groundColor.setHex(atm.hemiGroundHex);
  rt.key.color.setHex(atm.keyHex);
  rt.key.intensity = atm.keyIntensity;
}

function renderDioramaBeatTo2dCtx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  localT: number,
  opts: ProductionRenderOptions,
): boolean {
  const spec = buildDioramaSpecFromFields({
    actionPreset: opts.actionPreset,
    durationSec: opts.durationOverride,
    world: opts.world,
    camoA: opts.camoA,
    camoB: opts.camoB,
    flagA: opts.flagA,
    flagB: opts.flagB,
    camera: opts.camera,
    seed: opts.seed,
  });
  if (!spec) return false;

  const rt = getOrCreateDioramaExportRuntime(w, h);
  if (!rt) return false;

  const buildKey = JSON.stringify({
    beatIndex: opts.beatIndex ?? -1,
    actionPreset: spec.actionPreset,
    duration: spec.duration,
    world: spec.world,
    camoA: spec.camoA,
    camoB: spec.camoB,
    flagA: spec.flagA,
    flagB: spec.flagB,
    seed: spec.seed,
  });

  if (!rt.activeScene || rt.activeBuildKey !== buildKey) {
    if (rt.activeScene) {
      rt.scene.remove(rt.activeScene.sceneRoot);
      rt.activeScene.dispose();
      rt.activeScene = null;
    }
    const ctrl = createDioramaActionScene(spec);
    rt.scene.add(ctrl.sceneRoot);
    ctrl.getCameraFocusSphere(rt.focusSphere);
    applyDioramaAtmosphere(rt, ctrl.getAtmosphere(), Math.max(24, rt.focusSphere.radius * 2.4));
    rt.activeScene = ctrl;
    rt.activeBuildKey = buildKey;
  }

  const evalT = Math.max(0, localT);
  const aspect = w / Math.max(1, h);
  rt.activeScene.update(evalT);
  rt.activeScene.evaluateActionCamera(rt.camera, evalT, aspect, spec.camera);
  rt.renderer.render(rt.scene, rt.camera);
  ctx.drawImage(rt.renderer.domElement, 0, 0, w, h);
  return true;
}

let pooledThumbCanvas: HTMLCanvasElement | null = null;
let pooledThumbCtx: CanvasRenderingContext2D | null = null;

function getThumbCanvas(
  w: number,
  h: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!pooledThumbCanvas) {
    pooledThumbCanvas = document.createElement('canvas');
  }
  if (pooledThumbCanvas.width !== w || pooledThumbCanvas.height !== h) {
    pooledThumbCanvas.width = w;
    pooledThumbCanvas.height = h;
    pooledThumbCtx = pooledThumbCanvas.getContext('2d');
  }
  if (!pooledThumbCtx) {
    pooledThumbCtx = pooledThumbCanvas.getContext('2d');
  }
  if (!pooledThumbCtx) return null;
  resetCanvasContext(pooledThumbCtx, w, h, true);
  return { canvas: pooledThumbCanvas, ctx: pooledThumbCtx };
}

// ============================================================================
// Vox-Style Live Overlays (Faction Badges & Transitions)
// ============================================================================

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Vox-style customizable Faction Badge & Label bar rendered in the upper safe zone
 * showing the live selected Blue vs Red countries (flag + name + ISO + theater).
 */
function drawVoxFactionBadges(
  ctx: CanvasRenderingContext2D,
  style: FactionBadgeStyle,
  themes: ProductionThemes,
  theaterLabel?: string,
  w = PRODUCTION_W,
  h = PRODUCTION_H,
): void {
  if (style === 'off') return;

  const isLandscape = w > h;
  const blueCountry = getCountryByThemeId(themes.blue.id);
  const redCountry = getCountryByThemeId(themes.red.id);
  const blueCode = blueCountry?.iso ?? 'BLU';
  const redCode = redCountry?.iso ?? 'RED';
  const blueName = (blueCountry?.name ?? themes.blue.name).toUpperCase();
  const redName = (redCountry?.name ?? themes.red.name).toUpperCase();

  ctx.save();

  if (style === 'vox_pill') {
    const barW = isLandscape ? 920 : 860;
    const barH = isLandscape ? 66 : 74;
    const x = (w - barW) * 0.5;
    const y = isLandscape ? 32 : 74;

    // Editorial shadow + matte dark slate card
    ctx.fillStyle = 'rgba(9, 13, 22, 0.48)';
    drawRoundedRect(ctx, x + 5, y + 6, barW, barH, barH * 0.5);
    ctx.fill();

    ctx.fillStyle = 'rgba(13, 18, 29, 0.92)';
    drawRoundedRect(ctx, x, y, barW, barH, barH * 0.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.2)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Accent split bottom trim (Blue left / Red right)
    ctx.save();
    drawRoundedRect(ctx, x, y, barW, barH, barH * 0.5);
    ctx.clip();
    ctx.fillStyle = themes.blue.primary;
    ctx.fillRect(x, y + barH - 6, barW * 0.5, 6);
    ctx.fillStyle = themes.red.primary;
    ctx.fillRect(x + barW * 0.5, y + barH - 6, barW * 0.5, 6);
    ctx.restore();

    // Blue flag + name
    drawStaticFlagRect(ctx, themes.blue, x + 22, y + (barH - 36) * 0.5, 56, 36, 'blue');
    ctx.font = '800 24px "Space Grotesk", "Oswald", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(blueName.slice(0, 15), x + 92, y + barH * 0.5 - 1);

    // Center VS crest
    const cx = w * 0.5;
    ctx.fillStyle = '#facc15';
    ctx.font = '900 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('VS', cx, y + barH * 0.5 - 1);

    // Red flag + name (right aligned)
    drawStaticFlagRect(ctx, themes.red, x + barW - 78, y + (barH - 36) * 0.5, 56, 36, 'red');
    ctx.font = '800 24px "Space Grotesk", "Oswald", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(redName.slice(0, 15), x + barW - 92, y + barH * 0.5 - 1);

    // Optional clean theater sub-caption below
    if (theaterLabel) {
      ctx.font = '700 16px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
      ctx.fillText(theaterLabel.toUpperCase(), cx, y + barH + 22);
    }
  } else if (style === 'minimal_flag') {
    const y = isLandscape ? 36 : 78;
    // Left minimal flag tag
    drawStaticFlagRect(ctx, themes.blue, 54, y, 54, 34, 'blue');
    ctx.font = '800 24px "Oswald", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(9, 13, 22, 0.88)';
    ctx.strokeText(`${blueCode} · ${blueName.slice(0, 13)}`, 120, y + 18);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`${blueCode} · ${blueName.slice(0, 13)}`, 120, y + 18);

    // Right minimal flag tag
    drawStaticFlagRect(ctx, themes.red, w - 108, y, 54, 34, 'red');
    ctx.textAlign = 'right';
    ctx.strokeText(`${redName.slice(0, 13)} · ${redCode}`, w - 120, y + 18);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`${redName.slice(0, 13)} · ${redCode}`, w - 120, y + 18);
  } else if (style === 'military_hud') {
    const y = isLandscape ? 30 : 70;
    const boxW = isLandscape ? 380 : 350;
    const boxH = 68;
    const lx = 46;
    const rx = w - 46 - boxW;

    const drawHudCard = (bx: number, theme: FactionTheme, code: string, name: string, side: Faction) => {
      ctx.fillStyle = 'rgba(6, 12, 20, 0.82)';
      ctx.fillRect(bx, y, boxW, boxH);
      ctx.strokeStyle = withAlpha(theme.highlight, 0.72);
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, y, boxW, boxH);

      // Corner tactical brackets
      const br = 14;
      ctx.strokeStyle = theme.highlight;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx, y + br);
      ctx.lineTo(bx, y);
      ctx.lineTo(bx + br, y);
      ctx.moveTo(bx + boxW - br, y + boxH);
      ctx.lineTo(bx + boxW, y + boxH);
      ctx.lineTo(bx + boxW, y + boxH - br);
      ctx.stroke();

      drawStaticFlagRect(ctx, theme, bx + 14, y + 16, 52, 34, side);
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.fillStyle = theme.highlight;
      ctx.fillText(`${side === 'blue' ? 'FORCE A' : 'FORCE B'} // ${code}`, bx + 78, y + 12);
      ctx.font = '800 21px "JetBrains Mono", monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(name.slice(0, 14), bx + 78, y + 32);
    };

    drawHudCard(lx, themes.blue, blueCode, blueName, 'blue');
    drawHudCard(rx, themes.red, redCode, redName, 'red');

    if (theaterLabel) {
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(250, 204, 21, 0.92)';
      ctx.fillText(theaterLabel.toUpperCase(), w * 0.5, y + boxH + 22);
    }
  }

  ctx.restore();
}

/** Splits beat voiceover text into timed 3–4 word DocuCap display chunks. */
export function activeVoCaptionChunk(voText: string, localT: number, voDuration: number): string {
  const words = voText.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const chunks: string[] = [];
  const step = words.length <= 8 ? 3 : 4;
  for (let i = 0; i < words.length; i += step) {
    chunks.push(words.slice(i, i + step).join(' ').toUpperCase());
  }
  const frac = Math.max(0, Math.min(0.9999, localT / Math.max(0.5, voDuration)));
  return chunks[Math.floor(frac * chunks.length)] ?? chunks[0];
}

function drawShortsVoCaption(
  ctx: CanvasRenderingContext2D,
  title: string,
  subtitle: string,
  themes: ProductionThemes,
  w = PRODUCTION_W,
  h = PRODUCTION_H,
  captionPos: CaptionPositionMode = 'top',
): void {
  const cleanTitle = title.trim();
  const cleanSub = subtitle.trim();
  if (!cleanTitle && !cleanSub) return;

  const isLandscape = w > h;
  const boxW = isLandscape ? Math.min(1180, w - 180) : 856;
  const x = isLandscape ? (w - boxW) * 0.5 : 64;
  const boxH = isLandscape ? (cleanSub ? 124 : 92) : cleanSub ? 140 : 104;
  const y =
    captionPos === 'bottom'
      ? isLandscape
        ? h - boxH - 42
        : cleanSub
          ? 1280
          : 1300
      : isLandscape
        ? 114
        : Math.round(h * 0.15);
  ctx.save();
  ctx.fillStyle = 'rgba(5, 8, 14, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, 10);
  ctx.fill();

  const bw = boxW / 2;
  ctx.fillStyle = themes.blue.primary;
  ctx.fillRect(x, y, bw, 6);
  ctx.fillStyle = themes.red.primary;
  ctx.fillRect(x + bw, y, bw, 6);

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';

  if (cleanTitle) {
    ctx.font = isLandscape
      ? '800 56px "Barlow Condensed", sans-serif'
      : '800 66px "Barlow Condensed", sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = INK;
    const ty = cleanSub ? y + (isLandscape ? 60 : 68) : y + (isLandscape ? 66 : 74);
    ctx.strokeText(cleanTitle, x + 24, ty, boxW - 48);
    ctx.fillStyle = '#f5c542';
    ctx.fillText(cleanTitle, x + 24, ty, boxW - 48);
  }

  if (cleanSub) {
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.strokeText(cleanSub, x + 24, y + boxH - 22, boxW - 48);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(cleanSub, x + 24, y + boxH - 22, boxW - 48);
  }
  ctx.restore();
}

const VALID_CAMERA_MODES = new Set<string>([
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

function resolveCameraMode(raw?: string): CameraMode | undefined {
  if (!raw) return undefined;
  const upper = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  return VALID_CAMERA_MODES.has(upper) ? (upper as CameraMode) : undefined;
}

function easeInOutQuint(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 16 * x * x * x * x * x : 1 - Math.pow(-2 * x + 2, 5) * 0.5;
}

function sampleArchetypeCameraPose(
  mode: CameraMode | undefined,
  animT: number,
  animDur: number,
): { zoom: number; dx: number; dy: number; tilt: number } {
  const u = clamp01(animT / Math.max(0.5, animDur));
  const entryEase = easeOutCubic(clamp01(animT / 0.45));
  const entrySpring = springDamped(animT, 9.5, 0.85);
  const driftX = Math.sin(animT * 0.68) * 3.0 * entryEase;
  const driftY = Math.cos(animT * 0.54) * 2.2 * entryEase;
  const driftRoll = Math.sin(animT * 0.44 + 0.4) * 0.002 * entryEase;

  if (!mode || mode === 'LOCKED_WIDE' || mode === 'TACTICAL_MAP') {
    const breathAmp = mode === 'TACTICAL_MAP' ? 0.22 : 0.92;
    return {
      zoom: 1.0 + Math.sin(animT * 0.5) * 0.004 * breathAmp,
      dx: Math.sin(animT * 0.65) * 1.4 * breathAmp,
      dy: Math.cos(animT * 0.52) * 1.1 * breathAmp,
      tilt: 0,
    };
  }

  const smoothU = easeInOutCubic(u);
  let zoom = 1;
  let dx = driftX;
  let dy = driftY;
  let tilt = driftRoll;

  if (
    mode === 'JET_CLOSEUP' ||
    mode === 'TANK_TURRET_GIMBAL' ||
    mode === 'SHELL_FOLLOW_CAM' ||
    mode === 'SOLDIER_RUN_RELOAD'
  ) {
    zoom = 1.04 + smoothU * 0.1 - (1 - entrySpring) * 0.015;
    dx += Math.sin(smoothU * Math.PI) * 14 * entryEase;
  } else if (mode === 'TRENCH_POV') {
    zoom = 1.03 + smoothU * 0.07;
    tilt += (-0.012 + Math.sin(animT * 0.62) * 0.002) * entryEase;
    dy += 8 * entryEase;
  } else if (mode === 'BIRDS_EYE_OVERWATCH') {
    zoom = 1.03;
    dy += (-10 + smoothU * 20) * entryEase;
  } else if (mode === 'MISSILE_TRACK') {
    zoom = 1.04 + smoothU * 0.09;
    dy += -smoothU * 26;
  } else if (mode === 'PAN_CLASH') {
    zoom = 1.04;
    dx += (smoothU - 0.5) * 32 * entryEase;
  }

  return { zoom, dx, dy, tilt };
}

function applyArchetypeCameraTransform(
  ctx: CanvasRenderingContext2D,
  cameraMode: string | undefined,
  animT: number,
  animDur: number,
  w = PRODUCTION_W,
  h = PRODUCTION_H,
  prevCameraMode?: string | undefined,
): void {
  const mode = resolveCameraMode(cameraMode);
  const prevMode = resolveCameraMode(prevCameraMode);
  const cx = w * 0.5;
  const cy = h * 0.45;

  const isSwitchingMode = Boolean(prevMode && mode && prevMode !== mode);

  if (!isSwitchingMode && (!mode || mode === 'LOCKED_WIDE' || mode === 'TACTICAL_MAP')) {
    drawCameraBreath(ctx, animT, mode === 'TACTICAL_MAP' ? 0.22 : 0.92, w, h);
    return;
  }

  const targetPose = sampleArchetypeCameraPose(mode, animT, animDur);
  let zoom = targetPose.zoom;
  let dx = targetPose.dx;
  let dy = targetPose.dy;
  let tilt = targetPose.tilt;

  // Smooth quintic transition when switching between camera modes (eliminates hard snap)
  if (isSwitchingMode && prevMode) {
    const transitionDur = Math.min(0.85, Math.max(0.45, animDur * 0.28));
    if (animT < transitionDur) {
      const prevPose = sampleArchetypeCameraPose(prevMode, animDur * 0.85, animDur);
      const ease = easeInOutQuint(animT / transitionDur);
      zoom = Math.exp(
        Math.log(Math.max(0.25, prevPose.zoom)) +
          (Math.log(Math.max(0.25, targetPose.zoom)) - Math.log(Math.max(0.25, prevPose.zoom))) * ease,
      );
      dx = prevPose.dx + (targetPose.dx - prevPose.dx) * ease;
      dy = prevPose.dy + (targetPose.dy - prevPose.dy) * ease;
      tilt = prevPose.tilt + (targetPose.tilt - prevPose.tilt) * ease;
    }
  }

  ctx.translate(cx + dx, cy + dy);
  if (tilt !== 0) ctx.rotate(tilt);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
}

function applyBeatGradePostPass(
  ctx: CanvasRenderingContext2D,
  grade: BeatGrade | undefined,
  t: number,
  alreadyAppliedBySim: boolean,
  w = PRODUCTION_W,
  h = PRODUCTION_H,
): void {
  if (!grade || grade === 'STANDARD') return;

  ctx.save();
  if (grade === 'NVG_GREEN' && !alreadyAppliedBySim) {
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#071a0c';
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = '#39ff14';
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(4, 14, 6, 0.22)';
    const offset = Math.floor((t * 40) % 6);
    for (let sy = offset; sy < h; sy += 6) {
      ctx.fillRect(0, sy, w, 2);
    }

    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.46,
      Math.min(w, h) * 0.32,
      w * 0.5,
      h * 0.46,
      Math.max(w, h) * 0.6,
    );
    vig.addColorStop(0, 'rgba(7, 26, 12, 0)');
    vig.addColorStop(0.75, 'rgba(5, 16, 8, 0.44)');
    vig.addColorStop(1, 'rgba(2, 6, 4, 0.92)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  } else if (grade === 'FLIR_WHOT' && !alreadyAppliedBySim) {
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = '#2d3b4e';
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = 'rgba(215, 228, 244, 0.14)';
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(10, 14, 20, 0.24)';
    for (let sy = 0; sy < h; sy += 8) {
      ctx.fillRect(0, sy, w, 1.5);
    }
  } else if (grade === 'NOIR_BORDER') {
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = '#9aa6b8';
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'source-over';
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.3,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.65,
    );
    vig.addColorStop(0, 'rgba(5, 8, 14, 0)');
    vig.addColorStop(1, 'rgba(5, 8, 14, 0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Crisp cinematic Noir frame border & corner brackets
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, w, 24);
    ctx.fillRect(0, h - 24, w, 24);
    ctx.fillRect(0, 0, 18, h);
    ctx.fillRect(w - 18, 0, 18, h);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.32)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 26, w - 40, h - 52);
  }
  ctx.restore();
}

function applyStylePresetArchetypePostPass(
  ctx: CanvasRenderingContext2D,
  stylePreset: StylePreset | undefined,
  w = PRODUCTION_W,
  h = PRODUCTION_H,
): void {
  if (stylePreset !== 'WAR_DOC_MUTED') return;
  // Subtle tungsten warmth kiss on top of native WAR_DOC_MUTED slate/ash archetype rendering
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// ============================================================================
// Local Video Clip Cache & Frame Seeking (VIDEO_CLIP beats)
// ============================================================================

const videoClipCache = new Map<string, HTMLVideoElement>();

function getOrCreateVideoElement(url: string): HTMLVideoElement | null {
  if (typeof document === 'undefined' || !url) return null;
  const existing = videoClipCache.get(url);
  if (existing) return existing;
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.loop = true;
  v.preload = 'auto';
  v.crossOrigin = 'anonymous';
  v.src = url;
  try {
    v.load();
  } catch {
    // ignore load errors before attach
  }
  videoClipCache.set(url, v);
  return v;
}

async function seekVideoElement(video: HTMLVideoElement, targetSec: number): Promise<void> {
  if (video.readyState < 1) {
    await new Promise<void>((resolve) => {
      const done = () => {
        video.removeEventListener('loadedmetadata', done);
        video.removeEventListener('error', done);
        resolve();
      };
      video.addEventListener('loadedmetadata', done, { once: true });
      video.addEventListener('error', done, { once: true });
      window.setTimeout(done, 400);
    });
  }
  const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
  const clamped = dur > 0 ? Math.max(0, targetSec) % dur : Math.max(0, targetSec);
  if (Math.abs(video.currentTime - clamped) < 0.012 && video.readyState >= 2) {
    return;
  }
  await new Promise<void>((resolve) => {
    const done = () => {
      video.removeEventListener('seeked', done);
      video.removeEventListener('error', done);
      resolve();
    };
    video.addEventListener('seeked', done, { once: true });
    video.addEventListener('error', done, { once: true });
    try {
      video.currentTime = clamped;
    } catch {
      done();
      return;
    }
    window.setTimeout(done, 250);
  });
}

async function prepareShotListVideoClipsForTime(
  shots: ShotCue[],
  globalTimeSec: number,
  pacing: PacingPresetId,
): Promise<void> {
  let start = 0;
  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    const dur = resolveShotDuration(shot, pacing);
    if (globalTimeSec < start + dur) {
      if (shot.sceneId === 'VIDEO_CLIP' && shot.videoUrl) {
        const video = getOrCreateVideoElement(shot.videoUrl);
        if (video) {
          const local = Math.max(0, globalTimeSec - start);
          const motionScale = (PACING_PRESETS[pacing] ?? PACING_PRESETS.standard).motionScale;
          const targetSec = (shot.clipStartSec ?? 0) + local * motionScale;
          await seekVideoElement(video, targetSec);
        }
      }
      return;
    }
    start += dur;
  }
}

function drawVideoClipFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  animT: number,
  animDur: number,
  opts: ProductionRenderOptions,
): void {
  const startOffset = Math.max(0, opts.clipStartSec ?? 0);
  const clipTime = startOffset + animT;
  const u = clamp01(animT / Math.max(0.25, animDur));
  const video = opts.videoUrl ? getOrCreateVideoElement(opts.videoUrl) : null;

  ctx.save();
  ctx.fillStyle = '#070b12';
  ctx.fillRect(0, 0, w, h);

  if (video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const wrapped = dur > 0 ? clipTime % dur : clipTime;
    if (Math.abs(video.currentTime - wrapped) > 0.08 && !video.seeking) {
      try {
        video.currentTime = wrapped;
      } catch {
        // ignore seek race
      }
    }
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const scale = Math.max(w / vw, h / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = (w - dw) * 0.5;
    const dy = (h - dh) * 0.5;
    ctx.drawImage(video, dx, dy, dw, dh);
  } else {
    // Clean deterministic tactical placeholder frame until local MP4/WebM is attached
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.55, '#1e293b');
    grad.addColorStop(1, '#090d16');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 340, w - 96, h - 680);

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 44px "Barlow Condensed", sans-serif';
    ctx.fillText(opts.videoName ? `CLIP READY: ${opts.videoName.toUpperCase()}` : 'VIDEO CLIP BEAT', w * 0.5, h * 0.46);
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillStyle = '#94a3b8';
    const endLabel = opts.clipEndSec && opts.clipEndSec > startOffset ? `${opts.clipEndSec.toFixed(1)}s` : `${(startOffset + animDur).toFixed(1)}s`;
    ctx.fillText(`SLICE ${startOffset.toFixed(1)}s – ${endLabel} · ATTACH LOCAL MP4 / WEBM`, w * 0.5, h * 0.51);
  }

  if (opts.debrisStyle) {
    spawnMaterialDebris(ctx, w * 0.5, h * 0.58, u, opts.debrisStyle);
  }
  ctx.restore();
}

function drawBaseSceneWithOverlays(
  ctx: CanvasRenderingContext2D,
  sceneId: SceneId,
  t: number,
  themes: ProductionThemes,
  opts: ProductionRenderOptions,
): void {
  const vox = opts.voxStyle ?? DEFAULT_VOX_STYLE;
  const activeStyle = opts.stylePreset ?? vox.stylePreset ?? 'BORDERLANDS_INK';
  const activeEra = opts.era ?? vox.era ?? 'MODERN';
  const guarded =
    !opts.mapSpec && activeEra !== 'MODERN'
      ? applyEraGuardrails(sceneId, activeEra, opts.narration ?? opts.titleOverride ?? '')
      : { sceneId };
  const effectiveSceneId = guarded.sceneId;
  const effectiveSpec =
    opts.sceneSpec && activeEra !== 'MODERN'
      ? sanitizeSceneSpecForEra(opts.sceneSpec, activeEra)
      : opts.sceneSpec;
  const def = getSceneById(effectiveSceneId, effectiveSpec);
  const pacing = opts.pacing ?? 'standard';
  const preset = PACING_PRESETS[pacing] ?? PACING_PRESETS.standard;
  const continuousSpec = getContinuousCampaignSpec(effectiveSceneId);
  const isContinuousLevel = Boolean(continuousSpec);
  const effectiveDuration = continuousSpec
    ? continuousSpec.durationSec
    : Math.max(
        0.5,
        opts.durationOverride ?? resolvePacedDuration(def.durationSec, pacing),
      );
  // Scale internal animation timeline cleanly with pacing without distorting continuous campaign clock
  const timeMult = isContinuousLevel ? 1 : preset.motionScale;
  const animT = Math.max(0, t) * timeMult;
  const animDur = effectiveDuration * timeMult;
  const clipSliceStart = Math.max(0, opts.clipStartSec ?? 0);
  const hasExplicitSlice =
    !isContinuousLevel &&
    effectiveSceneId !== 'VIDEO_CLIP' &&
    (clipSliceStart > 0 || (typeof opts.clipEndSec === 'number' && opts.clipEndSec > clipSliceStart));
  const sceneAnimT = hasExplicitSlice ? clipSliceStart + animT : animT;
  const sceneAnimDur =
    hasExplicitSlice && typeof opts.clipEndSec === 'number' && opts.clipEndSec > clipSliceStart
      ? Math.max(animDur, opts.clipEndSec)
      : animDur;

  const fallbackDims = getCanvasDimensions(opts.aspectRatio ?? vox.aspectRatio);
  const w = ctx.canvas.width || fallbackDims.width;
  const h = ctx.canvas.height || fallbackDims.height;
  const title = opts.titleOverride ?? def.label.toUpperCase();
  const subtitle = opts.subtitleOverride ?? def.subtitle;
  const activeCaptionPos: CaptionPositionMode = opts.captionPos ?? 'top';
  const activeVisualFilter: VisualFilterMode = opts.visualFilter ?? 'none';
  const activeGlitch = Boolean(opts.glitch);

  const activeNewspaperSpec =
    opts.newspaperSpec ??
    (isNewspaperSceneId(effectiveSceneId)
      ? buildNewspaperSpecForScene(effectiveSceneId, opts.titleOverride || undefined)
      : undefined);
  const activeChartSpec =
    opts.chartSpec ??
    (isChartSceneId(effectiveSceneId)
      ? buildChartSpecForScene(effectiveSceneId, opts.titleOverride || undefined, undefined, themes)
      : undefined);
  const isVideoClip = effectiveSceneId === 'VIDEO_CLIP';
  const isSim =
    !isVideoClip &&
    !activeNewspaperSpec &&
    !activeChartSpec &&
    !opts.mapSpec &&
    isLiveSimScene(effectiveSceneId);
  const resolvedCam = resolveCameraMode(opts.cameraMode);

  // Sub-resolution portrait canvases (e.g. 180×320 audit targets) render on the full 1080×1920
  // logical stage first so archetype coordinates never crop to the top-left corner, then downsample.
  if (w <= h && (w !== PRODUCTION_W || h !== PRODUCTION_H)) {
    const scaledStage = getPortraitScaleCanvas();
    if (scaledStage) {
      resetCanvasContext(scaledStage.ctx, PRODUCTION_W, PRODUCTION_H, true);
      try {
        drawBaseSceneWithOverlays(scaledStage.ctx, sceneId, t, themes, {
          ...opts,
          aspectRatio: '9:16',
        });
      } finally {
        resetCanvasContext(scaledStage.ctx, PRODUCTION_W, PRODUCTION_H, false);
      }
      resetCanvasContext(ctx, w, h, true);
      ctx.save();
      try {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'medium';
        ctx.drawImage(scaledStage.canvas, 0, 0, PRODUCTION_W, PRODUCTION_H, 0, 0, w, h);
      } finally {
        ctx.restore();
        resetCanvasContext(ctx, w, h, false);
      }
      return;
    }
  }

  const activeDioramaEntry = resolveActionRegistryEntry(opts.actionPreset);

  const tryRenderDioramaBeat = (): boolean => {
    if (!activeDioramaEntry || !dioramaExportActive) return false;
    try {
      const localT = Math.max(0, t);
      return renderDioramaBeatTo2dCtx(ctx, w, h, localT, opts);
    } catch {
      return false;
    }
  };

  const tryRenderThreeStage = (): boolean => {
    if (
      (opts.renderMode ?? vox.renderMode ?? '2D') !== '3D' ||
      !isThreeStageScene(effectiveSceneId, {
        hasMapSpec: Boolean(opts.mapSpec),
        hasNewspaperSpec: Boolean(activeNewspaperSpec),
        hasChartSpec: Boolean(activeChartSpec),
      })
    ) {
      return false;
    }
    try {
      return renderThreeStageFrame(ctx, w, h, effectiveSceneId, sceneAnimT, sceneAnimDur, themes, {
        era: activeEra,
        stylePreset: activeStyle,
        debrisStyle: opts.debrisStyle,
        cameraPreset: opts.cameraPreset,
        camFov: opts.camFov,
        camOffset: opts.camOffset,
        hasMapSpec: Boolean(opts.mapSpec),
        hasNewspaperSpec: Boolean(activeNewspaperSpec),
        hasChartSpec: Boolean(activeChartSpec),
      });
    } catch {
      return false;
    }
  };

  resetCanvasContext(ctx, w, h, true);
  ctx.save();
  let renderedDioramaBeat = false;
  try {
    const burnInCaptions = opts.burnInCaptions ?? false;
    if (isVideoClip) {
      drawVideoClipFrame(ctx, w, h, animT, animDur, opts);
      applyBeatGradePostPass(ctx, opts.grade, animT, false, w, h);
      applyVisualFilterPass(ctx, w, h, animT, activeVisualFilter, activeGlitch);
    } else if (activeNewspaperSpec) {
      renderNewspaperBroadsheet(ctx, w, h, activeNewspaperSpec, sceneAnimT);
      applyBeatGradePostPass(ctx, opts.grade, sceneAnimT, false, w, h);
      applyVisualFilterPass(ctx, w, h, sceneAnimT, activeVisualFilter, activeGlitch);
    } else if (activeChartSpec) {
      renderAnimatedChartBeat(
        ctx,
        w,
        h,
        activeChartSpec,
        sceneAnimT,
        sceneAnimDur,
        themes,
        activeStyle,
      );
      applyBeatGradePostPass(ctx, opts.grade, sceneAnimT, false, w, h);
      applyVisualFilterPass(ctx, w, h, sceneAnimT, activeVisualFilter, activeGlitch);
    } else if (opts.mapSpec) {
      renderVoxGlobeMapBeat(
        ctx,
        w,
        h,
        opts.mapSpec,
        sceneAnimT,
        sceneAnimDur,
        themes,
        activeStyle,
      );
      applyStylePresetArchetypePostPass(ctx, activeStyle, w, h);
      applyBeatGradePostPass(ctx, opts.grade, sceneAnimT, false, w, h);
      applyVisualFilterPass(ctx, w, h, sceneAnimT, activeVisualFilter, activeGlitch);
    } else if ((renderedDioramaBeat = tryRenderDioramaBeat())) {
      applyBeatGradePostPass(ctx, opts.grade, Math.max(0, t), false, w, h);
      applyVisualFilterPass(ctx, w, h, Math.max(0, t), activeVisualFilter, activeGlitch);
    } else if (tryRenderThreeStage()) {
      applyStylePresetArchetypePostPass(ctx, activeStyle, w, h);
      applyBeatGradePostPass(ctx, opts.grade, sceneAnimT, false, w, h);
      applyVisualFilterPass(ctx, w, h, sceneAnimT, activeVisualFilter, activeGlitch);
    } else if (isSim) {
      renderLiveSimScene(ctx, effectiveSceneId, sceneAnimT, sceneAnimDur, themes, {
        scenarioId: opts.scenarioId,
        theaterLabel: vox.theaterLabel,
        cacheTag: opts.titleOverride !== undefined ? 'seq' : 'preview',
        cameraMode: resolvedCam,
        grade: opts.grade,
        stylePreset: activeStyle,
      });
      applyBeatGradePostPass(ctx, opts.grade, sceneAnimT, true, w, h);
      applyVisualFilterPass(ctx, w, h, sceneAnimT, activeVisualFilter, activeGlitch);
    } else {
      const archetypeOpts: SceneRenderOptions = {
        ...opts,
        stylePreset: activeStyle,
        era: activeEra,
        sceneSpec: effectiveSpec ?? def.sceneSpec,
        narration: opts.narration,
        cameraMode: opts.cameraMode,
        visualFilter: activeVisualFilter,
        outcomeVariant: opts.outcomeVariant,
        coalitionA: opts.coalitionA ?? vox.coalitionA,
        flagOverride: opts.flagOverride,
        coalitionB: opts.coalitionB ?? vox.coalitionB,
        attackerSide: opts.attackerSide ?? vox.attackerSide,
        moodPalette: opts.moodPalette ?? vox.moodPalette,
        debrisStyle: opts.debrisStyle,
        captionPos: activeCaptionPos,
        glitch: activeGlitch,
      };

      if (w > h) {
        const stage = getArchetypeStageCanvas();
        if (stage) {
          stage.ctx.save();
          try {
            applyArchetypeCameraTransform(
              stage.ctx,
              opts.cameraMode,
              sceneAnimT,
              sceneAnimDur,
              SCENE_W,
              SCENE_H,
              opts.prevCameraMode,
            );
            drawArchetype(
              def.archetype,
              stage.ctx,
              sceneAnimT,
              sceneAnimDur,
              themes,
              {
                variant: def.id,
                light: def.light,
                title: burnInCaptions ? title : '',
                subtitle: burnInCaptions ? subtitle : '',
              },
              { ...archetypeOpts, burnInCaptions: false },
            );
          } finally {
            stage.ctx.restore();
            resetCanvasContext(stage.ctx, SCENE_W, SCENE_H, false);
          }
          compositeArchetypeStageWidescreen(stage.canvas, ctx, w, h);
        }
      } else {
        ctx.save();
        try {
          applyArchetypeCameraTransform(
            ctx,
            opts.cameraMode,
            sceneAnimT,
            sceneAnimDur,
            w,
            h,
            opts.prevCameraMode,
          );
          drawArchetype(
            def.archetype,
            ctx,
            sceneAnimT,
            sceneAnimDur,
            themes,
            {
              variant: def.id,
              light: def.light,
              title,
              subtitle,
            },
            { ...archetypeOpts, burnInCaptions: false },
          );
        } finally {
          ctx.restore();
          resetCanvasContext(ctx, w, h, false);
        }
      }
      applyStylePresetArchetypePostPass(ctx, activeStyle, w, h);
      applyBeatGradePostPass(ctx, opts.grade, sceneAnimT, false, w, h);
    }

    // Global documentary cinematography grade (split-tone shadows, cached shafts, vignette, grain)
    // Isolated behind burned-in captions and HUD faction badges.
    resetCanvasContext(ctx, w, h, false);
    ctx.save();
    try {
      const isPaperBeat = Boolean(activeNewspaperSpec);
      const isChartBeat = Boolean(activeChartSpec);
      applyCinematicGrade(ctx, w, h, sceneAnimT, {
        intensity: isPaperBeat || isContinuousLevel ? 0.34 : renderedDioramaBeat ? 0.28 : isChartBeat ? 0.62 : 0.88,
        threatWarmth: isPaperBeat || isChartBeat || isContinuousLevel || renderedDioramaBeat ? 0 : 0.34,
        stylePreset: activeStyle,
        beatGrade: opts.grade,
        lightShafts: !isPaperBeat && !isChartBeat && !opts.mapSpec && !isContinuousLevel && !renderedDioramaBeat,
      });
    } finally {
      ctx.restore();
      resetCanvasContext(ctx, w, h, false);
    }

    if (!isContinuousLevel) {
      if (burnInCaptions && (title || subtitle)) {
        drawShortsVoCaption(ctx, title, subtitle, themes, w, h, activeCaptionPos);
      }
      drawVoxFactionBadges(ctx, vox.badgeStyle, themes, vox.theaterLabel, w, h);
    }
  } finally {
    ctx.restore();
    resetCanvasContext(ctx, w, h, false);
  }
}

/** Render one scene at local time `t` (seconds) onto the target canvas (`1080×1920` or `1920×1080`). */
export function renderProductionScene(
  ctx: CanvasRenderingContext2D,
  sceneId: SceneId,
  t: number,
  themes: ProductionThemes,
  opts: ProductionRenderOptions = {},
): void {
  drawBaseSceneWithOverlays(ctx, sceneId, t, themes, opts);
}

export function shotListDuration(shots: ShotCue[], pacing: PacingPresetId = 'standard'): number {
  return shots.reduce((a, s) => a + resolveShotDuration(s, pacing), 0);
}

function buildShotRenderOpts(
  shot: ShotCue,
  localT: number,
  dur: number,
  isBeatOne: boolean,
  pacing: PacingPresetId,
  voxStyle: VoxStyleConfig,
  themes: ProductionThemes,
  scenarioId?: ScenarioId,
  burnInCaptions?: boolean,
  era?: HistoricalEra,
  aspectRatio?: AspectRatioMode,
  prevCameraMode?: CameraMode | string,
  beatIndex?: number,
): ProductionRenderOptions {
  const newspaperSpec =
    shot.newspaperSpec ??
    (isNewspaperSceneId(shot.sceneId)
      ? buildNewspaperSpecForScene(shot.sceneId, shot.voText)
      : undefined);
  const chartSpec =
    shot.chartSpec ??
    (isChartSceneId(shot.sceneId)
      ? buildChartSpecForScene(shot.sceneId, shot.voText, undefined, themes)
      : undefined);
  return {
    isBeatOne,
    beatIndex,
    durationOverride: dur,
    pacing,
    voxStyle,
    scenarioId,
    burnInCaptions,
    era: shot.era ?? era ?? voxStyle.era ?? 'MODERN',
    aspectRatio: aspectRatio ?? voxStyle.aspectRatio ?? '9:16',
    renderMode: shot.renderMode ?? voxStyle.renderMode ?? '2D',
    cameraMode: shot.cameraMode,
    prevCameraMode,
    cameraPreset: shot.cameraPreset,
    grade: shot.grade,
    sceneSpec: shot.sceneSpec,
    mapSpec: shot.mapSpec,
    newspaperSpec,
    chartSpec,
    narration: shot.voText,
    clipStartSec: shot.clipStartSec,
    clipEndSec: shot.clipEndSec,
    visualFilter: shot.visualFilter,
    outcomeVariant: shot.outcomeVariant,
    coalitionA: shot.coalitionA ?? voxStyle.coalitionA,
    coalitionB: shot.coalitionB ?? voxStyle.coalitionB,
    flagOverride: shot.flagOverride,
    attackerSide: shot.attackerSide ?? voxStyle.attackerSide,
    moodPalette: voxStyle.moodPalette,
    debrisStyle: shot.debrisStyle,
    captionPos: shot.captionPos ?? 'top',
    glitch: Boolean(shot.glitch),
    videoUrl: shot.videoUrl,
    videoName: shot.videoName,
    actionPreset: shot.actionPreset,
    world: shot.world,
    camoA: shot.camoA,
    camoB: shot.camoB,
    flagA: shot.flagA,
    flagB: shot.flagB,
    camera: shot.camera,
    seed: shot.seed,
    titleOverride: shot.voText
      ? activeVoCaptionChunk(
          shot.voText,
          shot.voBuffer ? Math.max(0, localT - 0.08) : localT,
          shot.voBuffer?.duration ?? dur,
        )
      : '',
    subtitleOverride: '',
  };
}

const BEAT_TRANSITION_SEC = 0.24;

function compositeShotTransition(
  ctx: CanvasRenderingContext2D,
  prevCanvas: HTMLCanvasElement,
  currCanvas: HTMLCanvasElement,
  style: SceneTransitionStyle,
  rawFrac: number,
  w: number,
  h: number,
): void {
  const p = easeInOutCubic(clamp01(rawFrac));
  resetCanvasContext(ctx, w, h, true);
  ctx.save();
  try {
    if (style === 'diagonal_wipe') {
      ctx.drawImage(prevCanvas, 0, 0, w, h);
      ctx.save();
      ctx.beginPath();
      const diagOffset = w * 0.32;
      const edgeX = -diagOffset + p * (w + diagOffset * 2);
      ctx.moveTo(0, 0);
      ctx.lineTo(edgeX + diagOffset, 0);
      ctx.lineTo(edgeX - diagOffset, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(currCanvas, 0, 0, w, h);
      ctx.restore();
    } else if (style === 'zoom_punch' || style === 'match_cut_zoom') {
      const outScale = 1 + p * 0.14;
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(outScale, outScale);
      ctx.drawImage(prevCanvas, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();

      const inScale = style === 'match_cut_zoom' ? 1.16 - easeOutCubic(p) * 0.16 : 0.92 + easeOutCubic(p) * 0.08;
      ctx.save();
      ctx.globalAlpha = p;
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(inScale, inScale);
      ctx.drawImage(currCanvas, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    } else if (style === 'glitch_cut') {
      ctx.drawImage(prevCanvas, 0, 0, w, h);
      const bands = 6;
      const bandH = h / bands;
      for (let bi = 0; bi < bands; bi++) {
        const threshold = (bi * 0.13) % 0.65;
        if (p >= threshold) {
          const shift = (1 - p) * ((bi % 2 === 0 ? 1 : -1) * 28);
          ctx.drawImage(currCanvas, 0, bi * bandH, w, bandH, shift, bi * bandH, w, bandH);
        }
      }
    } else if (style === 'ink_bleed') {
      ctx.drawImage(prevCanvas, 0, 0, w, h);
      ctx.save();
      ctx.beginPath();
      const maxR = Math.hypot(w, h) * 0.62;
      ctx.arc(w * 0.5, h * 0.48, maxR * easeOutCubic(p), 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(currCanvas, 0, 0, w, h);
      ctx.restore();
    } else {
      // 'crossfade'
      ctx.globalAlpha = 1 - p;
      ctx.drawImage(prevCanvas, 0, 0, w, h);
      ctx.globalAlpha = p;
      ctx.drawImage(currCanvas, 0, 0, w, h);
    }
  } finally {
    ctx.restore();
    resetCanvasContext(ctx, w, h, false);
  }
}

/**
 * Render a sequenced shot list at global time `t` with strict canvas isolation.
 * Supports crisp hard cuts (default) or eased transitions (crossfade/diagonal_wipe/etc.).
 * Returns the active shot index (or -1 when past the end).
 */
export function renderShotList(
  ctx: CanvasRenderingContext2D,
  shots: ShotCue[],
  t: number,
  themes: ProductionThemes,
  pacing: PacingPresetId = 'standard',
  voxStyle: VoxStyleConfig = DEFAULT_VOX_STYLE,
  scenarioId?: ScenarioId,
  burnInCaptions?: boolean,
  era?: HistoricalEra,
  aspectRatio?: AspectRatioMode,
): number {
  const activeAspect = aspectRatio ?? voxStyle.aspectRatio ?? (ctx.canvas.width > ctx.canvas.height ? '16:9' : '9:16');
  const dims = getCanvasDimensions(activeAspect);
  const w = ctx.canvas.width || dims.width;
  const h = ctx.canvas.height || dims.height;
  const transStyle = voxStyle.transitionStyle ?? 'hard_cut';

  let start = 0;
  for (let i = 0; i < shots.length; i++) {
    const dur = resolveShotDuration(shots[i], pacing);
    if (t < start + dur) {
      const local = Math.max(0, t - start);
      const isBeatOne = i === 0;
      const shotThemes = resolveShotThemes(shots[i], themes);
      const baseOpts = buildShotRenderOpts(
        shots[i],
        local,
        dur,
        isBeatOne,
        pacing,
        voxStyle,
        shotThemes,
        scenarioId,
        burnInCaptions,
        era,
        activeAspect,
        i > 0 ? shots[i - 1].cameraMode : undefined,
        i,
      );

      const prevMode = i > 0 ? resolveCameraMode(shots[i - 1].cameraMode) : undefined;
      const currMode = resolveCameraMode(shots[i].cameraMode);
      const cameraModeSwitched = Boolean(i > 0 && prevMode && currMode && prevMode !== currMode);
      const effectiveTransStyle: SceneTransitionStyle =
        cameraModeSwitched && transStyle === 'hard_cut' ? 'match_cut_zoom' : transStyle;
      const transitionDur = cameraModeSwitched ? Math.max(BEAT_TRANSITION_SEC, 0.34) : BEAT_TRANSITION_SEC;

      if (effectiveTransStyle !== 'hard_cut' && i > 0 && local < transitionDur) {
        const prevShot = shots[i - 1];
        const prevDur = resolveShotDuration(prevShot, pacing);
        const prevLocal = Math.max(0, prevDur - 1 / 60);
        const prevThemes = resolveShotThemes(prevShot, themes);
        const prevOpts = buildShotRenderOpts(
          prevShot,
          prevLocal,
          prevDur,
          i - 1 === 0,
          pacing,
          voxStyle,
          prevThemes,
          scenarioId,
          burnInCaptions,
          era,
          activeAspect,
          i > 1 ? shots[i - 2].cameraMode : undefined,
          i - 1,
        );
        const prevBuf = getPooledCanvas(w, h);
        const currBuf = getTransitionInCanvas(w, h);
        if (prevBuf && currBuf) {
          const prevKey = `${i - 1}|${prevShot.sceneId}|${prevShot.actionPreset ?? ''}|${prevShot.world?.backdrop ?? ''}|${prevShot.camera?.mode ?? ''}|${prevLocal.toFixed(4)}|${w}x${h}|${prevThemes.blue.id}|${prevThemes.red.id}|${prevShot.cameraMode ?? ''}|${voxStyle.stylePreset ?? ''}`;
          if (lastCachedPrevTransitionKey !== prevKey) {
            renderProductionScene(prevBuf.ctx, prevShot.sceneId, prevLocal, prevThemes, {
              ...prevOpts,
              showEntryTransition: false,
            });
            lastCachedPrevTransitionKey = prevKey;
          }
          renderProductionScene(currBuf.ctx, shots[i].sceneId, local, shotThemes, {
            ...baseOpts,
            showEntryTransition: false,
          });
          compositeShotTransition(
            ctx,
            prevBuf.canvas,
            currBuf.canvas,
            effectiveTransStyle,
            local / transitionDur,
            w,
            h,
          );
          return i;
        }
      }

      renderProductionScene(ctx, shots[i].sceneId, local, shotThemes, {
        ...baseOpts,
        showEntryTransition: false,
      });
      return i;
    }
    start += dur;
  }
  return -1;
}

/** Small JPEG data URL for scene pickers & ClipVault thumbnails (uses pooled offscreen canvases). */
export function renderSceneThumbnail(
  sceneId: SceneId,
  themes: ProductionThemes,
  w = 108,
  h = 192,
  opts?: ProductionRenderOptions,
): string {
  const aspect = opts?.aspectRatio ?? opts?.voxStyle?.aspectRatio ?? (w > h ? '16:9' : '9:16');
  const fullDims = getCanvasDimensions(aspect);
  const full = getPooledCanvas(fullDims.width, fullDims.height);
  const thumb = getThumbCanvas(w, h);
  if (!full || !thumb) return '';
  const def = getSceneById(sceneId);
  renderProductionScene(
    full.ctx,
    sceneId,
    (opts?.durationOverride ?? def.durationSec) * 0.55,
    themes,
    { ...opts, aspectRatio: aspect },
  );
  resetCanvasContext(thumb.ctx, w, h, true);
  thumb.ctx.drawImage(full.canvas, 0, 0, w, h);
  return thumb.canvas.toDataURL('image/jpeg', 0.82);
}

/**
 * Macrotask yielder backed by MessageChannel so 60fps offline encoding loops are
 * immune to background-tab timer throttling (setTimeout 1000ms clamp).
 */
function createMacrotaskYielder(): { yieldNow: () => Promise<void>; dispose: () => void } {
  if (typeof MessageChannel === 'undefined') {
    return {
      yieldNow: () => new Promise<void>((r) => setTimeout(r, 0)),
      dispose: () => {},
    };
  }
  const channel = new MessageChannel();
  let pending: (() => void) | null = null;
  channel.port1.onmessage = () => {
    const res = pending;
    pending = null;
    res?.();
  };
  return {
    yieldNow: () =>
      new Promise<void>((resolve) => {
        pending = resolve;
        channel.port2.postMessage(null);
      }),
    dispose: () => {
      const res = pending;
      pending = null;
      res?.();
      channel.port1.onmessage = null;
      try {
        channel.port1.close();
        channel.port2.close();
      } catch {
        // ignore close errors
      }
    },
  };
}

interface SupportedVideoCfg {
  codec: string;
  hardwareAcceleration: HardwareAcceleration;
  bitrate: number;
}

let lastCachedPrevTransitionKey = '';
const cachedVideoCfgByKey = new Map<string, SupportedVideoCfg>();
const cachedAudioCfgByKey = new Map<string, SupportedAudioCfg | null>();

async function selectMp4VideoConfig(
  width: number,
  height: number,
  fps: number,
  targetDurationSec = 55,
): Promise<SupportedVideoCfg> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    throw new Error('WebCodecs VideoEncoder is not supported in this browser.');
  }
  const codecs = [
    'avc1.640032',
    'avc1.640033',
    'avc1.4D0032',
    'avc1.64002A',
    'avc1.42E032',
    'avc1.42E01F',
  ];
  const hwModes: HardwareAcceleration[] = ['prefer-hardware', 'no-preference', 'prefer-software'];
  // Cap around 5.5–5.75 Mbps so 55s 1080x1920@60fps stays crisp (~38–42 MB) and safely under 45 MB
  const durationCap = Math.floor((41_500_000 * 8) / Math.max(1, targetDurationSec) - 192_000);
  const bitrate = Math.max(4_400_000, Math.min(5_750_000, durationCap));
  const cacheKey = `${width}x${height}@${fps}:${bitrate}`;
  const hit = cachedVideoCfgByKey.get(cacheKey);
  if (hit) return hit;

  for (const codec of codecs) {
    for (const hardwareAcceleration of hwModes) {
      try {
        const res = await VideoEncoder.isConfigSupported({
          codec,
          width,
          height,
          bitrate,
          framerate: fps,
          hardwareAcceleration,
          avc: { format: 'avc' },
        });
        if (res.supported) {
          const cfg = { codec, hardwareAcceleration, bitrate };
          cachedVideoCfgByKey.set(cacheKey, cfg);
          return cfg;
        }
      } catch {
        // try next candidate
      }
    }
  }
  throw new Error(`No H.264 (AVC) VideoEncoder profile supported at ${width}x${height}@${fps}fps.`);
}

interface SupportedAudioCfg {
  encoderCodec: string;
  muxerCodec: 'aac' | 'opus';
  bitrate: number;
  aacFormat?: AacBitstreamFormat;
}

async function selectMp4AudioConfig(
  sampleRate: number,
  numberOfChannels: number,
): Promise<SupportedAudioCfg | null> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') {
    return null;
  }
  const cacheKey = `${sampleRate}x${numberOfChannels}`;
  if (cachedAudioCfgByKey.has(cacheKey)) {
    return cachedAudioCfgByKey.get(cacheKey) ?? null;
  }
  const candidates: SupportedAudioCfg[] = [
    { encoderCodec: 'mp4a.40.2', muxerCodec: 'aac', bitrate: 192_000, aacFormat: 'aac' },
    { encoderCodec: 'mp4a.40.2', muxerCodec: 'aac', bitrate: 128_000, aacFormat: 'aac' },
    { encoderCodec: 'opus', muxerCodec: 'opus', bitrate: 128_000 },
  ];
  for (const c of candidates) {
    try {
      const cfg: AudioEncoderConfig = {
        codec: c.encoderCodec,
        sampleRate,
        numberOfChannels,
        bitrate: c.bitrate,
        ...(c.aacFormat ? { aac: { format: c.aacFormat } } : {}),
      };
      const res = await AudioEncoder.isConfigSupported(cfg);
      if (res.supported) {
        cachedAudioCfgByKey.set(cacheKey, c);
        return c;
      }
    } catch {
      // try next candidate
    }
  }
  cachedAudioCfgByKey.set(cacheKey, null);
  return null;
}

function resolveEventSfxTier(
  type: TimelineEventType,
  defaultTier: SfxTier,
): SfxTier {
  if (type === 'beat_cut' || type === 'rifle_burst' || type === 'flag_plant') return 3;
  if (type === 'intercept_blast' || type === 'rpg_hit' || type === 'chopper_crash' || type === 'newspaper_slam') return 1;
  if (type === 'cannon_fire' || type === 'missile_launch') return 2;
  return defaultTier;
}

function mapActionEventToTimeline(
  evtType: ActionEventType,
  label: string,
  presetId: ActionPresetId,
): { type: TimelineEventType; tier: SfxTier; detail: string } {
  const cleanLabel = label?.trim() || evtType;
  switch (evtType) {
    case 'launch':
      return {
        type: presetId === 'GROUND_TANK_DUEL' ? 'cannon_fire' : 'missile_launch',
        tier: 2,
        detail: `[3D launch] ${cleanLabel}`,
      };
    case 'burst':
      return {
        type: 'rifle_burst',
        tier: 2,
        detail: `[3D burst] ${cleanLabel}`,
      };
    case 'impact':
      return {
        type: 'rpg_hit',
        tier: 1,
        detail: `[3D impact] ${cleanLabel}`,
      };
    case 'explosion':
      return {
        type: 'intercept_blast',
        tier: 1,
        detail: `[3D explosion] ${cleanLabel}`,
      };
    case 'flare':
      return {
        type: 'rifle_burst',
        tier: 3,
        detail: `[3D flare] ${cleanLabel}`,
      };
    case 'fire_start':
      return {
        type: 'cannon_fire',
        tier: 3,
        detail: `[3D fire_start] ${cleanLabel}`,
      };
    case 'lock':
    default:
      return {
        type: 'beat_cut',
        tier: 3,
        detail: `[3D lock] ${cleanLabel}`,
      };
  }
}

export function collectTimelineExportEvents(
  shots: ShotCue[],
  pacing: PacingPresetId = 'standard',
  era: HistoricalEra = 'MODERN',
): TimelineExportEvent[] {
  const events: TimelineExportEvent[] = [];
  const motionScale = (PACING_PRESETS[pacing] ?? PACING_PRESETS.standard).motionScale;
  const round2 = (v: number) => Number(Math.max(0, v).toFixed(2));

  let beatStart = 0;
  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    const shotEra = shot.era ?? era;
    const guarded =
      !shot.mapSpec && shotEra !== 'MODERN'
        ? applyEraGuardrails(shot.sceneId, shotEra, shot.voText ?? '')
        : { sceneId: shot.sceneId };
    const actionEntry = resolveActionRegistryEntry(shot.actionPreset);
    const effectiveId = actionEntry ? actionEntry.id : guarded.sceneId;
    const def = getSceneById(guarded.sceneId, shot.sceneSpec);
    const beatDur = resolveShotDuration(shot, pacing);
    const sceneMeta = resolveSceneSfxTier(def.archetype, guarded.sceneId, shot.sfx);
    const effectiveTail: AmbientTailMode = shot.ambientTail ?? sceneMeta.ambientTail;

    const push = (
      timeSec: number,
      type: TimelineEventType,
      beatIndex: number,
      sceneId: string,
      detail?: string,
      tierOverride?: SfxTier,
    ) => {
      const sfxTier = tierOverride ?? resolveEventSfxTier(type, sceneMeta.tier);
      events.push({
        timeSec: round2(timeSec),
        type,
        beatIndex,
        sceneId,
        sfxTier,
        sfxGain: SFX_TIER_GAINS[sfxTier],
        ambientTail: effectiveTail,
        detail,
      });
    };

    push(
      beatStart,
      'beat_cut',
      i + 1,
      effectiveId,
      actionEntry ? `${actionEntry.title} (${shot.world?.backdrop ?? actionEntry.defaults.world.backdrop})` : def.label,
      3,
    );

    if (actionEntry) {
      const dioramaSpec = buildDioramaSpecFromFields({
        actionPreset: shot.actionPreset,
        durationSec: beatDur,
        world: shot.world,
        camoA: shot.camoA,
        camoB: shot.camoB,
        flagA: shot.flagA,
        flagB: shot.flagB,
        camera: shot.camera,
        seed: shot.seed,
      });
      if (dioramaSpec) {
        const sceneCtrl = createDioramaActionScene(dioramaSpec);
        try {
          const ctrlDur = Math.max(0.5, sceneCtrl.getDuration());
          const actionEvents = sceneCtrl.getEvents();
          for (const aEvt of actionEvents) {
            const clampedLocal = Math.max(0, Math.min(beatDur - 0.01, (aEvt.t / ctrlDur) * beatDur));
            const mapped = mapActionEventToTimeline(aEvt.type, aEvt.label, dioramaSpec.actionPreset);
            push(
              beatStart + clampedLocal,
              mapped.type,
              i + 1,
              dioramaSpec.actionPreset,
              mapped.detail,
              mapped.tier,
            );
          }
        } finally {
          sceneCtrl.dispose();
        }
      }
      beatStart += beatDur;
      continue;
    }

    const continuousSpec = getContinuousCampaignSpec(effectiveId);
    if (continuousSpec) {
      for (const kb of continuousSpec.beats) {
        if (kb.startSec > 0) {
          push(beatStart + kb.startSec, 'beat_cut', i + 1, effectiveId, kb.label, 3);
        }
      }
      push(beatStart + 1.8, 'cannon_fire', i + 1, effectiveId, 'Forward armor & outpost fire', 2);
      push(beatStart + 8.9, 'missile_launch', i + 1, effectiveId, 'MANPADS launch & decoy flares', 2);
      push(beatStart + continuousSpec.ordnanceReleaseSec, 'missile_launch', i + 1, effectiveId, `${continuousSpec.ordnanceName} released from strike aircraft`, 2);
      push(beatStart + continuousSpec.ordnanceImpactSec, 'intercept_blast', i + 1, effectiveId, continuousSpec.targetLabel, 1);
      push(beatStart + continuousSpec.durationSec - 3.5, 'flag_plant', i + 1, effectiveId, continuousSpec.victoryLabel, 2);
      beatStart += beatDur;
      continue;
    }

    if (isNewspaperSceneId(effectiveId)) {
      push(beatStart + Math.min(beatDur * 0.65, 0.42), 'newspaper_slam', i + 1, effectiveId, 'Broadsheet slam & underline', 1);
    }

    if (effectiveId === 'SIM_CHOPPER_MAYDAY') {
      push(beatStart + beatDur * 0.18, 'missile_launch', i + 1, effectiveId, 'RPG rocket launch', 2);
      push(beatStart + beatDur * 0.44, 'rpg_hit', i + 1, effectiveId, 'RPG strikes helicopter fuselage', 1);
      push(beatStart + beatDur * 0.86, 'chopper_crash', i + 1, effectiveId, 'Helicopter crashes into valley wreck', 1);
      beatStart += beatDur;
      continue;
    } else if (effectiveId === 'CITY_CAPTURE_FLAG_RAISE') {
      push(beatStart + beatDur * 0.22, 'rifle_burst', i + 1, effectiveId, 'Capture squad secures rubble mound', 2);
      push(beatStart + beatDur * 0.56, 'flag_plant', i + 1, effectiveId, 'Squad plants flag at full height', 1);
      beatStart += beatDur;
      continue;
    } else if (effectiveId === 'MEDIC_RAIN_STRETCHER_CARRY') {
      push(beatStart + beatDur * 0.22, 'cannon_fire', i + 1, effectiveId, 'Red signal flare & rain-swept stretcher carry', 3);
      beatStart += beatDur;
      continue;
    } else if (effectiveId === 'FLAG_RAISE_OUTPOST') {
      push(beatStart + beatDur * 0.65, 'flag_plant', i + 1, effectiveId, 'Outpost flag hoisted', 3);
    } else if (effectiveId === 'SURRENDER_WHITE_FLAG_RUINS') {
      push(beatStart + beatDur * 0.45, 'flag_plant', i + 1, effectiveId, 'White truce flag raised in ruins', 3);
    }

    // Strict 3-phase Smart-2D bricks (0.25 fire/breach, 0.60 impact BEFORE beat cut)
    if (
      effectiveId === 'TANK_FENDER_CAM' ||
      effectiveId === 'TANK_DUEL_DESERT' ||
      effectiveId === 'TRENCH_MORTAR_BARRAGE' ||
      effectiveId === 'BRIDGE_CROSSING_ASSAULT' ||
      effectiveId === 'DESTROYER_CIWS_INTERCEPT' ||
      effectiveId === 'OIL_REFINERY_INFERNO' ||
      effectiveId === 'URBAN_BREACH_CONVOY' ||
      effectiveId === 'SIM_NIGHT_VISION'
    ) {
      const beatOutcome: OutcomeVariant = shot.outcomeVariant ?? 'auto';
      const suppressBlast =
        beatOutcome === 'abort_pre_impact' ||
        beatOutcome === 'pass_by' ||
        beatOutcome === 'lock' ||
        beatOutcome === 'miss';
      if (effectiveId === 'DESTROYER_CIWS_INTERCEPT') {
        push(beatStart + beatDur * 0.25, 'missile_launch', i + 1, effectiveId, 'CIWS rotary tracer stream engages sea-skimming missile', 2);
        if (!suppressBlast) {
          push(beatStart + beatDur * 0.6, 'intercept_blast', i + 1, effectiveId, 'CIWS mid-air intercept & ocean plume', 1);
        }
      } else if (effectiveId === 'OIL_REFINERY_INFERNO') {
        push(beatStart + beatDur * 0.25, 'missile_launch', i + 1, effectiveId, 'Incoming strike toward storage tank', 2);
        push(beatStart + beatDur * 0.6, 'intercept_blast', i + 1, effectiveId, 'Secondary storage tank detonation & debris', 1);
      } else if (effectiveId === 'URBAN_BREACH_CONVOY') {
        push(beatStart + beatDur * 0.25, 'rifle_burst', i + 1, effectiveId, 'Breach infantry & IFV muzzle flashes', 2);
        push(beatStart + beatDur * 0.6, 'intercept_blast', i + 1, effectiveId, 'Concrete barricade breach blast', 1);
      } else if (effectiveId === 'SIM_NIGHT_VISION') {
        push(beatStart + beatDur * 0.25, 'rifle_burst', i + 1, effectiveId, 'NVG night squad IR-guided trench fire', 2);
        push(beatStart + beatDur * 0.6, 'intercept_blast', i + 1, effectiveId, 'Trench bunker breach blast', 2);
      } else {
        push(beatStart + beatDur * 0.25, 'cannon_fire', i + 1, effectiveId, 'Primary cannon / mortar fire', 2);
        push(beatStart + beatDur * 0.6, 'intercept_blast', i + 1, effectiveId, 'Shell impact explosion & debris', 1);
      }
      beatStart += beatDur;
      continue;
    }

    // Periodic / cycle-synced combat physics events within [beatStart, beatStart + beatDur)
    const addCycleEvents = (
      type: TimelineEventType,
      periodAnimSec: number,
      offsetAnimSec: number,
      detail: string,
    ) => {
      const periodReal = periodAnimSec / motionScale;
      let tOff = offsetAnimSec / motionScale;
      while (tOff < beatDur - 0.08) {
        if (tOff >= 0.04) {
          push(beatStart + tOff, type, i + 1, effectiveId, detail);
        }
        tOff += periodReal;
      }
    };

    if (
      effectiveId === 'HOWITZER_FIRING_BATTERY' ||
      effectiveId === 'ARTILLERY_BATTERY_MARCH'
    ) {
      addCycleEvents('cannon_fire', 1.45, 0.08, 'Howitzer salvo fire');
      addCycleEvents('intercept_blast', 1.45, 1.02, 'Artillery horizon shell impact');
    } else if (
      effectiveId === 'SIM_TANK_GIMBAL' ||
      effectiveId === 'SIM_SHELL_XRAY' ||
      effectiveId === 'SIM_TANK_CREW' ||
      effectiveId === 'COASTAL_BATTERY_HATCH'
    ) {
      addCycleEvents('cannon_fire', 1.55, 0.25, 'Main cannon fire');
    } else if (effectiveId === 'MORTAR_BARRAGE_GRID') {
      addCycleEvents('cannon_fire', 1.54, 0.08, 'Mortar tube discharge');
      addCycleEvents('intercept_blast', 1.54, 1.12, 'Mortar impact explosion');
    }

    if (
      effectiveId === 'BORDER_PATROL_CLASH' ||
      effectiveId === 'URBAN_RUINS_OVERWATCH' ||
      effectiveId === 'BREACH_COUNTDOWN' ||
      effectiveId === 'SIM_SOLDIER_RELOAD' ||
      effectiveId === 'SIM_SOLDIER_ADVANCE' ||
      effectiveId === 'SIM_PAN_CLASH'
    ) {
      const riflePeriod = shotEra === 'WWI' ? 1.85 : shotEra === 'WWII' ? 1.15 : 0.84;
      addCycleEvents('rifle_burst', riflePeriod, 0.06, 'Infantry rifle muzzle flash burst');
    }

    if (
      effectiveId === 'SAM_DISH_LOCK' ||
      effectiveId === 'SILO_HATCH_UNSEAL' ||
      effectiveId === 'MLRS_POD_ELEVATE' ||
      effectiveId === 'SUBMARINE_TORPEDO_AMBUSH' ||
      effectiveId === 'TORPEDO_FLOOD_FIRE' ||
      effectiveId === 'CRUISE_MISSILE_LOW_ALT' ||
      effectiveId === 'MANPADS_SHOULDER_LOCK' ||
      effectiveId === 'SEAD_RADAR_LOCK' ||
      effectiveId === 'HELICOPTER_GUNSHIP_STRIKE'
    ) {
      push(beatStart + beatDur * 0.22, 'missile_launch', i + 1, effectiveId, 'Missile / ordnance launch', 2);
      const samOut: OutcomeVariant = shot.outcomeVariant ?? 'auto';
      const samSuppress = samOut === 'abort_pre_impact' || samOut === 'pass_by' || samOut === 'lock' || samOut === 'miss';
      if ((effectiveId === 'SAM_DISH_LOCK' || effectiveId === 'SEAD_RADAR_LOCK') && !samSuppress) {
        push(beatStart + beatDur * 0.68, 'intercept_blast', i + 1, effectiveId, 'Mid-air intercept blast', 1);
      }
    } else if (effectiveId === 'ANTI_TANK_AMBUSH') {
      addCycleEvents('missile_launch', 2.38, 0.14, 'ATGM / RPG launch');
      addCycleEvents('rpg_hit', 2.38, 1.48, 'Anti-tank warhead impact');
    } else if (
      effectiveId === 'CIWS_SPIN_UP' ||
      effectiveId === 'EXOATMOSPHERE_INTERCEPT' ||
      effectiveId === 'ASAT_ORBIT_ALIGN' ||
      effectiveId === 'BOMBER_CARPET_RUN' ||
      effectiveId === 'DRONE_SWARM_STRIKE' ||
      effectiveId === 'RAILWAY_SUPPLY_STRIKE' ||
      effectiveId === 'HYPERSONIC_DROP' ||
      effectiveId === 'BUNKER_BUSTER_DROP'
    ) {
      const strikeOut: OutcomeVariant = shot.outcomeVariant ?? 'auto';
      const strikeSuppress = strikeOut === 'abort_pre_impact' || strikeOut === 'pass_by' || strikeOut === 'lock' || strikeOut === 'miss';
      if (!strikeSuppress) {
        push(beatStart + beatDur * 0.62, 'intercept_blast', i + 1, effectiveId, 'Target intercept / strike blast', 1);
      }
    }

    beatStart += beatDur;
  }

  events.sort((a, b) => a.timeSec - b.timeSec || a.beatIndex - b.beatIndex);
  return events;
}

export function collectTimelineAmbientTails(
  shots: ShotCue[],
  pacing: PacingPresetId = 'standard',
  era: HistoricalEra = 'MODERN',
  totalDurationSec?: number,
): Array<{
  beatIndex: number;
  sceneId: string;
  ambientTail: AmbientTailMode;
  startSec: number;
  endSec: number;
}> {
  const tails: Array<{
    beatIndex: number;
    sceneId: string;
    ambientTail: AmbientTailMode;
    startSec: number;
    endSec: number;
  }> = [];
  let beatStart = 0;
  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    const shotEra = shot.era ?? era;
    const guarded =
      !shot.mapSpec && shotEra !== 'MODERN'
        ? applyEraGuardrails(shot.sceneId, shotEra, shot.voText ?? '')
        : { sceneId: shot.sceneId };
    const effectiveId = guarded.sceneId;
    const def = getSceneById(effectiveId, shot.sceneSpec);
    const beatDur = resolveShotDuration(shot, pacing);
    const meta = resolveSceneSfxTier(def.archetype, effectiveId, shot.sfx);
    const effectiveTail: AmbientTailMode = shot.ambientTail ?? meta.ambientTail;
    if (effectiveTail !== 'none') {
      const beatEnd = Math.min(totalDurationSec ?? beatStart + beatDur, beatStart + beatDur);
      const startSec = Number((beatStart + Math.min(beatDur * 0.22, 0.55)).toFixed(2));
      const endSec = Number(beatEnd.toFixed(2));
      if (endSec > startSec + 0.15) {
        tails.push({
          beatIndex: i + 1,
          sceneId: effectiveId,
          ambientTail: effectiveTail,
          startSec,
          endSec,
        });
      }
    }
    beatStart += beatDur;
  }
  return tails;
}

export function downloadExportEventsJson(
  exportName: string,
  manifest: ExportEventsManifest,
): void {
  if (typeof document === 'undefined') return;
  const stem = exportName.replace(/\.mp4$/i, '').trim() || 'timeline_export';
  const jsonFilename = `${stem}_events.json`;
  const blob = new Blob([JSON.stringify(manifest, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = jsonFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Deterministic 60fps MP4+AAC export pipeline:
 * 1) Renders SFX + tension bed + Orus VO mix offline via 48 kHz stereo OfflineAudioContext
 *    with -8 dB sidechain ducking and -1 dBTP brickwall limiting.
 * 2) Encodes audio with AudioEncoder (AAC-LC mp4a.40.2 @ 48 kHz stereo).
 * 3) Renders 1080x1920 frames onto a pooled canvas at 60fps (with live Vox overlays & transitions)
 *    and encodes H.264 High (avc1.640032).
 * 4) Muxes synced video + audio via mp4-muxer using MessageChannel yields (background-tab safe).
 */
export async function exportProductionMp4(opts: Mp4ExportOptions): Promise<Mp4ExportResult> {
  const {
    shots,
    themes,
    fps = 60,
    sampleRate = 48_000,
    seed = 0x517cc1b7,
    pacing = 'standard',
    voxStyle = DEFAULT_VOX_STYLE,
    scenarioId,
    burnInCaptions = false,
    silent = false,
    audioPreset,
    era,
    aspectRatio,
    exportName,
    signal,
    onProgress,
  } = opts;

  if (!shots.length) {
    throw new Error('Cannot export empty shot list.');
  }
  if (signal?.aborted) {
    throw new Error('Export cancelled.');
  }

  const activeEra = era ?? voxStyle.era ?? 'MODERN';
  const activeAspect = aspectRatio ?? voxStyle.aspectRatio ?? '9:16';
  const dims = getCanvasDimensions(activeAspect);

  // Reset pooled offscreen surfaces & live sim cache so frame 0..N steps deterministically
  lastCachedPrevTransitionKey = '';
  clearPooledExportCanvases();

  const exportCanvas = getExportCanvas(dims.width, dims.height);
  if (!exportCanvas) {
    throw new Error('2D export canvas is unavailable.');
  }

  // Precompute exact cumulative beat schedule once outside the 60fps loop
  const beatSchedule = shots.map((shot) => resolveShotDuration(shot, pacing));
  const totalDurationSec = Math.max(0.5, beatSchedule.reduce((a, b) => a + b, 0));
  const totalFrames = Math.max(1, Math.round(totalDurationSec * fps));
  const exactDurationSec = totalFrames / fps;
  const totalAudioSamples = Math.round(exactDurationSec * sampleRate);

  const isSilentExport = Boolean(silent);

  onProgress?.({
    phase: 'audio',
    progress: 0.02,
    frame: 0,
    totalFrames,
    message: isSilentExport ? 'Probing H.264 encoder (video-only silent mode)…' : 'Probing H.264 + AAC WebCodecs encoders…',
  });

  const [videoCfg, audioCfg] = await Promise.all([
    selectMp4VideoConfig(dims.width, dims.height, fps, exactDurationSec),
    isSilentExport ? Promise.resolve(null) : selectMp4AudioConfig(sampleRate, 2),
  ]);

  if (signal?.aborted) throw new Error('Export cancelled.');

  let renderedAudio: AudioBuffer | null = null;
  if (!isSilentExport) {
    onProgress?.({
      phase: 'audio',
      progress: 0.06,
      frame: 0,
      totalFrames,
      message: 'Mixing 48 kHz stereo SFX + Orus VO offline…',
    });

    // 1) Offline 48 kHz stereo mix
    const offlineCtx = new OfflineAudioContext(2, totalAudioSamples, sampleRate);
    const hasVoTrack = shots.some((s) => Boolean(s.voBuffer));
    const sound = new SoundEngine({
      context: offlineCtx,
      seed,
      startMuted: false,
      offline: true,
      audioPreset,
    });
    await sound.preloadSfxManifest();
    sound.setNoVoSfxBoost(!hasVoTrack);

    let beatStart = 0;
    for (let i = 0; i < shots.length; i++) {
      const shot = shots[i];
      const def = getSceneById(shot.sceneId, shot.sceneSpec);
      const beatDur = beatSchedule[i];
      const mapSfx =
        !shot.sfx && shot.mapSpec
          ? shot.mapSpec.unit === 'missile'
            ? 'missile_launch'
            : shot.mapSpec.unit === 'carrier'
              ? 'naval_horn'
              : shot.mapSpec.unit === 'radar_sweep'
                ? 'radar_ping'
                : 'jet_flyby'
          : !shot.sfx && isNewspaperSceneId(def.id)
            ? 'breaking_news'
            : !shot.sfx && isChartSceneId(def.id)
              ? 'defcon'
              : shot.sfx;
      const meta = resolveSceneSfxTier(def.archetype, def.id, mapSfx);
      if (isContinuousCampaignSceneId(def.id)) {
        scheduleContinuousCampaignAudio(def.id, sound, beatStart, beatDur);
      } else {
        sound.scheduleSceneSfx(def.archetype, def.id, beatStart, beatDur, i === 0, mapSfx, meta.tier);
      }

      const effectiveTail = shot.ambientTail ?? meta.ambientTail;
      if (effectiveTail !== 'none') {
        const beatEnd = Math.min(exactDurationSec, beatStart + beatDur);
        const tailStart = beatStart + Math.min(beatDur * 0.22, 0.55);
        const tailDur = Math.max(0, beatEnd - tailStart);
        if (tailDur >= 0.15) {
          sound.scheduleAmbientTail(effectiveTail, tailStart, tailDur);
        }
      }

      if (shot.voBuffer) {
        const voLead = 0.08;
        const maxVoDur = Math.max(0.05, Math.min(beatDur - voLead - 0.015, exactDurationSec - (beatStart + voLead)));
        sound.scheduleVoiceover(shot.voBuffer, beatStart + voLead, {
          gain: 1.0,
          duck: true,
          duckDb: -8,
          maxDuration: maxVoDur,
        });
      }
      beatStart += beatDur;
    }

    renderedAudio = await offlineCtx.startRendering();
    if (signal?.aborted) throw new Error('Export cancelled.');

    // Smooth soft-knee tanh ceiling <= -1.0 dBTP true-peak (avoids harsh digital hard-clipping)
    const peakCeiling = Math.pow(10, -1 / 20);
    const linearKnee = peakCeiling * 0.9;
    const headroom = Math.max(0.001, peakCeiling - linearKnee);
    for (let ch = 0; ch < renderedAudio.numberOfChannels; ch++) {
      const data = renderedAudio.getChannelData(ch);
      for (let sIdx = 0; sIdx < data.length; sIdx++) {
        const x = data[sIdx];
        const ax = Math.abs(x);
        if (ax > linearKnee) {
          const shaped = linearKnee + headroom * Math.tanh((ax - linearKnee) / headroom);
          data[sIdx] = x < 0 ? -shaped : shaped;
        }
      }
    }

    onProgress?.({
      phase: 'audio',
      progress: 0.14,
      frame: 0,
      totalFrames,
      message: audioCfg
        ? `Encoding ${audioCfg.muxerCodec.toUpperCase()} audio track…`
        : 'AudioEncoder unsupported — encoding silent video…',
    });
  } else {
    onProgress?.({
      phase: 'encoding',
      progress: 0.1,
      frame: 0,
      totalFrames,
      message: 'Encoding 60fps silent MP4 (audio mux skipped)…',
    });
  }

  // 2) Muxer + VideoEncoder + AudioEncoder setup
  const target = new Mp4ArrayBufferTarget();
  const muxer = new Mp4Muxer({
    target,
    video: {
      codec: 'avc',
      width: dims.width,
      height: dims.height,
      frameRate: fps,
    },
    audio:
      !silent && audioCfg
        ? {
            codec: audioCfg.muxerCodec,
            numberOfChannels: 2,
            sampleRate,
          }
        : undefined,
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  const yielder = createMacrotaskYielder();
  let encoderError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error('VideoEncoder error');
    },
  });

  let audioEncoder: AudioEncoder | null = null;

  try {
    videoEncoder.configure({
      codec: videoCfg.codec,
      width: dims.width,
      height: dims.height,
      bitrate: videoCfg.bitrate,
      framerate: fps,
      hardwareAcceleration: videoCfg.hardwareAcceleration,
      avc: { format: 'avc' },
    });

    if (!silent && audioCfg && renderedAudio) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: (err) => {
          encoderError = err instanceof Error ? err : new Error('AudioEncoder error');
        },
      });
      audioEncoder.configure({
        codec: audioCfg.encoderCodec,
        sampleRate,
        numberOfChannels: 2,
        bitrate: audioCfg.bitrate,
        ...(audioCfg.aacFormat ? { aac: { format: audioCfg.aacFormat } } : {}),
      });

      const ch0 = renderedAudio.getChannelData(0);
      const ch1 = renderedAudio.numberOfChannels > 1 ? renderedAudio.getChannelData(1) : ch0;
      const chunkFrames = 1024;
      const planarPool = new Float32Array(
        new ArrayBuffer(chunkFrames * 2 * Float32Array.BYTES_PER_ELEMENT),
      );

      for (let offset = 0; offset < renderedAudio.length; offset += chunkFrames) {
        if (signal?.aborted) throw new Error('Export cancelled.');
        if (encoderError) throw encoderError;

        const count = Math.min(chunkFrames, renderedAudio.length - offset);
        planarPool.set(ch0.subarray(offset, offset + count), 0);
        planarPool.set(ch1.subarray(offset, offset + count), count);

        while (audioEncoder.encodeQueueSize >= 8 && !signal?.aborted && !encoderError) {
          await yielder.yieldNow();
        }
        if (signal?.aborted) throw new Error('Export cancelled.');
        if (encoderError) throw encoderError;

        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate,
          numberOfChannels: 2,
          numberOfFrames: count,
          timestamp: Math.round((offset / sampleRate) * 1_000_000),
          data: planarPool.subarray(0, count * 2),
        });
        try {
          audioEncoder.encode(audioData);
        } finally {
          audioData.close();
        }

        if ((offset / chunkFrames) % 16 === 0) {
          await yielder.yieldNow();
        }
      }

      await audioEncoder.flush();
      if (encoderError) throw encoderError;
      audioEncoder.close();
      audioEncoder = null;
    }

    // 3) Render & encode 60fps H.264 frames onto pooled single canvas with time-sliced yielding
    const hasVideoClips = shots.some((s) => s.sceneId === 'VIDEO_CLIP' && Boolean(s.videoUrl));
    dioramaExportActive = shots.some((s) => Boolean(resolveActionRegistryEntry(s.actionPreset)));
    let lastYieldAt = typeof performance !== 'undefined' ? performance.now() : 0;

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      if (signal?.aborted) throw new Error('Export cancelled.');
      if (encoderError) throw encoderError;

      const t = frameIdx / fps;
      if (hasVideoClips) {
        await prepareShotListVideoClipsForTime(shots, t, pacing);
      }
      renderShotList(
        exportCanvas.ctx,
        shots,
        t,
        themes,
        pacing,
        voxStyle,
        scenarioId,
        burnInCaptions,
        activeEra,
        activeAspect,
      );

      while (videoEncoder.encodeQueueSize >= 8 && !signal?.aborted && !encoderError) {
        await yielder.yieldNow();
        lastYieldAt = typeof performance !== 'undefined' ? performance.now() : 0;
      }
      if (signal?.aborted) throw new Error('Export cancelled.');
      if (encoderError) throw encoderError;

      const timestamp = Math.round((frameIdx * 1_000_000) / fps);
      const nextTimestamp = Math.round(((frameIdx + 1) * 1_000_000) / fps);
      const frame = new VideoFrame(exportCanvas.canvas, {
        timestamp,
        duration: Math.max(1, nextTimestamp - timestamp),
      });
      try {
        videoEncoder.encode(frame, { keyFrame: frameIdx % fps === 0 });
      } finally {
        frame.close();
      }

      const nowMs = typeof performance !== 'undefined' ? performance.now() : 0;
      if (nowMs - lastYieldAt >= 42 || frameIdx === totalFrames - 1) {
        lastYieldAt = nowMs;
        onProgress?.({
          phase: 'encoding',
          progress: 0.16 + ((frameIdx + 1) / totalFrames) * 0.8,
          frame: frameIdx + 1,
          totalFrames,
          message: `Encoding 60fps MP4 frame ${frameIdx + 1}/${totalFrames}…`,
        });
        await yielder.yieldNow();
      }
    }

    onProgress?.({
      phase: 'finalizing',
      progress: 0.98,
      frame: totalFrames,
      totalFrames,
      message: 'Finalizing MP4 container…',
    });

    await videoEncoder.flush();
    if (encoderError) throw encoderError;
    videoEncoder.close();
    muxer.finalize();

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    const events = collectTimelineExportEvents(shots, pacing, activeEra);
    const ambientTails = collectTimelineAmbientTails(shots, pacing, activeEra, exactDurationSec);
    const eventsManifest: ExportEventsManifest = {
      version: '1.0',
      fps,
      durationSec: Number(exactDurationSec.toFixed(2)),
      totalBeats: shots.length,
      events,
      ambientTails,
    };

    if (exportName) {
      downloadExportEventsJson(exportName, eventsManifest);
    }

    onProgress?.({
      phase: 'finalizing',
      progress: 1,
      frame: totalFrames,
      totalFrames,
      message: `MP4 ready (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`,
    });

    return {
      blob,
      durationSec: Number(exactDurationSec.toFixed(2)),
      fps,
      totalFrames,
      videoCodec: videoCfg.codec,
      audioCodec: audioCfg ? audioCfg.encoderCodec : null,
      sampleRate,
      events,
      eventsManifest,
    };
  } finally {
    dioramaExportActive = false;
    yielder.dispose();
    clearPooledExportCanvases();
    disposeDioramaExportRuntime();
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // ignore
    }
    try {
      if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // ignore
    }
  }
}

export const ALL_SCENE_IDS: SceneId[] = SCENE_CATALOG.map((d) => d.id);
