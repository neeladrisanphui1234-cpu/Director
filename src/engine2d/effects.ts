import { createSeededRng, type DebrisParticle } from './physics';
import type { CameraEasingCurve, CameraMode, CameraSpec } from './types';

export interface CameraModeBlendSample {
  activeMode: CameraMode;
  /** Eased progress in [0..1] when inside a transition window, otherwise 1 (settled) or 0 (idle). */
  blendProgress: number;
  zoom: number;
  panX: number;
  panY: number;
  breathAmpScale: number;
}

export function easeCameraCurve(t: number, curve: CameraEasingCurve = 'quint'): number {
  const u = Math.max(0, Math.min(1, t));
  if (curve === 'sine') {
    return -(Math.cos(Math.PI * u) - 1) * 0.5;
  }
  if (curve === 'cubic') {
    return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) * 0.5;
  }
  return u < 0.5 ? 16 * u * u * u * u * u : 1 - Math.pow(-2 * u + 2, 5) * 0.5;
}

function defaultModeProfile(mode: CameraMode): { zoom: number; breathScale: number } {
  switch (mode) {
    case 'LOCKED_WIDE':
      return { zoom: 1.0, breathScale: 0 };
    case 'TRACKING':
      return { zoom: 1.12, breathScale: 0.7 };
    case 'ORBIT_ARC':
      return { zoom: 1.05, breathScale: 0.85 };
    case 'HANDHELD_GIMBAL':
    default:
      return { zoom: 1.04, breathScale: 1.0 };
  }
}

/**
 * Computes smooth eased camera parameters when switching between camera modes,
 * using logarithmic perceptual zoom interpolation so cuts never jar.
 */
export function computeCameraModeBlend(camera: CameraSpec, tSec: number): CameraModeBlendSample {
  const baseProfile = defaultModeProfile(camera.mode);
  const baseZoom = Math.max(0.25, camera.baseZoom ?? baseProfile.zoom);
  const basePanX = camera.panX ?? 0;
  const basePanY = camera.panY ?? 0;

  const transitions = camera.modeTransitions;
  if (!transitions || transitions.length === 0) {
    return {
      activeMode: camera.mode,
      blendProgress: 1,
      zoom: baseZoom,
      panX: basePanX,
      panY: basePanY,
      breathAmpScale: baseProfile.breathScale,
    };
  }

  // Sort chronologically without mutating caller array
  const sorted = [...transitions].sort((a, b) => a.atSec - b.atSec);
  const first = sorted[0];
  if (tSec < first.atSec) {
    const pFrom = defaultModeProfile(first.fromMode);
    return {
      activeMode: first.fromMode,
      blendProgress: 0,
      zoom: Math.max(0.25, first.fromZoom ?? pFrom.zoom),
      panX: first.fromPanX ?? basePanX,
      panY: first.fromPanY ?? basePanY,
      breathAmpScale: pFrom.breathScale,
    };
  }

  let active = sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length; i++) {
    const tr = sorted[i];
    const nextAt = sorted[i + 1]?.atSec ?? Infinity;
    if (tSec >= tr.atSec && tSec < nextAt) {
      active = tr;
      break;
    }
  }

  const dur = Math.max(0.15, active.durationSec ?? 0.75);
  const rawU = Math.max(0, Math.min(1, (tSec - active.atSec) / dur));
  const ease = easeCameraCurve(rawU, active.easing ?? 'quint');

  const fromProf = defaultModeProfile(active.fromMode);
  const toProf = defaultModeProfile(active.toMode);
  const z0 = Math.max(0.25, active.fromZoom ?? fromProf.zoom);
  const z1 = Math.max(0.25, active.toZoom ?? (camera.mode === active.toMode ? baseZoom : toProf.zoom));
  const px0 = active.fromPanX ?? basePanX;
  const py0 = active.fromPanY ?? basePanY;
  const px1 = active.toPanX ?? basePanX;
  const py1 = active.toPanY ?? basePanY;

  return {
    activeMode: ease >= 0.5 ? active.toMode : active.fromMode,
    blendProgress: rawU < 1 ? ease : 1,
    zoom: Math.exp(Math.log(z0) + (Math.log(z1) - Math.log(z0)) * ease),
    panX: px0 + (px1 - px0) * ease,
    panY: py0 + (py1 - py0) * ease,
    breathAmpScale: fromProf.breathScale + (toProf.breathScale - fromProf.breathScale) * ease,
  };
}

export interface TransitionCutSample {
  /** Normalized cut intensity [0..1], strictly > 0 only during the 0.3s cut window. */
  envelope: number;
  /** Multiplicative zoom boost (1.0 when inactive). */
  zoomMultiplier: number;
  /** Horizontal RGB split magnitude in pixels (0 when inactive). */
  chromaticPx: number;
  /** Cut index for deterministic slice hashing. */
  cutIndex: number;
}

/**
 * Full Canvas 2D state reset between scenes and frame boundaries (zero bleed).
 */
export function resetCanvasState(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  clear = true,
): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  ctx.lineWidth = 1;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  if (clear) {
    ctx.clearRect(0, 0, width, height);
  }
}

/**
 * Evaluates the deterministic 0.3s glitch-zoom transition window.
 * Chromatic aberration spikes ONLY during `[atSec, atSec + durationSec]`.
 */
export function computeTransitionCut(camera: CameraSpec, tSec: number): TransitionCutSample {
  const cuts = camera.cuts;
  if (!cuts || cuts.length === 0) {
    return { envelope: 0, zoomMultiplier: 1, chromaticPx: 0, cutIndex: -1 };
  }

  for (let i = 0; i < cuts.length; i++) {
    const cut = cuts[i];
    const dur = Math.max(0.08, cut.durationSec ?? 0.3);
    const dt = tSec - cut.atSec;
    if (dt >= 0 && dt <= dur) {
      const u = dt / dur;
      // Fast attack, exponential snap settle across 0.3s window
      const attack = Math.min(1, u / 0.22);
      const decay = Math.pow(1 - u, 1.65);
      const envelope = attack * decay;
      const zoomBoost = cut.zoomBoost ?? 0.14;
      const chromatic = cut.chromaticPx ?? 9;
      return {
        envelope,
        zoomMultiplier: 1 + zoomBoost * envelope,
        chromaticPx: chromatic * envelope,
        cutIndex: i,
      };
    }
  }

  return { envelope: 0, zoomMultiplier: 1, chromaticPx: 0, cutIndex: -1 };
}

/**
 * Renders deterministic horizontal chromatic aberration & glitch scan bands
 * strictly during an active 0.3s transition cut.
 */
export function drawCutChromaticAberration(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cut: TransitionCutSample,
  seed: number,
  tSec: number,
): void {
  if (cut.envelope <= 0.01 || cut.chromaticPx <= 0.2) return;

  const rng = createSeededRng(seed ^ Math.floor(tSec * 60) ^ (cut.cutIndex * 997));
  const sliceCount = 7;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Crisp edge RGB fringe bars (left cyan, right crimson)
  const edgeAlpha = Math.min(0.45, cut.envelope * 0.42);
  ctx.fillStyle = `rgba(44, 232, 245, ${edgeAlpha.toFixed(3)})`;
  ctx.fillRect(0, 0, Math.max(2, cut.chromaticPx * 0.85), height);
  ctx.fillStyle = `rgba(226, 62, 62, ${edgeAlpha.toFixed(3)})`;
  ctx.fillRect(width - Math.max(2, cut.chromaticPx * 0.85), 0, Math.max(2, cut.chromaticPx * 0.85), height);

  // Localized horizontal telemetry tear bands
  for (let i = 0; i < sliceCount; i++) {
    const bandY = Math.floor(rng() * height * 0.62);
    const bandH = 3 + Math.floor(rng() * 14);
    const shift = (rng() - 0.5) * cut.chromaticPx * 4.5;
    const bandW = width * (0.28 + rng() * 0.55);
    const bandX = Math.max(0, rng() * (width - bandW));

    ctx.fillStyle = `rgba(44, 232, 245, ${(cut.envelope * 0.24).toFixed(3)})`;
    ctx.fillRect(bandX - Math.abs(shift), bandY, bandW, bandH * 0.5);

    ctx.fillStyle = `rgba(226, 62, 62, ${(cut.envelope * 0.24).toFixed(3)})`;
    ctx.fillRect(bandX + Math.abs(shift), bandY + bandH * 0.5, bandW, bandH * 0.5);
  }

  ctx.restore();
}

/**
 * Draws a tapered multi-segment velocity trail behind moving missiles, ASATs, or LGBs.
 */
export function drawVelocityTrail(
  ctx: CanvasRenderingContext2D,
  points: Array<{ x: number; y: number }>,
  options: {
    headColor: string;
    tailColor: string;
    maxWidthPx: number;
    alpha?: number;
  },
): void {
  if (points.length < 2) return;
  const baseAlpha = options.alpha ?? 0.92;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 1; i < points.length; i++) {
    const frac = i / (points.length - 1);
    const p0 = points[i - 1];
    const p1 = points[i];

    // Outer tapered exhaust plume
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.strokeStyle = frac > 0.72 ? options.headColor : options.tailColor;
    ctx.globalAlpha = baseAlpha * (0.14 + 0.86 * frac * frac);
    ctx.lineWidth = Math.max(1, options.maxWidthPx * (0.18 + 0.82 * frac));
    ctx.stroke();

    // Hot inner spine near the warhead nozzle
    if (frac > 0.55) {
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.strokeStyle = '#FFF7DF';
      ctx.globalAlpha = baseAlpha * ((frac - 0.55) / 0.45) * 0.9;
      ctx.lineWidth = Math.max(0.8, options.maxWidthPx * 0.36 * frac);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Multi-stage deterministic collision/detonation burst:
 * Stage 1: Core specular flash & cross-flare
 * Stage 2: Crisp expanding shockwave / EMP pulse rings
 * Stage 3: Momentum-tangent debris shards and cooling embers
 */
export function drawMultiStageImpactBurst(
  ctx: CanvasRenderingContext2D,
  impactX: number,
  impactY: number,
  dtAfterImpact: number,
  options: {
    maxRadiusPx: number;
    flashColor?: string;
    empBlackout?: boolean;
    unitScale: number;
  },
  debris: DebrisParticle[],
): void {
  if (dtAfterImpact < 0 || dtAfterImpact > 3.2) return;

  const { maxRadiusPx, empBlackout, unitScale } = options;
  const accent = options.flashColor ?? (empBlackout ? '#2CE8F5' : '#F5C542');

  ctx.save();

  // Stage 1: Intense initial flash (0..0.28s)
  if (dtAfterImpact < 0.28) {
    const flashEnv = Math.pow(1 - dtAfterImpact / 0.28, 1.8);
    const flashR = maxRadiusPx * (0.28 + 0.42 * (1 - flashEnv));
    const coreGrad = ctx.createRadialGradient(impactX, impactY, 0, impactX, impactY, flashR);
    coreGrad.addColorStop(0, `rgba(255, 252, 240, ${Math.min(1, flashEnv * 1.1).toFixed(3)})`);
    coreGrad.addColorStop(0.28, `${accent}`);
    coreGrad.addColorStop(0.68, empBlackout ? 'rgba(44, 232, 245, 0.22)' : 'rgba(226, 62, 62, 0.28)');
    coreGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(impactX, impactY, flashR, 0, Math.PI * 2);
    ctx.fill();

    // Crisp anamorphic cross spike during peak flash frame
    if (dtAfterImpact < 0.14) {
      const spikeAlpha = 1 - dtAfterImpact / 0.14;
      const spikeLen = maxRadiusPx * (0.85 + dtAfterImpact * 3.2);
      ctx.strokeStyle = `rgba(255, 250, 230, ${(spikeAlpha * 0.85).toFixed(3)})`;
      ctx.lineWidth = 2.2 * unitScale;
      ctx.beginPath();
      ctx.moveTo(impactX - spikeLen, impactY);
      ctx.lineTo(impactX + spikeLen, impactY);
      ctx.moveTo(impactX, impactY - spikeLen * 0.55);
      ctx.lineTo(impactX, impactY + spikeLen * 0.55);
      ctx.stroke();
    }
  }

  // Stage 2: Expanding shockwave ring(s) (0..0.85s)
  if (dtAfterImpact < 0.85) {
    const u = dtAfterImpact / 0.85;
    const ease = 1 - Math.pow(1 - u, 2.4);
    const ringR = Math.max(4, maxRadiusPx * (0.14 + 1.18 * ease));
    const ringAlpha = (1 - u) * (1 - u) * 0.92;

    ctx.strokeStyle = empBlackout
      ? `rgba(44, 232, 245, ${ringAlpha.toFixed(3)})`
      : `rgba(245, 197, 66, ${ringAlpha.toFixed(3)})`;
    ctx.lineWidth = Math.max(1.2, (empBlackout ? 3.2 : 4.2) * unitScale * (1 - u * 0.72));
    ctx.beginPath();
    ctx.arc(impactX, impactY, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Secondary crisp outer pressure/EM front
    if (u > 0.08) {
      const u2 = (u - 0.08) / 0.92;
      const r2 = ringR * (empBlackout ? 1.32 : 0.76);
      ctx.strokeStyle = empBlackout
        ? `rgba(245, 197, 66, ${((1 - u2) * 0.65).toFixed(3)})`
        : `rgba(226, 62, 62, ${((1 - u2) * 0.72).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, 2.0 * unitScale * (1 - u2 * 0.6));
      if (empBlackout) ctx.setLineDash([8 * unitScale, 6 * unitScale]);
      ctx.beginPath();
      ctx.arc(impactX, impactY, r2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Stage 3: Momentum-tangent debris shards & embers
  for (let i = 0; i < debris.length; i++) {
    const p = debris[i];
    if (p.alpha <= 0.02) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angleRad);
    ctx.globalAlpha = p.alpha;

    if (p.isShard) {
      const s = p.sizePx;
      ctx.fillStyle = p.heat > 0.45 ? '#F5C542' : p.heat > 0.15 ? '#D4523B' : '#4C5A6A';
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, -s * 0.25);
      ctx.lineTo(s * 0.95, 0);
      ctx.lineTo(-s * 0.55, s * 0.35);
      ctx.closePath();
      ctx.fill();

      // Subtle hot rim on shard leading tip
      if (p.heat > 0.1) {
        ctx.strokeStyle = 'rgba(255, 240, 200, 0.65)';
        ctx.lineWidth = Math.max(0.8, 1.1 * unitScale);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = p.heat > 0.3 ? '#F5C542' : '#E23E3E';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.2, p.sizePx * 0.38), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}
