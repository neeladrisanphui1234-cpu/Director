import {
  getCanvasDimensions,
  type AspectRatioMode,
  type BeatGrade,
  type CameraMode,
  type ChartSpec,
  type Faction,
  type FactionTheme,
  type HistoricalEra,
  type MapSpec,
  type NewspaperSpec,
  type ScenarioId,
  type SceneSpec,
  type StylePreset,
} from '../sim/types';
import { buildNewspaperSpecForScene, isNewspaperSceneId, renderNewspaperBroadsheet } from '../sim/newspaperRenderer';
import { buildChartSpecForScene, isChartSceneId, renderAnimatedChartBeat } from '../sim/chartRenderer';
import { ArrayBufferTarget as Mp4ArrayBufferTarget, Muxer as Mp4Muxer } from 'mp4-muxer';
import { SoundEngine, type AudioPresetId } from '../audio/SoundEngine';
import { drawStaticFlagRect, withAlpha } from '../sim/factionFlags';
import { getCountryByThemeId, resolveFactionTheme } from '../sim/factionThemes';
import { SCENE_H, SCENE_W, drawArchetype, type SceneRenderOptions } from '../sim/sceneArchetypes';
import {
  SCENE_CATALOG,
  applyEraGuardrails,
  getSceneById,
  sanitizeSceneSpecForEra,
  type SceneId,
} from '../sim/sceneCatalog';
import { computeVoxGlobeCamera, renderVoxGlobeMapBeat } from '../sim/worldMapData';
import { disposeLiveSimCache, isLiveSimScene, renderLiveSimScene } from './LiveSimBridge';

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
  const preset = PACING_PRESETS[pacing] ?? PACING_PRESETS.standard;
  const norm = Math.max(0, Math.min(1, (baseDurationSec - 5) / 3));
  let target = preset.minSec + norm * (preset.maxSec - preset.minSec);
  if (voBufferDurationSec && voBufferDurationSec > 0) {
    target = Math.max(target, voBufferDurationSec + 0.28);
  }
  return Number(target.toFixed(2));
}

export function applyPacingToShots(shots: ShotCue[], pacing: PacingPresetId): ShotCue[] {
  return shots.map((shot) => {
    if (shot.explicitDuration && typeof shot.durationSec === 'number') {
      const clamped = Math.max(1.2, Math.min(6.0, shot.durationSec));
      const finalDur =
        shot.voBuffer?.duration && shot.voBuffer.duration > 0
          ? Math.max(clamped, Number((shot.voBuffer.duration + 0.25).toFixed(2)))
          : Number(clamped.toFixed(2));
      return { ...shot, durationSec: finalDur };
    }
    const def = getSceneById(shot.sceneId);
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
  | 'ink_bleed'
  | 'diagonal_wipe'
  | 'zoom_punch'
  | 'match_cut_zoom'
  | 'glitch_cut'
  | 'crossfade';

export interface VoxStyleConfig {
  arrowStyle: MapArrowStyle;
  badgeStyle: FactionBadgeStyle;
  transitionStyle: SceneTransitionStyle;
  stylePreset?: StylePreset;
  theaterLabel?: string;
  era?: HistoricalEra;
  aspectRatio?: AspectRatioMode;
}

export const DEFAULT_VOX_STYLE: VoxStyleConfig = {
  arrowStyle: 'hidden',
  badgeStyle: 'vox_pill',
  transitionStyle: 'crossfade',
  stylePreset: 'BORDERLANDS_INK',
  era: 'MODERN',
  aspectRatio: '9:16',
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
  grade?: BeatGrade;
  stylePreset?: StylePreset;
  era?: HistoricalEra;
  aspectRatio?: AspectRatioMode;
  sceneSpec?: SceneSpec;
  mapSpec?: MapSpec;
  newspaperSpec?: NewspaperSpec;
  chartSpec?: ChartSpec;
  narration?: string;
}

export interface ShotCue {
  sceneId: SceneId;
  /** Beat index (1-based) in a multi-beat sequence. */
  beatNumber?: number;
  /** Optional override; defaults to the catalog duration or Orus VO duration. */
  durationSec?: number;
  /** Preserves custom per-beat timing (1.2s–6.0s) when explicitly specified in script/manifest. */
  explicitDuration?: boolean;
  /** Optional per-beat camera mode override (e.g. JET_CLOSEUP, BIRDS_EYE_OVERWATCH). */
  cameraMode?: CameraMode | string;
  /** Optional per-beat color/optics grade. */
  grade?: BeatGrade;
  /** Optional per-beat historical era override (WWI | WWII | MODERN). */
  era?: HistoricalEra;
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
}

export const PRODUCTION_W = SCENE_W;
export const PRODUCTION_H = SCENE_H;
const TRANSITION_SEC = 0.22;
const MATCH_CUT_SEC = 0.30;
const INK = '#090d16';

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
  pooledTransitionCtx.clearRect(0, 0, w, h);
  return { canvas: pooledTransitionCanvas, ctx: pooledTransitionCtx };
}

let pooledOutgoingCanvas: HTMLCanvasElement | null = null;
let pooledOutgoingCtx: CanvasRenderingContext2D | null = null;

function getOutgoingCanvas(
  w = PRODUCTION_W,
  h = PRODUCTION_H,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!pooledOutgoingCanvas) {
    pooledOutgoingCanvas = document.createElement('canvas');
  }
  if (pooledOutgoingCanvas.width !== w || pooledOutgoingCanvas.height !== h) {
    pooledOutgoingCanvas.width = w;
    pooledOutgoingCanvas.height = h;
    pooledOutgoingCtx = pooledOutgoingCanvas.getContext('2d');
  }
  if (!pooledOutgoingCtx) {
    pooledOutgoingCtx = pooledOutgoingCanvas.getContext('2d');
  }
  if (!pooledOutgoingCtx) return null;
  pooledOutgoingCtx.clearRect(0, 0, w, h);
  return { canvas: pooledOutgoingCanvas, ctx: pooledOutgoingCtx };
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
  pooledExportCtx.clearRect(0, 0, w, h);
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
  pooledArchetypeStageCtx.clearRect(0, 0, SCENE_W, SCENE_H);
  return { canvas: pooledArchetypeStageCanvas, ctx: pooledArchetypeStageCtx };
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
  ctx.restore();
}

/** Clears pooled offscreen export/transition surfaces and live sim caches between batch clips so mobile RAM stays lean. */
export function clearPooledExportCanvases(): void {
  if (pooledExportCanvas && pooledExportCtx) {
    pooledExportCtx.clearRect(0, 0, pooledExportCanvas.width, pooledExportCanvas.height);
  }
  if (pooledTransitionCanvas && pooledTransitionCtx) {
    pooledTransitionCtx.clearRect(0, 0, pooledTransitionCanvas.width, pooledTransitionCanvas.height);
  }
  if (pooledOutgoingCanvas && pooledOutgoingCtx) {
    pooledOutgoingCtx.clearRect(0, 0, pooledOutgoingCanvas.width, pooledOutgoingCanvas.height);
  }
  if (pooledArchetypeStageCanvas && pooledArchetypeStageCtx) {
    pooledArchetypeStageCtx.clearRect(0, 0, SCENE_W, SCENE_H);
  }
  disposeLiveSimCache();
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
  pooledThumbCtx.clearRect(0, 0, w, h);
  return { canvas: pooledThumbCanvas, ctx: pooledThumbCtx };
}

// ============================================================================
// Vox-Style Live Overlays (Faction Badges & Transitions)
// ============================================================================

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(v: number): number {
  const x = clamp01(v);
  return 1 - (1 - x) * (1 - x) * (1 - x);
}

function easeInOutCubic(v: number): number {
  const x = clamp01(v);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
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

/**
 * Renders the chosen Scene Transition / Bleed-In Animation between an outgoing canvas
 * (already drawn on `ctx`) and an incoming canvas (`incomingCanvas`) at progress `p` in [0, 1].
 */
function compositeSceneTransition(
  ctx: CanvasRenderingContext2D,
  incomingCanvas: HTMLCanvasElement,
  p: number,
  style: SceneTransitionStyle,
  themes: ProductionThemes,
  matchCutAnchor?: { x: number; y: number },
  outgoingCanvas?: HTMLCanvasElement,
  w = PRODUCTION_W,
  h = PRODUCTION_H,
): void {
  const u = clamp01(p);
  const ease = easeOutCubic(u);

  ctx.save();
  switch (style) {
    case 'match_cut_zoom': {
      // 0.30s Ease-in-out match-cut zoom anchored at target map pin -> 2.5D scene settle
      const io = easeInOutCubic(u);
      const ax = matchCutAnchor?.x ?? w * 0.5;
      const ay = matchCutAnchor?.y ?? h * 0.46;

      if (outgoingCanvas) {
        const outScale = 1 + io * 2.4;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - io * 1.15);
        ctx.translate(ax, ay);
        ctx.scale(outScale, outScale);
        ctx.drawImage(outgoingCanvas, -ax, -ay);
        ctx.restore();
      }

      const inScale = 0.72 + io * 0.28;
      ctx.save();
      ctx.globalAlpha = Math.min(1, io * 1.25);
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(inScale, inScale);
      ctx.drawImage(incomingCanvas, -w * 0.5, -h * 0.5);
      ctx.restore();
      break;
    }

    case 'ink_bleed': {
      // Smooth multi-lobe reveal without any abrupt dark INK slam over the outgoing beat
      const lobes: Array<[number, number, number]> = [
        [w * 0.5, h * 0.48, 1.0],
        [w * 0.18, h * 0.22, 0.85],
        [w * 0.84, h * 0.28, 0.82],
        [w * 0.24, h * 0.78, 0.86],
        [w * 0.78, h * 0.76, 0.88],
      ];
      const maxR = Math.hypot(w, h) * 0.68;

      ctx.save();
      ctx.globalAlpha = 0.25 + 0.75 * ease;
      ctx.beginPath();
      for (const [lx, ly, mult] of lobes) {
        const r = Math.max(0, (ease * 1.12 - (1 - mult) * 0.18) * maxR);
        ctx.moveTo(lx + r, ly);
        ctx.arc(lx, ly, r, 0, Math.PI * 2);
      }
      ctx.clip();
      ctx.drawImage(incomingCanvas, 0, 0);
      ctx.restore();
      break;
    }

    case 'diagonal_wipe': {
      const slant = 340;
      const edgeX = -slant + ease * (w + slant * 2);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(edgeX, 0);
      ctx.lineTo(edgeX - slant, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(incomingCanvas, 0, 0);
      ctx.restore();

      ctx.strokeStyle = withAlpha(themes.blue.highlight, 0.7);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(edgeX, -20);
      ctx.lineTo(edgeX - slant, h + 20);
      ctx.stroke();
      break;
    }

    case 'zoom_punch': {
      // Gentle smooth crossfade with subtle 1.04 -> 1.0 settle (no abrupt slam)
      const scale = 1.04 - ease * 0.04;
      ctx.globalAlpha = ease;
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(scale, scale);
      ctx.drawImage(incomingCanvas, -w * 0.5, -h * 0.5);
      break;
    }

    case 'glitch_cut': {
      // Soft clean strip dissolve without harsh flash bars
      const bands = 12;
      const bh = h / bands;
      for (let i = 0; i < bands; i++) {
        const thresh = ((i * 37) % 100) / 100;
        const bandAlpha = clamp01((u - thresh * 0.5) / 0.45);
        if (bandAlpha <= 0) continue;
        ctx.globalAlpha = bandAlpha;
        ctx.drawImage(
          incomingCanvas,
          0,
          i * bh,
          w,
          bh + 1,
          0,
          i * bh,
          w,
          bh + 1,
        );
      }
      break;
    }

    case 'crossfade':
    default: {
      ctx.globalAlpha = easeInOutCubic(u);
      ctx.drawImage(incomingCanvas, 0, 0);
      break;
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
): void {
  const cleanTitle = title.trim();
  const cleanSub = subtitle.trim();
  if (!cleanTitle && !cleanSub) return;

  const isLandscape = w > h;
  const boxW = isLandscape ? Math.min(1180, w - 180) : 856;
  const x = isLandscape ? (w - boxW) * 0.5 : 64;
  const boxH = isLandscape ? (cleanSub ? 124 : 92) : cleanSub ? 140 : 104;
  const y = isLandscape ? h - boxH - 42 : cleanSub ? 1280 : 1300;
  ctx.save();
  ctx.fillStyle = 'rgba(5, 8, 14, 0.66)';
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

function applyArchetypeCameraTransform(
  ctx: CanvasRenderingContext2D,
  cameraMode: string | undefined,
  animT: number,
  animDur: number,
  w = PRODUCTION_W,
  h = PRODUCTION_H,
): void {
  const mode = resolveCameraMode(cameraMode);
  const u = clamp01(animT / Math.max(0.5, animDur));
  // Subtle organic multi-harmonic handheld camera float (breathing + micro-drift, never rigid linear pan)
  const handheldX = Math.sin(animT * 1.45) * 4.2 + Math.cos(animT * 2.75 + 0.6) * 1.8;
  const handheldY = Math.cos(animT * 1.15) * 3.4 + Math.sin(animT * 2.35) * 1.5;
  const handheldRoll = Math.sin(animT * 0.95 + 0.4) * 0.0042;
  const cx = w * 0.5;
  const cy = h * 0.45;

  if (!mode || mode === 'LOCKED_WIDE' || mode === 'TACTICAL_MAP') {
    if (mode !== 'TACTICAL_MAP') {
      ctx.translate(cx + handheldX * 0.65, cy + handheldY * 0.65);
      ctx.rotate(handheldRoll * 0.55);
      ctx.scale(1.012, 1.012);
      ctx.translate(-cx, -cy);
    }
    return;
  }

  // Smooth spring ease-in / ease-out curve with subtle overshoot settle
  const smoothU = u * u * (3 - 2 * u);
  const springU = smoothU + Math.sin(u * Math.PI) * 0.045 * (1 - u);

  let zoom = 1;
  let dx = handheldX;
  let dy = handheldY;
  let tilt = handheldRoll;

  if (
    mode === 'JET_CLOSEUP' ||
    mode === 'TANK_TURRET_GIMBAL' ||
    mode === 'SHELL_FOLLOW_CAM' ||
    mode === 'SOLDIER_RUN_RELOAD'
  ) {
    zoom = 1.09 + springU * 0.11;
    dx += Math.sin(springU * Math.PI) * 16;
  } else if (mode === 'TRENCH_POV') {
    zoom = 1.07 + smoothU * 0.065;
    tilt += -0.015 + Math.sin(animT * 1.8) * 0.004;
    dy += 10;
  } else if (mode === 'BIRDS_EYE_OVERWATCH') {
    zoom = 1.03;
    dy += -16 + smoothU * 24;
  } else if (mode === 'MISSILE_TRACK') {
    zoom = 1.06 + smoothU * 0.09;
    dy += -smoothU * 28;
  } else if (mode === 'PAN_CLASH') {
    zoom = 1.05;
    dx += (smoothU - 0.5) * 34;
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
  const effectiveDuration = Math.max(
    0.5,
    opts.durationOverride ?? resolvePacedDuration(def.durationSec, pacing),
  );
  // Scale internal animation timeline cleanly with pacing without changing shot duration or caption sync
  const animT = Math.max(0, t) * preset.motionScale;
  const animDur = effectiveDuration * preset.motionScale;
  const fallbackDims = getCanvasDimensions(opts.aspectRatio ?? vox.aspectRatio);
  const w = ctx.canvas.width || fallbackDims.width;
  const h = ctx.canvas.height || fallbackDims.height;
  const title = opts.titleOverride ?? def.label.toUpperCase();
  const subtitle = opts.subtitleOverride ?? def.subtitle;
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
  const isSim = !activeNewspaperSpec && !activeChartSpec && !opts.mapSpec && isLiveSimScene(effectiveSceneId);
  const resolvedCam = resolveCameraMode(opts.cameraMode);

  ctx.save();
  ctx.clearRect(0, 0, w, h);
  const burnInCaptions = opts.burnInCaptions ?? false;
  if (activeNewspaperSpec) {
    renderNewspaperBroadsheet(ctx, w, h, activeNewspaperSpec, animT);
    applyBeatGradePostPass(ctx, opts.grade, animT, false, w, h);
    if (burnInCaptions && (title || subtitle)) {
      drawShortsVoCaption(ctx, title, subtitle, themes, w, h);
    }
  } else if (activeChartSpec) {
    renderAnimatedChartBeat(
      ctx,
      w,
      h,
      activeChartSpec,
      animT,
      animDur,
      themes,
      activeStyle,
    );
    applyBeatGradePostPass(ctx, opts.grade, animT, false, w, h);
    if (burnInCaptions && (title || subtitle)) {
      drawShortsVoCaption(ctx, title, subtitle, themes, w, h);
    }
  } else if (opts.mapSpec) {
    renderVoxGlobeMapBeat(
      ctx,
      w,
      h,
      opts.mapSpec,
      animT,
      animDur,
      themes,
      activeStyle,
    );
    applyStylePresetArchetypePostPass(ctx, activeStyle, w, h);
    applyBeatGradePostPass(ctx, opts.grade, animT, false, w, h);
    if (burnInCaptions && (title || subtitle)) {
      drawShortsVoCaption(ctx, title, subtitle, themes, w, h);
    }
  } else if (isSim) {
    renderLiveSimScene(ctx, effectiveSceneId, animT, animDur, themes, {
      scenarioId: opts.scenarioId,
      theaterLabel: vox.theaterLabel,
      cacheTag: opts.titleOverride !== undefined ? 'seq' : 'preview',
      cameraMode: resolvedCam,
      grade: opts.grade,
      stylePreset: activeStyle,
    });
    applyBeatGradePostPass(ctx, opts.grade, animT, true, w, h);
    if (burnInCaptions) {
      drawShortsVoCaption(ctx, title, subtitle, themes, w, h);
    }
  } else {
    const archetypeOpts: SceneRenderOptions = {
      ...opts,
      stylePreset: activeStyle,
      era: activeEra,
      sceneSpec: effectiveSpec ?? def.sceneSpec,
      narration: opts.narration,
      cameraMode: opts.cameraMode,
    };

    if (w > h) {
      const stage = getArchetypeStageCanvas();
      if (stage) {
        stage.ctx.save();
        applyArchetypeCameraTransform(stage.ctx, opts.cameraMode, animT, animDur, SCENE_W, SCENE_H);
        drawArchetype(
          def.archetype,
          stage.ctx,
          animT,
          animDur,
          themes,
          {
            variant: def.id,
            light: def.light,
            title: burnInCaptions ? title : '',
            subtitle: burnInCaptions ? subtitle : '',
          },
          { ...archetypeOpts, burnInCaptions: false },
        );
        stage.ctx.restore();
        compositeArchetypeStageWidescreen(stage.canvas, ctx, w, h);
        if (burnInCaptions && (title || subtitle)) {
          drawShortsVoCaption(ctx, title, subtitle, themes, w, h);
        }
      }
    } else {
      ctx.save();
      applyArchetypeCameraTransform(ctx, opts.cameraMode, animT, animDur, w, h);
      drawArchetype(
        def.archetype,
        ctx,
        animT,
        animDur,
        themes,
        {
          variant: def.id,
          light: def.light,
          title,
          subtitle,
        },
        archetypeOpts,
      );
      ctx.restore();
    }
    applyStylePresetArchetypePostPass(ctx, activeStyle, w, h);
    applyBeatGradePostPass(ctx, opts.grade, animT, false, w, h);
  }
  drawVoxFactionBadges(ctx, vox.badgeStyle, themes, vox.theaterLabel, w, h);
  ctx.restore();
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
  return shots.reduce(
    (a, s) =>
      a + (s.durationSec ?? resolvePacedDuration(getSceneById(s.sceneId).durationSec, pacing, s.voBuffer?.duration)),
    0,
  );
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
    durationOverride: dur,
    pacing,
    voxStyle,
    scenarioId,
    burnInCaptions,
    era: shot.era ?? era ?? voxStyle.era ?? 'MODERN',
    aspectRatio: aspectRatio ?? voxStyle.aspectRatio ?? '9:16',
    cameraMode: shot.cameraMode,
    grade: shot.grade,
    sceneSpec: shot.sceneSpec,
    mapSpec: shot.mapSpec,
    newspaperSpec,
    chartSpec,
    narration: shot.voText,
    titleOverride: shot.voText
      ? activeVoCaptionChunk(shot.voText, localT, shot.voBuffer?.duration ?? dur)
      : '',
    subtitleOverride: '',
  };
}

/**
 * Render a sequenced shot list at global time `t`, applying the selected Vox
 * bleed-in or 0.30s ease-in-out match-cut zoom transition between shots using pooled offscreen canvases.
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

  let start = 0;
  for (let i = 0; i < shots.length; i++) {
    const dur =
      shots[i].durationSec ??
      resolvePacedDuration(getSceneById(shots[i].sceneId).durationSec, pacing, shots[i].voBuffer?.duration);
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
      );

      renderProductionScene(ctx, shots[i].sceneId, local, shotThemes, {
        ...baseOpts,
        showEntryTransition: false,
      });

      const useMatchCut =
        voxStyle.transitionStyle === 'match_cut_zoom' || Boolean(shots[i].mapSpec);
      const transSec = useMatchCut ? MATCH_CUT_SEC : TRANSITION_SEC;
      const remain = dur - local;
      if (remain < transSec && i + 1 < shots.length) {
        const pooled = getPooledCanvas(w, h);
        if (pooled) {
          const nextShot = shots[i + 1];
          const nextThemes = resolveShotThemes(nextShot, themes);
          const nextDur =
            nextShot.durationSec ??
            resolvePacedDuration(
              getSceneById(nextShot.sceneId).durationSec,
              pacing,
              nextShot.voBuffer?.duration,
            );
          const nextLocal = Math.max(0, transSec - remain) * 0.5;
          drawBaseSceneWithOverlays(
            pooled.ctx,
            nextShot.sceneId,
            nextLocal,
            nextThemes,
            buildShotRenderOpts(
              nextShot,
              nextLocal,
              nextDur,
              false,
              pacing,
              voxStyle,
              nextThemes,
              scenarioId,
              burnInCaptions,
              era,
              activeAspect,
            ),
          );

          let matchCutAnchor: { x: number; y: number } | undefined;
          let outgoingCanvas: HTMLCanvasElement | undefined;
          if (useMatchCut) {
            const outPool = getOutgoingCanvas(w, h);
            if (outPool) {
              drawBaseSceneWithOverlays(outPool.ctx, shots[i].sceneId, local, shotThemes, baseOpts);
              outgoingCanvas = outPool.canvas;
            }
            if (shots[i].mapSpec) {
              const cam = computeVoxGlobeCamera(
                w,
                h,
                shots[i].mapSpec!,
                clamp01(local / Math.max(0.5, dur)),
              );
              matchCutAnchor = { x: cam.toScreen.x, y: cam.toScreen.y };
            } else {
              matchCutAnchor = { x: w * 0.5, y: h * 0.46 };
            }
          }

          compositeSceneTransition(
            ctx,
            pooled.canvas,
            1 - remain / transSec,
            useMatchCut ? 'match_cut_zoom' : voxStyle.transitionStyle,
            nextThemes,
            matchCutAnchor,
            outgoingCanvas,
            w,
            h,
          );
        }
      }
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
          return { codec, hardwareAcceleration, bitrate };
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
      if (res.supported) return c;
    } catch {
      // try next candidate
    }
  }
  return null;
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

  const exportCanvas = getExportCanvas(dims.width, dims.height);
  if (!exportCanvas) {
    throw new Error('2D export canvas is unavailable.');
  }

  const totalDurationSec = Math.max(0.5, shotListDuration(shots, pacing));
  const totalFrames = Math.max(1, Math.round(totalDurationSec * fps));
  const exactDurationSec = totalFrames / fps;
  const totalAudioSamples = Math.ceil(exactDurationSec * sampleRate);

  const isSilentExport = Boolean(silent);

  onProgress?.({
    phase: 'audio',
    progress: 0.02,
    frame: 0,
    totalFrames,
    message: isSilentExport ? 'Probing H.264 encoder (video-only silent mode)…' : 'Probing H.264 + AAC WebCodecs encoders…',
  });

  const videoCfg = await selectMp4VideoConfig(dims.width, dims.height, fps, exactDurationSec);
  const audioCfg = isSilentExport ? null : await selectMp4AudioConfig(sampleRate, 2);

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
    sound.setNoVoSfxBoost(!hasVoTrack);

    let beatStart = 0;
    for (let i = 0; i < shots.length; i++) {
      const shot = shots[i];
      const def = getSceneById(shot.sceneId, shot.sceneSpec);
      const beatDur =
        shot.durationSec ?? resolvePacedDuration(def.durationSec, pacing, shot.voBuffer?.duration);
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
      sound.scheduleSceneSfx(def.archetype, def.id, beatStart, beatDur, i === 0, mapSfx);
      if (shot.voBuffer) {
        sound.scheduleVoiceover(shot.voBuffer, beatStart + 0.08, {
          gain: 1.0,
          duck: true,
          duckDb: -8,
        });
      }
      beatStart += beatDur;
    }

    renderedAudio = await offlineCtx.startRendering();
    if (signal?.aborted) throw new Error('Export cancelled.');

    // Enforce strict <= -1.0 dBTP true-peak ceiling across all rendered channels
    const peakCeiling = Math.pow(10, -1 / 20);
    for (let ch = 0; ch < renderedAudio.numberOfChannels; ch++) {
      const data = renderedAudio.getChannelData(ch);
      for (let sIdx = 0; sIdx < data.length; sIdx++) {
        if (data[sIdx] > peakCeiling) data[sIdx] = peakCeiling;
        else if (data[sIdx] < -peakCeiling) data[sIdx] = -peakCeiling;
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

    // 3) Render & encode 60fps H.264 frames onto pooled single canvas
    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      if (signal?.aborted) throw new Error('Export cancelled.');
      if (encoderError) throw encoderError;

      const t = frameIdx / fps;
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

      while (videoEncoder.encodeQueueSize >= 4 && !signal?.aborted && !encoderError) {
        await yielder.yieldNow();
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

      if (frameIdx % 2 === 0 || frameIdx === totalFrames - 1) {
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
    };
  } finally {
    yielder.dispose();
    clearPooledExportCanvases();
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
