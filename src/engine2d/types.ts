/**
 * Pure JSON scene schema for the standalone 2D/2.5D cinematic engine.
 * Zero dependencies on external scene catalogs or asset manifests.
 */

export type EngineDepthLayer = 'far' | 'mid' | 'fg';

export type EngineFaction = 'friendly' | 'hostile' | 'neutral';

export type RimLightTone = 'warm' | 'cool' | 'steel';

export type AccentTone = 'cyan' | 'amber' | 'crimson' | 'neutral';

export interface ViewportSpec {
  /** Output canvas width in pixels (default canonical 9:16 portrait = 1080). */
  width: number;
  /** Output canvas height in pixels (default canonical 9:16 portrait = 1920). */
  height: number;
  /** Optional explicit aspect ratio override (defaults to width / height). */
  aspectRatio?: number;
  /** Optional device pixel ratio metadata (canonical engine renders in logical viewport px). */
  dpr?: number;
}

export type CameraMode = 'LOCKED_WIDE' | 'HANDHELD_GIMBAL' | 'TRACKING' | 'ORBIT_ARC';

export interface CameraCutSpec {
  /** Cut start timestamp in seconds. */
  atSec: number;
  /** Glitch-zoom transition duration in seconds (default 0.3s). */
  durationSec?: number;
  /** Peak zoom multiplier added during the cut (default 0.14). */
  zoomBoost?: number;
  /** Peak RGB chromatic aberration offset in px strictly during the cut (default 9). */
  chromaticPx?: number;
}

export interface CameraShakeSpec {
  /** Spring stiffness omega^2 (default 280). */
  stiffness?: number;
  /** Damping ratio zeta (default 0.42). */
  damping?: number;
  /** Peak translation shake amplitude in px (default 18). */
  maxAmplitudePx?: number;
  /** Peak angular shake in radians (default 0.012). */
  maxRotationRad?: number;
}

export type CameraEasingCurve = 'cubic' | 'quint' | 'sine';

export interface CameraModeTransitionSpec {
  fromMode: CameraMode;
  toMode: CameraMode;
  /** Transition start time in seconds. */
  atSec: number;
  /** Smooth easing duration in seconds (default 0.75s). */
  durationSec?: number;
  easing?: CameraEasingCurve;
  fromZoom?: number;
  toZoom?: number;
  fromPanX?: number;
  fromPanY?: number;
  toPanX?: number;
  toPanY?: number;
}

export interface CameraSpec {
  mode: CameraMode;
  baseZoom?: number;
  /** Micro-gimbal drift amplitude in px (default 5). */
  breathAmp?: number;
  /** Micro-gimbal frequency in Hz (default 0.24). */
  breathHz?: number;
  panX?: number;
  panY?: number;
  /** Optional ID of entity to gently track when mode === 'TRACKING'. */
  trackEntityId?: string;
  /** Smooth cinematic easing transitions when switching between camera modes. */
  modeTransitions?: CameraModeTransitionSpec[];
  /** Optional 0.3s glitch-zoom transition cuts. */
  cuts?: CameraCutSpec[];
  shakeOnImpact?: CameraShakeSpec;
}

export type AtmospherePreset = 'orbital' | 'high_altitude' | 'ground_night' | 'twilight';

export type TerrainProfile =
  | 'orbital_curvature'
  | 'mountain_bowl'
  | 'flat_steppe'
  | 'urban_ridge';

export type LayerSpec =
  | {
      id: string;
      kind: 'atmosphere';
      depth: EngineDepthLayer;
      preset: AtmospherePreset;
      parallaxFactor?: number;
      showStars?: boolean;
      showOrbitalGrid?: boolean;
      horizonBandRatio?: number;
    }
  | {
      id: string;
      kind: 'terrain';
      depth: EngineDepthLayer;
      profile: TerrainProfile;
      parallaxFactor?: number;
      /** Ridge relief amplitude inside visual stage (0.04..0.28). */
      reliefNorm?: number;
      /** Optional elevation callout stamps, e.g. ['10,000 FT', '18,000 FT']. */
      elevationMarkers?: Array<{ label: string; normX: number; normY: number }>;
      /** Show subtle contour/elevation grid on terrain silhouette. */
      showContours?: boolean;
    }
  | {
      id: string;
      kind: 'tactical_diagram';
      depth: EngineDepthLayer;
      parallaxFactor?: number;
      showRangeRings?: boolean;
      showTrajectoryPreview?: boolean;
      showGrid?: boolean;
      gridSpacingPx?: number;
      /** Optional altitude/sector band callout. */
      sectorTitle?: string;
      /** Optional EW blackout timestamp (triggers signal-loss static & sweep collapse). */
      ewBlackoutAtSec?: number;
    }
  | {
      id: string;
      kind: 'entities';
      depth: EngineDepthLayer;
      parallaxFactor?: number;
      /** Optional subset of entity IDs; if omitted renders all entities matching this depth (default 'fg'). */
      entityIds?: string[];
    }
  | {
      id: string;
      kind: 'external';
      depth: EngineDepthLayer;
      pluginName: string;
      parallaxFactor?: number;
      opacity?: number;
      params?: Record<string, unknown>;
    };

export type TargetMotionSpec =
  | {
      kind: 'orbital_arc';
      /** Center X in normalized visual-stage space (0..1). */
      cx: number;
      /** Center Y in normalized visual-stage space (0..1). */
      cy: number;
      /** Semi-major X radius in normalized stage space. */
      rx: number;
      /** Semi-minor Y radius in normalized stage space. */
      ry: number;
      /** Angle at t = 0 in radians. */
      startAngleRad: number;
      /** Constant angular velocity in rad/s. */
      angularVelRad: number;
      /** Optional orbital plane tilt in radians. */
      tiltRad?: number;
    }
  | {
      kind: 'linear';
      x0: number;
      y0: number;
      vx: number;
      vy: number;
    }
  | {
      kind: 'ballistic';
      x0: number;
      y0: number;
      vx: number;
      vy: number;
      /** Positive downward normalized acceleration (normY / s^2). */
      gravity: number;
    }
  | {
      kind: 'stationary';
      x: number;
      y: number;
    };

export type EntityArchetype =
  | 'satellite'
  | 'asat_kv'
  | 'fighter_jet'
  | 'sam_missile'
  | 'lgb_bomb'
  | 'ew_radar_truck'
  | 'command_bunker'
  | 'radar_dish'
  | 'sam_battery'
  | 'ew_jammer_drone';

export interface EntityRadarSweepSpec {
  enabled: boolean;
  /** Sweep rotation speed in revolutions per minute (RPM). */
  rpm?: number;
  /** Radar sector radius in normalized stage width. */
  rangeNorm?: number;
  /** Sector cone half-angle in radians. */
  beamHalfAngleRad?: number;
  /** Optional timestamp when EW jamming or strike collapses the sweep. */
  disabledAfterSec?: number;
}

export interface EntitySpec {
  id: string;
  archetype: EntityArchetype;
  faction: EngineFaction;
  depth?: EngineDepthLayer;
  motion: TargetMotionSpec;
  scale?: number;
  /** Strictly anchors entity base Y onto resolved terrain ground baseline (zero floating). */
  grounded?: boolean;
  /** Vertical offset relative to ground line (usually 0; negative sinks slightly into trench). */
  groundOffsetPx?: number;
  rimTone?: RimLightTone;
  label?: string;
  radarSweep?: EntityRadarSweepSpec;
  /** Override base silhouette visibility start time. */
  visibleFromSec?: number;
}

export interface InterceptEvent {
  id: string;
  targetEntityId: string;
  projectileEntityId: string;
  /** Normalized stage launch coordinates (0..1). */
  launchFrom: { x: number; y: number };
  /** Whether launchFrom.y should snap onto ground baseline automatically. */
  launchGrounded?: boolean;
  launchSec: number;
  /** Exact collision timestamp in seconds. */
  tImpact: number;
  /** Loft/arc curvature signed offset in normalized stage space (0 = direct line). */
  arcCurvature?: number;
  debrisCount?: number;
  shockwaveRadiusPx?: number;
  flashColor?: string;
  shakeStrength?: number;
  /** If true, renders EW blackout electromagnetic shock ring instead of fireball fragments. */
  empBlackout?: boolean;
}

export interface HudTelemetryChip {
  label: string;
  value: string;
  tone?: AccentTone;
}

export interface HudSpec {
  /** Top-right TIME token (e.g. 'T+00:02.40'). */
  timeLabel: string;
  /** Top-right LOCATION token (e.g. 'LEO ORBIT 410KM'). */
  locationLabel: string;
  /** Optional compact tactical status tag beside/under TIME // LOCATION. */
  telemetryChips?: HudTelemetryChip[];
  alertBanner?: {
    text: string;
    activeFromSec?: number;
    activeToSec?: number;
    tone?: AccentTone;
  };
}

export interface CaptionSafeZone {
  text: string;
  subtext?: string;
  /** Enforced >= 0.64 of viewport height. */
  yStartNorm?: number;
  /** Enforced <= 0.94 of viewport height. */
  yEndNorm?: number;
  highlightToken?: string;
  highlightTone?: AccentTone;
}

export interface ScenePaletteSpec {
  bgTop: string;
  bgBottom: string;
  horizonFog: string;
  terrainFar: string;
  terrainMid: string;
  terrainFg: string;
  accentFriendly: string;
  accentHostile: string;
  accentTelemetry: string;
}

export interface LightingSpec {
  /** Directional key light azimuth in degrees (0 = right, -90 = top, -135 = top-left). */
  keyAngleDeg?: number;
  /** Film grain overlay opacity (0..0.12). */
  grainOpacity?: number;
  /** Radial edge vignette opacity (0..0.75). */
  vignetteOpacity?: number;
  /** Atmospheric horizon haze opacity (0..0.6). */
  fogOpacity?: number;
}

export interface SceneSpec {
  id: string;
  version: '1.0';
  seed: number;
  durationSec: number;
  palette?: Partial<ScenePaletteSpec>;
  lighting?: LightingSpec;
  camera: CameraSpec;
  layers: LayerSpec[];
  entities: EntitySpec[];
  intercepts: InterceptEvent[];
  hud: HudSpec;
  caption?: CaptionSafeZone;
}

export interface ResolvedLayout {
  viewport: {
    width: number;
    height: number;
    aspectRatio: number;
  };
  /** Visual artwork & action zone strictly constrained to y <= 0.60 * height. */
  visualStage: {
    x: number;
    y: number;
    width: number;
    height: number;
    maxY: number;
    /** Canonical ground baseline inside visualStage (pixels from canvas top). */
    groundBaselineY: number;
  };
  /** Top-right-only TIME // LOCATION HUD safe box (x <= 1040 on 1080px width). */
  hudBox: {
    minX: number;
    maxX: number;
    topY: number;
    maxY: number;
    width: number;
  };
  /** Clean caption band strictly below y = 0.64 * height. */
  captionZone: {
    x: number;
    yStart: number;
    yEnd: number;
    width: number;
    height: number;
  };
  /** Scale multiplier relative to canonical 1080px width. */
  unitScale: number;
}

export interface RenderFrameDiagnostics {
  sceneId: string;
  tSec: number;
  layout: ResolvedLayout;
  activeIntercepts: Array<{
    id: string;
    phase: 'pre_launch' | 'in_flight' | 'impact';
    projectileDistanceToTargetPx: number;
    impactPointPx: { x: number; y: number };
  }>;
  groundedEntities: Array<{
    id: string;
    yPx: number;
    groundYPx: number;
  }>;
  cutEnvelope: number;
  activeCameraMode: CameraMode;
  modeTransitionBlend: number;
  shakeOffsetPx: { x: number; y: number; rotRad: number };
}
