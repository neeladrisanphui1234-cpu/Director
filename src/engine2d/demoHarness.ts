import { registerExternalLayer, unregisterExternalLayer } from './adapter';
import { renderFrame } from './renderer';
import type { RenderFrameDiagnostics, SceneSpec, ViewportSpec } from './types';

export const DEFAULT_PORTRAIT_VIEWPORT: ViewportSpec = {
  width: 1080,
  height: 1920,
};

/**
 * 1) ASAT direct orbital collision
 */
export const DEMO_ASAT_ORBITAL_SCENE: SceneSpec = {
  id: 'demo_asat_orbital_collision',
  version: '1.0',
  seed: 4102026,
  durationSec: 4.0,
  lighting: {
    keyAngleDeg: -132,
    grainOpacity: 0.04,
    vignetteOpacity: 0.56,
    fogOpacity: 0.3,
  },
  camera: {
    mode: 'ORBIT_ARC',
    baseZoom: 1.0,
    breathAmp: 4,
    breathHz: 0.22,
    cuts: [{ atSec: 0.1, durationSec: 0.3, zoomBoost: 0.15, chromaticPx: 10 }],
    shakeOnImpact: { stiffness: 360, damping: 0.34, maxAmplitudePx: 20, maxRotationRad: 0.012 },
  },
  layers: [
    {
      id: 'atm_orbital',
      kind: 'atmosphere',
      depth: 'far',
      preset: 'orbital',
      showStars: true,
      horizonBandRatio: 0.78,
    },
    {
      id: 'limb_far',
      kind: 'terrain',
      depth: 'far',
      profile: 'orbital_curvature',
      reliefNorm: 0.08,
    },
    {
      id: 'tactical_leo',
      kind: 'tactical_diagram',
      depth: 'mid',
      showGrid: true,
      gridSpacingPx: 108,
      showRangeRings: true,
      showTrajectoryPreview: true,
      sectorTitle: 'LEO_TRACK // ALT 410 KM',
    },
    {
      id: 'fg_orbital_assets',
      kind: 'entities',
      depth: 'fg',
    },
  ],
  entities: [
    {
      id: 'target_recon_sat',
      archetype: 'satellite',
      faction: 'hostile',
      depth: 'fg',
      scale: 1.15,
      rimTone: 'warm',
      label: 'SAT-KOSMOS-4',
      motion: {
        kind: 'orbital_arc',
        cx: 0.5,
        cy: 0.92,
        rx: 0.56,
        ry: 0.62,
        startAngleRad: -Math.PI * 0.76,
        angularVelRad: 0.26,
      },
    },
    {
      id: 'asat_kill_vehicle',
      archetype: 'asat_kv',
      faction: 'friendly',
      depth: 'fg',
      scale: 1.05,
      rimTone: 'cool',
      label: 'KV-INTERCEPTOR',
      motion: { kind: 'stationary', x: 0.16, y: 0.84 },
    },
  ],
  intercepts: [
    {
      id: 'ic_asat_direct',
      targetEntityId: 'target_recon_sat',
      projectileEntityId: 'asat_kill_vehicle',
      launchFrom: { x: 0.16, y: 0.84 },
      launchSec: 0.4,
      tImpact: 2.4,
      arcCurvature: -0.14,
      debrisCount: 30,
      shockwaveRadiusPx: 175,
      flashColor: '#F5C542',
      shakeStrength: 1.15,
    },
  ],
  hud: {
    timeLabel: 'T+00:02.40',
    locationLabel: 'LEO 410KM // INCL 97.4',
    telemetryChips: [
      { label: 'CLOSING', value: '7.8 KM/S', tone: 'cyan' },
      { label: 'PK', value: 'DIRECT HIT', tone: 'amber' },
    ],
    alertBanner: {
      text: 'KINETIC INTERCEPT CONFIRMED',
      activeFromSec: 2.4,
      tone: 'amber',
    },
  },
  caption: {
    text: 'KINETIC KILL VEHICLE INTERCEPTS ORBITING SAT AT 7.8 KM/S',
    subtext: 'DIRECT HIT // TANGENTIAL DEBRIS DISPERSION SOLVED',
    yStartNorm: 0.665,
    highlightToken: '7.8 KM/S',
    highlightTone: 'cyan',
  },
};

/**
 * 2) High-altitude mountain strike (10,000 -> 18,000 ft bowl)
 */
export const DEMO_HIGH_ALTITUDE_STRIKE_SCENE: SceneSpec = {
  id: 'demo_high_altitude_mountain_strike',
  version: '1.0',
  seed: 18000,
  durationSec: 4.0,
  lighting: {
    keyAngleDeg: -124,
    grainOpacity: 0.042,
    vignetteOpacity: 0.54,
    fogOpacity: 0.36,
  },
  camera: {
    mode: 'HANDHELD_GIMBAL',
    baseZoom: 1.08,
    breathAmp: 5,
    breathHz: 0.25,
    modeTransitions: [
      {
        fromMode: 'LOCKED_WIDE',
        toMode: 'HANDHELD_GIMBAL',
        atSec: 0.2,
        durationSec: 0.85,
        easing: 'quint',
        fromZoom: 1.0,
        toZoom: 1.08,
        fromPanX: 0,
        toPanX: -0.02,
      },
    ],
    shakeOnImpact: { stiffness: 300, damping: 0.38, maxAmplitudePx: 22, maxRotationRad: 0.014 },
  },
  layers: [
    {
      id: 'atm_alpine',
      kind: 'atmosphere',
      depth: 'far',
      preset: 'high_altitude',
      showStars: true,
    },
    {
      id: 'bowl_far',
      kind: 'terrain',
      depth: 'far',
      profile: 'mountain_bowl',
      reliefNorm: 0.22,
      showContours: true,
      elevationMarkers: [
        { label: '18,000 FT RIDGE', normX: 0.08, normY: 0.34 },
        { label: '10,000 FT BOWL', normX: 0.56, normY: 0.77 },
      ],
    },
    {
      id: 'bowl_mid',
      kind: 'terrain',
      depth: 'mid',
      profile: 'mountain_bowl',
      reliefNorm: 0.18,
      showContours: true,
    },
    {
      id: 'bowl_fg',
      kind: 'terrain',
      depth: 'fg',
      profile: 'mountain_bowl',
      reliefNorm: 0.1,
    },
    {
      id: 'tactical_bowl',
      kind: 'tactical_diagram',
      depth: 'mid',
      showGrid: true,
      gridSpacingPx: 96,
      showTrajectoryPreview: true,
      sectorTitle: 'ALPINE_BOWL // 10,000->18,000 FT',
    },
    {
      id: 'fg_strike_assets',
      kind: 'entities',
      depth: 'fg',
    },
  ],
  entities: [
    {
      id: 'bowl_sam_site',
      archetype: 'sam_battery',
      faction: 'hostile',
      depth: 'fg',
      grounded: true,
      scale: 0.95,
      rimTone: 'warm',
      label: 'SAM-TELAR-02',
      motion: { kind: 'stationary', x: 0.33, y: 0.82 },
    },
    {
      id: 'bowl_command_bunker',
      archetype: 'command_bunker',
      faction: 'hostile',
      depth: 'fg',
      grounded: true,
      scale: 1.08,
      rimTone: 'warm',
      label: 'HARDENED BUNKER',
      motion: { kind: 'stationary', x: 0.58, y: 0.82 },
    },
    {
      id: 'high_alt_strike_jet',
      archetype: 'fighter_jet',
      faction: 'friendly',
      depth: 'fg',
      scale: 0.95,
      rimTone: 'cool',
      motion: {
        kind: 'linear',
        x0: 0.08,
        y0: 0.2,
        vx: 0.24,
        vy: 0.015,
      },
    },
    {
      id: 'precision_lgb',
      archetype: 'lgb_bomb',
      faction: 'friendly',
      depth: 'fg',
      scale: 1.05,
      rimTone: 'cool',
      label: 'GBU-39',
      motion: { kind: 'stationary', x: 0.22, y: 0.21 },
    },
  ],
  intercepts: [
    {
      id: 'ic_bunker_strike',
      targetEntityId: 'bowl_command_bunker',
      projectileEntityId: 'precision_lgb',
      launchFrom: { x: 0.22, y: 0.21 },
      launchSec: 0.55,
      tImpact: 2.2,
      arcCurvature: -0.09,
      debrisCount: 28,
      shockwaveRadiusPx: 165,
      flashColor: '#F5C542',
      shakeStrength: 1.2,
    },
  ],
  hud: {
    timeLabel: 'T+00:02.20',
    locationLabel: 'HIGH RIDGE // 18,000 FT',
    telemetryChips: [
      { label: 'BOWL', value: '10,000 FT', tone: 'amber' },
      { label: 'GLIDE', value: 'LGB LOCK', tone: 'cyan' },
    ],
    alertBanner: {
      text: 'HARDENED TARGET NEUTRALIZED',
      activeFromSec: 2.2,
      tone: 'crimson',
    },
  },
  caption: {
    text: 'PRECISION GLIDE MUNITION THREADS THE 18,000 FT RIDGE BOWL',
    subtext: 'GROUNDED TARGET LOCK // 10,000 FT VALLEY FLOOR',
    yStartNorm: 0.665,
    highlightToken: '18,000 FT',
    highlightTone: 'amber',
  },
};

/**
 * 3) Ground EW radar blackout (strictly ground-locked)
 */
export const DEMO_GROUND_EW_BLACKOUT_SCENE: SceneSpec = {
  id: 'demo_ground_ew_radar_blackout',
  version: '1.0',
  seed: 9091480,
  durationSec: 4.0,
  lighting: {
    keyAngleDeg: -135,
    grainOpacity: 0.045,
    vignetteOpacity: 0.58,
    fogOpacity: 0.32,
  },
  camera: {
    mode: 'LOCKED_WIDE',
    baseZoom: 1.0,
    breathAmp: 0,
    cuts: [{ atSec: 1.85, durationSec: 0.3, zoomBoost: 0.1, chromaticPx: 11 }],
    shakeOnImpact: { stiffness: 280, damping: 0.42, maxAmplitudePx: 14, maxRotationRad: 0.008 },
  },
  layers: [
    {
      id: 'atm_ground_night',
      kind: 'atmosphere',
      depth: 'far',
      preset: 'ground_night',
      showStars: true,
    },
    {
      id: 'steppe_far',
      kind: 'terrain',
      depth: 'far',
      profile: 'flat_steppe',
      reliefNorm: 0.09,
    },
    {
      id: 'steppe_mid',
      kind: 'terrain',
      depth: 'mid',
      profile: 'flat_steppe',
      reliefNorm: 0.06,
    },
    {
      id: 'steppe_fg_floor',
      kind: 'terrain',
      depth: 'fg',
      profile: 'flat_steppe',
      reliefNorm: 0.02,
    },
    {
      id: 'tactical_ew',
      kind: 'tactical_diagram',
      depth: 'mid',
      showGrid: true,
      gridSpacingPx: 88,
      showTrajectoryPreview: true,
      ewBlackoutAtSec: 1.9,
      sectorTitle: 'EW_SECTOR_07 // GROUND_LOCK',
    },
    {
      id: 'fg_ground_units',
      kind: 'entities',
      depth: 'fg',
    },
  ],
  entities: [
    {
      id: 'ew_command_bunker',
      archetype: 'command_bunker',
      faction: 'hostile',
      depth: 'fg',
      grounded: true,
      scale: 1.05,
      rimTone: 'steel',
      label: 'C2 BUNKER',
      motion: { kind: 'stationary', x: 0.24, y: 0.82 },
    },
    {
      id: 'ew_mobile_truck',
      archetype: 'ew_radar_truck',
      faction: 'hostile',
      depth: 'fg',
      grounded: true,
      scale: 1.05,
      rimTone: 'warm',
      label: 'EW-KRASUKHA',
      radarSweep: { enabled: true, rpm: 18, rangeNorm: 0.34, disabledAfterSec: 1.9 },
      motion: { kind: 'stationary', x: 0.54, y: 0.82 },
    },
    {
      id: 'sector_radar_dish',
      archetype: 'radar_dish',
      faction: 'hostile',
      depth: 'fg',
      grounded: true,
      scale: 1.05,
      rimTone: 'steel',
      label: 'S-BAND ARRAY',
      radarSweep: { enabled: true, rpm: 12, rangeNorm: 0.38, disabledAfterSec: 1.9 },
      motion: { kind: 'stationary', x: 0.8, y: 0.82 },
    },
    {
      id: 'sead_ew_pulse',
      archetype: 'ew_jammer_drone',
      faction: 'friendly',
      depth: 'fg',
      scale: 1.0,
      rimTone: 'cool',
      label: 'EW-HARM PULSE',
      motion: { kind: 'stationary', x: 0.14, y: 0.28 },
    },
  ],
  intercepts: [
    {
      id: 'ic_ew_blackout',
      targetEntityId: 'ew_mobile_truck',
      projectileEntityId: 'sead_ew_pulse',
      launchFrom: { x: 0.14, y: 0.28 },
      launchSec: 0.35,
      tImpact: 1.9,
      arcCurvature: -0.07,
      shockwaveRadiusPx: 210,
      flashColor: '#2CE8F5',
      shakeStrength: 0.85,
      empBlackout: true,
    },
  ],
  hud: {
    timeLabel: 'T+00:01.90',
    locationLabel: 'FWD GRID // GROUND BASELINE',
    telemetryChips: [
      { label: 'EMISSION', value: 'S-BAND', tone: 'amber' },
      { label: 'LINK', value: 'JAMMED', tone: 'crimson' },
    ],
    alertBanner: {
      text: 'EW SIGNAL BLACKOUT // ARRAYS OFFLINE',
      activeFromSec: 1.9,
      tone: 'crimson',
    },
  },
  caption: {
    text: 'GROUND EW ARRAYS COLLAPSE INTO FULL RADAR BLACKOUT',
    subtext: 'STRICT GROUND-LOCK // ZERO-DRIFT BASELINE',
    yStartNorm: 0.665,
    highlightToken: 'RADAR BLACKOUT',
    highlightTone: 'crimson',
  },
};

export const DEMO_SCENES: readonly SceneSpec[] = [
  DEMO_ASAT_ORBITAL_SCENE,
  DEMO_HIGH_ALTITUDE_STRIKE_SCENE,
  DEMO_GROUND_EW_BLACKOUT_SCENE,
];

export interface DemoHarnessReport {
  scenesTested: number;
  framesRendered: number;
  deterministic: boolean;
  allGroundedLocked: boolean;
  allSafeZonesValid: boolean;
  allInterceptsConverged: boolean;
  results: Array<{
    sceneId: string;
    tImpact: number;
    impactConvergenceErrorPx: number;
    visualMaxY: number;
    hudMaxX: number;
    captionMinY: number;
    groundedEntityCount: number;
    cutEnvelopeAtCut: number;
    cutEnvelopeOutsideCut: number;
    modeTransitionMidBlend: number;
  }>;
}

function createHeadlessCanvasContextStub(width: number, height: number): CanvasRenderingContext2D {
  const noop = () => undefined;
  const gradStub = { addColorStop: noop };
  const ctx = {
    canvas: { width, height },
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    filter: 'none',
    shadowBlur: 0,
    shadowColor: 'transparent',
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    lineDashOffset: 0,
    font: '16px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save: noop,
    restore: noop,
    createLinearGradient: () => gradStub,
    createRadialGradient: () => gradStub,
    createPattern: () => null,
    setLineDash: noop,
    getLineDash: () => [],
    setTransform: noop,
    resetTransform: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    rect: noop,
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    fillText: noop,
    measureText: (txt: string) => ({ width: txt.length * 9 }),
    drawImage: noop,
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

/**
 * Self-contained verification harness driving all 3 demo scenes through renderFrame():
 * 1) ASAT direct orbital collision
 * 2) High-altitude mountain strike (10,000 -> 18,000 ft bowl)
 * 3) Ground EW radar blackout (strictly ground-locked)
 */
export function runEngine2dDemoHarness(options?: {
  ctx?: CanvasRenderingContext2D;
  viewport?: ViewportSpec;
  testExternalAdapter?: boolean;
}): DemoHarnessReport {
  const viewport = options?.viewport ?? DEFAULT_PORTRAIT_VIEWPORT;
  const ctx = options?.ctx ?? createHeadlessCanvasContextStub(viewport.width, viewport.height);

  // Verify external layer plug-in adapter cleanly isolates and unregisters
  let adapterHookHits = 0;
  if (options?.testExternalAdapter) {
    registerExternalLayer('harness_probe', (probeCtx, info) => {
      adapterHookHits++;
      probeCtx.fillStyle = 'rgba(44, 232, 245, 0.05)';
      probeCtx.fillRect(0, 0, info.layout.visualStage.width, 4);
    });
  }

  const results: DemoHarnessReport['results'] = [];
  let framesRendered = 0;
  let deterministic = true;
  let allGroundedLocked = true;
  let allSafeZonesValid = true;
  let allInterceptsConverged = true;

  for (const baseScene of DEMO_SCENES) {
    const scene: SceneSpec = options?.testExternalAdapter
      ? {
          ...baseScene,
          layers: [
            ...baseScene.layers,
            { id: `${baseScene.id}_probe`, kind: 'external', depth: 'fg', pluginName: 'harness_probe' },
          ],
        }
      : baseScene;

    const firstIntercept = scene.intercepts[0];
    const tImpact = firstIntercept?.tImpact ?? 2.0;
    const cutStart = scene.camera.cuts?.[0]?.atSec ?? 0.1;
    const modeTr = scene.camera.modeTransitions?.[0];
    const modeMidT = modeTr ? modeTr.atSec + (modeTr.durationSec ?? 0.75) * 0.5 : 0.6;

    const sampleTimes = [0.0, cutStart + 0.08, modeMidT, 1.2, tImpact, tImpact + 0.45];
    let impactDiag: RenderFrameDiagnostics | null = null;
    let inCutDiag: RenderFrameDiagnostics | null = null;
    let outsideCutDiag: RenderFrameDiagnostics | null = null;
    let modeMidDiag: RenderFrameDiagnostics | null = null;

    for (const t of sampleTimes) {
      const diagA = renderFrame(ctx, scene, t, viewport);
      const diagB = renderFrame(ctx, scene, t, viewport);
      framesRendered += 2;

      if (JSON.stringify(diagA) !== JSON.stringify(diagB)) {
        deterministic = false;
      }

      if (
        diagA.layout.visualStage.maxY > Math.floor(viewport.height * 0.6) ||
        diagA.layout.hudBox.maxX > Math.floor(viewport.width * (1040 / 1080)) ||
        diagA.layout.captionZone.yStart < Math.floor(viewport.height * 0.64)
      ) {
        allSafeZonesValid = false;
      }

      for (const g of diagA.groundedEntities) {
        if (Math.abs(g.yPx - g.groundYPx) > 1e-6) {
          allGroundedLocked = false;
        }
      }

      if (Math.abs(t - tImpact) < 1e-9) impactDiag = diagA;
      if (Math.abs(t - (cutStart + 0.08)) < 1e-9) inCutDiag = diagA;
      if (Math.abs(t - 1.2) < 1e-9) outsideCutDiag = diagA;
      if (Math.abs(t - modeMidT) < 1e-9) modeMidDiag = diagA;
    }

    const impactError = impactDiag?.activeIntercepts[0]?.projectileDistanceToTargetPx ?? 0;
    if (impactError > 1e-6) {
      allInterceptsConverged = false;
    }

    results.push({
      sceneId: scene.id,
      tImpact,
      impactConvergenceErrorPx: impactError,
      visualMaxY: impactDiag?.layout.visualStage.maxY ?? 0,
      hudMaxX: impactDiag?.layout.hudBox.maxX ?? 0,
      captionMinY: impactDiag?.layout.captionZone.yStart ?? 0,
      groundedEntityCount: impactDiag?.groundedEntities.length ?? 0,
      cutEnvelopeAtCut: inCutDiag?.cutEnvelope ?? 0,
      cutEnvelopeOutsideCut: outsideCutDiag?.cutEnvelope ?? 0,
      modeTransitionMidBlend: modeMidDiag?.modeTransitionBlend ?? 1,
    });
  }

  if (options?.testExternalAdapter) {
    unregisterExternalLayer('harness_probe');
    if (adapterHookHits === 0) {
      throw new Error('Expected external adapter layer to execute during harness probe');
    }
  }

  return {
    scenesTested: DEMO_SCENES.length,
    framesRendered,
    deterministic,
    allGroundedLocked,
    allSafeZonesValid,
    allInterceptsConverged,
    results,
  };
}
