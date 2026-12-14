export type ScenarioId =
  | 'city_skyline'
  | 'hormuz'
  | 'taiwan'
  | 'antarctica'
  | 'ladakh';

export type OpticsMode = 'TAC_COLOR' | 'FLIR_WHOT' | 'NVG_GREEN';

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
    | 'ice_ridge';
  scale: number;
  flip: boolean;
  hp: number;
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
  | 'water_splash';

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
