/**
 * 2D Facebook Reels Engine & Batch Loader (`src/engine2d/fbReelsBatchLoader.ts`)
 *
 * Supports both the 6-Layer 2D Puppet Storytelling Engine (`storyStageRenderer.ts`)
 * and structured Vox-style dark-slate motion graphics (`beats[]`), with continuous
 * deterministic `t` playback and zero-freeze 30fps–60fps MP4 / WebM export.
 */

import { ArrayBufferTarget as Mp4ArrayBufferTarget, Muxer as Mp4Muxer } from 'mp4-muxer';
import { ArrayBufferTarget as WebmArrayBufferTarget, Muxer as WebmMuxer } from 'webm-muxer';
import queueRaw from '../data/fbReelsQueue.json';
import { SoundEngine } from '../audio/SoundEngine';
import type { ProductionThemes, ShotCue } from '../capture/ProductionRenderer';
import { isSceneId, type SceneId } from '../sim/sceneCatalog';
import {
  VECTOR_SILHOUETTES,
  drawVectorSilhouette,
  type VectorSilhouetteKey,
} from '../sim/vectorSilhouettes';
import {
  STORY_CAPTION_BOTTOM_MAX,
  STORY_HEIGHT,
  STORY_MARGIN_V,
  STORY_WIDTH,
  renderStoryStageFrame,
  type StoryCameraTarget,
  type StoryCharacterSpec,
  type StoryReelSpec,
  type StoryShotSpec,
  type StoryStageSetId,
} from './storyStageRenderer';

export const FB_REELS_WIDTH = STORY_WIDTH;
export const FB_REELS_HEIGHT = STORY_HEIGHT;
export const FB_REELS_MARGIN_V = STORY_MARGIN_V;
export const FB_REELS_CAPTION_MAX_BOTTOM_Y = STORY_CAPTION_BOTTOM_MAX;
export const FB_REELS_STAGE_MAX_Y = 1340;

const STAGE_PAD_X = 68;
const STAGE_RIGHT_CLEAR_X = 956;
const STAGE_CARD_W = STAGE_RIGHT_CLEAR_X - STAGE_PAD_X;

const PALETTE = {
  bg: '#0b1120',
  surface: '#111b30',
  surfaceElevated: '#16233d',
  border: 'rgba(148, 163, 184, 0.22)',
  grid: 'rgba(148, 163, 184, 0.08)',
  textPrimary: '#f8fafc',
  textSecondary: '#cbd5e1',
  textMuted: '#94a3b8',
  cyan: '#22d3ee',
  cyanSoft: 'rgba(34, 211, 238, 0.16)',
  amber: '#f59e0b',
  amberSoft: 'rgba(245, 158, 11, 0.18)',
} as const;

export type FbReelAccent = 'cyan' | 'amber';
export type FbReelBarColor = 'amber' | 'cyan' | 'slate';

export interface FbReelCaptionLine {
  t: number;
  dur: number;
  text: string;
}

export interface FbReelSfxCue {
  t: number;
  tag: string;
}

export interface FbReelActorSpec {
  id: string;
  source: 'vectorSilhouette';
  assetKey: string;
  xNorm: number;
  yNorm: number;
  widthPx: number;
  flipX?: boolean;
  tint?: string;
  rimColor?: string;
  label?: string;
}

export interface FbReelBeatBase {
  id: string;
  startSec: number;
  durationSec: number;
  accent?: FbReelAccent;
  assetKey?: string;
  headline: string;
  subtitle?: string;
}

export interface FbReelKpiStatBeat extends FbReelBeatBase {
  type: 'kpi_stat';
  from: number;
  to: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  unitLabel?: string;
  ringProgress?: number;
}

export interface FbReelBarCompareItem {
  label: string;
  value: number;
  maxValue?: number;
  displayValue?: string;
  color?: FbReelBarColor;
}

export interface FbReelBarCompareBeat extends FbReelBeatBase {
  type: 'bar_compare';
  unit?: string;
  bars: FbReelBarCompareItem[];
}

export interface FbReelMapPin {
  label: string;
  xNorm: number;
  yNorm: number;
}

export interface FbReelMapArcBeat extends FbReelBeatBase {
  type: 'map_arc';
  origin: FbReelMapPin;
  target: FbReelMapPin;
  distanceLabel: string;
  speedLabel?: string;
  curvature?: number;
}

export interface FbReelTimelineStepItem {
  stepNum?: string;
  title: string;
  detail: string;
}

export interface FbReelTimelineStepsBeat extends FbReelBeatBase {
  type: 'timeline_steps';
  steps: FbReelTimelineStepItem[];
}

export type FbReelVisualBeat =
  | FbReelKpiStatBeat
  | FbReelBarCompareBeat
  | FbReelMapArcBeat
  | FbReelTimelineStepsBeat;

export interface FbReelQueueEntry {
  id: string;
  title: string;
  topic?: string;
  contentRating?: string;
  durationSec: number;
  sceneType: string;
  story?: StoryReelSpec;
  beats: FbReelVisualBeat[];
  captionLines: FbReelCaptionLine[];
  sfxCues: FbReelSfxCue[];
  actors: FbReelActorSpec[];
}

export interface FbReelsQueueFile {
  version: string;
  reels: FbReelQueueEntry[];
}

export type FbReelExportFormat = 'mp4' | 'webm';

export interface FbReelExportProgress {
  phase: 'audio' | 'encoding' | 'finalizing';
  progress: number;
  currentSec: number;
  durationSec: number;
  frame: number;
  totalFrames: number;
  message: string;
}

export interface FbReelExportResult {
  blob: Blob;
  filename: string;
  format: FbReelExportFormat;
  durationSec: number;
}

export interface FbReelRenderOptions {
  burnInCaptions?: boolean;
  showSafeZoneOverlay?: boolean;
}

export interface FbReelExportOptions {
  format: FbReelExportFormat;
  fps?: number;
  burnInCaptions?: boolean;
  includeAudio?: boolean;
  sampleRate?: number;
  previewCanvas?: HTMLCanvasElement | null;
  signal?: AbortSignal;
  onProgress?: (p: FbReelExportProgress) => void;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(x: number): number {
  const t = clamp01(x);
  return 1 - Math.pow(1 - t, 3);
}

function easeOutExpo(x: number): number {
  const t = clamp01(x);
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function easeOutBack(x: number): number {
  const t = clamp01(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function accentHex(accent?: FbReelAccent): string {
  return accent === 'amber' ? PALETTE.amber : PALETTE.cyan;
}

function barColorHex(color?: FbReelBarColor): string {
  if (color === 'amber') return PALETTE.amber;
  if (color === 'slate') return '#94a3b8';
  return PALETTE.cyan;
}

function isVectorSilhouetteKey(key?: string): key is VectorSilhouetteKey {
  return Boolean(key && key in VECTOR_SILHOUETTES);
}

function sanitizeFilename(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'fb_reel'
  );
}

function normalizeStorySpec(raw: unknown): StoryReelSpec | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.shots) || obj.shots.length === 0) return undefined;
  if (!Array.isArray(obj.characters) || obj.characters.length === 0) return undefined;

  const validSets = new Set<StoryStageSetId>(['room_day', 'room_night', 'desk_office', 'open_sky']);
  const stageSet: StoryStageSetId =
    typeof obj.stageSet === 'string' && validSets.has(obj.stageSet as StoryStageSetId)
      ? (obj.stageSet as StoryStageSetId)
      : 'desk_office';

  const characters: StoryCharacterSpec[] = obj.characters.map((c, idx) => {
    const ch = (c ?? {}) as Record<string, unknown>;
    const hairStyle: StoryCharacterSpec['hairStyle'] =
      ch.hairStyle === 'short' || ch.hairStyle === 'bun' || ch.hairStyle === 'cap'
        ? ch.hairStyle
        : 'bob';
    return {
      id: typeof ch.id === 'string' ? ch.id : `char_${idx}`,
      name: typeof ch.name === 'string' ? ch.name : `Character ${idx + 1}`,
      baseX: Number.isFinite(Number(ch.baseX)) ? Number(ch.baseX) : idx === 0 ? 325 : 755,
      baseY: Number.isFinite(Number(ch.baseY)) ? Number(ch.baseY) : 1295,
      scale: Number.isFinite(Number(ch.scale)) ? Number(ch.scale) : 1.0,
      facing: ch.facing === -1 ? -1 : 1,
      skinColor: typeof ch.skinColor === 'string' ? ch.skinColor : '#f4c7a1',
      hairColor: typeof ch.hairColor === 'string' ? ch.hairColor : '#27272a',
      hairStyle,
      shirtColor: typeof ch.shirtColor === 'string' ? ch.shirtColor : '#f59e0b',
      accentColor: typeof ch.accentColor === 'string' ? ch.accentColor : '#fef3c7',
      pantsColor: typeof ch.pantsColor === 'string' ? ch.pantsColor : '#1e293b',
      glasses: Boolean(ch.glasses),
    };
  });

  const shots: StoryShotSpec[] = obj.shots
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s, idx): StoryShotSpec => {
      const camera: StoryCameraTarget =
        s.camera === 'left_closeup' ||
        s.camera === 'right_closeup' ||
        s.camera === 'center_pop' ||
        s.camera === 'prop_zoom'
          ? s.camera
          : 'wide';
      return {
        id: typeof s.id === 'string' ? s.id : `shot_${idx + 1}`,
        startSec: Math.max(0, Number(s.startSec) || 0),
        durationSec: Math.max(0.4, Number(s.durationSec) || 2.5),
        camera,
        focusCharId: typeof s.focusCharId === 'string' ? s.focusCharId : undefined,
        characters: (s.characters && typeof s.characters === 'object' ? s.characters : {}) as StoryShotSpec['characters'],
        prop: (s.prop && typeof s.prop === 'object' ? s.prop : undefined) as StoryShotSpec['prop'],
      };
    })
    .sort((a, b) => a.startSec - b.startSec);

  const rawEnd = obj.endCard as Record<string, unknown> | undefined;
  const endCard =
    rawEnd && typeof rawEnd.question === 'string'
      ? {
          startSec: Math.max(0, Number(rawEnd.startSec) || 12),
          question: rawEnd.question,
          subtitle: typeof rawEnd.subtitle === 'string' ? rawEnd.subtitle : undefined,
          ctaPills: Array.isArray(rawEnd.ctaPills)
            ? rawEnd.ctaPills.map((p) => String(p))
            : undefined,
        }
      : undefined;

  return { stageSet, characters, shots, endCard };
}

function normalizeBeats(
  rawBeats: unknown,
  fallbackDuration: number,
  fallbackTitle: string,
  fallbackActorKey?: string,
): FbReelVisualBeat[] {
  if (!Array.isArray(rawBeats) || rawBeats.length === 0) {
    return [
      {
        id: 'default-kpi',
        type: 'kpi_stat',
        startSec: 0,
        durationSec: fallbackDuration,
        accent: 'cyan',
        assetKey: fallbackActorKey,
        from: 0,
        to: Math.round(fallbackDuration),
        decimals: 0,
        suffix: ' s',
        headline: fallbackTitle,
        subtitle: '2D Explainer Sequence',
        ringProgress: 0.85,
      },
    ];
  }

  const parsed: FbReelVisualBeat[] = [];
  let cursor = 0;
  for (let i = 0; i < rawBeats.length; i++) {
    const b = rawBeats[i] as Record<string, unknown> | null;
    if (!b || typeof b !== 'object') continue;
    const durationSec = Math.max(0.5, Number(b.durationSec) || 3.0);
    const startSec = Number.isFinite(Number(b.startSec)) ? Math.max(0, Number(b.startSec)) : cursor;
    cursor = startSec + durationSec;
    const base: FbReelBeatBase = {
      id: typeof b.id === 'string' && b.id.trim() ? b.id.trim() : `beat_${i + 1}`,
      startSec,
      durationSec,
      accent: b.accent === 'amber' ? 'amber' : 'cyan',
      assetKey: typeof b.assetKey === 'string' ? b.assetKey : undefined,
      headline: typeof b.headline === 'string' && b.headline.trim() ? b.headline.trim() : fallbackTitle,
      subtitle: typeof b.subtitle === 'string' ? b.subtitle.trim() : undefined,
    };

    if (b.type === 'bar_compare' && Array.isArray(b.bars)) {
      const bars: FbReelBarCompareItem[] = b.bars.slice(0, 4).map((item) => {
        const obj = (item ?? {}) as Record<string, unknown>;
        return {
          label: String(obj.label ?? 'Metric'),
          value: Number(obj.value) || 0,
          maxValue: Number.isFinite(Number(obj.maxValue)) ? Number(obj.maxValue) : undefined,
          displayValue: typeof obj.displayValue === 'string' ? obj.displayValue : undefined,
          color: obj.color === 'amber' || obj.color === 'slate' ? obj.color : 'cyan',
        };
      });
      if (bars.length > 0) {
        parsed.push({
          ...base,
          type: 'bar_compare',
          unit: typeof b.unit === 'string' ? b.unit : undefined,
          bars,
        });
      }
    } else if (b.type === 'map_arc') {
      const orig = (b.origin ?? {}) as Record<string, unknown>;
      const targ = (b.target ?? {}) as Record<string, unknown>;
      parsed.push({
        ...base,
        type: 'map_arc',
        origin: {
          label: typeof orig.label === 'string' ? orig.label : 'ORIGIN',
          xNorm: Number.isFinite(Number(orig.xNorm)) ? Number(orig.xNorm) : 0.2,
          yNorm: Number.isFinite(Number(orig.yNorm)) ? Number(orig.yNorm) : 0.7,
        },
        target: {
          label: typeof targ.label === 'string' ? targ.label : 'TARGET',
          xNorm: Number.isFinite(Number(targ.xNorm)) ? Number(targ.xNorm) : 0.8,
          yNorm: Number.isFinite(Number(targ.yNorm)) ? Number(targ.yNorm) : 0.3,
        },
        distanceLabel: typeof b.distanceLabel === 'string' ? b.distanceLabel : '500 km',
        speedLabel: typeof b.speedLabel === 'string' ? b.speedLabel : undefined,
        curvature: Number.isFinite(Number(b.curvature)) ? Number(b.curvature) : -0.25,
      });
    } else if (b.type === 'timeline_steps' && Array.isArray(b.steps)) {
      const steps: FbReelTimelineStepItem[] = b.steps.slice(0, 4).map((st, idx) => {
        const obj = (st ?? {}) as Record<string, unknown>;
        return {
          stepNum: typeof obj.stepNum === 'string' ? obj.stepNum : String(idx + 1).padStart(2, '0'),
          title: String(obj.title ?? `Step ${idx + 1}`),
          detail: String(obj.detail ?? ''),
        };
      });
      if (steps.length > 0) {
        parsed.push({ ...base, type: 'timeline_steps', steps });
      }
    } else {
      parsed.push({
        ...base,
        type: 'kpi_stat',
        from: Number.isFinite(Number(b.from)) ? Number(b.from) : 0,
        to: Number.isFinite(Number(b.to)) ? Number(b.to) : 100,
        decimals: Number.isFinite(Number(b.decimals)) ? Math.max(0, Number(b.decimals)) : 0,
        prefix: typeof b.prefix === 'string' ? b.prefix : '',
        suffix: typeof b.suffix === 'string' ? b.suffix : '',
        unitLabel: typeof b.unitLabel === 'string' ? b.unitLabel : undefined,
        ringProgress: Number.isFinite(Number(b.ringProgress))
          ? clamp01(Number(b.ringProgress))
          : 0.85,
      });
    }
  }
  return parsed.sort((a, b) => a.startSec - b.startSec);
}

function normalizeEntry(raw: Partial<FbReelQueueEntry>): FbReelQueueEntry | null {
  if (!raw || typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.title !== 'string' || !raw.title.trim()) return null;
  const durationSec = Number(raw.durationSec);
  if (!Number.isFinite(durationSec) || durationSec <= 0) return null;

  const captionLines: FbReelCaptionLine[] = Array.isArray(raw.captionLines)
    ? raw.captionLines
        .map((c) => ({
          t: Math.max(0, Number(c?.t) || 0),
          dur: Math.max(0.2, Number(c?.dur) || 2),
          text: String(c?.text ?? '').trim(),
        }))
        .filter((c) => c.text.length > 0)
        .sort((a, b) => a.t - b.t)
    : [];

  const sfxCues: FbReelSfxCue[] = Array.isArray(raw.sfxCues)
    ? raw.sfxCues
        .map((s) => ({
          t: Math.max(0, Number(s?.t) || 0),
          tag: String(s?.tag ?? '').trim(),
        }))
        .filter((s) => s.tag.length > 0)
        .sort((a, b) => a.t - b.t)
    : [];

  const actors: FbReelActorSpec[] = Array.isArray(raw.actors)
    ? raw.actors
        .filter((a) => a && typeof a.assetKey === 'string')
        .map((a, idx) => ({
          id: typeof a.id === 'string' && a.id.trim() ? a.id.trim() : `actor_${idx}`,
          source: 'vectorSilhouette',
          assetKey: a.assetKey,
          xNorm: Number.isFinite(a.xNorm) ? a.xNorm : 0.5,
          yNorm: Number.isFinite(a.yNorm) ? a.yNorm : 0.25,
          widthPx: Math.max(60, Math.min(360, Number(a.widthPx) || 180)),
          flipX: Boolean(a.flipX),
          tint: typeof a.tint === 'string' ? a.tint : undefined,
          rimColor: typeof a.rimColor === 'string' ? a.rimColor : undefined,
          label: typeof a.label === 'string' ? a.label : undefined,
        }))
    : [];

  const story = normalizeStorySpec((raw as { story?: unknown }).story);
  const beats = story ? [] : normalizeBeats(raw.beats, durationSec, raw.title.trim(), actors[0]?.assetKey);

  return {
    id: raw.id.trim(),
    title: raw.title.trim(),
    topic: typeof raw.topic === 'string' ? raw.topic : undefined,
    contentRating: typeof raw.contentRating === 'string' ? raw.contentRating : 'PG-13',
    durationSec,
    sceneType:
      typeof raw.sceneType === 'string' && isSceneId(raw.sceneType)
        ? raw.sceneType
        : 'TICKER_FLASH_CRASH',
    story,
    beats,
    captionLines,
    sfxCues,
    actors,
  };
}

/** Loads and validates all entries from `src/data/fbReelsQueue.json`. */
export function loadFbReelsQueue(): FbReelQueueEntry[] {
  const data = (queueRaw as unknown) as Partial<FbReelsQueueFile>;
  const list = Array.isArray(data?.reels) ? data.reels : [];
  return list
    .map((entry) => normalizeEntry(entry))
    .filter((entry): entry is FbReelQueueEntry => entry !== null);
}

/** Finds a single Reel entry by ID. */
export function getFbReelById(id: string): FbReelQueueEntry | undefined {
  return loadFbReelsQueue().find((entry) => entry.id === id);
}

/** Returns the active visual beat at elapsed time `tSec`. */
export function getActiveReelBeat(
  entry: FbReelQueueEntry,
  tSec: number,
): { beat: FbReelVisualBeat; index: number; localT: number; progress: number } {
  const list = entry.beats;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (tSec >= b.startSec && tSec < b.startSec + b.durationSec) {
      const localT = Math.max(0, tSec - b.startSec);
      return {
        beat: b,
        index: i,
        localT,
        progress: clamp01(localT / Math.max(0.2, b.durationSec)),
      };
    }
  }
  const lastIdx = Math.max(0, list.length - 1);
  const last = list[lastIdx];
  const localT = Math.max(0, tSec - last.startSec);
  return {
    beat: last,
    index: lastIdx,
    localT,
    progress: clamp01(localT / Math.max(0.2, last.durationSec)),
  };
}

/** Returns the active caption line at `tSec` (if any). */
export function getActiveReelCaption(
  entry: FbReelQueueEntry,
  tSec: number,
): FbReelCaptionLine | null {
  for (let i = 0; i < entry.captionLines.length; i++) {
    const line = entry.captionLines[i];
    if (tSec >= line.t && tSec < line.t + line.dur) {
      return line;
    }
  }
  return null;
}

/** Returns SFX cues whose timestamp falls in `(prevT, currT]` (or `[0, currT]` on loop). */
export function getTriggeredReelSfxCues(
  entry: FbReelQueueEntry,
  prevT: number,
  currT: number,
): FbReelSfxCue[] {
  if (currT < prevT) {
    return entry.sfxCues.filter((cue) => cue.t >= 0 && cue.t <= currT);
  }
  return entry.sfxCues.filter((cue) => cue.t > prevT && cue.t <= currT);
}

/** Converts a Reel queue entry to a storyboard-compatible `ShotCue`. */
export function reelEntryToShotCue(entry: FbReelQueueEntry): ShotCue {
  const sceneId: SceneId = isSceneId(entry.sceneType) ? entry.sceneType : 'TICKER_FLASH_CRASH';
  return {
    sceneId,
    durationSec: entry.durationSec,
    explicitDuration: true,
    renderMode: '2D',
    captionPos: 'bottom',
    voText: entry.captionLines.map((c) => c.text).join(' '),
    hookLabel: entry.title,
    sfx: entry.sfxCues[0]?.tag,
  };
}

// ---------------------------------------------------------------------------
// Vox-Style Infographic Fallback Renderer (for `beats[]`-only entries)
// ---------------------------------------------------------------------------

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function renderInfographicFallback(
  ctx: CanvasRenderingContext2D,
  entry: FbReelQueueEntry,
  clampedT: number,
  opts: FbReelRenderOptions,
): void {
  const { beat, index, localT } = getActiveReelBeat(entry, clampedT);
  const accent = accentHex(beat.accent);

  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, FB_REELS_WIDTH, FB_REELS_HEIGHT);

  const step = 72;
  const shiftX = (clampedT * 12) % step;
  const shiftY = (clampedT * 16) % step;
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = -step + shiftX; x <= FB_REELS_WIDTH + step; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, FB_REELS_HEIGHT);
  }
  for (let y = -step + shiftY; y <= FB_REELS_HEIGHT + step; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(FB_REELS_WIDTH, y);
  }
  ctx.stroke();

  // Header
  ctx.save();
  ctx.font = '700 44px "Barlow Condensed", "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = PALETTE.textPrimary;
  ctx.textBaseline = 'top';
  ctx.fillText(entry.title, STAGE_PAD_X, 124);
  ctx.restore();

  // Card
  const cardX = STAGE_PAD_X;
  const cardY = 260;
  const cardW = STAGE_CARD_W;
  const cardH = 1020;
  ctx.fillStyle = PALETTE.surface;
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.fill();
  ctx.strokeStyle = PALETTE.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.font = '700 44px "Barlow Condensed", sans-serif';
  ctx.fillStyle = PALETTE.textPrimary;
  ctx.fillText(beat.headline, cardX + 44, cardY + 54);
  if (isVectorSilhouetteKey(beat.assetKey)) {
    drawVectorSilhouette(ctx, beat.assetKey, cardX + cardW - 104, cardY + 110, 110, {
      fill: '#0f172a',
      rimColor: accent,
      rimWidth: 2.2,
      anchor: 'center',
    });
  }
  if (beat.type === 'kpi_stat') {
    const val = beat.from + (beat.to - beat.from) * easeOutExpo(localT / (beat.durationSec * 0.6));
    ctx.font = '700 112px "Barlow Condensed", monospace';
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.fillText(
      `${beat.prefix ?? ''}${val.toFixed(beat.decimals ?? 0)}${beat.suffix ?? ''}`,
      cardX + cardW * 0.5,
      cardY + 460,
    );
  } else if (beat.type === 'bar_compare') {
    const maxV = Math.max(1, ...beat.bars.map((b) => Math.max(b.value, b.maxValue ?? 0)));
    beat.bars.slice(0, 4).forEach((b, i) => {
      const y = cardY + 240 + i * 160;
      const g = easeOutCubic((localT - i * 0.18) / 0.8);
      ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = PALETTE.textPrimary;
      ctx.fillText(b.label, cardX + 44, y);
      ctx.fillStyle = '#0b1120';
      drawRoundedRectPath(ctx, cardX + 44, y + 48, cardW - 88, 28, 14);
      ctx.fill();
      ctx.fillStyle = barColorHex(b.color);
      drawRoundedRectPath(ctx, cardX + 44, y + 48, Math.max(24, (cardW - 88) * (b.value / maxV) * g), 28, 14);
      ctx.fill();
    });
  } else if (beat.type === 'timeline_steps') {
    beat.steps.slice(0, 4).forEach((st, i) => {
      const y = cardY + 220 + i * 165;
      const pop = easeOutBack(clamp01((localT - i * 0.45) / 0.35));
      ctx.globalAlpha = 0.35 + 0.65 * pop;
      ctx.fillStyle = PALETTE.surfaceElevated;
      drawRoundedRectPath(ctx, cardX + 44, y, cardW - 88, 130, 16);
      ctx.fill();
      ctx.fillStyle = PALETTE.textPrimary;
      ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${st.stepNum ?? i + 1}. ${st.title}`, cardX + 72, y + 28);
    });
  }
  ctx.restore();

  if (opts.burnInCaptions !== false) {
    const active = getActiveReelCaption(entry, clampedT);
    if (active) {
      ctx.save();
      ctx.font = '700 38px "Plus Jakarta Sans", sans-serif';
      const lines = wrapTextLines(ctx, active.text, STAGE_CARD_W - 60, 3);
      const boxH = lines.length * 50 + 48;
      const boxY = FB_REELS_CAPTION_MAX_BOTTOM_Y - 24 - boxH;
      ctx.fillStyle = 'rgba(15, 20, 30, 0.86)';
      drawRoundedRectPath(ctx, STAGE_PAD_X, boxY, STAGE_CARD_W, boxH, 24);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'top';
      lines.forEach((ln, idx) => ctx.fillText(ln, STAGE_PAD_X + 30, boxY + 24 + idx * 50));
      ctx.restore();
    }
  }
  void index;
}

/**
 * Renders a deterministic `1080×1920` frame for either a 6-Layer Puppet Story Reel
 * or a structured `beats[]` explainer Reel.
 */
export function renderFbReelFrame(
  ctx: CanvasRenderingContext2D,
  entry: FbReelQueueEntry,
  tSec: number,
  _themes?: ProductionThemes,
  opts: FbReelRenderOptions = {},
): void {
  const clampedT = Math.max(0, Math.min(entry.durationSec, tSec));

  if (ctx.canvas.width !== FB_REELS_WIDTH || ctx.canvas.height !== FB_REELS_HEIGHT) {
    ctx.canvas.width = FB_REELS_WIDTH;
    ctx.canvas.height = FB_REELS_HEIGHT;
  }

  if (entry.story) {
    renderStoryStageFrame(ctx, entry.story, entry.captionLines, clampedT, entry.durationSec, opts);
    return;
  }

  renderInfographicFallback(ctx, entry, clampedT, opts);
}

/** Triggers a single SFX cue tag on a live or offline `SoundEngine`. */
export function fireReelSfxTag(
  sound: SoundEngine,
  tag: string,
  atTime?: number,
  durationSec = 1.6,
): void {
  const actx = sound.getContext();
  const start = atTime ?? (actx ? actx.currentTime + 0.01 : 0);
  sound.scheduleSceneSfx('AIR_ORBITAL', tag.toUpperCase(), start, durationSec, false, tag);
}

async function pickVideoEncoderConfig(
  format: FbReelExportFormat,
  fps: number,
  bitrate: number,
): Promise<{ codec: string; muxerCodec: 'avc' | 'V_VP9' | 'V_VP8' } | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;

  const candidates: Array<{ codec: string; muxerCodec: 'avc' | 'V_VP9' | 'V_VP8' }> =
    format === 'mp4'
      ? [
          { codec: 'avc1.640033', muxerCodec: 'avc' },
          { codec: 'avc1.4D0033', muxerCodec: 'avc' },
          { codec: 'avc1.64002A', muxerCodec: 'avc' },
          { codec: 'avc1.4D002A', muxerCodec: 'avc' },
          { codec: 'avc1.42E02A', muxerCodec: 'avc' },
          { codec: 'avc1.42E01F', muxerCodec: 'avc' },
        ]
      : [
          { codec: 'vp09.00.40.08', muxerCodec: 'V_VP9' },
          { codec: 'vp8', muxerCodec: 'V_VP8' },
        ];

  for (const cand of candidates) {
    try {
      const res = await VideoEncoder.isConfigSupported({
        codec: cand.codec,
        width: FB_REELS_WIDTH,
        height: FB_REELS_HEIGHT,
        bitrate,
        framerate: fps,
      });
      if (res.supported) return cand;
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function renderReelAudioBuffer(
  entry: FbReelQueueEntry,
  sampleRate: number,
): Promise<AudioBuffer | null> {
  if (typeof OfflineAudioContext === 'undefined') return null;
  const totalSamples = Math.max(1, Math.ceil(entry.durationSec * sampleRate));
  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);
  const sound = new SoundEngine({ context: offline, offline: true, startMuted: false });
  sound.setMuted(false);
  sound.setNoVoSfxBoost(true);

  for (const cue of entry.sfxCues) {
    if (cue.t < entry.durationSec) {
      sound.scheduleSceneSfx('AIR_ORBITAL', cue.tag.toUpperCase(), cue.t, 1.8, false, cue.tag);
    }
  }
  return offline.startRendering();
}

/**
 * Exact frame-stepped `MediaRecorder` WebM exporter at `fps` (30fps default).
 * Uses deterministic clock `t = frameIdx / fps` from `0` to `durationSec`, triggering
 * `requestFrame()` on every single frame so WebM export never freezes on 1 frame.
 */
async function exportWebmWithMediaRecorder(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  entry: FbReelQueueEntry,
  themes: ProductionThemes | undefined,
  fps: number,
  burnInCaptions: boolean,
  previewCanvas?: HTMLCanvasElement | null,
  signal?: AbortSignal,
  onProgress?: (p: FbReelExportProgress) => void,
): Promise<Blob> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('WebM recording is not supported in this browser.');
  }
  const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm';

  // Prefer manual frame capture (`captureStream(0)`) when requestFrame exists, else `fps`
  const probeStream = canvas.captureStream(0);
  const probeTrack = probeStream.getVideoTracks()[0] as
    | (MediaStreamTrack & { requestFrame?: () => void })
    | undefined;
  const hasManualFrame = typeof probeTrack?.requestFrame === 'function';
  const stream = hasManualFrame ? probeStream : canvas.captureStream(fps);
  if (!hasManualFrame) {
    probeStream.getTracks().forEach((tr) => tr.stop());
  }
  const videoTrack = stream.getVideoTracks()[0] as
    | (MediaStreamTrack & { requestFrame?: () => void })
    | undefined;

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 6_500_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const totalFrames = Math.max(1, Math.round(entry.durationSec * fps));
  const frameIntervalMs = 1000 / fps;
  const previewCtx = previewCanvas?.getContext('2d') ?? null;

  return new Promise<Blob>((resolve, reject) => {
    let timerId = 0;
    let rafId = 0;
    let frameIdx = 0;

    const cleanup = () => {
      window.clearTimeout(timerId);
      cancelAnimationFrame(rafId);
      stream.getTracks().forEach((tr) => tr.stop());
    };

    recorder.onerror = () => {
      cleanup();
      reject(new Error('MediaRecorder failed during WebM export.'));
    };
    recorder.onstop = () => {
      cleanup();
      resolve(new Blob(chunks, { type: mimeType }));
    };

    renderFbReelFrame(ctx, entry, 0, themes, { burnInCaptions });
    if (previewCtx && previewCanvas) {
      previewCtx.drawImage(canvas, 0, 0, previewCanvas.width, previewCanvas.height);
    }
    recorder.start(250);
    videoTrack?.requestFrame?.();

    const stepFrame = () => {
      if (signal?.aborted) {
        if (recorder.state !== 'inactive') recorder.stop();
        reject(new Error('Export cancelled.'));
        return;
      }

      if (frameIdx >= totalFrames) {
        onProgress?.({
          phase: 'finalizing',
          progress: 0.98,
          currentSec: entry.durationSec,
          durationSec: entry.durationSec,
          frame: totalFrames,
          totalFrames,
          message: `Finalizing WebM (${totalFrames} frames)...`,
        });
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }

      const tSec = Math.min(entry.durationSec, frameIdx / fps);
      renderFbReelFrame(ctx, entry, tSec, themes, { burnInCaptions });
      if (previewCtx && previewCanvas) {
        previewCtx.drawImage(canvas, 0, 0, previewCanvas.width, previewCanvas.height);
      }
      videoTrack?.requestFrame?.();
      frameIdx += 1;

      onProgress?.({
        phase: 'encoding',
        progress: 0.04 + (frameIdx / totalFrames) * 0.92,
        currentSec: tSec,
        durationSec: entry.durationSec,
        frame: frameIdx,
        totalFrames,
        message: `Rendering ${tSec.toFixed(1)}s / ${entry.durationSec.toFixed(1)}s...`,
      });

      timerId = window.setTimeout(() => {
        rafId = requestAnimationFrame(stepFrame);
      }, Math.max(4, Math.round(frameIntervalMs * 0.65)));
    };

    rafId = requestAnimationFrame(stepFrame);
  });
}

/**
 * Deterministic `requestAnimationFrame` encoding loop for WebCodecs (`VideoEncoder`)
 * advancing `t` cleanly from `0` to `durationSec`.
 */
async function runRafEncodeLoop(
  totalFrames: number,
  fps: number,
  entry: FbReelQueueEntry,
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  themes: ProductionThemes | undefined,
  burnInCaptions: boolean,
  videoEncoder: VideoEncoder,
  previewCanvas?: HTMLCanvasElement | null,
  signal?: AbortSignal,
  getEncoderError?: () => Error | null,
  onProgress?: (p: FbReelExportProgress) => void,
): Promise<void> {
  const frameDurUs = Math.round(1_000_000 / fps);
  const previewCtx = previewCanvas?.getContext('2d') ?? null;
  let frameIdx = 0;

  return new Promise<void>((resolve, reject) => {
    const step = () => {
      if (signal?.aborted) {
        reject(new Error('Export cancelled.'));
        return;
      }
      const encErr = getEncoderError?.();
      if (encErr) {
        reject(encErr);
        return;
      }
      if (frameIdx >= totalFrames) {
        resolve();
        return;
      }

      const tSec = Math.min(entry.durationSec, frameIdx / fps);
      renderFbReelFrame(ctx, entry, tSec, themes, { burnInCaptions });
      if (previewCtx && previewCanvas) {
        previewCtx.drawImage(canvas, 0, 0, previewCanvas.width, previewCanvas.height);
      }

      const vf = new VideoFrame(canvas, {
        timestamp: frameIdx * frameDurUs,
        duration: frameDurUs,
      });
      videoEncoder.encode(vf, { keyFrame: frameIdx % Math.max(1, fps) === 0 });
      vf.close();

      frameIdx += 1;
      onProgress?.({
        phase: 'encoding',
        progress: 0.06 + (frameIdx / totalFrames) * 0.84,
        currentSec: tSec,
        durationSec: entry.durationSec,
        frame: frameIdx,
        totalFrames,
        message: `Rendering ${tSec.toFixed(1)}s / ${entry.durationSec.toFixed(1)}s...`,
      });

      requestAnimationFrame(step);
    };

    requestAnimationFrame(step);
  });
}

/**
 * Exports a single `FbReelQueueEntry` at `1080×1920` (`30fps`–`60fps`) as MP4 or WebM.
 */
export async function exportFbReel(
  entry: FbReelQueueEntry,
  themes: ProductionThemes | undefined,
  opts: FbReelExportOptions,
): Promise<FbReelExportResult> {
  const {
    format,
    fps = 30,
    burnInCaptions = true,
    includeAudio = true,
    sampleRate = 48000,
    previewCanvas,
    signal,
    onProgress,
  } = opts;

  const canvas = document.createElement('canvas');
  canvas.width = FB_REELS_WIDTH;
  canvas.height = FB_REELS_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D canvas context for export.');

  const totalFrames = Math.max(1, Math.round(entry.durationSec * fps));
  const filename = `${sanitizeFilename(entry.id)}.${format}`;
  const videoBitrate = fps >= 50 ? 11_000_000 : 8_000_000;

  const encCfg = await pickVideoEncoderConfig(format, fps, videoBitrate);
  if (!encCfg) {
    if (format === 'webm') {
      const blob = await exportWebmWithMediaRecorder(
        canvas,
        ctx,
        entry,
        themes,
        fps,
        burnInCaptions,
        previewCanvas,
        signal,
        onProgress,
      );
      onProgress?.({
        phase: 'finalizing',
        progress: 1,
        currentSec: entry.durationSec,
        durationSec: entry.durationSec,
        frame: totalFrames,
        totalFrames,
        message: `Done (${entry.durationSec.toFixed(1)}s)`,
      });
      return { blob, filename, format, durationSec: entry.durationSec };
    }
    throw new Error(
      'WebCodecs H.264 encoder is unavailable in this browser. Switch export format to WebM.',
    );
  }

  let audioBuffer: AudioBuffer | null = null;
  let encodeAudio = false;
  if (
    format === 'mp4' &&
    includeAudio &&
    typeof AudioEncoder !== 'undefined' &&
    typeof AudioData !== 'undefined'
  ) {
    onProgress?.({
      phase: 'audio',
      progress: 0.03,
      currentSec: 0,
      durationSec: entry.durationSec,
      frame: 0,
      totalFrames,
      message: 'Rendering SFX audio track...',
    });
    try {
      const support = await AudioEncoder.isConfigSupported({
        codec: 'mp4a.40.2',
        sampleRate,
        numberOfChannels: 2,
        bitrate: 128_000,
      });
      if (support.supported) {
        audioBuffer = await renderReelAudioBuffer(entry, sampleRate);
        encodeAudio = Boolean(audioBuffer);
      }
    } catch {
      encodeAudio = false;
    }
  }

  let videoEncoderError: Error | null = null;

  if (format === 'mp4') {
    const target = new Mp4ArrayBufferTarget();
    const muxer = new Mp4Muxer({
      target,
      video: {
        codec: 'avc',
        width: FB_REELS_WIDTH,
        height: FB_REELS_HEIGHT,
      },
      ...(encodeAudio
        ? {
            audio: {
              codec: 'aac',
              numberOfChannels: 2,
              sampleRate,
            },
          }
        : {}),
      fastStart: 'in-memory',
    });

    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        videoEncoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    videoEncoder.configure({
      codec: encCfg.codec,
      width: FB_REELS_WIDTH,
      height: FB_REELS_HEIGHT,
      bitrate: videoBitrate,
      framerate: fps,
    });

    try {
      await runRafEncodeLoop(
        totalFrames,
        fps,
        entry,
        ctx,
        canvas,
        themes,
        burnInCaptions,
        videoEncoder,
        previewCanvas,
        signal,
        () => videoEncoderError,
        onProgress,
      );
      await videoEncoder.flush();
    } finally {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    }

    if (encodeAudio && audioBuffer) {
      const audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: () => {
          // keep video track even if audio chunk fails
        },
      });
      audioEncoder.configure({
        codec: 'mp4a.40.2',
        sampleRate,
        numberOfChannels: 2,
        bitrate: 128_000,
      });
      const ch0 = audioBuffer.getChannelData(0);
      const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;
      const chunkFrames = 1024;
      for (let offset = 0; offset < audioBuffer.length; offset += chunkFrames) {
        const len = Math.min(chunkFrames, audioBuffer.length - offset);
        const planar = new Float32Array(len * 2);
        planar.set(ch0.subarray(offset, offset + len), 0);
        planar.set(ch1.subarray(offset, offset + len), len);
        const ad = new AudioData({
          format: 'f32-planar',
          sampleRate,
          numberOfFrames: len,
          numberOfChannels: 2,
          timestamp: Math.round((offset / sampleRate) * 1_000_000),
          data: planar,
        });
        audioEncoder.encode(ad);
        ad.close();
      }
      await audioEncoder.flush();
      audioEncoder.close();
    }

    onProgress?.({
      phase: 'finalizing',
      progress: 0.96,
      currentSec: entry.durationSec,
      durationSec: entry.durationSec,
      frame: totalFrames,
      totalFrames,
      message: 'Finalizing MP4...',
    });
    muxer.finalize();
    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    onProgress?.({
      phase: 'finalizing',
      progress: 1,
      currentSec: entry.durationSec,
      durationSec: entry.durationSec,
      frame: totalFrames,
      totalFrames,
      message: `Done (${entry.durationSec.toFixed(1)}s)`,
    });
    return { blob, filename, format: 'mp4', durationSec: entry.durationSec };
  }

  // WebM via WebCodecs + webm-muxer
  const target = new WebmArrayBufferTarget();
  const muxer = new WebmMuxer({
    target,
    video: {
      codec: encCfg.muxerCodec === 'V_VP9' ? 'V_VP9' : 'V_VP8',
      width: FB_REELS_WIDTH,
      height: FB_REELS_HEIGHT,
      frameRate: fps,
    },
  });
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      videoEncoderError = err instanceof Error ? err : new Error(String(err));
    },
  });
  videoEncoder.configure({
    codec: encCfg.codec,
    width: FB_REELS_WIDTH,
    height: FB_REELS_HEIGHT,
    bitrate: videoBitrate,
    framerate: fps,
  });

  try {
    await runRafEncodeLoop(
      totalFrames,
      fps,
      entry,
      ctx,
      canvas,
      themes,
      burnInCaptions,
      videoEncoder,
      previewCanvas,
      signal,
      () => videoEncoderError,
      onProgress,
    );
    await videoEncoder.flush();
  } finally {
    if (videoEncoder.state !== 'closed') videoEncoder.close();
  }

  onProgress?.({
    phase: 'finalizing',
    progress: 0.96,
    currentSec: entry.durationSec,
    durationSec: entry.durationSec,
    frame: totalFrames,
    totalFrames,
    message: 'Finalizing WebM...',
  });
  muxer.finalize();
  const blob = new Blob([target.buffer], { type: 'video/webm' });
  onProgress?.({
    phase: 'finalizing',
    progress: 1,
    currentSec: entry.durationSec,
    durationSec: entry.durationSec,
    frame: totalFrames,
    totalFrames,
    message: `Done (${entry.durationSec.toFixed(1)}s)`,
  });
  return { blob, filename, format: 'webm', durationSec: entry.durationSec };
}

/** Downloads an exported Reel Blob via a temporary object URL. */
export function downloadFbReelResult(result: FbReelExportResult): string {
  const url = URL.createObjectURL(result.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = result.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return url;
}
