import JSZip from 'jszip';
import { ArrayBufferTarget as Mp4ArrayBufferTarget, Muxer as Mp4Muxer } from 'mp4-muxer';
import { ArrayBufferTarget as WebmArrayBufferTarget, Muxer as WebmMuxer } from 'webm-muxer';
import type {
  CameraMode,
  CapturedClip,
  ClipTelemetry,
  OpticsMode,
  ScenarioId,
  SfxCue,
  SfxCueType,
  TelemetryFrame,
} from '../sim/types';

export type StepTelemetrySnapshot = Omit<TelemetryFrame, 'frame' | 'timeSec'> & {
  sfxCues?: SfxCueType[];
};

export interface DeterministicRecordOptions {
  canvas: HTMLCanvasElement;
  scenarioId: ScenarioId;
  scenarioName: string;
  cameraMode: CameraMode;
  opticsMode?: OpticsMode;
  shotTag?: string;
  autoCaptured: boolean;
  stepAndRenderFrame: (fixedDt: number) => StepTelemetrySnapshot;
  totalFrames?: number;
  fps?: number;
  shouldStop?: () => boolean;
  onProgress?: (progress: number, frameIdx: number, totalFrames: number) => void;
}

function captureThumbnail(canvas: HTMLCanvasElement): string {
  try {
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 270;
    thumbCanvas.height = 480;
    const ctx = thumbCanvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(canvas, 0, 0, 270, 480);
      return thumbCanvas.toDataURL('image/jpeg', 0.84);
    }
  } catch {
    // ignore thumbnail failure
  }
  return '';
}

interface SelectedEncoderConfig {
  container: 'mp4' | 'webm';
  codecString: string;
  muxerCodec: 'avc' | 'V_VP9' | 'V_VP8';
}

async function selectSupportedEncoderConfig(
  width: number,
  height: number,
  fps: number
): Promise<SelectedEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }

  const avcCandidates = [
    'avc1.42E01F',
    'avc1.42E02A',
    'avc1.4D002A',
    'avc1.64002A',
    'avc1.42002A',
    'avc1.640032',
  ];

  for (const codecString of avcCandidates) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec: codecString,
        width,
        height,
        bitrate: 10_000_000,
        framerate: fps,
        hardwareAcceleration: 'prefer-hardware',
      });
      if (support.supported) {
        return { container: 'mp4', codecString, muxerCodec: 'avc' };
      }
    } catch {
      // try next candidate
    }
    try {
      const supportSw = await VideoEncoder.isConfigSupported({
        codec: codecString,
        width,
        height,
        bitrate: 10_000_000,
        framerate: fps,
      });
      if (supportSw.supported) {
        return { container: 'mp4', codecString, muxerCodec: 'avc' };
      }
    } catch {
      // try next candidate
    }
  }

  const webmCandidates: Array<{ codecString: string; muxerCodec: 'V_VP9' | 'V_VP8' }> = [
    { codecString: 'vp09.00.10.08', muxerCodec: 'V_VP9' },
    { codecString: 'vp09.00.41.08', muxerCodec: 'V_VP9' },
    { codecString: 'vp8', muxerCodec: 'V_VP8' },
  ];

  for (const c of webmCandidates) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec: c.codecString,
        width,
        height,
        bitrate: 9_000_000,
        framerate: fps,
      });
      if (support.supported) {
        return { container: 'webm', codecString: c.codecString, muxerCodec: c.muxerCodec };
      }
    } catch {
      // continue
    }
  }

  return null;
}

export function recordDeterministicClip(options: DeterministicRecordOptions): {
  promise: Promise<CapturedClip>;
  cancel: () => void;
} {
  const {
    canvas,
    scenarioId,
    scenarioName,
    cameraMode,
    opticsMode = 'TAC_COLOR',
    shotTag,
    autoCaptured,
    stepAndRenderFrame,
    totalFrames = 300,
    fps = 60,
    shouldStop,
    onProgress,
  } = options;

  let cancelled = false;
  const cancel = () => {
    cancelled = true;
  };

  const promise = (async (): Promise<CapturedClip> => {
    const width = canvas.width;
    const height = canvas.height;
    const config = await selectSupportedEncoderConfig(width, height, fps);

    const buildTelemetry = (frames: TelemetryFrame[], cues: SfxCue[]): ClipTelemetry => ({
      version: '1.0',
      biomeId: scenarioId,
      biomeName: scenarioName,
      cameraMode,
      opticsMode,
      fps,
      totalFrames: frames.length,
      durationSec: Number((frames.length / fps).toFixed(2)),
      recordedAt: new Date().toISOString(),
      sfx_cues: cues,
      telemetry_025s: frames.filter((_, idx) => idx % 15 === 0),
      frames,
    });

    if (!config) {
      return fallbackMediaRecorderClip(
        canvas,
        scenarioId,
        scenarioName,
        cameraMode,
        opticsMode,
        shotTag,
        autoCaptured,
        totalFrames,
        fps,
        stepAndRenderFrame,
        buildTelemetry,
        onProgress,
        () => cancelled,
        shouldStop
      );
    }

    const fixedDt = 1 / fps;
    const usPerFrame = 1_000_000 / fps;
    let thumbnailUrl = captureThumbnail(canvas);
    const telemetryFrames: TelemetryFrame[] = [];
    const sfxCues: SfxCue[] = [];

    if (config.container === 'mp4') {
      const target = new Mp4ArrayBufferTarget();
      const muxer = new Mp4Muxer({
        target,
        video: {
          codec: 'avc',
          width,
          height,
          frameRate: fps,
        },
        fastStart: 'in-memory',
      });

      let encoderError: Error | null = null;
      const encoder = new VideoEncoder({
        output: (chunk, meta) => {
          muxer.addVideoChunk(chunk, meta);
        },
        error: (err) => {
          encoderError = err instanceof Error ? err : new Error('VideoEncoder error');
        },
      });

      encoder.configure({
        codec: config.codecString,
        width,
        height,
        bitrate: 10_000_000,
        framerate: fps,
        avc: { format: 'avc' },
      });

      try {
        for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
          if (cancelled) throw new Error('Recording cancelled');
          if (encoderError) throw encoderError;

          const { sfxCues: frameCues, ...telemetryFields } = stepAndRenderFrame(fixedDt);
          const timeSec = Number((frameIdx * fixedDt).toFixed(4));
          telemetryFrames.push({
            frame: frameIdx,
            timeSec,
            ...telemetryFields,
          });
          if (frameCues && frameCues.length > 0) {
            const cueT = Number((frameIdx * fixedDt).toFixed(3));
            for (const type of frameCues) {
              sfxCues.push({ t: cueT, type });
            }
          }

          if (frameIdx === Math.floor(totalFrames * 0.45)) {
            thumbnailUrl = captureThumbnail(canvas) || thumbnailUrl;
          }

          while (encoder.encodeQueueSize >= 5 && !cancelled && !encoderError) {
            await new Promise((r) => window.setTimeout(r, 2));
          }
          if (cancelled) throw new Error('Recording cancelled');
          if (encoderError) throw encoderError;

          const timestamp = Math.round(frameIdx * usPerFrame);
          const nextTimestamp = Math.round((frameIdx + 1) * usPerFrame);
          const frame = new VideoFrame(canvas, {
            timestamp,
            duration: nextTimestamp - timestamp,
          });

          encoder.encode(frame, { keyFrame: frameIdx % 60 === 0 });
          frame.close();

          onProgress?.((frameIdx + 1) / totalFrames, frameIdx + 1, totalFrames);
          if (frameIdx >= 5 && shouldStop?.()) {
            break;
          }
          if (frameIdx % 4 === 0) {
            await new Promise((r) => window.setTimeout(r, 0));
          }
        }

        await encoder.flush();
        if (encoderError) throw encoderError;
        encoder.close();
        muxer.finalize();

        const blob = new Blob([target.buffer], { type: 'video/mp4' });
        const url = URL.createObjectURL(blob);
        const recordedFrames = Math.max(1, telemetryFrames.length);
        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          scenarioId,
          scenarioName,
          cameraMode,
          opticsMode,
          shotTag,
          createdAt: Date.now(),
          durationSec: Number((recordedFrames / fps).toFixed(2)),
          sizeBytes: blob.size,
          blob,
          url,
          thumbnailUrl,
          autoCaptured,
          extension: 'mp4',
          fps,
          telemetry: buildTelemetry(telemetryFrames, sfxCues),
        };
      } catch (err) {
        try {
          if (encoder.state !== 'closed') encoder.close();
        } catch {
          // ignore
        }
        throw err;
      }
    } else {
      const target = new WebmArrayBufferTarget();
      const muxer = new WebmMuxer({
        target,
        video: {
          codec: config.muxerCodec === 'V_VP8' ? 'V_VP8' : 'V_VP9',
          width,
          height,
          frameRate: fps,
        },
      });

      let encoderError: Error | null = null;
      const encoder = new VideoEncoder({
        output: (chunk, meta) => {
          muxer.addVideoChunk(chunk, meta);
        },
        error: (err) => {
          encoderError = err instanceof Error ? err : new Error('VideoEncoder error');
        },
      });

      encoder.configure({
        codec: config.codecString,
        width,
        height,
        bitrate: 9_000_000,
        framerate: fps,
      });

      try {
        for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
          if (cancelled) throw new Error('Recording cancelled');
          if (encoderError) throw encoderError;

          const { sfxCues: frameCues, ...telemetryFields } = stepAndRenderFrame(fixedDt);
          const timeSec = Number((frameIdx * fixedDt).toFixed(4));
          telemetryFrames.push({
            frame: frameIdx,
            timeSec,
            ...telemetryFields,
          });
          if (frameCues && frameCues.length > 0) {
            const cueT = Number((frameIdx * fixedDt).toFixed(3));
            for (const type of frameCues) {
              sfxCues.push({ t: cueT, type });
            }
          }

          if (frameIdx === Math.floor(totalFrames * 0.45)) {
            thumbnailUrl = captureThumbnail(canvas) || thumbnailUrl;
          }

          while (encoder.encodeQueueSize >= 5 && !cancelled && !encoderError) {
            await new Promise((r) => window.setTimeout(r, 2));
          }
          if (cancelled) throw new Error('Recording cancelled');
          if (encoderError) throw encoderError;

          const timestamp = Math.round(frameIdx * usPerFrame);
          const nextTimestamp = Math.round((frameIdx + 1) * usPerFrame);
          const frame = new VideoFrame(canvas, {
            timestamp,
            duration: nextTimestamp - timestamp,
          });

          encoder.encode(frame, { keyFrame: frameIdx % 60 === 0 });
          frame.close();

          onProgress?.((frameIdx + 1) / totalFrames, frameIdx + 1, totalFrames);
          if (frameIdx >= 5 && shouldStop?.()) {
            break;
          }
          if (frameIdx % 4 === 0) {
            await new Promise((r) => window.setTimeout(r, 0));
          }
        }

        await encoder.flush();
        if (encoderError) throw encoderError;
        encoder.close();
        muxer.finalize();

        const blob = new Blob([target.buffer], { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const recordedFrames = Math.max(1, telemetryFrames.length);
        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          scenarioId,
          scenarioName,
          cameraMode,
          opticsMode,
          shotTag,
          createdAt: Date.now(),
          durationSec: Number((recordedFrames / fps).toFixed(2)),
          sizeBytes: blob.size,
          blob,
          url,
          thumbnailUrl,
          autoCaptured,
          extension: 'webm',
          fps,
          telemetry: buildTelemetry(telemetryFrames, sfxCues),
        };
      } catch (err) {
        try {
          if (encoder.state !== 'closed') encoder.close();
        } catch {
          // ignore
        }
        throw err;
      }
    }
  })();

  return { promise, cancel };
}

async function fallbackMediaRecorderClip(
  canvas: HTMLCanvasElement,
  scenarioId: ScenarioId,
  scenarioName: string,
  cameraMode: CameraMode,
  opticsMode: OpticsMode,
  shotTag: string | undefined,
  autoCaptured: boolean,
  totalFrames: number,
  fps: number,
  stepAndRenderFrame: (fixedDt: number) => StepTelemetrySnapshot,
  buildTelemetry: (frames: TelemetryFrame[], cues: SfxCue[]) => ClipTelemetry,
  onProgress?: (progress: number, frameIdx: number, totalFrames: number) => void,
  isCancelled?: () => boolean,
  shouldStop?: () => boolean
): Promise<CapturedClip> {
  return new Promise((resolve, reject) => {
    const stream = canvas.captureStream(fps);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
    const chunks: BlobPart[] = [];
    const telemetryFrames: TelemetryFrame[] = [];
    const sfxCues: SfxCue[] = [];
    let thumbnailUrl = captureThumbnail(canvas);

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (isCancelled?.()) {
        reject(new Error('Recording cancelled'));
        return;
      }
      const blob = new Blob(chunks, { type: mimeType });
      const recordedFrames = Math.max(1, telemetryFrames.length);
      resolve({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        scenarioId,
        scenarioName,
        cameraMode,
        opticsMode,
        shotTag,
        createdAt: Date.now(),
        durationSec: Number((recordedFrames / fps).toFixed(2)),
        sizeBytes: blob.size,
        blob,
        url: URL.createObjectURL(blob),
        thumbnailUrl,
        autoCaptured,
        extension: 'webm',
        fps,
        telemetry: buildTelemetry(telemetryFrames, sfxCues),
      });
    };

    recorder.start(200);
    let idx = 0;
    const fixedDt = 1 / fps;
    const interval = window.setInterval(() => {
      if (isCancelled?.() || idx >= totalFrames || (idx >= 5 && shouldStop?.())) {
        window.clearInterval(interval);
        if (recorder.state === 'recording') recorder.stop();
        return;
      }
      const { sfxCues: frameCues, ...telemetryFields } = stepAndRenderFrame(fixedDt);
      telemetryFrames.push({
        frame: idx,
        timeSec: Number((idx * fixedDt).toFixed(4)),
        ...telemetryFields,
      });
      if (frameCues && frameCues.length > 0) {
        const cueT = Number((idx * fixedDt).toFixed(3));
        for (const type of frameCues) {
          sfxCues.push({ t: cueT, type });
        }
      }
      idx++;
      if (idx === Math.floor(totalFrames * 0.45)) {
        thumbnailUrl = captureThumbnail(canvas) || thumbnailUrl;
      }
      onProgress?.(idx / totalFrames, idx, totalFrames);
    }, 1000 / fps);
  });
}

function buildClipBasename(clip: CapturedClip): string {
  const safeBiome = clip.scenarioId.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const safeCam = (clip.shotTag ?? clip.cameraMode).toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const timeStamp = new Date(clip.createdAt).toISOString().slice(11, 19).replace(/:/g, '');
  return `compute-iron_${safeBiome}_${safeCam}_${timeStamp}`;
}

export function triggerClipDownload(clip: CapturedClip): void {
  const filename = `${buildClipBasename(clip)}.${clip.extension}`;

  const a = document.createElement('a');
  a.href = clip.url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function triggerTelemetryDownload(clip: CapturedClip): void {
  const filename = `${buildClipBasename(clip)}_telemetry.json`;

  const jsonBlob = new Blob([JSON.stringify(clip.telemetry, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(jsonBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function downloadClipsZip(clips: CapturedClip[]): Promise<void> {
  if (clips.length === 0) return;
  const zip = new JSZip();

  clips.forEach((clip, index) => {
    const safeBiome = clip.scenarioId.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const safeCam = (clip.shotTag ?? clip.cameraMode).toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const padIdx = String(index + 1).padStart(2, '0');
    zip.file(`${padIdx}_compute-iron_${safeBiome}_${safeCam}.${clip.extension}`, clip.blob);
    zip.file(
      `${padIdx}_compute-iron_${safeBiome}_${safeCam}_telemetry.json`,
      JSON.stringify(clip.telemetry, null, 2)
    );
  });

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const zipUrl = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = zipUrl;
  a.download = `compute-iron-clips-${clips.length}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(zipUrl), 10_000);
}

export class ScreenWakeLockManager {
  private sentinel: WakeLockSentinel | null = null;
  private active = false;

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  }

  public async enable(): Promise<boolean> {
    this.active = true;
    if (!this.isSupported()) return false;
    try {
      this.sentinel = await navigator.wakeLock.request('screen');
      this.sentinel.addEventListener('release', () => {
        this.sentinel = null;
      });
      return true;
    } catch {
      return false;
    }
  }

  public async disable(): Promise<void> {
    this.active = false;
    if (this.sentinel) {
      try {
        await this.sentinel.release();
      } catch {
        // ignore
      }
      this.sentinel = null;
    }
  }

  public async handleVisibilityChange(): Promise<void> {
    if (this.active && document.visibilityState === 'visible' && !this.sentinel) {
      await this.enable();
    }
  }
}
