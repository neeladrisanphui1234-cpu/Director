export type ScenarioId =
  | 'city_skyline'
  | 'hormuz'
  | 'taiwan'
  | 'antarctica'
  | 'ladakh';

export type StylePreset =
  | 'BORDERLANDS_INK'
  | 'WAR_DOC_MUTED'
  | 'BLOOD_DRAGON_NEON'
  | 'FLIR_RECON';

export const STYLE_PRESETS: Array<{
  id: StylePreset;
  label: string;
  shortLabel: string;
  description: string;
  swatches: [string, string, string];
}> = [
  {
    id: 'BORDERLANDS_INK',
    label: 'Borderlands Ink',
    shortLabel: 'Ink Cel',
    description: 'Bold dark ink outlines, 3-band cel shading, comic halftone accents',
    swatches: ['#090d16', '#38bdf8', '#f59e0b'],
  },
  {
    id: 'WAR_DOC_MUTED',
    label: 'War Doc Muted',
    shortLabel: 'Doc Muted',
    description: 'Desaturated slate/ash grade, warm amber lamps & blasts, soft vignette',
    swatches: ['#334155', '#94a3b8', '#f59e0b'],
  },
  {
    id: 'BLOOD_DRAGON_NEON',
    label: 'Blood Dragon Neon',
    shortLabel: 'Synth Neon',
    description: '#0b0320 synth night sky, cyan/magenta horizon grid, neon rim & CRT scanlines',
    swatches: ['#0b0320', '#00f5ff', '#ff2a85'],
  },
  {
    id: 'FLIR_RECON',
    label: 'FLIR Recon',
    shortLabel: 'FLIR Recon',
    description: 'High-contrast monochrome/amber thermal signatures & clean recon reticle HUD',
    swatches: ['#0a0e14', '#ffb020', '#f8fafc'],
  },
];

export type ForgeMapId =
  | 'CITY_SKYLINE'
  | 'MOUNTAIN_RIDGE'
  | 'DESERT_CORRIDOR'
  | 'COASTAL_BEACHHEAD'
  | 'NAVAL_STRAIT'
  | 'ARCTIC_OUTPOST';

export type ForgeUnitPreset =
  | 'TANK_COLUMN'
  | 'MLRS_BATTERY'
  | 'SAM_BATTERY'
  | 'INFANTRY_MARCH'
  | 'AMPHIBIOUS_LANDING'
  | 'JET_STRIKE_FLIGHT'
  | 'HELO_FAST_ROPE'
  | 'SUB_TORPEDO_SALVO';

export type ForgeStagePhase = 'IDLE' | 'DEPLOY' | 'AIM' | 'FIRE' | 'IMPACT';

export interface ForgeVignetteState {
  active: boolean;
  mapId: ForgeMapId;
  unitA: ForgeUnitPreset;
  unitB: ForgeUnitPreset;
  phase: ForgeStagePhase;
  timer: number;
}

export const FORGE_MAPS: Array<{ id: ForgeMapId; label: string; scenarioId: ScenarioId }> = [
  { id: 'CITY_SKYLINE', label: 'City Skyline', scenarioId: 'city_skyline' },
  { id: 'MOUNTAIN_RIDGE', label: 'Mountain Ridge', scenarioId: 'ladakh' },
  { id: 'DESERT_CORRIDOR', label: 'Desert Corridor', scenarioId: 'ladakh' },
  { id: 'COASTAL_BEACHHEAD', label: 'Coastal Beachhead', scenarioId: 'taiwan' },
  { id: 'NAVAL_STRAIT', label: 'Naval Strait', scenarioId: 'hormuz' },
  { id: 'ARCTIC_OUTPOST', label: 'Arctic Outpost', scenarioId: 'antarctica' },
];

export const FORGE_UNITS: Array<{ id: ForgeUnitPreset; label: string; shortLabel: string }> = [
  { id: 'TANK_COLUMN', label: 'Tank Column', shortLabel: 'Tanks' },
  { id: 'MLRS_BATTERY', label: 'MLRS Battery', shortLabel: 'MLRS' },
  { id: 'SAM_BATTERY', label: 'SAM Battery', shortLabel: 'SAMs' },
  { id: 'INFANTRY_MARCH', label: 'Infantry March', shortLabel: 'Infantry' },
  { id: 'AMPHIBIOUS_LANDING', label: 'Amphibious Landing', shortLabel: 'Amphib' },
  { id: 'JET_STRIKE_FLIGHT', label: 'Jet Strike Flight', shortLabel: 'Jets' },
  { id: 'HELO_FAST_ROPE', label: 'Helo Fast-Rope', shortLabel: 'Helos' },
  { id: 'SUB_TORPEDO_SALVO', label: 'Sub Torpedo Salvo', shortLabel: 'Subs' },
];

export type OpticsMode = 'TAC_COLOR' | 'FLIR_WHOT' | 'NVG_GREEN';

export type BeatGrade = 'STANDARD' | 'NVG_GREEN' | 'FLIR_WHOT' | 'NOIR_BORDER';

export type CameraMode =
  | 'PAN_CLASH'
  | 'TACTICAL_MAP'
  | 'TRENCH_POV'
  | 'MISSILE_TRACK'
  | 'LOCKED_WIDE'
  | 'BIRDS_EYE_OVERWATCH'
  | 'TANK_TURRET_GIMBAL'
  | 'SHELL_FOLLOW_CAM'
  | 'JET_CLOSEUP'
  | 'SOLDIER_RUN_RELOAD';

export type SceneEnvironmentKind =
  | 'air'
  | 'mountain'
  | 'desert'
  | 'ocean'
  | 'urban'
  | 'bunker'
  | 'war_room'
  | 'domestic'
  | 'space';

export type SceneActorKind =
  | 'person'
  | 'soldier'
  | 'civilian'
  | 'jet'
  | 'tank'
  | 'sam'
  | 'missile'
  | 'ship'
  | 'sub'
  | 'radar'
  | 'chopper';

export interface SceneSpecActor {
  kind: SceneActorKind;
  faction?: 'blue' | 'red' | string;
  xNorm?: number;
  yNorm?: number;
  scale?: number;
  flip?: boolean;
  action?: 'idle' | 'walk' | 'march' | 'fire' | 'launch' | 'stir' | 'sweep' | 'wave' | 'aim';
  carry?: 'rifle' | 'flag' | 'none';
}

export type SceneFxKind =
  | 'explosion'
  | 'smoke'
  | 'radar_sweep'
  | 'steam'
  | 'tracers'
  | 'shockwave'
  | 'flares'
  | 'searchlight';

export interface SceneSpec {
  environment?: SceneEnvironmentKind;
  light?: 'day' | 'dawn' | 'dusk' | 'night' | 'thermal' | 'storm' | 'deep' | 'overcast';
  actors?: SceneSpecActor[];
  fx?: SceneFxKind[];
  camera?: CameraMode | string;
  cinematography?: string;
  label?: string;
  subtitle?: string;
}

export type HistoricalEra = 'WWI' | 'WWII' | 'MODERN';
export type AspectRatioMode = '9:16' | '16:9';
export type RenderMode = '2D' | '3D';
export type CameraPresetMode =
  | 'default'
  | 'gta_orbit'
  | 'fender_cam'
  | 'low_chase'
  | 'gunship_overhead'
  | 'impact_whip';

export type VisualFilterMode =
  | 'none'
  | 'nvg_green'
  | 'thermal_flir'
  | 'gritty_16mm'
  | 'comic_contrast'
  | 'desaturated_flashback';

export type MaterialDebrisStyle =
  | 'sand_clods'
  | 'concrete_chunks'
  | 'glass_shards'
  | 'steel_sparks'
  | 'water_plume';

export type CaptionPositionMode = 'top' | 'bottom';

export type AmbientTailMode = 'none' | 'fire_burn' | 'rain_storm';

export type SfxTier = 1 | 2 | 3;

export function getCanvasDimensions(aspectRatio: AspectRatioMode = '9:16'): {
  width: number;
  height: number;
} {
  return aspectRatio === '16:9'
    ? { width: 1920, height: 1080 }
    : { width: 1080, height: 1920 };
}

export type MapUnitKind = 'troop_jet' | 'missile' | 'carrier' | 'radar_sweep';

export interface MapSpec {
  from: string;
  to: string;
  unit?: MapUnitKind;
  label?: string;
  /** Optional intermediate regions or [lon, lat] waypoints for smooth spline camera pans. */
  waypoints?: Array<string | [number, number]>;
  /** Draw glowing animated History-Lore flanking pincer arrows along the assault corridor. */
  pincers?: boolean;
  /** Draw animated dashed contested frontline arc (or custom [lon, lat] / region polyline). */
  frontline?: boolean | Array<string | [number, number]>;
  /** Optional zoom multiplier (0.55 - 1.85) for globe framing. */
  zoomLevel?: number;
}

export interface NewspaperSpec {
  masthead?: string;
  edition?: string;
  dateline?: string;
  headline: string;
  subhead?: string;
  sideHeading?: string;
  sideBody?: string;
  bodyLeft?: string;
  bodyRight?: string;
  photoCaption?: string;
  stamp?: string;
}

export type ChartKind = 'bar_duel' | 'escalation_meter' | 'timeline_rise';

export interface ChartBarItem {
  label: string;
  value: number;
  maxValue?: number;
  unit?: string;
  color?: string;
  faction?: 'blue' | 'red' | 'neutral';
}

export interface ChartSpec {
  kind: ChartKind;
  title: string;
  subtitle?: string;
  unit?: string;
  items?: ChartBarItem[];
  level?: number;
  footnote?: string;
}

export type DropTool =
  | 'infantry'
  | 'tank'
  | 'sam_dome'
  | 'drone_swarm'
  | 'nuclear_silo'
  | 'tactical_nuke';

export type TacticalPresetId =
  | 'armor_column'
  | 'infantry_wave'
  | 'drone_blitz'
  | 'air_assault'
  | 'sam_umbrella';

export type Faction = 'blue' | 'red';

export type FighterSilhouette =
  | 'delta_canard'
  | 'twin_flanker'
  | 'stealth_chine'
  | 'canard_stealth'
  | 'light_multirole';

export type BomberSilhouette = 'b2_flying_wing' | 'tu160_variable' | 'stealth_delta';

export type TankSilhouette =
  | 'arjun_t90'
  | 'alkhalid_wedge'
  | 'abrams_angular'
  | 'ztz_wedge'
  | 't90m_relikt'
  | 't14_armata';

export type SamSilhouette =
  | 'akash_tri_rail'
  | 'hq9_quad_canister'
  | 'patriot_box_array'
  | 's400_quad_tel';

export type MissileSilhouette =
  | 'brahmos_ramjet'
  | 'babur_cruise'
  | 'jassm_stealth'
  | 'df21_biconic'
  | 'kalibr_slender';

export type ShipSilhouette =
  | 'vikrant_ski_carrier'
  | 'ford_flat_carrier'
  | 'type055_stealth_ddg'
  | 'patrol_frigate';

export type SubSilhouette = 'borei_humpback' | 'attack_teardrop';

export interface HardwareLoadoutOverride {
  fighter?: FighterSilhouette;
  bomber?: BomberSilhouette;
  tank?: TankSilhouette;
  sam?: SamSilhouette;
  missile?: MissileSilhouette;
  ship?: ShipSilhouette;
  sub?: SubSilhouette;
}

export interface FactionTheme {
  id: string;
  name: string;
  primary: string;
  highlight: string;
  shadow: string;
  armor: string;
  armorHighlight: string;
  armorShadow: string;
  visor: string;
  tracer: string;
  hardware?: HardwareLoadoutOverride;
}

export type UnitKind =
  | 'rifleman'
  | 'tank_light'
  | 'tank_heavy'
  | 'mortar'
  | 'rocket'
  | 'bunker'
  | 'aa_turret'
  | 'drone'
  | 'chopper'
  | 'paratrooper'
  | 'sam_dome'
  | 'nuclear_silo'
  | 'warship'
  | 'coastal_battery'
  | 'fighter_jet';

export interface ScenarioPalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  horizonGlow: string;
  farRidge: string;
  midRidge: string;
  nearTerrain: string;
  groundTop: string;
  groundMid: string;
  groundDeep: string;
  subterranean: string;
  ambientParticleColor: string;
  accentLight: string;
  fogColor: string;
}

export interface MapTargetPin {
  id: string;
  label: string;
  sector: string;
  worldX: number;
  mapYOffset: number;
  targetCameraMode: CameraMode;
  heroCutscene?: HeroCutsceneKind;
}

export interface ScenarioMapConfig {
  theaterLabel: string;
  coordsLabel: string;
  gridOrigin: string;
  landColor: string;
  landElevColor: string;
  waterColor: string;
  contourColor: string;
  roadColor: string;
  blueSectorLabel: string;
  redSectorLabel: string;
  targetPins: MapTargetPin[];
}

export interface ScenarioConfig {
  id: ScenarioId;
  name: string;
  subtitle: string;
  durationSec: number;
  windX: number;
  weather: 'snow' | 'rain' | 'embers' | 'dust' | 'sea_spray' | 'city_ash';
  groundBaseY: number;
  hasOceanChannel?: boolean;
  palette: ScenarioPalette;
  mapConfig: ScenarioMapConfig;
}

export interface DestructibleBuilding {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  floors: number;
  style: 'tower' | 'block' | 'dome_hall' | 'radar_outpost' | 'coastal_bunker';
  hp: number;
  maxHp: number;
  collapsing: boolean;
  collapseProgress: number; // 0 -> 1
  tilt: number;
  windowSeed: number;
}

export interface RoadCar {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  airborne: boolean;
  dir: 1 | -1;
  color: string;
  width: number;
  alive: boolean;
}

export interface CalloutBubble {
  id: number;
  x: number;
  y: number;
  text: string;
  faction: Faction;
  life: number;
  maxLife: number;
}

export interface TerrainProp {
  id: number;
  x: number;
  y: number;
  kind:
    | 'sandbag'
    | 'rock'
    | 'trench'
    | 'radar_dome'
    | 'blast_wall'
    | 'dragons_teeth'
    | 'burning_wreck'
    | 'ice_ridge'
    | 'hangar'
    | 'radar_dish'
    | 'flag_pole';
  scale: number;
  flip: boolean;
  hp: number;
  /** Optional continuous state parameters (e.g. door open progress, radar angle, flag hoist 0..1) */
  stateValue?: number;
  accent?: boolean;
}

export interface Crater {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

export interface Unit {
  id: number;
  faction: Faction;
  kind: UnitKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  alive: boolean;
  deathTimer: number;
  ragdollSpin: number;
  ragdollAngle: number;
  aimAngle: number;
  turretAngle: number;
  recoil: number;
  reloadProgress: number; // 0 = ready, >0 = reloading
  muzzleFlashTimer: number;
  fireCooldown: number;
  burstRemaining: number;
  burstCooldown: number;
  walkPhase: number;
  rotorPhase: number;
  crouching: boolean;
  crouchBlend: number;
  targetId: number | null;
  preferredRange: number;
  moveSpeed: number;
  hitFlash: number;
  scale: number;
  parachuteOpen: boolean;
  hoverPhase: number;
  diveLocked: boolean;
  stateTimer: number;
  // Silo & SAM Dome articulation
  hatchOpen: number; // 0..1
  siloArmed: boolean;
  siloCooldown: number;
  panicRunning?: boolean;
  calloutCooldown: number;
  magEjectedThisReload?: boolean;
  bankAngle?: number;
  flareCooldown?: number;
  afterburnerPulse?: number;
  barrelHeat?: number;
  isSubmarine?: boolean;
  isMlrs?: boolean;
  /** Ordnance visibly mounted under belly pylon prior to physical release */
  carriedOrdnance?: 'lgb_paveway' | null;
  /** Optional explicit pitch/tilt angle (radians) overriding velocity heuristic */
  customTilt?: number;
  /** Optional role tag used by continuous scripted levels */
  kargilRole?: string;
}

export type ProjectileKind =
  | 'bullet'
  | 'tracer_red'
  | 'tracer_cyan'
  | 'shell'
  | 'mortar'
  | 'rocket'
  | 'sam_interceptor'
  | 'aa_missile'
  | 'flak_burst'
  | 'lgb_bomb'
  | 'ballistic_nuke';

export interface Projectile {
  id: number;
  faction: Faction;
  kind: ProjectileKind;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  gravity: number;
  damage: number;
  blastRadius: number;
  age: number;
  maxAge: number;
  targetId: number | null;
  targetX?: number;
  targetY?: number;
  smokeTimer: number;
  alive: boolean;
  isNuclear?: boolean;
}

export type ParticleKind =
  | 'fire'
  | 'fire_core'
  | 'smoke'
  | 'spark'
  | 'debris'
  | 'snow_puff'
  | 'water_splash'
  | 'muzzle_cone';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  endSize: number;
  life: number;
  maxLife: number;
  color: string;
  outline: boolean;
  gravity: number;
  rotation: number;
  rotSpeed: number;
  kind: ParticleKind;
  isBouncy?: boolean;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
  elliptical: boolean;
}

export interface ShellCasing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  life: number;
  maxLife: number;
  size: number;
}

export interface DroppedMag {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface DecoyFlare {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  trailTimer: number;
}

export interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  length: number;
}

export interface BattleCamera {
  x: number;
  y: number;
  zoom: number;
  targetX: number;
  targetY: number;
  targetZoom: number;
  trauma: number;
  shakeX: number;
  shakeY: number;
  shakeAngle: number;
  screenFlash: number;
  screenFlashColor: string;
  aberration: number;
  hitStopFrames: number;
  rgbSplitFrames: number;
  rgbSplitPx: number;
  timeScale: number;
  macroLockTimer: number;
  shellFollowHoldTimer: number;
  tankCycleLockTimer: number;
  macroTargetProjectileId: number | null;
  macroSourceUnitId: number | null;
  soldierFocusUnitId: number | null;
  jetFocusUnitId: number | null;
  impactInkFrames: number;
  impactInkX: number;
  impactInkY: number;
}

export interface DynamicLight {
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  isBlast: boolean;
}

export interface PendingDecal {
  kind: 'tread' | 'crater' | 'scorch' | 'wreck';
  x: number;
  y: number;
  radius: number;
  angle?: number;
}

export interface XRayPenetrationState {
  active: boolean;
  timer: number;
  duration: number;
  targetX: number;
  targetY: number;
  faction: Faction;
  spall: Array<{ x: number; y: number; vx: number; vy: number }>;
}

export type SequencePhase =
  | 'IDLE'
  | 'ACT1_BUNKER'
  | 'ACT2_ASCENT'
  | 'ACT3_REENTRY'
  | 'ACT4_OBLITERATION';

export interface NukeSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface SustainedSequenceState {
  active: boolean;
  phase: SequencePhase;
  timer: number; // 0.0 -> 8.0 total sequence time
  phaseTimer: number; // time within current act
  targetX: number;
  impactX: number;
  impactY: number;
  // Act 1 Bunker Cutaway state
  keysTurned: number; // 0..3
  launchSlammed: boolean;
  hexScrollSeed: number;
  bunkerSparks: NukeSpark[];
  // Act 2 & 3 Flight state
  missileY: number; // altitude progress 0..1
  stageSeparated: boolean;
  boosterOffsetX: number;
  boosterOffsetY: number;
  boosterAngle: number;
  warheadPitch: number;
  // Act 4 Obliteration state
  whiteFlashAlpha: number;
  obliterated: boolean;
  scorchedGround: boolean;
  craterRadius: number;
  shockwallRadius: number;
  glitchTimer: number;
  klaxonCooldown: number;
  roarTriggered: boolean;
  sepTriggered: boolean;
  whistleTriggered: boolean;
  oblitSfxTriggered: boolean;
  boomSfxTriggered: boolean;
  callout1Ptt: boolean;
  callout2Ptt: boolean;
}

export type HeroCutsceneMode = 'OFF' | 'COOLDOWN_12S' | 'MANUAL_ONLY';

export type HeroCutsceneKind =
  | 'IDLE'
  | 'CHOPPER_MAYDAY'
  | 'SHIP_SINKING'
  | 'SATELLITE_ORBIT_LOCK'
  | 'TANK_INTERIOR_CREW'
  | 'MEDIC_CPR_EVAC'
  | 'SOLDIER_ADVANCE_RELOAD';

export interface HeroCutsceneState {
  active: boolean;
  kind: HeroCutsceneKind;
  timer: number;
  duration: number;
  targetUnitId: number | null;
  targetX: number;
  targetY: number;
  faction: Faction;
  sparks: NukeSpark[];
  crashSpawned: boolean;
  beepCooldown: number;
  rotorCooldown: number;
  rotorStep: number;
  squelchTriggered: boolean;
  klaxonCooldown: number;
  waterSfxTriggered: boolean;
  callout1Ptt: boolean;
  callout2Ptt: boolean;
  crackleCooldown: number;
  cue1Done?: boolean;
  cue2Done?: boolean;
  cue3Done?: boolean;
  cue4Done?: boolean;
}

export type SfxCueType =
  | 'cannon_fire'
  | 'gun_burst'
  | 'reload_click'
  | 'jet_missile'
  | 'explosion'
  | 'nuke_flash'
  | 'nuke_boom'
  | 'chopper_mayday'
  | 'ship_hit'
  | 'klaxon'
  | 'breech_slam'
  | 'orbit_lock'
  | 'medic_evac';

export interface SfxCue {
  t: number;
  type: SfxCueType;
}

export interface TelemetryFrame {
  frame: number;
  timeSec: number;
  camX: number;
  camY: number;
  zoom: number;
  blueAlive: number;
  redAlive: number;
  projectiles: number;
  explosions: number;
  sequencePhase: SequencePhase;
  heroCutscene: HeroCutsceneKind;
}

export interface ClipTelemetry {
  version: string;
  biomeId: ScenarioId;
  biomeName: string;
  cameraMode: CameraMode;
  opticsMode?: OpticsMode;
  fps: number;
  totalFrames: number;
  durationSec: number;
  recordedAt: string;
  sfx_cues: SfxCue[];
  telemetry_025s: TelemetryFrame[];
  frames: TelemetryFrame[];
}

export interface CapturedClip {
  id: string;
  scenarioId: ScenarioId;
  scenarioName: string;
  cameraMode: CameraMode;
  opticsMode?: OpticsMode;
  shotTag?: string;
  createdAt: number;
  durationSec: number;
  sizeBytes: number;
  blob: Blob;
  url: string;
  thumbnailUrl: string;
  autoCaptured: boolean;
  extension: 'mp4' | 'webm';
  fps: number;
  telemetry: ClipTelemetry;
}

export interface MapZoomTransitionState {
  active: boolean;
  progress: number;
  duration: number;
  pinId: string;
  pinLabel: string;
  pinX: number;
  pinYOffset: number;
  targetCameraMode: CameraMode;
  heroCutscene?: HeroCutsceneKind;
}

export interface SimHudSnapshot {
  scenarioId: ScenarioId;
  scenarioName: string;
  scenarioSubtitle: string;
  cameraMode: CameraMode;
  opticsMode: OpticsMode;
  stylePreset?: StylePreset;
  forgeActive?: boolean;
  forgePhase?: ForgeStagePhase;
  forgeMapId?: ForgeMapId;
  scenarioElapsed: number;
  scenarioDuration: number;
  blueAlive: number;
  redAlive: number;
  intensity: number;
  sequenceActive: boolean;
  sequencePhase: SequencePhase;
  heroCutsceneMode: HeroCutsceneMode;
  heroCutsceneActive: boolean;
  heroCutsceneKind: HeroCutsceneKind;
  heroCutsceneCooldown: number;
  mapTransitionActive?: boolean;
}

export type OutcomeVariant =
  | 'auto'
  | 'lock'
  | 'pass_by'
  | 'intercepted'
  | 'direct_hit'
  | 'miss'
  | 'abort_pre_impact';

export interface CoalitionConfig {
  /** ISO country codes fighting together on Slot A (e.g. ['JP', 'KR', 'US']). */
  coalitionA?: string[];
  /** ISO country codes fighting together on Slot B (e.g. ['KP', 'CN', 'RU']). */
  coalitionB?: string[];
  /** Which coalition is the active attacker in the current beat (defaults to 'B'). */
  attackerSide?: 'A' | 'B';
}
