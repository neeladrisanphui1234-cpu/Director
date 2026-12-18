import { clampVisualY, stageToPx } from './layout';
import type {
  CameraShakeSpec,
  InterceptEvent,
  ResolvedLayout,
  TargetMotionSpec,
} from './types';

export interface MotionSample {
  /** Pixel X in canvas coordinates. */
  x: number;
  /** Pixel Y in canvas coordinates (guaranteed <= visualStage.maxY). */
  y: number;
  /** Normalized X velocity (normX / sec). */
  vxNorm: number;
  /** Normalized Y velocity (normY / sec). */
  vyNorm: number;
  /** Pixel X velocity (px / sec). */
  vxPx: number;
  /** Pixel Y velocity (px / sec). */
  vyPx: number;
  /** Direction of travel in radians. */
  headingRad: number;
}

export interface ConvergedInterceptSolution {
  /** Exact target position in normalized stage coordinates at t = tImpact. */
  targetNormAtImpact: { x: number; y: number };
  /** Exact target velocity tangent in normalized stage coordinates at t = tImpact. */
  targetVelNormAtImpact: { vx: number; vy: number };
  /** Exact target position in pixels at t = tImpact. */
  targetPxAtImpact: { x: number; y: number };
  /** Exact target velocity tangent in pixels/sec at t = tImpact. */
  targetVelPxAtImpact: { vx: number; vy: number };
  /** Launch origin in normalized stage coordinates. */
  launchNorm: { x: number; y: number };
  /** Launch origin in pixels. */
  launchPx: { x: number; y: number };
  /** Curvature control point in pixels for quadratic convergence path. */
  controlPx: { x: number; y: number };
  /** Flight duration (tImpact - launchSec). */
  flightDurationSec: number;
}

export interface ProjectileEvaluation {
  phase: 'pre_launch' | 'in_flight' | 'impact';
  /** Progress u in [0..1]. */
  u: number;
  positionPx: { x: number; y: number };
  velocityPx: { vx: number; vy: number };
  headingRad: number;
  distanceToTargetPx: number;
  /** Ordered trail samples from tail -> current head for tapered velocity rendering. */
  trailPointsPx: Array<{ x: number; y: number }>;
  solution: ConvergedInterceptSolution;
}

export interface DebrisParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angleRad: number;
  sizePx: number;
  heat: number;
  alpha: number;
  isShard: boolean;
}

/** Deterministic Mulberry32 PRNG — zero Math.random usage. */
export function createSeededRng(seed: number): () => number {
  let state = (seed | 0) + 0x6d2b79f5;
  return () => {
    state = Math.imul(state ^ (state >>> 15), state | 1);
    state ^= state + Math.imul(state ^ (state >>> 7), state | 61);
    return ((state ^ (state >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Evaluates exact analytical position & tangent velocity of a TargetMotionSpec at time `tSec`.
 */
export function sampleTargetMotion(
  motion: TargetMotionSpec,
  tSec: number,
  layout: ResolvedLayout,
): MotionSample {
  let nx = 0.5;
  let ny = 0.5;
  let nvx = 0;
  let nvy = 0;

  if (motion.kind === 'orbital_arc') {
    const theta = motion.startAngleRad + motion.angularVelRad * tSec;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const tilt = motion.tiltRad ?? 0;
    const cosTilt = Math.cos(tilt);
    const sinTilt = Math.sin(tilt);

    const localX = motion.rx * cosT;
    const localY = motion.ry * sinT;
    nx = motion.cx + localX * cosTilt - localY * sinTilt;
    ny = motion.cy + localX * sinTilt + localY * cosTilt;

    const dLocalX = -motion.rx * motion.angularVelRad * sinT;
    const dLocalY = motion.ry * motion.angularVelRad * cosT;
    nvx = dLocalX * cosTilt - dLocalY * sinTilt;
    nvy = dLocalX * sinTilt + dLocalY * cosTilt;
  } else if (motion.kind === 'linear') {
    nx = motion.x0 + motion.vx * tSec;
    ny = motion.y0 + motion.vy * tSec;
    nvx = motion.vx;
    nvy = motion.vy;
  } else if (motion.kind === 'ballistic') {
    nx = motion.x0 + motion.vx * tSec;
    ny = motion.y0 + motion.vy * tSec + 0.5 * motion.gravity * tSec * tSec;
    nvx = motion.vx;
    nvy = motion.vy + motion.gravity * tSec;
  } else {
    nx = motion.x;
    ny = motion.y;
    nvx = 0;
    nvy = 0;
  }

  const px = stageToPx(nx, ny, layout);
  const vxPx = nvx * layout.visualStage.width;
  const vyPx = nvy * layout.visualStage.height;
  const headingRad = vxPx === 0 && vyPx === 0 ? 0 : Math.atan2(vyPx, vxPx);

  return {
    x: px.x,
    y: px.y,
    vxNorm: nvx,
    vyNorm: nvy,
    vxPx,
    vyPx,
    headingRad,
  };
}

/**
 * Computes exact intercept convergence parameters for a target orbit/trajectory at `tImpact`.
 * Guarantees `projectilePos(tImpact) === targetPos(tImpact)` to floating-point precision.
 */
export function computeIntercept(
  targetOrbit: TargetMotionSpec,
  tImpact: number,
  layout: ResolvedLayout,
  options?: {
    launchFrom?: { x: number; y: number };
    launchGrounded?: boolean;
    launchSec?: number;
    arcCurvature?: number;
  },
): ConvergedInterceptSolution {
  const targetSample = sampleTargetMotion(targetOrbit, tImpact, layout);
  const launchSec = options?.launchSec ?? 0;
  const flightDurationSec = Math.max(0.05, tImpact - launchSec);

  const rawLaunchX = options?.launchFrom?.x ?? 0.5;
  const rawLaunchY = options?.launchGrounded
    ? layout.visualStage.groundBaselineY / layout.visualStage.height
    : (options?.launchFrom?.y ?? 0.82);

  const launchPx = stageToPx(rawLaunchX, rawLaunchY, layout);
  const targetPxAtImpact = {
    x: targetSample.x,
    y: targetSample.y,
  };

  const dx = targetPxAtImpact.x - launchPx.x;
  const dy = targetPxAtImpact.y - launchPx.y;
  const len = Math.hypot(dx, dy) || 1;
  // Normal perpendicular to chord for lofted SAM/ASAT/LGB curve
  const perpX = -dy / len;
  const perpY = dx / len;
  const curvatureNorm = options?.arcCurvature ?? 0.12;
  const curvaturePx = curvatureNorm * layout.visualStage.width;

  const midX = (launchPx.x + targetPxAtImpact.x) * 0.5 + perpX * curvaturePx;
  const midY = clampVisualY(
    (launchPx.y + targetPxAtImpact.y) * 0.5 + perpY * curvaturePx,
    layout,
    4,
  );

  return {
    targetNormAtImpact: {
      x: targetPxAtImpact.x / layout.visualStage.width,
      y: targetPxAtImpact.y / layout.visualStage.height,
    },
    targetVelNormAtImpact: {
      vx: targetSample.vxNorm,
      vy: targetSample.vyNorm,
    },
    targetPxAtImpact,
    targetVelPxAtImpact: {
      vx: targetSample.vxPx,
      vy: targetSample.vyPx,
    },
    launchNorm: { x: rawLaunchX, y: rawLaunchY },
    launchPx,
    controlPx: { x: midX, y: midY },
    flightDurationSec,
  };
}

/**
 * Evaluates quadratic Bezier convergence path at parameter u in [0..1]
 * with subtle terminal acceleration so warheads snap sharply into target coordinates.
 */
function evalQuadraticBezier(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  u: number,
): { x: number; y: number; dxdu: number; dydu: number } {
  const oneMinusU = 1 - u;
  const x = oneMinusU * oneMinusU * p0.x + 2 * oneMinusU * u * p1.x + u * u * p2.x;
  const y = oneMinusU * oneMinusU * p0.y + 2 * oneMinusU * u * p1.y + u * u * p2.y;
  const dxdu = 2 * oneMinusU * (p1.x - p0.x) + 2 * u * (p2.x - p1.x);
  const dydu = 2 * oneMinusU * (p1.y - p0.y) + 2 * u * (p2.y - p1.y);
  return { x, y, dxdu, dydu };
}

/**
 * Solves exact projectile position, velocity, distance-to-target, and trail samples at `tSec`.
 */
export function evaluateProjectileOnIntercept(
  intercept: InterceptEvent,
  targetMotion: TargetMotionSpec,
  tSec: number,
  layout: ResolvedLayout,
  trailSamples = 14,
): ProjectileEvaluation {
  const solution = computeIntercept(targetMotion, intercept.tImpact, layout, {
    launchFrom: intercept.launchFrom,
    launchGrounded: intercept.launchGrounded,
    launchSec: intercept.launchSec,
    arcCurvature: intercept.arcCurvature,
  });

  const targetNow = sampleTargetMotion(targetMotion, tSec, layout);

  if (tSec < intercept.launchSec) {
    const dist = Math.hypot(
      solution.launchPx.x - targetNow.x,
      solution.launchPx.y - targetNow.y,
    );
    return {
      phase: 'pre_launch',
      u: 0,
      positionPx: { ...solution.launchPx },
      velocityPx: { vx: 0, vy: 0 },
      headingRad: Math.atan2(
        solution.controlPx.y - solution.launchPx.y,
        solution.controlPx.x - solution.launchPx.x,
      ),
      distanceToTargetPx: dist,
      trailPointsPx: [{ ...solution.launchPx }],
      solution,
    };
  }

  if (tSec >= intercept.tImpact) {
    const impactDist = Math.hypot(
      solution.targetPxAtImpact.x - targetNow.x,
      solution.targetPxAtImpact.y - targetNow.y,
    );
    return {
      phase: 'impact',
      u: 1,
      positionPx: { ...solution.targetPxAtImpact },
      velocityPx: { ...solution.targetVelPxAtImpact },
      headingRad: Math.atan2(
        solution.targetPxAtImpact.y - solution.controlPx.y,
        solution.targetPxAtImpact.x - solution.controlPx.x,
      ),
      distanceToTargetPx: tSec === intercept.tImpact ? 0 : impactDist,
      trailPointsPx: [],
      solution,
    };
  }

  const linearU = Math.max(
    0,
    Math.min(1, (tSec - intercept.launchSec) / solution.flightDurationSec),
  );
  // Smooth ease-in-quad blend (terminal boost while hitting u=1 cleanly at t = tImpact)
  const easedU = 0.72 * linearU + 0.28 * linearU * linearU;
  const pt = evalQuadraticBezier(
    solution.launchPx,
    solution.controlPx,
    solution.targetPxAtImpact,
    easedU,
  );
  const clampedY = clampVisualY(pt.y, layout);

  const duDt = (0.72 + 0.56 * linearU) / solution.flightDurationSec;
  const vx = pt.dxdu * duDt;
  const vy = pt.dydu * duDt;
  const headingRad = Math.atan2(vy, vx);
  const dist = Math.hypot(pt.x - targetNow.x, clampedY - targetNow.y);

  const trailPointsPx: Array<{ x: number; y: number }> = [];
  const trailSpanU = Math.min(easedU, 0.34);
  const count = Math.max(2, trailSamples);
  for (let i = 0; i < count; i++) {
    const sampleU = Math.max(0, easedU - trailSpanU * (1 - i / (count - 1)));
    const sPt = evalQuadraticBezier(
      solution.launchPx,
      solution.controlPx,
      solution.targetPxAtImpact,
      sampleU,
    );
    trailPointsPx.push({
      x: sPt.x,
      y: clampVisualY(sPt.y, layout),
    });
  }

  return {
    phase: 'in_flight',
    u: linearU,
    positionPx: { x: pt.x, y: clampedY },
    velocityPx: { vx, vy },
    headingRad,
    distanceToTargetPx: dist,
    trailPointsPx,
    solution,
  };
}

/**
 * Deterministic under-damped spring camera shake solver triggered at t >= tImpact.
 * Zero internal mutable state across frames.
 */
export function computeDampedSpringShake(
  tSec: number,
  tImpact: number,
  strength = 1,
  spec?: CameraShakeSpec,
): { x: number; y: number; rotRad: number } {
  const dt = tSec - tImpact;
  if (dt < 0 || dt > 1.8 || strength <= 0) {
    return { x: 0, y: 0, rotRad: 0 };
  }
  const stiffness = spec?.stiffness ?? 320;
  const zeta = spec?.damping ?? 0.36;
  const maxAmp = (spec?.maxAmplitudePx ?? 18) * strength;
  const maxRot = (spec?.maxRotationRad ?? 0.011) * strength;

  const omega0 = Math.sqrt(Math.max(10, stiffness));
  const omegaD = omega0 * Math.sqrt(Math.max(0.05, 1 - zeta * zeta));
  const decay = Math.exp(-zeta * omega0 * dt);

  // Impulse starts near peak immediately at dt = 0 (first impact frame)
  const waveX = Math.cos(omegaD * dt) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(omegaD * dt);
  const waveY = Math.cos(omegaD * 1.19 * dt + 0.7) * 0.85 + Math.sin(omegaD * 1.53 * dt) * 0.4;
  const waveR = Math.sin(omegaD * 0.91 * dt + 0.25);

  return {
    x: maxAmp * decay * waveX,
    y: maxAmp * decay * waveY,
    rotRad: maxRot * decay * waveR,
  };
}

/**
 * Checks whether an entity silhouette should stay visible as an intact craft/asset at `tSec`.
 * Intact silhouettes are hidden strictly on the exact collision frame (t >= tImpact).
 */
export function isEntityIntactAtTime(
  entityId: string,
  intercepts: InterceptEvent[],
  tSec: number,
): boolean {
  for (const ic of intercepts) {
    if (
      (ic.targetEntityId === entityId || ic.projectileEntityId === entityId) &&
      !ic.empBlackout &&
      tSec >= ic.tImpact
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Generates deterministic debris fragments propelled along the target's exact momentum tangent.
 */
export function computeMomentumDebris(
  seed: number,
  impactPx: { x: number; y: number },
  targetVelPx: { vx: number; vy: number },
  dtAfterImpact: number,
  count: number,
  unitScale: number,
): DebrisParticle[] {
  if (dtAfterImpact < 0 || dtAfterImpact > 3.2 || count <= 0) return [];
  const rng = createSeededRng(seed);
  const speedMag = Math.hypot(targetVelPx.vx, targetVelPx.vy);
  const tangentAngle = speedMag > 1 ? Math.atan2(targetVelPx.vy, targetVelPx.vx) : -Math.PI * 0.35;
  const inheritedVx = targetVelPx.vx * 0.74;
  const inheritedVy = targetVelPx.vy * 0.74;

  const out: DebrisParticle[] = [];
  for (let i = 0; i < count; i++) {
    const spread = (rng() - 0.5) * Math.PI * 0.92;
    const isBackscatter = i % 5 === 0;
    const dir = tangentAngle + spread + (isBackscatter ? Math.PI * 0.8 : 0);
    const burstSpeed = (70 + rng() * 270) * unitScale;
    const vx = inheritedVx + Math.cos(dir) * burstSpeed;
    const vy = inheritedVy + Math.sin(dir) * burstSpeed;

    // Slight aerodynamic drag envelope for crisp ballistic dispersion
    const drag = 1 - Math.exp(-dtAfterImpact * 1.45);
    const effectiveT = drag / 1.45;
    const x = impactPx.x + vx * effectiveT;
    const y = impactPx.y + vy * effectiveT;

    const life = Math.min(1, dtAfterImpact / (1.45 + rng() * 1.1));
    out.push({
      id: i,
      x,
      y,
      vx,
      vy,
      angleRad: dir + dtAfterImpact * (2.5 + rng() * 6.5) * (i % 2 === 0 ? 1 : -1),
      sizePx: (3.5 + rng() * 7.5) * unitScale,
      heat: Math.max(0, 1 - life * 1.28),
      alpha: Math.max(0, 1 - life * life),
      isShard: i % 3 !== 0,
    });
  }
  return out;
}
