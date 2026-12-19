/**
 * dioramaAudioTelemetry.ts
 * Exports 10 Hz camera-to-source proximity, closing speed (Doppler),
 * and indoor occlusion envelopes alongside `_events.json` so external
 * audio mastering applies realistic distance attenuation & filtering
 * instead of guessing volume from frames.
 */

import type { Vec3 } from './dioramaCollisionAndPhysics';

export interface AudioProximitySample {
  timeSec: number;
  /** Distance from active camera to loudest/hero sound source (world units). */
  camDist: number;
  /** Normalized proximity gain [0.12 .. 1.0] via softened inverse-square falloff. */
  proximityGain: number;
  /** Radial closing speed (positive = approaching camera, negative = receding). */
  closingSpeed: number;
  /** Suggested Doppler pitch multiplier [0.84 .. 1.18]. */
  dopplerPitch: number;
  /** Suggested low-pass cutoff frequency (Hz) for air absorption / indoor muffling. */
  lowpassHz: number;
  /** True when camera is inside a bunker/HQ cutaway stage. */
  occluded: boolean;
  activeSourceId: string | null;
}

export interface AudioTelemetryEnvelope {
  version: '1.0';
  sampleRateHz: number;
  durationSec: number;
  samples: AudioProximitySample[];
}

export interface TrackedAudioSource {
  id: string;
  getPos: (timeSec: number) => Vec3;
  weight?: number;
}

/**
 * Compute softened inverse-square gain so close-ups hit hard and wide shots breathe
 * without ever dropping completely silent.
 */
export function computeProximityGain(dist: number, refDist = 8.0, minGain = 0.14): number {
  const d = Math.max(0.5, dist);
  const g = 1 / (1 + Math.pow(d / refDist, 1.35) * 0.45);
  return Math.max(minGain, Math.min(1.0, Number(g.toFixed(3))));
}

/** Compute Doppler pitch ratio from radial closing velocity. */
export function computeDopplerPitch(closingSpeed: number, speedOfSound = 95.0): number {
  const clamped = Math.max(-speedOfSound * 0.25, Math.min(speedOfSound * 0.25, closingSpeed));
  const ratio = speedOfSound / (speedOfSound - clamped);
  return Number(Math.max(0.84, Math.min(1.18, ratio)).toFixed(3));
}

/** Compute air-absorption & bunker occlusion low-pass cutoff frequency. */
export function computeLowpassHz(dist: number, occluded: boolean): number {
  if (occluded) return 1850;
  const norm = Math.max(0, Math.min(1, (dist - 6) / 48));
  return Math.round(16000 - norm * 11200);
}

/**
 * Sample a full beat/episode timeline at `sampleRateHz` (default 10 Hz)
 * into a serializable `AudioTelemetryEnvelope`.
 */
export function buildAudioTelemetryEnvelope(params: {
  durationSec: number;
  sampleRateHz?: number;
  getCameraPos: (timeSec: number) => Vec3;
  sources: TrackedAudioSource[];
  isOccluded?: (timeSec: number) => boolean;
}): AudioTelemetryEnvelope {
  const sr = params.sampleRateHz ?? 10;
  const step = 1 / sr;
  const count = Math.max(1, Math.floor(params.durationSec * sr) + 1);
  const samples: AudioProximitySample[] = [];

  for (let i = 0; i < count; i++) {
    const t = Math.min(params.durationSec, Number((i * step).toFixed(3)));
    const tPrev = Math.max(0, t - 0.05);
    const cam = params.getCameraPos(t);
    const camPrev = params.getCameraPos(tPrev);

    let bestId: string | null = null;
    let bestScore = -1;
    let bestDist = 18;
    let bestClosing = 0;

    for (const s of params.sources) {
      const p = s.getPos(t);
      const pPrev = s.getPos(tPrev);
      const dist = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z);
      const prevDist = Math.hypot(pPrev.x - camPrev.x, pPrev.y - camPrev.y, pPrev.z - camPrev.z);
      const dt = Math.max(0.01, t - tPrev);
      const score = (s.weight ?? 1.0) / Math.max(1.0, dist);
      if (score > bestScore) {
        bestScore = score;
        bestDist = dist;
        bestClosing = (prevDist - dist) / dt;
        bestId = s.id;
      }
    }

    const occluded = params.isOccluded ? params.isOccluded(t) : false;
    samples.push({
      timeSec: t,
      camDist: Number(bestDist.toFixed(2)),
      proximityGain: computeProximityGain(bestDist),
      closingSpeed: Number(bestClosing.toFixed(2)),
      dopplerPitch: computeDopplerPitch(bestClosing),
      lowpassHz: computeLowpassHz(bestDist, occluded),
      occluded,
      activeSourceId: bestId,
    });
  }

  return {
    version: '1.0',
    sampleRateHz: sr,
    durationSec: params.durationSec,
    samples,
  };
}
