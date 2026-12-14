import { ArrayBufferTarget as Mp4ArrayBufferTarget, Muxer as Mp4Muxer } from 'mp4-muxer';
import { SoundEngine } from '../audio/SoundEngine';
import type { Faction, FactionTheme } from '../sim/types';
import { SCENE_H, SCENE_W, drawArchetype, type SceneRenderOptions } from '../sim/sceneArchetypes';
import { SCENE_CATALOG, getSceneById, type SceneId } from '../sim/sceneCatalog';

export type ProductionThemes = Record<Faction, FactionTheme>;
export type { SceneRenderOptions };

export interface ProductionRenderOptions extends SceneRenderOptions {
  titleOverride?: string;
  subtitleOverride?: string;
  durationOverride?: number;
}

export interface ShotCue {
  sceneId: SceneId;
  /** Beat index (1-based) in a multi-beat sequence. */
  beatNumber?: number;
  /** Optional override; defaults to the catalog duration or Orus VO duration. */
  durationSec?: number;
  /** Optional custom hook label shown during Beat 1. */
  hookLabel?: string;
  /** Documentary voiceover line synchronized with this beat. */
  voText?: string;
  /** Decoded Orus TTS AudioBuffer backing this beat's VO. */
  voBuffer?: AudioBuffer;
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
const CROSSFADE_SEC = 0.35;

let pooledTransitionCanvas: HTMLCanvasElement | null = null;
let pooledTransitionCtx: CanvasRenderingContext2D | null = null;

function getPooledCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!pooledTransitionCanvas) {
    pooledTransitionCanvas = document.createElement('canvas');
    pooledTransitionCanvas.width = PRODUCTION_W;
    pooledTransitionCanvas.height = PRODUCTION_H;
    pooledTransitionCtx = pooledTransitionCanvas.getContext('2d');
  }
  if (!pooledTransitionCtx) return null;
  pooledTransitionCtx.clearRect(0, 0, PRODUCTION_W, PRODUCTION_H);
  return { canvas: pooledTransitionCanvas, ctx: pooledTransitionCtx };
}

let pooledExportCanvas: HTMLCanvasElement | null = null;
let pooledExportCtx: CanvasRenderingContext2D | null = null;

function getExportCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!pooledExportCanvas) {
    pooledExportCanvas = document.createElement('canvas');
    pooledExportCanvas.width = PRODUCTION_W;
    pooledExportCanvas.height = PRODUCTION_H;
    pooledExportCtx = pooledExportCanvas.getContext('2d');
  }
  if (!pooledExportCtx) return null;
  pooledExportCtx.clearRect(0, 0, PRODUCTION_W, PRODUCTION_H);
  return { canvas: pooledExportCanvas, ctx: pooledExportCtx };
}

let pooledThumbCanvas: HTMLCanvasElement | null = null;
let pooledThumbCtx: CanvasRenderingContext2D | null = null;

function getThumbCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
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

/** Render one scene at local time `t` (seconds) onto a 1080×1920 context. */
export function renderProductionScene(
  ctx: CanvasRenderingContext2D,
  sceneId: SceneId,
  t: number,
  themes: ProductionThemes,
  opts: ProductionRenderOptions = {},
): void {
  const def = getSceneById(sceneId);
  const effectiveDuration = Math.max(0.5, opts.durationOverride ?? def.durationSec);
  ctx.save();
  ctx.clearRect(0, 0, PRODUCTION_W, PRODUCTION_H);
  drawArchetype(
    def.archetype,
    ctx,
    Math.max(0, t),
    effectiveDuration,
    themes,
    {
      variant: def.id,
      light: def.light,
      title: opts.titleOverride ?? def.label.toUpperCase(),
      subtitle: opts.subtitleOverride ?? def.subtitle,
    },
    opts,
  );
  ctx.restore();
}

export function shotListDuration(shots: ShotCue[]): number {
  return shots.reduce((a, s) => a + (s.durationSec ?? getSceneById(s.sceneId).durationSec), 0);
}

function buildShotRenderOpts(
  shot: ShotCue,
  localT: number,
  dur: number,
  isBeatOne: boolean,
): ProductionRenderOptions {
  const def = getSceneById(shot.sceneId);
  return {
    isBeatOne,
    hookLabel: isBeatOne ? shot.hookLabel : undefined,
    durationOverride: dur,
    titleOverride: shot.voText
      ? activeVoCaptionChunk(shot.voText, localT, shot.voBuffer?.duration ?? dur)
      : undefined,
    subtitleOverride: shot.beatNumber
      ? `BEAT ${String(shot.beatNumber).padStart(2, '0')} · ${def.label.toUpperCase()}`
      : undefined,
  };
}

/**
 * Render a sequenced shot list at global time `t`, crossfading between shots
 * using a pooled offscreen canvas (zero per-frame allocations).
 * Returns the active shot index (or -1 when past the end).
 */
export function renderShotList(
  ctx: CanvasRenderingContext2D,
  shots: ShotCue[],
  t: number,
  themes: ProductionThemes,
): number {
  let start = 0;
  for (let i = 0; i < shots.length; i++) {
    const dur = shots[i].durationSec ?? getSceneById(shots[i].sceneId).durationSec;
    if (t < start + dur) {
      const local = Math.max(0, t - start);
      const isBeatOne = i === 0;
      renderProductionScene(
        ctx,
        shots[i].sceneId,
        local,
        themes,
        buildShotRenderOpts(shots[i], local, dur, isBeatOne),
      );
      const remain = dur - local;
      if (remain < CROSSFADE_SEC && i + 1 < shots.length) {
        const pooled = getPooledCanvas();
        if (pooled) {
          const nextShot = shots[i + 1];
          const nextDur = nextShot.durationSec ?? getSceneById(nextShot.sceneId).durationSec;
          ctx.save();
          ctx.globalAlpha = 1 - remain / CROSSFADE_SEC;
          renderProductionScene(
            pooled.ctx,
            nextShot.sceneId,
            0,
            themes,
            buildShotRenderOpts(nextShot, 0, nextDur, false),
          );
          ctx.drawImage(pooled.canvas, 0, 0);
          ctx.restore();
        }
      }
      return i;
    }
    start += dur;
  }
  return -1;
}

/** Small JPEG data URL for scene pickers (uses pooled offscreen canvases). */
export function renderSceneThumbnail(sceneId: SceneId, themes: ProductionThemes, w = 108, h = 192): string {
  const full = getPooledCanvas();
  const thumb = getThumbCanvas(w, h);
  if (!full || !thumb) return '';
  const def = getSceneById(sceneId);
  renderProductionScene(full.ctx, sceneId, def.durationSec * 0.6, themes);
  thumb.ctx.drawImage(full.canvas, 0, 0, w, h);
  return thumb.canvas.toDataURL('image/jpeg', 0.8);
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
): Promise<SupportedVideoCfg> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    throw new Error('WebCodecs VideoEncoder is not supported in this browser.');
  }
  // Prefer H.264 Level 5.0 High (avc1.640032) first for 1080x1920 @ 60fps
  const codecs = [
    'avc1.640032',
    'avc1.640033',
    'avc1.4D0032',
    'avc1.64002A',
    'avc1.42E032',
    'avc1.42E01F',
  ];
  const hwModes: HardwareAcceleration[] = ['prefer-hardware', 'no-preference', 'prefer-software'];
  const bitrate = 12_000_000;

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
  throw new Error('No H.264 (AVC) VideoEncoder profile supported at 1080x1920@60fps.');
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
 * 3) Renders 1080x1920 frames onto a pooled canvas at 60fps and encodes H.264 High (avc1.640032).
 * 4) Muxes synced video + audio via mp4-muxer using MessageChannel yields (background-tab safe).
 */
export async function exportProductionMp4(opts: Mp4ExportOptions): Promise<Mp4ExportResult> {
  const {
    shots,
    themes,
    fps = 60,
    sampleRate = 48_000,
    seed = 0x517cc1b7,
    signal,
    onProgress,
  } = opts;

  if (!shots.length) {
    throw new Error('Cannot export empty shot list.');
  }
  if (signal?.aborted) {
    throw new Error('Export cancelled.');
  }

  const exportCanvas = getExportCanvas();
  if (!exportCanvas) {
    throw new Error('2D export canvas is unavailable.');
  }

  const totalDurationSec = Math.max(0.5, shotListDuration(shots));
  const totalFrames = Math.max(1, Math.round(totalDurationSec * fps));
  const exactDurationSec = totalFrames / fps;
  const totalAudioSamples = Math.ceil(exactDurationSec * sampleRate);

  onProgress?.({
    phase: 'audio',
    progress: 0.02,
    frame: 0,
    totalFrames,
    message: 'Probing H.264 + AAC WebCodecs encoders…',
  });

  const videoCfg = await selectMp4VideoConfig(PRODUCTION_W, PRODUCTION_H, fps);
  const audioCfg = await selectMp4AudioConfig(sampleRate, 2);

  if (signal?.aborted) throw new Error('Export cancelled.');

  onProgress?.({
    phase: 'audio',
    progress: 0.06,
    frame: 0,
    totalFrames,
    message: 'Mixing 48 kHz stereo SFX + Orus VO offline…',
  });

  // 1) Offline 48 kHz stereo mix
  const offlineCtx = new OfflineAudioContext(2, totalAudioSamples, sampleRate);
  const sound = new SoundEngine({
    context: offlineCtx,
    seed,
    startMuted: false,
    offline: true,
  });

  sound.scheduleTensionBed(0, exactDurationSec, 0.14);
  let beatStart = 0;
  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    const def = getSceneById(shot.sceneId);
    const beatDur = shot.durationSec ?? def.durationSec;
    sound.scheduleSceneSfx(def.archetype, def.id, beatStart, beatDur, i === 0);
    if (shot.voBuffer) {
      sound.scheduleVoiceover(shot.voBuffer, beatStart + 0.08, {
        gain: 1.0,
        duck: true,
        duckDb: -8,
      });
    }
    beatStart += beatDur;
  }

  const renderedAudio = await offlineCtx.startRendering();
  if (signal?.aborted) throw new Error('Export cancelled.');

  onProgress?.({
    phase: 'audio',
    progress: 0.14,
    frame: 0,
    totalFrames,
    message: audioCfg
      ? `Encoding ${audioCfg.muxerCodec.toUpperCase()} audio track…`
      : 'AudioEncoder unsupported — encoding silent video…',
  });

  // 2) Muxer + VideoEncoder + AudioEncoder setup
  const target = new Mp4ArrayBufferTarget();
  const muxer = new Mp4Muxer({
    target,
    video: {
      codec: 'avc',
      width: PRODUCTION_W,
      height: PRODUCTION_H,
      frameRate: fps,
    },
    audio: audioCfg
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
      width: PRODUCTION_W,
      height: PRODUCTION_H,
      bitrate: videoCfg.bitrate,
      framerate: fps,
      hardwareAcceleration: videoCfg.hardwareAcceleration,
      avc: { format: 'avc' },
    });

    if (audioCfg) {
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
      const planarPool = new Float32Array(new ArrayBuffer(chunkFrames * 2 * Float32Array.BYTES_PER_ELEMENT));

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
        audioEncoder.encode(audioData);
        audioData.close();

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
      renderShotList(exportCanvas.ctx, shots, t, themes);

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
