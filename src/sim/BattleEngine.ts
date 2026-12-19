import { SoundEngine } from '../audio/SoundEngine';
import { DEFAULT_FACTION_THEMES } from './factionThemes';
import {
  KARGIL_DURATION_SEC,
  KARGIL_WORLD_W,
  KargilLevelController,
  getKargilTerrainY,
  type ContinuousCampaignId,
  type ContinuousLevelController,
  type KargilEngineHost,
  type KargilLaserDesignator,
} from './KargilLevel';
import {
  LONGEWALA_DURATION_SEC,
  LONGEWALA_WORLD_W,
  LongewalaLevelController,
  getLongewalaTerrainY,
} from './LongewalaLevel';
import { SCENARIOS, SCENARIO_ORDER } from './scenarios';
import {
  FORGE_MAPS,
  type BattleCamera,
  type CalloutBubble,
  type CameraMode,
  type Crater,
  type DecoyFlare,
  type DestructibleBuilding,
  type DropTool,
  type DroppedMag,
  type DynamicLight,
  type Faction,
  type FactionTheme,
  type ForgeMapId,
  type ForgeUnitPreset,
  type ForgeVignetteState,
  type HeroCutsceneKind,
  type HeroCutsceneMode,
  type HeroCutsceneState,
  type MapTargetPin,
  type MapZoomTransitionState,
  type OpticsMode,
  type Particle,
  type PendingDecal,
  type Projectile,
  type RoadCar,
  type ScenarioConfig,
  type ScenarioId,
  type SfxCueType,
  type ShellCasing,
  type Shockwave,
  type SimHudSnapshot,
  type StylePreset,
  type SustainedSequenceState,
  type TacticalPresetId,
  type TerrainProp,
  type Unit,
  type UnitKind,
  type WeatherParticle,
  type XRayPenetrationState,
} from './types';

export const CANVAS_W = 1080;
export const CANVAS_H = 1920;
export const WORLD_W = 3600;
export const CAMERA_PIVOT_Y = 660;

const CALLOUT_PHRASES = [
  'CONTACT!',
  'SUPPRESSING!',
  'MOVING UP!',
  'RELOADING!',
  'ARMOR AHEAD!',
  'TAKING FIRE!',
];

export class BattleEngine {
  public scenarioIndex = 0;
  public scenario: ScenarioConfig = SCENARIOS[SCENARIO_ORDER[0]];
  public cameraMode: CameraMode = 'PAN_CLASH';
  public opticsMode: OpticsMode = 'TAC_COLOR';
  public stylePreset: StylePreset = 'BORDERLANDS_INK';
  public forgeState: ForgeVignetteState = {
    active: false,
    mapId: 'MOUNTAIN_RIDGE',
    unitA: 'TANK_COLUMN',
    unitB: 'SAM_BATTERY',
    phase: 'IDLE',
    timer: 0,
  };
  public scenarioElapsed = 0;
  public wipeoutHoldTimer = 0;
  public transitionFlash = 0;
  public explosionCountThisFrame = 0;
  public sfxCuesThisFrame: SfxCueType[] = [];

  public units: Unit[] = [];
  public projectiles: Projectile[] = [];
  public particles: Particle[] = [];
  public shockwaves: Shockwave[] = [];
  public casings: ShellCasing[] = [];
  public droppedMags: DroppedMag[] = [];
  public decoyFlares: DecoyFlare[] = [];
  public craters: Crater[] = [];
  public props: TerrainProp[] = [];
  public buildings: DestructibleBuilding[] = [];
  public cars: RoadCar[] = [];
  public callouts: CalloutBubble[] = [];
  public weather: WeatherParticle[] = [];
  public dynamicLights: DynamicLight[] = [];
  public pendingDecals: PendingDecal[] = [];
  public decalGeneration = 0;
  public ewJamTimer = 0;
  public xrayPenetration: XRayPenetrationState = {
    active: false,
    timer: 0,
    duration: 0.8,
    targetX: 0,
    targetY: 0,
    faction: 'red',
    spall: [],
  };

  public sequence: SustainedSequenceState = {
    active: false,
    phase: 'IDLE',
    timer: 0,
    phaseTimer: 0,
    targetX: 1860,
    impactX: 1860,
    impactY: 970,
    keysTurned: 0,
    launchSlammed: false,
    hexScrollSeed: 0,
    bunkerSparks: [],
    missileY: 0,
    stageSeparated: false,
    boosterOffsetX: 0,
    boosterOffsetY: 0,
    boosterAngle: 0,
    warheadPitch: 0,
    whiteFlashAlpha: 0,
    obliterated: false,
    scorchedGround: false,
    craterRadius: 0,
    shockwallRadius: 0,
    glitchTimer: 0,
    klaxonCooldown: 0,
    roarTriggered: false,
    sepTriggered: false,
    whistleTriggered: false,
    oblitSfxTriggered: false,
    boomSfxTriggered: false,
    callout1Ptt: false,
    callout2Ptt: false,
  };

  public camera: BattleCamera = {
    x: WORLD_W / 2,
    y: CAMERA_PIVOT_Y,
    zoom: 1.0,
    targetX: WORLD_W / 2,
    targetY: CAMERA_PIVOT_Y,
    targetZoom: 1.0,
    trauma: 0,
    shakeX: 0,
    shakeY: 0,
    shakeAngle: 0,
    screenFlash: 0,
    screenFlashColor: '#ffffff',
    aberration: 0,
    hitStopFrames: 0,
    rgbSplitFrames: 0,
    rgbSplitPx: 6,
    timeScale: 1.0,
    macroLockTimer: 0,
    macroTargetProjectileId: null,
    macroSourceUnitId: null,
    soldierFocusUnitId: null,
    jetFocusUnitId: null,
    shellFollowHoldTimer: 0,
    tankCycleLockTimer: 0,
    impactInkFrames: 0,
    impactInkX: 0,
    impactInkY: 0,
  };

  public heroCutsceneMode: HeroCutsceneMode = 'COOLDOWN_12S';
  public factionThemes: Record<Faction, FactionTheme> = {
    blue: DEFAULT_FACTION_THEMES.blue,
    red: DEFAULT_FACTION_THEMES.red,
  };
  public heroCutsceneCooldown = 0;
  public chopperMaydayTriggeredThisScenario = false;
  public heroCutscene: HeroCutsceneState = {
    active: false,
    kind: 'IDLE',
    timer: 0,
    duration: 5.0,
    targetUnitId: null,
    targetX: WORLD_W * 0.5,
    targetY: 420,
    faction: 'blue',
    sparks: [],
    crashSpawned: false,
    beepCooldown: 0,
    rotorCooldown: 0,
    rotorStep: 0,
    squelchTriggered: false,
    klaxonCooldown: 0,
    waterSfxTriggered: false,
    callout1Ptt: false,
    callout2Ptt: false,
    crackleCooldown: 0,
    cue1Done: false,
    cue2Done: false,
    cue3Done: false,
    cue4Done: false,
  };

  public mapZoomTransition: MapZoomTransitionState = {
    active: false,
    progress: 0,
    duration: 0.9,
    pinId: '',
    pinLabel: '',
    pinX: WORLD_W * 0.5,
    pinYOffset: 0,
    targetCameraMode: 'TANK_TURRET_GIMBAL',
  };

  public intensityScore = 0;
  public peakRecordedThisScenario = false;
  public autoCycleEnabled = true;
  public suppressStrayTracers = false;

  public worldWidth = WORLD_W;
  public weaponsHold = false;
  public kargilMode = false;
  public continuousCampaignId: ContinuousCampaignId | null = null;
  public kargilTime = 0;
  public kargilCaption = '';
  public kargilEndTitleLine1 = '26 JUL 1999';
  public kargilEndTitleLine2 = 'PEAKS RECLAIMED';
  public kargilLaser: KargilLaserDesignator = {
    active: false,
    fromX: 0,
    fromY: 0,
    toX: 0,
    toY: 0,
    pulse: 0,
  };
  public kargilSkyNightAlpha = 0;
  public kargilDawnAlpha = 0;
  public kargilEndCardAlpha = 0;

  private nextId = 1;
  private kargilController: ContinuousLevelController | null = null;
  private groundSamples: number[] = [];
  private reinforcementTimer = 0;
  private lastGunCueTime = -1;
  private sfxClock = 0;
  private camVelX = 0;
  private camVelY = 0;
  private camVelZoom = 0;
  private cameraModeTransition: {
    active: boolean;
    fromX: number;
    fromY: number;
    fromZoom: number;
    fromMode: CameraMode;
    toMode: CameraMode;
    elapsed: number;
    duration: number;
  } = {
    active: false,
    fromX: WORLD_W / 2,
    fromY: CAMERA_PIVOT_Y,
    fromZoom: 1.0,
    fromMode: 'PAN_CLASH',
    toMode: 'PAN_CLASH',
    elapsed: 0,
    duration: 0.72,
  };
  private sound: SoundEngine;
  private onScenarioChange?: (scenario: ScenarioConfig) => void;

  private estimateModeZoom(mode: CameraMode): number {
    switch (mode) {
      case 'LOCKED_WIDE':
      case 'TACTICAL_MAP':
        return 0.36;
      case 'BIRDS_EYE_OVERWATCH':
        return 0.62;
      case 'MISSILE_TRACK':
        return 0.9;
      case 'TRENCH_POV':
        return 1.25;
      case 'JET_CLOSEUP':
        return 2.15;
      case 'SOLDIER_RUN_RELOAD':
        return 2.45;
      case 'SHELL_FOLLOW_CAM':
        return 2.85;
      case 'TANK_TURRET_GIMBAL':
        return 3.1;
      case 'PAN_CLASH':
      default:
        return 1.04;
    }
  }

  constructor(sound: SoundEngine, onScenarioChange?: (scenario: ScenarioConfig) => void) {
    this.sound = sound;
    this.onScenarioChange = onScenarioChange;
    this.loadScenario(SCENARIO_ORDER[0]);
  }

  public isCloseUpCamera(mode: CameraMode = this.cameraMode): boolean {
    return (
      mode === 'TANK_TURRET_GIMBAL' ||
      mode === 'SHELL_FOLLOW_CAM' ||
      mode === 'SOLDIER_RUN_RELOAD' ||
      mode === 'JET_CLOSEUP'
    );
  }

  public getFrontlineNorm(): number {
    const active = this.units.filter((u) => u.alive);
    const blueUnits = active.filter((u) => u.faction === 'blue');
    const redUnits = active.filter((u) => u.faction === 'red');
    const maxBlueX = blueUnits.length ? Math.max(...blueUnits.map((u) => u.x)) : WORLD_W * 0.45;
    const minRedX = redUnits.length ? Math.min(...redUnits.map((u) => u.x)) : WORLD_W * 0.55;
    const frontlineX = (maxBlueX + minRedX) * 0.5;
    return Math.max(0.18, Math.min(0.82, frontlineX / WORLD_W));
  }

  public findMapPinAtCanvasPoint(canvasX: number, canvasY: number): MapTargetPin | null {
    const pins = this.scenario.mapConfig.targetPins;
    const mapScale = (CANVAS_W - 72) / WORLD_W;
    const mapLeft = (CANVAS_W - WORLD_W * mapScale) * 0.5;
    let best: MapTargetPin | null = null;
    let bestDist = 110;
    for (const pin of pins) {
      const px = mapLeft + pin.worldX * mapScale;
      const py = CAMERA_PIVOT_Y + pin.mapYOffset * 1.15;
      const d = Math.hypot(canvasX - px, canvasY - py);
      if (d < bestDist) {
        bestDist = d;
        best = pin;
      }
    }
    return best;
  }

  public triggerMapPinZoom(pinOrIndex: number | string | MapTargetPin = 0): void {
    const pins = this.scenario.mapConfig.targetPins;
    if (pins.length === 0) return;
    let pin: MapTargetPin | undefined;
    if (typeof pinOrIndex === 'number') {
      pin = pins[pinOrIndex % pins.length];
    } else if (typeof pinOrIndex === 'string') {
      pin = pins.find((p) => p.id === pinOrIndex) ?? pins[0];
    } else {
      pin = pinOrIndex;
    }
    if (!pin) return;

    this.mapZoomTransition = {
      active: true,
      progress: 0,
      duration: 0.9,
      pinId: pin.id,
      pinLabel: pin.label,
      pinX: pin.worldX,
      pinYOffset: pin.mapYOffset,
      targetCameraMode: pin.targetCameraMode,
      heroCutscene: pin.heroCutscene,
    };
    this.ensureCameraSubjectExists(pin.targetCameraMode);
    this.camera.x = pin.worldX;
    this.camera.targetX = pin.worldX;
    this.camera.zoom = Math.max(this.camera.zoom, 1.05);
  }

  public setCameraMode(
    mode: CameraMode,
    opts?: { instant?: boolean; durationSec?: number },
  ): void {
    const prevMode = this.cameraMode;
    this.cameraMode = mode;
    this.mapZoomTransition.active = false;
    if (mode !== 'SHELL_FOLLOW_CAM') {
      this.camera.timeScale = 1.0;
      this.camera.macroLockTimer = 0;
      this.camera.shellFollowHoldTimer = 0;
      this.camera.macroTargetProjectileId = null;
    }
    if (mode !== 'TANK_TURRET_GIMBAL') {
      this.camera.tankCycleLockTimer = 0;
    }
    this.ensureCameraSubjectExists(mode);

    if (!opts?.instant && prevMode !== mode && this.scenarioElapsed > 0.02) {
      const curZoom = Math.max(0.2, this.camera.zoom);
      const nextZoomGuess = Math.max(0.2, this.estimateModeZoom(mode));
      const zoomRatioLog = Math.abs(Math.log(nextZoomGuess / curZoom));
      const duration = opts?.durationSec ?? Math.max(0.55, Math.min(0.95, 0.5 + zoomRatioLog * 0.22));
      this.cameraModeTransition = {
        active: true,
        fromX: this.camera.x,
        fromY: this.camera.y,
        fromZoom: curZoom,
        fromMode: prevMode,
        toMode: mode,
        elapsed: 0,
        duration,
      };
      this.camVelX = 0;
      this.camVelY = 0;
      this.camVelZoom = 0;
    } else if (opts?.instant) {
      this.cameraModeTransition.active = false;
    }
  }

  public setOpticsMode(mode: OpticsMode): void {
    this.opticsMode = mode;
  }

  public setStylePreset(preset: StylePreset): void {
    this.stylePreset = preset;
  }

  public setSuppressStrayTracers(suppress: boolean): void {
    this.suppressStrayTracers = suppress;
    if (suppress) {
      this.projectiles = this.projectiles.filter(
        (p) => p.kind !== 'bullet' && p.kind !== 'tracer_red' && p.kind !== 'tracer_cyan',
      );
    }
  }

  private isStrayBulletSuppressed(): boolean {
    return (
      this.suppressStrayTracers ||
      this.cameraMode === 'TACTICAL_MAP' ||
      this.heroCutscene.active ||
      this.sequence.active ||
      (this.isCloseUpCamera() && this.cameraMode !== 'SOLDIER_RUN_RELOAD')
    );
  }

  private ensureCameraSubjectExists(mode: CameraMode): void {
    const active = this.units.filter((u) => u.alive);
    if (mode === 'JET_CLOSEUP') {
      const hasBlueJet = active.some((u) => u.faction === 'blue' && u.kind === 'fighter_jet');
      const hasRedJet = active.some((u) => u.faction === 'red' && u.kind === 'fighter_jet');
      if (!hasBlueJet) {
        const j = this.spawnUnit('blue', 'fighter_jet', 820, 350);
        this.camera.jetFocusUnitId = j.id;
      }
      if (!hasRedJet) {
        this.spawnUnit('red', 'fighter_jet', 2680, 390);
      }
      const focusJet = this.units.find((u) => u.alive && u.kind === 'fighter_jet');
      if (focusJet) this.camera.jetFocusUnitId = focusJet.id;
    } else if (mode === 'TANK_TURRET_GIMBAL' || mode === 'SHELL_FOLLOW_CAM') {
      let blueTank = active.find((u) => u.faction === 'blue' && (u.kind === 'tank_heavy' || u.kind === 'tank_light'));
      let redTank = active.find((u) => u.faction === 'red' && (u.kind === 'tank_heavy' || u.kind === 'tank_light'));
      if (!blueTank) {
        blueTank = this.spawnUnit('blue', 'tank_heavy', 1240);
        blueTank.fireCooldown = mode === 'SHELL_FOLLOW_CAM' ? 0.16 : 0.25;
      }
      if (!redTank) {
        redTank = this.spawnUnit('red', 'tank_heavy', 2160);
        redTank.fireCooldown = 0.65;
      }
      this.camera.macroSourceUnitId = blueTank.id;
      if (mode === 'SHELL_FOLLOW_CAM') {
        blueTank.fireCooldown = Math.min(blueTank.fireCooldown, 0.22);
      }
    } else if (mode === 'SOLDIER_RUN_RELOAD') {
      const blueSoldiers = active.filter((u) => u.faction === 'blue' && u.kind === 'rifleman');
      if (blueSoldiers.length === 0) {
        this.spawnUnit('blue', 'rifleman', 1320);
      }
      const redSoldiers = active.filter((u) => u.faction === 'red' && u.kind === 'rifleman');
      if (redSoldiers.length === 0) {
        this.spawnUnit('red', 'rifleman', 2080);
      }
      const lead =
        this.units.find((u) => u.alive && u.faction === 'blue' && u.kind === 'rifleman') ??
        this.units.find((u) => u.alive && u.kind === 'rifleman');
      if (lead) {
        this.camera.soldierFocusUnitId = lead.id;
        lead.reloadProgress = 0.92;
        lead.magEjectedThisReload = false;
      }
    }

    if (this.isCloseUpCamera(mode)) {
      this.applyCloseUpHeroThinning(mode);
    }
  }

  /** Auto-thin excess clutter & enforce clean Hero Duel spacing in close-up cameras */
  private applyCloseUpHeroThinning(mode: CameraMode): void {
    const protectedIds = new Set<number>();
    if (this.camera.macroSourceUnitId !== null) protectedIds.add(this.camera.macroSourceUnitId);
    if (this.camera.soldierFocusUnitId !== null) protectedIds.add(this.camera.soldierFocusUnitId);
    if (this.camera.jetFocusUnitId !== null) protectedIds.add(this.camera.jetFocusUnitId);

    const isTank = (k: UnitKind) => k === 'tank_heavy' || k === 'tank_light';
    const isSquad = (k: UnitKind) => k === 'rifleman' || k === 'paratrooper' || k === 'rocket' || k === 'mortar';
    const isSoldierOnlyCam = mode === 'SOLDIER_RUN_RELOAD';

    for (const faction of ['blue', 'red'] as const) {
      const factionAlive = this.units
        .filter((u) => u.alive && u.faction === faction)
        .sort((a, b) => {
          const ap = protectedIds.has(a.id) ? 1 : 0;
          const bp = protectedIds.has(b.id) ? 1 : 0;
          return bp - ap;
        });

      let tanksKept = 0;
      let squadKept = 0;
      let jetsKept = 0;
      let supportKept = 0;

      for (const u of factionAlive) {
        let keep = false;
        if (isSoldierOnlyCam) {
          // Keep max 2 spaced-out soldiers total on screen (1 blue vs 1 red, zero vehicle/air clutter)
          if (u.kind === 'rifleman' && squadKept < 1) {
            keep = true;
            squadKept += 1;
          }
        } else if (isTank(u.kind)) {
          if (tanksKept < 2 || protectedIds.has(u.id)) {
            keep = true;
            tanksKept += 1;
          }
        } else if (isSquad(u.kind)) {
          if (squadKept < 3 || protectedIds.has(u.id)) {
            keep = true;
            squadKept += 1;
          }
        } else if (u.kind === 'fighter_jet') {
          if (mode === 'JET_CLOSEUP' && (jetsKept < 1 || protectedIds.has(u.id))) {
            keep = true;
            jetsKept += 1;
          }
        } else if (u.kind === 'warship' || u.kind === 'nuclear_silo' || u.kind === 'sam_dome') {
          if (supportKept < 1) {
            keep = true;
            supportKept += 1;
          }
        } else if (u.kind === 'bunker' || u.kind === 'aa_turret' || u.kind === 'coastal_battery') {
          if (supportKept < 1) {
            keep = true;
            supportKept += 1;
          }
        }
        if (!keep) {
          u.alive = false;
          u.deathTimer = 99;
        }
      }
    }

    this.units = this.units.filter((u) => u.alive || u.deathTimer < 2.2);

    // Enforce Hero Duel horizontal spacing so tanks & squads never overlap/pile up
    const blueGround = this.units
      .filter((u) => u.alive && u.faction === 'blue' && u.kind !== 'drone' && u.kind !== 'chopper' && u.kind !== 'fighter_jet' && u.kind !== 'warship')
      .sort((a, b) => b.x - a.x);
    const redGround = this.units
      .filter((u) => u.alive && u.faction === 'red' && u.kind !== 'drone' && u.kind !== 'chopper' && u.kind !== 'fighter_jet' && u.kind !== 'warship')
      .sort((a, b) => a.x - b.x);

    const clampGroundX = (faction: Faction, rawX: number) => {
      let x = Math.max(120, Math.min(WORLD_W - 120, rawX));
      if (this.scenario.id === 'hormuz') {
        x = faction === 'blue' ? Math.min(760, x) : Math.max(2840, x);
      } else if (this.scenario.id === 'taiwan') {
        x = Math.max(1180, x);
      }
      return x;
    };

    if (this.scenario.id !== 'hormuz') {
      let blueCursor = Math.min(isSoldierOnlyCam ? 1360 : 1420, blueGround[0]?.x ?? 1380);
      for (const u of blueGround) {
        const minGap = isTank(u.kind) ? 145 : 68;
        u.x = clampGroundX('blue', Math.min(u.x, blueCursor));
        u.y = this.getGroundY(u.x);
        blueCursor = u.x - minGap;
      }

      let redCursor = Math.max(isSoldierOnlyCam ? 2120 : 2060, redGround[0]?.x ?? 2100);
      for (const u of redGround) {
        const minGap = isTank(u.kind) ? 145 : 68;
        u.x = clampGroundX('red', Math.max(u.x, redCursor));
        u.y = this.getGroundY(u.x);
        redCursor = u.x + minGap;
      }
    }
  }

  public setHeroCutsceneMode(mode: HeroCutsceneMode): void {
    this.heroCutsceneMode = mode;
  }

  public setFactionTheme(faction: Faction, theme: FactionTheme): void {
    this.factionThemes[faction] = theme;
  }

  public consumeSfxCues(): SfxCueType[] {
    const out = this.sfxCuesThisFrame.slice();
    this.sfxCuesThisFrame = [];
    return out;
  }

  private emitSfxCue(type: SfxCueType): void {
    if (!this.sfxCuesThisFrame.includes(type)) {
      this.sfxCuesThisFrame.push(type);
    }
  }

  public screenToWorldX(screenX: number): number {
    const worldX = this.camera.x + (screenX - CANVAS_W * 0.5) / this.camera.zoom;
    return Math.max(80, Math.min(WORLD_W - 80, worldX));
  }

  public getGroundY(x: number): number {
    if (this.kargilMode) {
      if (this.continuousCampaignId === 'SIM_LONGEWALA_1971') {
        return getLongewalaTerrainY(x, this.scenario.groundBaseY);
      }
      return getKargilTerrainY(x, this.scenario.groundBaseY);
    }
    const clampedX = Math.max(0, Math.min(this.worldWidth, x));
    const t = (clampedX / this.worldWidth) * (this.groundSamples.length - 1);
    const i0 = Math.floor(t);
    const i1 = Math.min(this.groundSamples.length - 1, i0 + 1);
    const frac = t - i0;
    return this.groundSamples[i0] * (1 - frac) + this.groundSamples[i1] * frac;
  }

  public isOceanAt(x: number): boolean {
    if (this.scenario.id === 'hormuz') {
      return x > 820 && x < 2780;
    }
    if (this.scenario.id === 'taiwan') {
      return x < 1120;
    }
    return false;
  }

  public nextScenario(): void {
    this.scenarioIndex = (this.scenarioIndex + 1) % SCENARIO_ORDER.length;
    this.loadScenario(SCENARIO_ORDER[this.scenarioIndex]);
  }

  public selectScenario(id: ScenarioId): void {
    const idx = SCENARIO_ORDER.indexOf(id);
    if (idx !== -1) {
      this.scenarioIndex = idx;
      this.loadScenario(id);
    }
  }

  public stopForgeMode(): void {
    if (!this.forgeState.active) return;
    this.forgeState.active = false;
    this.forgeState.phase = 'IDLE';
    this.forgeState.timer = 0;
    this.loadScenario(this.scenario.id);
  }

  public startForgeVignette(
    mapId: ForgeMapId,
    unitA: ForgeUnitPreset,
    unitB: ForgeUnitPreset,
    opts?: { cameraMode?: CameraMode; stylePreset?: StylePreset },
  ): void {
    const mapped = FORGE_MAPS.find((m) => m.id === mapId)?.scenarioId ?? 'ladakh';
    const idx = SCENARIO_ORDER.indexOf(mapped);
    if (idx !== -1) this.scenarioIndex = idx;

    this.forgeState = {
      active: true,
      mapId,
      unitA,
      unitB,
      phase: 'DEPLOY',
      timer: 0,
    };
    if (opts?.stylePreset) {
      this.stylePreset = opts.stylePreset;
    }

    this.loadScenario(mapped, { spawnForces: false, forgeMapId: mapId });
    this.spawnForgePreset('blue', unitA, mapId);
    this.spawnForgePreset('red', unitB, mapId);

    const resolvedCam = opts?.cameraMode ?? (
      unitA === 'JET_STRIKE_FLIGHT' || unitB === 'JET_STRIKE_FLIGHT'
        ? 'JET_CLOSEUP'
        : 'PAN_CLASH'
    );
    this.cameraMode = resolvedCam;
    this.mapZoomTransition.active = false;
    this.camera.x = WORLD_W * 0.5;
    this.camera.targetX = WORLD_W * 0.5;
    this.camera.zoom = resolvedCam === 'LOCKED_WIDE' ? 0.36 : 0.92;
    this.camera.targetZoom = this.camera.zoom;

    for (const u of this.units) {
      u.fireCooldown = Math.max(1.25, u.fireCooldown);
    }
    this.spawnCallout(WORLD_W * 0.5, this.scenario.groundBaseY - 190, 'FORGE // DEPLOYING', 'blue');
    this.onScenarioChange?.(this.scenario);
  }

  private spawnForgePreset(faction: Faction, preset: ForgeUnitPreset, mapId: ForgeMapId): void {
    const isBlue = faction === 'blue';
    const dir = isBlue ? 1 : -1;

    const clampLandX = (rawX: number): number => {
      let x = Math.max(140, Math.min(WORLD_W - 140, rawX));
      if (mapId === 'NAVAL_STRAIT') {
        x = isBlue ? Math.min(720, Math.max(200, x)) : Math.max(2880, Math.min(WORLD_W - 200, x));
      } else if (mapId === 'COASTAL_BEACHHEAD') {
        x = Math.max(1200, Math.min(WORLD_W - 200, x));
      }
      return x;
    };

    const anchorX = isBlue ? 1180 : 2420;
    const landAnchor = clampLandX(isBlue ? (mapId === 'NAVAL_STRAIT' ? 560 : anchorX) : (mapId === 'NAVAL_STRAIT' ? 3040 : anchorX));

    if (preset === 'TANK_COLUMN') {
      [0, -145, -290].forEach((off, idx) => {
        const tx = clampLandX(landAnchor + off * dir);
        this.spawnUnit(faction, idx === 0 ? 'tank_heavy' : 'tank_light', tx);
      });
    } else if (preset === 'MLRS_BATTERY') {
      [-60, -240].forEach((off) => {
        const mx = clampLandX(landAnchor + off * dir);
        const unit = this.spawnUnit(faction, 'coastal_battery', mx);
        unit.isMlrs = true;
        unit.preferredRange = 2400;
      });
      this.spawnUnit(faction, 'rifleman', clampLandX(landAnchor + 70 * dir));
    } else if (preset === 'SAM_BATTERY') {
      [-40, -230].forEach((off) => {
        this.spawnUnit(faction, 'sam_dome', clampLandX(landAnchor + off * dir));
      });
      this.spawnUnit(faction, 'aa_turret', clampLandX(landAnchor + 110 * dir));
    } else if (preset === 'INFANTRY_MARCH') {
      for (let i = 0; i < 5; i++) {
        this.spawnUnit(faction, 'rifleman', clampLandX(landAnchor - i * 82 * dir));
      }
      this.spawnUnit(faction, 'rocket', clampLandX(landAnchor - 125 * dir));
    } else if (preset === 'AMPHIBIOUS_LANDING') {
      const seaX =
        mapId === 'NAVAL_STRAIT'
          ? (isBlue ? 1120 : 2480)
          : mapId === 'COASTAL_BEACHHEAD'
            ? (isBlue ? 780 : 1020)
            : (isBlue ? 980 : 2620);
      this.spawnUnit(faction, 'warship', seaX);
      const beachX = clampLandX(isBlue ? (mapId === 'COASTAL_BEACHHEAD' ? 1240 : landAnchor) : landAnchor);
      this.spawnUnit(faction, 'tank_light', beachX);
      this.spawnUnit(faction, 'tank_light', clampLandX(beachX - 135 * dir));
      for (let i = 0; i < 3; i++) {
        this.spawnUnit(faction, 'rifleman', clampLandX(beachX + (i + 1) * 70 * dir));
      }
    } else if (preset === 'JET_STRIKE_FLIGHT') {
      const jx1 = isBlue ? 760 : 2840;
      const jx2 = isBlue ? 1040 : 2560;
      const j1 = this.spawnUnit(faction, 'fighter_jet', jx1, 310);
      const j2 = this.spawnUnit(faction, 'fighter_jet', jx2, 390);
      j1.flareCooldown = 0.25;
      j2.flareCooldown = 0.55;
      if (isBlue) this.camera.jetFocusUnitId = j1.id;
    } else if (preset === 'HELO_FAST_ROPE') {
      const baseH = isBlue ? 1040 : 2560;
      this.spawnUnit(faction, 'chopper', baseH, 360);
      this.spawnUnit(faction, 'chopper', baseH + 240 * dir, 410);
      for (let i = 0; i < 4; i++) {
        this.spawnUnit(faction, 'paratrooper', baseH + (i - 1.5) * 95, 450 + (i % 2) * 35);
      }
    } else if (preset === 'SUB_TORPEDO_SALVO') {
      const subBase =
        mapId === 'NAVAL_STRAIT'
          ? (isBlue ? 1080 : 2520)
          : mapId === 'COASTAL_BEACHHEAD'
            ? (isBlue ? 520 : 920)
            : (isBlue ? 1020 : 2580);
      const s1 = this.spawnUnit(faction, 'warship', subBase);
      const s2 = this.spawnUnit(faction, 'warship', subBase + 260 * dir);
      s1.isSubmarine = true;
      s2.isSubmarine = true;
      s1.preferredRange = 2200;
      s2.preferredRange = 2200;
    }
  }

  public startContinuousLevel(campaignId: ContinuousCampaignId): void {
    const isLongewala = campaignId === 'SIM_LONGEWALA_1971';
    const worldW = isLongewala ? LONGEWALA_WORLD_W : KARGIL_WORLD_W;
    const durationSec = isLongewala ? LONGEWALA_DURATION_SEC : KARGIL_DURATION_SEC;

    const idx = SCENARIO_ORDER.indexOf('ladakh');
    if (idx !== -1) this.scenarioIndex = idx;
    this.loadScenario('ladakh', { spawnForces: false });
    this.kargilMode = true;
    this.continuousCampaignId = campaignId;
    this.kargilTime = 0;
    this.kargilCaption = '';
    this.kargilEndTitleLine1 = isLongewala ? '05 DEC 1971' : '26 JUL 1999';
    this.kargilEndTitleLine2 = isLongewala ? 'LONGEWALA HELD' : 'PEAKS RECLAIMED';
    this.kargilLaser = { active: false, fromX: 0, fromY: 0, toX: 0, toY: 0, pulse: 0 };
    this.kargilSkyNightAlpha = isLongewala ? 1 : 0;
    this.kargilDawnAlpha = 0;
    this.kargilEndCardAlpha = 0;
    this.worldWidth = worldW;
    this.weaponsHold = true;
    this.autoCycleEnabled = false;
    this.props = [];
    this.buildings = [];
    this.cars = [];
    this.craters = [];
    this.units = [];
    this.projectiles = [];
    this.particles = [];
    this.shockwaves = [];
    this.decoyFlares = [];
    this.dynamicLights = [];
    this.callouts = [];
    this.pendingDecals = [];
    this.scenario = {
      ...SCENARIOS.ladakh,
      name: isLongewala ? 'LONGEWALA 1971 // THAR HOLD' : 'OP VIJAY // KARGIL 1999',
      subtitle: isLongewala ? 'CONTINUOUS 8800PX DESERT THEATER' : 'CONTINUOUS 9200PX THEATER',
      durationSec,
      groundBaseY: 980,
      weather: isLongewala ? 'dust' : SCENARIOS.ladakh.weather,
    };
    this.groundSamples = [];
    const count = 461;
    for (let i = 0; i < count; i++) {
      const wx = (i / (count - 1)) * worldW;
      this.groundSamples.push(
        isLongewala ? getLongewalaTerrainY(wx, 980) : getKargilTerrainY(wx, 980),
      );
    }
    this.initWeather();
    if (isLongewala) {
      const controller = new LongewalaLevelController();
      controller.resetAndPopulate(this as KargilEngineHost);
      this.kargilController = controller;
    } else {
      const controller = new KargilLevelController();
      controller.resetAndPopulate(this as KargilEngineHost);
      this.kargilController = controller;
    }
    this.cameraMode = 'PAN_CLASH';
    this.opticsMode = 'TAC_COLOR';
    this.stylePreset = 'BORDERLANDS_INK';
    this.cameraModeTransition.active = false;
    this.transitionFlash = 0;
    this.onScenarioChange?.(this.scenario);
  }

  public startKargilLevel(): void {
    this.startContinuousLevel('SIM_KARGIL_1999');
  }

  public startLongewalaLevel(): void {
    this.startContinuousLevel('SIM_LONGEWALA_1971');
  }

  public allocateId(): number {
    return this.nextId++;
  }

  public triggerExternalExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    attackerFaction: Faction,
    traumaBoost: number,
    heavy: boolean,
  ): void {
    this.detonateExplosion(x, y, radius, damage, attackerFaction, traumaBoost, false, heavy);
  }

  public spawnExternalMuzzleFlash(
    x: number,
    y: number,
    angle: number,
    size: number,
    color: string,
  ): void {
    this.spawnMuzzleFlash(x, y, angle, size, color);
  }

  public spawnExternalSmoke(x: number, y: number, size: number, color: string): void {
    this.spawnSmokePuff(x, y, size, color);
  }

  public spawnExternalDust(x: number, y: number, count: number): void {
    this.spawnDustBurst(x, y, count);
  }

  public triggerExternalHitStop(stopFrames: number, splitFrames: number, splitPx: number): void {
    this.triggerHitStopAndSplit(stopFrames, splitFrames, splitPx);
  }

  public loadScenario(
    id: ScenarioId,
    options?: { spawnForces?: boolean; forgeMapId?: ForgeMapId },
  ): void {
    this.kargilMode = false;
    this.continuousCampaignId = null;
    this.kargilController = null;
    this.kargilTime = 0;
    this.kargilCaption = '';
    this.kargilEndTitleLine1 = '26 JUL 1999';
    this.kargilEndTitleLine2 = 'PEAKS RECLAIMED';
    this.kargilLaser.active = false;
    this.kargilSkyNightAlpha = 0;
    this.kargilDawnAlpha = 0;
    this.kargilEndCardAlpha = 0;
    this.worldWidth = WORLD_W;
    this.weaponsHold = false;
    if (!options?.forgeMapId) {
      this.forgeState.active = false;
      this.forgeState.phase = 'IDLE';
      this.forgeState.timer = 0;
    }
    this.scenario = SCENARIOS[id];
    this.scenarioElapsed = 0;
    this.wipeoutHoldTimer = 0;
    this.transitionFlash = 1.0;
    this.intensityScore = 0;
    this.peakRecordedThisScenario = false;
    this.reinforcementTimer = 4.6;
    this.sfxCuesThisFrame = [];
    this.lastGunCueTime = -1;

    this.units = [];
    this.projectiles = [];
    this.particles = [];
    this.shockwaves = [];
    this.casings = [];
    this.droppedMags = [];
    this.decoyFlares = [];
    this.craters = [];
    this.props = [];
    this.buildings = [];
    this.cars = [];
    this.callouts = [];
    this.weather = [];
    this.dynamicLights = [];
    this.pendingDecals = [];
    this.decalGeneration += 1;
    this.ewJamTimer = 0;
    this.xrayPenetration.active = false;
    this.xrayPenetration.timer = 0;
    this.camera.timeScale = 1.0;
    this.camera.macroLockTimer = 0;
    this.camera.shellFollowHoldTimer = 0;
    this.camera.macroTargetProjectileId = null;
    this.camera.macroSourceUnitId = null;
    this.camera.soldierFocusUnitId = null;
    this.camera.jetFocusUnitId = null;
    this.camera.tankCycleLockTimer = 0;
    this.camera.impactInkFrames = 0;

    this.sequence = {
      active: false,
      phase: 'IDLE',
      timer: 0,
      phaseTimer: 0,
      targetX: 2820,
      impactX: 2820,
      impactY: this.scenario.groundBaseY,
      keysTurned: 0,
      launchSlammed: false,
      hexScrollSeed: 0,
      bunkerSparks: [],
      missileY: 0,
      stageSeparated: false,
      boosterOffsetX: 0,
      boosterOffsetY: 0,
      boosterAngle: 0,
      warheadPitch: 0,
      whiteFlashAlpha: 0,
      obliterated: false,
      scorchedGround: false,
      craterRadius: 0,
      shockwallRadius: 0,
      glitchTimer: 0,
      klaxonCooldown: 0,
      roarTriggered: false,
      sepTriggered: false,
      whistleTriggered: false,
      oblitSfxTriggered: false,
      boomSfxTriggered: false,
      callout1Ptt: false,
      callout2Ptt: false,
    };

    this.chopperMaydayTriggeredThisScenario = false;
    this.heroCutscene = {
      active: false,
      kind: 'IDLE',
      timer: 0,
      duration: 5.0,
      targetUnitId: null,
      targetX: WORLD_W * 0.5,
      targetY: 420,
      faction: 'blue',
      sparks: [],
      crashSpawned: false,
      beepCooldown: 0,
      rotorCooldown: 0,
      rotorStep: 0,
      squelchTriggered: false,
      klaxonCooldown: 0,
      waterSfxTriggered: false,
      callout1Ptt: false,
      callout2Ptt: false,
      crackleCooldown: 0,
      cue1Done: false,
      cue2Done: false,
      cue3Done: false,
      cue4Done: false,
    };

    this.generateTerrain(id, options?.forgeMapId);
    if (options?.spawnForces !== false) {
      this.spawnScenarioForces(id);
    }
    this.initWeather();

    this.camera.x = WORLD_W * 0.5;
    this.camera.targetX = WORLD_W * 0.5;
    this.camera.y = CAMERA_PIVOT_Y;
    this.camera.targetY = CAMERA_PIVOT_Y;
    this.camera.zoom = this.cameraMode === 'LOCKED_WIDE' ? 0.36 : 1.0;
    this.camera.targetZoom = this.camera.zoom;
    this.camVelX = 0;
    this.camVelY = 0;
    this.camVelZoom = 0;
    this.cameraModeTransition.active = false;
    this.camera.trauma = 0.14;
    this.camera.screenFlash = 0;
    this.camera.aberration = 0;
    this.camera.hitStopFrames = 0;
    this.camera.rgbSplitFrames = 0;
    this.camera.rgbSplitPx = 6;

    this.onScenarioChange?.(this.scenario);
  }

  private generateTerrain(id: ScenarioId, forgeMapId?: ForgeMapId): void {
    const base = this.scenario.groundBaseY;
    const count = 181;
    this.groundSamples = [];

    for (let i = 0; i < count; i++) {
      const nx = i / (count - 1);
      const wx = nx * WORLD_W;
      let offset = 0;

      if (forgeMapId === 'DESERT_CORRIDOR') {
        // Wide open sandstone valley corridor flanked by desert mesas
        if (wx < 820) offset = -22 + Math.sin(nx * 22) * 8;
        else if (wx > 2780) offset = -26 + Math.cos(nx * 22) * 8;
        else offset = 10 + Math.sin(nx * Math.PI * 3) * 4;
      } else if (id === 'city_skyline') {
        if (wx < 860) offset = -4;
        else if (wx < 1900) offset = 6 + Math.sin(nx * Math.PI * 3) * 4;
        else if (wx < 2750) offset = -12 + Math.cos(nx * Math.PI * 5) * 6;
        else offset = -24 + Math.sin(nx * Math.PI * 4) * 5;
      } else if (id === 'hormuz') {
        // Coastal Forward Airbase & cliffs on left (<820), wide Strait channel (820..2780), Radar Hill cliff (>2780)
        if (wx < 820) offset = -26 + Math.sin(nx * 26) * 7;
        else if (wx > 2780) offset = -34 + Math.cos(nx * 26) * 8;
        else offset = 12;
      } else if (id === 'taiwan') {
        // Strait water (<1120), sloped landing valley (1120..1620), mountain ridge + radar hill (1620..3600)
        if (wx < 1120) offset = 14;
        else if (wx < 1620) offset = 14 - ((wx - 1120) / 500) * 30;
        else if (wx < 2680) offset = -16 + Math.sin(nx * 20) * 10;
        else offset = -32 + Math.cos(nx * 24) * 8;
      } else if (id === 'antarctica') {
        if (wx < 880) offset = -6;
        else if (wx < 1850) offset = 10 + Math.sin(nx * Math.PI * 7) * 10;
        else if (wx < 2750) offset = -20 + Math.cos(nx * Math.PI * 9) * 14;
        else offset = -34 + Math.sin(nx * Math.PI * 6) * 8;
      } else {
        // Ladakh multi-zone: Forward Airbase strip -> Valley Corridor -> Mountain Ridge -> Radar Hill
        if (wx < 860) offset = -4;
        else if (wx < 1820) offset = 16 + Math.sin(nx * Math.PI * 6) * 8;
        else if (wx < 2740) offset = -24 - Math.exp(-Math.pow((nx - 0.62) * 7, 2)) * 24 + Math.sin(nx * Math.PI * 8) * 10;
        else offset = -38 + Math.cos(nx * Math.PI * 6) * 9;
      }

      this.groundSamples.push(base + offset);
    }

    // Biome Buildings & Traffic across the 3600px multi-zone theater
    if (id === 'city_skyline' && forgeMapId !== 'DESERT_CORRIDOR') {
      const buildingSpecs: Array<{ x: number; w: number; h: number; style: DestructibleBuilding['style'] }> = [
        { x: 260, w: 120, h: 175, style: 'radar_outpost' },
        { x: 560, w: 145, h: 195, style: 'block' },
        { x: 960, w: 110, h: 265, style: 'tower' },
        { x: 1320, w: 145, h: 210, style: 'dome_hall' },
        { x: 1980, w: 120, h: 290, style: 'tower' },
        { x: 2320, w: 150, h: 225, style: 'dome_hall' },
        { x: 2680, w: 115, h: 330, style: 'tower' },
        { x: 3040, w: 140, h: 255, style: 'block' },
        { x: 3360, w: 115, h: 295, style: 'radar_outpost' },
      ];
      for (const b of buildingSpecs) {
        this.buildings.push({
          id: this.nextId++,
          x: b.x,
          y: this.getGroundY(b.x),
          width: b.w,
          height: b.h,
          floors: Math.floor(b.h / 28),
          style: b.style,
          hp: 420,
          maxHp: 420,
          collapsing: false,
          collapseProgress: 0,
          tilt: (Math.random() - 0.5) * 0.16,
          windowSeed: Math.random() * 100,
        });
      }

      // Road silhouette cars
      const carColors = ['#334155', '#475569', '#1e293b', '#64748b'];
      for (let i = 0; i < 16; i++) {
        const cx = 200 + i * 210 + Math.random() * 65;
        const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
        this.cars.push({
          id: this.nextId++,
          x: cx,
          y: this.getGroundY(cx) - 4,
          vx: dir * (58 + Math.random() * 35),
          vy: 0,
          angle: 0,
          spin: 0,
          airborne: false,
          dir,
          color: carColors[i % carColors.length],
          width: 34 + Math.random() * 10,
          alive: true,
        });
      }
    } else if (id === 'antarctica') {
      for (const rx of [520, 1780, 3040]) {
        this.buildings.push({
          id: this.nextId++,
          x: rx,
          y: this.getGroundY(rx),
          width: 115,
          height: 115,
          floors: 2,
          style: 'radar_outpost',
          hp: 360,
          maxHp: 360,
          collapsing: false,
          collapseProgress: 0,
          tilt: 0.08,
          windowSeed: rx,
        });
      }
    } else if (id === 'taiwan') {
      for (const bx of [2120, 2680, 3180]) {
        this.buildings.push({
          id: this.nextId++,
          x: bx,
          y: this.getGroundY(bx),
          width: 120,
          height: 98,
          floors: 2,
          style: 'coastal_bunker',
          hp: 400,
          maxHp: 400,
          collapsing: false,
          collapseProgress: 0,
          tilt: -0.1,
          windowSeed: bx,
        });
      }
    } else if (id === 'ladakh') {
      this.buildings.push({
        id: this.nextId++,
        x: 3120,
        y: this.getGroundY(3120),
        width: 115,
        height: 115,
        floors: 2,
        style: 'radar_outpost',
        hp: 400,
        maxHp: 400,
        collapsing: false,
        collapseProgress: 0,
        tilt: 0.06,
        windowSeed: 3120,
      });
    }

    // Tactical Props spanning Airbase, Valley Corridor, Mountain Ridge & Radar Hill
    const addProp = (x: number, kind: TerrainProp['kind'], scale = 1, flip = false) => {
      this.props.push({
        id: this.nextId++,
        x,
        y: this.getGroundY(x),
        kind,
        scale,
        flip,
        hp: 300,
      });
    };

    if (id === 'city_skyline') {
      addProp(460, 'radar_dome', 1.1, false);
      addProp(1120, 'blast_wall', 1.1, false);
      addProp(1680, 'sandbag', 1.1, false);
      addProp(2020, 'burning_wreck', 1.0, false);
      addProp(2480, 'blast_wall', 1.15, true);
      addProp(3180, 'radar_dome', 1.15, true);
    } else if (id === 'hormuz') {
      addProp(440, 'radar_dome', 1.1, false);
      addProp(680, 'blast_wall', 1.1, false);
      addProp(2920, 'blast_wall', 1.1, true);
      addProp(3220, 'radar_dome', 1.15, true);
    } else if (id === 'taiwan') {
      addProp(1260, 'dragons_teeth', 1.15, false);
      addProp(1560, 'sandbag', 1.1, false);
      addProp(2240, 'blast_wall', 1.15, true);
      addProp(2960, 'radar_dome', 1.15, true);
    } else if (id === 'antarctica') {
      addProp(420, 'radar_dome', 1.1, false);
      addProp(1040, 'ice_ridge', 1.35, false);
      addProp(1620, 'trench', 1.1, false);
      addProp(2340, 'ice_ridge', 1.3, true);
      addProp(2880, 'sandbag', 1.1, true);
      addProp(3260, 'radar_dome', 1.15, true);
    } else {
      addProp(480, 'radar_dome', 1.05, false);
      addProp(960, 'trench', 1.15, false);
      addProp(1440, 'rock', 1.25, false);
      addProp(1940, 'rock', 1.3, true);
      addProp(2420, 'sandbag', 1.15, true);
      addProp(2820, 'trench', 1.15, true);
      addProp(3260, 'radar_dome', 1.15, true);
    }
  }

  public spawnUnit(faction: Faction, kind: UnitKind, x: number, customY?: number): Unit {
    const minX = this.kargilMode ? -2600 : 70;
    const maxX = this.kargilMode ? this.worldWidth + 600 : WORLD_W - 70;
    const clampedX = Math.max(minX, Math.min(maxX, x));
    const groundY = this.getGroundY(clampedX);
    const facing: 1 | -1 = faction === 'blue' ? 1 : -1;

    const specs: Record<UnitKind, { hp: number; range: number; speed: number; scale: number }> = {
      rifleman: { hp: 82, range: 520, speed: 74, scale: 1.0 },
      paratrooper: { hp: 86, range: 520, speed: 74, scale: 1.0 },
      tank_light: { hp: 380, range: 820, speed: 44, scale: 1.0 },
      tank_heavy: { hp: 620, range: 940, speed: 34, scale: 1.15 },
      mortar: { hp: 160, range: 1240, speed: 0, scale: 1.0 },
      rocket: { hp: 120, range: 780, speed: 36, scale: 1.0 },
      bunker: { hp: 460, range: 680, speed: 0, scale: 1.05 },
      aa_turret: { hp: 420, range: 920, speed: 0, scale: 1.05 },
      sam_dome: { hp: 540, range: 1750, speed: 0, scale: 1.1 },
      nuclear_silo: { hp: 900, range: 3000, speed: 0, scale: 1.15 },
      warship: { hp: 780, range: 1680, speed: 28, scale: 1.12 },
      coastal_battery: { hp: 520, range: 1850, speed: 0, scale: 1.1 },
      drone: { hp: 58, range: 1120, speed: 205, scale: 1.0 },
      chopper: { hp: 460, range: 920, speed: 120, scale: 1.1 },
      fighter_jet: { hp: 520, range: 1780, speed: 380, scale: 1.15 },
    };

    const spec = specs[kind];
    let y = customY ?? groundY;
    let parachuteOpen = false;

    if (kind === 'drone') {
      y = customY ?? groundY - (290 + Math.random() * 140);
    } else if (kind === 'chopper') {
      y = customY ?? groundY - 460;
    } else if (kind === 'fighter_jet') {
      y = customY ?? 360 + Math.random() * 90;
    } else if (kind === 'paratrooper') {
      y = customY ?? groundY - 560;
      parachuteOpen = true;
    } else if (kind === 'warship') {
      y = this.scenario.groundBaseY + 14;
    }

    const u: Unit = {
      id: this.nextId++,
      faction,
      kind,
      x: clampedX,
      y,
      vx: kind === 'fighter_jet' ? facing * spec.speed : 0,
      vy: 0,
      facing,
      hp: spec.hp,
      maxHp: spec.hp,
      alive: true,
      deathTimer: 0,
      ragdollSpin: 0,
      ragdollAngle: 0,
      aimAngle: facing === 1 ? 0 : Math.PI,
      turretAngle: facing === 1 ? 0 : Math.PI,
      recoil: 0,
      barrelHeat: 0,
      reloadProgress: 0,
      magEjectedThisReload: false,
      muzzleFlashTimer: 0,
      fireCooldown: 0.25 + Math.random() * 0.85,
      burstRemaining: 0,
      burstCooldown: 0,
      walkPhase: Math.random() * Math.PI * 2,
      rotorPhase: Math.random() * Math.PI * 2,
      crouching: false,
      crouchBlend: 0,
      targetId: null,
      preferredRange: spec.range,
      moveSpeed: spec.speed,
      hitFlash: 0,
      scale: spec.scale,
      parachuteOpen,
      hoverPhase: Math.random() * Math.PI * 2,
      diveLocked: false,
      stateTimer: 0,
      hatchOpen: kind === 'sam_dome' ? 1 : 0,
      siloArmed: kind === 'nuclear_silo',
      siloCooldown: 6 + Math.random() * 4,
      calloutCooldown: 1.5 + Math.random() * 3.5,
      bankAngle: 0,
      flareCooldown: 0.75 + Math.random() * 0.65,
      afterburnerPulse: 0,
    };

    this.units.push(u);
    return u;
  }

  private spawnScenarioForces(id: ScenarioId): void {
    if (id === 'city_skyline') {
      this.spawnUnit('blue', 'nuclear_silo', 340);
      this.spawnUnit('blue', 'sam_dome', 620);
      this.spawnUnit('blue', 'tank_heavy', 960);
      this.spawnUnit('blue', 'tank_light', 1180);
      for (let i = 0; i < 5; i++) this.spawnUnit('blue', 'rifleman', 1320 + i * 52);
      this.spawnUnit('blue', 'drone', 640);

      for (let i = 0; i < 5; i++) this.spawnUnit('red', 'rifleman', 2020 + i * 52);
      this.spawnUnit('red', 'tank_heavy', 2380);
      this.spawnUnit('red', 'sam_dome', 2840);
      this.spawnUnit('red', 'rocket', 3020);
      this.spawnUnit('red', 'drone', 2560);
      this.spawnUnit('red', 'chopper', 2880, 470);
    } else if (id === 'hormuz') {
      this.spawnUnit('blue', 'nuclear_silo', 280);
      this.spawnUnit('blue', 'coastal_battery', 500);
      this.spawnUnit('blue', 'sam_dome', 720);
      this.spawnUnit('blue', 'warship', 1120);
      this.spawnUnit('blue', 'warship', 1480);
      this.spawnUnit('blue', 'chopper', 1240, 450);

      this.spawnUnit('red', 'warship', 2140);
      this.spawnUnit('red', 'warship', 2520);
      this.spawnUnit('red', 'coastal_battery', 2940);
      this.spawnUnit('red', 'sam_dome', 3220);
      this.spawnUnit('red', 'drone', 2620);
      this.spawnUnit('red', 'drone', 2840);
    } else if (id === 'taiwan') {
      this.spawnUnit('blue', 'warship', 420);
      this.spawnUnit('blue', 'warship', 780);
      this.spawnUnit('blue', 'tank_light', 1240);
      this.spawnUnit('blue', 'tank_heavy', 1420);
      for (let i = 0; i < 5; i++) this.spawnUnit('blue', 'rifleman', 1480 + i * 48);
      this.spawnUnit('blue', 'chopper', 920, 440);

      for (let i = 0; i < 5; i++) this.spawnUnit('red', 'rifleman', 2120 + i * 48);
      this.spawnUnit('red', 'bunker', 2340);
      this.spawnUnit('red', 'tank_heavy', 2540);
      this.spawnUnit('red', 'sam_dome', 2860);
      this.spawnUnit('red', 'coastal_battery', 3120);
      this.spawnUnit('red', 'nuclear_silo', 3340);
    } else if (id === 'antarctica') {
      this.spawnUnit('blue', 'nuclear_silo', 360);
      this.spawnUnit('blue', 'sam_dome', 680);
      this.spawnUnit('blue', 'tank_light', 1080);
      for (let i = 0; i < 4; i++) this.spawnUnit('blue', 'rifleman', 1280 + i * 54);
      this.spawnUnit('blue', 'drone', 720);

      for (let i = 0; i < 4; i++) this.spawnUnit('red', 'rifleman', 2160 + i * 54);
      this.spawnUnit('red', 'tank_heavy', 2480);
      this.spawnUnit('red', 'sam_dome', 2840);
      this.spawnUnit('red', 'mortar', 3180);
      this.spawnUnit('red', 'drone', 2680);
    } else {
      // Ladakh Ridge across Forward Airbase, Valley Corridor, Mountain Ridge & Radar Hill
      this.spawnUnit('blue', 'mortar', 440);
      this.spawnUnit('blue', 'sam_dome', 720);
      this.spawnUnit('blue', 'tank_heavy', 1080);
      this.spawnUnit('blue', 'tank_light', 1280);
      for (let i = 0; i < 5; i++) this.spawnUnit('blue', 'rifleman', 1380 + i * 48);

      for (let i = 0; i < 5; i++) this.spawnUnit('red', 'rifleman', 2080 + i * 48);
      this.spawnUnit('red', 'tank_light', 2380);
      this.spawnUnit('red', 'tank_heavy', 2640);
      this.spawnUnit('red', 'rocket', 2920);
      this.spawnUnit('red', 'mortar', 3240);
    }
    this.ensureCameraSubjectExists(this.cameraMode);
  }

  /** Custom Tap-to-Drop Sandbox */
  public dropUnitAtWorldX(tool: DropTool, worldX: number, faction: Faction): void {
    const x = Math.max(90, Math.min(WORLD_W - 90, worldX));
    const gy = this.getGroundY(x);

    if (tool === 'infantry') {
      for (let i = -1; i <= 1; i++) {
        this.spawnUnit(faction, 'rifleman', x + i * 38);
      }
      this.spawnCallout(x, gy - 68, 'DEPLOYING!', faction);
      this.spawnDustBurst(x, gy, 8);
    } else if (tool === 'tank') {
      this.spawnUnit(faction, 'tank_heavy', x);
      this.spawnCallout(x, gy - 72, 'ARMOR INBOUND!', faction);
      this.spawnDustBurst(x, gy, 12);
      this.addTrauma(0.18);
    } else if (tool === 'sam_dome') {
      this.spawnUnit(faction, 'sam_dome', x);
      this.spawnCallout(x, gy - 70, 'SAM ACTIVE', faction);
    } else if (tool === 'drone_swarm') {
      for (let i = 0; i < 5; i++) {
        this.spawnUnit(faction, 'drone', x + (i - 2) * 52, gy - 260 - (i % 2) * 55);
      }
      this.spawnCallout(x, gy - 290, 'SWARM LAUNCHED!', faction);
    } else if (tool === 'nuclear_silo') {
      this.spawnUnit(faction, 'nuclear_silo', x);
      this.spawnCallout(x, gy - 64, 'SILO ARMED', faction);
    } else if (tool === 'tactical_nuke') {
      // Trigger dedicated 8.0s 4-Act NUKE_CINEMATIC_SEQUENCE targeting tapped X
      this.triggerSustainedSequence(x);
    }
  }

  /** Instant Quick-Load Tactical Preset Formations for Sandbox Testing */
  public spawnTacticalPreset(presetId: TacticalPresetId, faction: Faction): void {
    const dir = faction === 'blue' ? 1 : -1;
    const desiredCenter =
      faction === 'blue'
        ? Math.max(180, Math.min(WORLD_W * 0.48, this.camera.x - 320))
        : Math.min(WORLD_W - 180, Math.max(WORLD_W * 0.52, this.camera.x + 320));

    const clampGroundX = (rawX: number): number => {
      let x = Math.max(95, Math.min(WORLD_W - 95, rawX));
      if (this.scenario.id === 'hormuz') {
        x = faction === 'blue' ? Math.min(760, x) : Math.max(2840, x);
      } else if (this.scenario.id === 'taiwan') {
        x = Math.max(1180, x);
      }
      return x;
    };

    const groundAnchor = clampGroundX(desiredCenter);
    const anchorGroundY = this.getGroundY(groundAnchor);
    this.wipeoutHoldTimer = 0;

    if (presetId === 'armor_column') {
      const tankOffsets = [0, -105, -205, -305];
      tankOffsets.forEach((off, idx) => {
        const tx = clampGroundX(groundAnchor + off * dir + (idx % 2 === 0 ? 0 : -12 * dir));
        const gy = this.getGroundY(tx);
        this.spawnUnit(faction, idx < 2 ? 'tank_heavy' : 'tank_light', tx);
        this.spawnDustBurst(tx, gy, 10);
      });
      for (let i = 0; i < 2; i++) {
        const rx = clampGroundX(groundAnchor - (65 + i * 115) * dir);
        this.spawnUnit(faction, 'rocket', rx);
      }
      this.addTrauma(0.24);
      this.spawnCallout(groundAnchor, anchorGroundY - 82, 'ARMOR COLUMN!', faction);
    } else if (presetId === 'infantry_wave') {
      for (let i = 0; i < 8; i++) {
        const ix = clampGroundX(groundAnchor - i * 44 * dir);
        const gy = this.getGroundY(ix);
        this.spawnUnit(faction, 'rifleman', ix);
        if (i % 2 === 0) this.spawnDustBurst(ix, gy, 4);
      }
      for (let i = 0; i < 2; i++) {
        this.spawnUnit(faction, 'rocket', clampGroundX(groundAnchor - (80 + i * 95) * dir));
      }
      this.spawnUnit(faction, 'mortar', clampGroundX(groundAnchor - 310 * dir));
      this.spawnCallout(groundAnchor, anchorGroundY - 76, 'INFANTRY WAVE!', faction);
    } else if (presetId === 'drone_blitz') {
      const airCenter = Math.max(220, Math.min(WORLD_W - 220, desiredCenter));
      const baseGy = this.getGroundY(airCenter);
      for (let i = 0; i < 10; i++) {
        const dx = Math.max(110, Math.min(WORLD_W - 110, airCenter + (i - 4.5) * 46));
        const dy = baseGy - 250 - (i % 3) * 48;
        this.spawnUnit(faction, 'drone', dx, dy);
      }
      this.spawnCallout(airCenter, baseGy - 320, 'DRONE BLITZ!', faction);
    } else if (presetId === 'air_assault') {
      const airCenter = Math.max(240, Math.min(WORLD_W - 240, desiredCenter + 80 * dir));
      const baseGy = this.getGroundY(airCenter);
      this.spawnUnit(faction, 'chopper', airCenter - 90 * dir, baseGy - 450);
      this.spawnUnit(faction, 'chopper', airCenter + 85 * dir, baseGy - 490);
      for (let i = 0; i < 5; i++) {
        const px = Math.max(120, Math.min(WORLD_W - 120, airCenter + (i - 2) * 58));
        this.spawnUnit(faction, 'paratrooper', px, baseGy - 520 - (i % 2) * 50);
      }
      this.spawnUnit(faction, 'drone', airCenter - 150 * dir, baseGy - 330);
      this.spawnUnit(faction, 'drone', airCenter + 150 * dir, baseGy - 330);
      this.spawnCallout(airCenter, baseGy - 480, 'AIR ASSAULT!', faction);
    } else if (presetId === 'sam_umbrella') {
      this.spawnUnit(faction, 'sam_dome', clampGroundX(groundAnchor - 120 * dir));
      this.spawnUnit(faction, 'sam_dome', clampGroundX(groundAnchor - 260 * dir));
      this.spawnUnit(faction, 'aa_turret', clampGroundX(groundAnchor - 40 * dir));
      this.spawnUnit(faction, 'aa_turret', clampGroundX(groundAnchor - 190 * dir));
      this.spawnUnit(faction, 'bunker', clampGroundX(groundAnchor + 35 * dir));
      this.spawnDustBurst(groundAnchor, anchorGroundY, 10);
      this.spawnCallout(groundAnchor, anchorGroundY - 80, 'SAM UMBRELLA!', faction);
    }
  }

  /** 8.0-second 4-Act Cinematic Nuclear Cutaway Sequence (NUKE_CINEMATIC_SEQUENCE) */
  public triggerSustainedSequence(customTargetX?: number): void {
    if (this.sequence.active) return;

    // 4-Act Nuke always takes priority over active hero cutaways
    this.heroCutscene.active = false;
    this.heroCutscene.kind = 'IDLE';

    const intactBuilding = this.buildings.find((b) => !b.collapsing && b.x > 1100);
    const targetX =
      customTargetX ?? (intactBuilding ? intactBuilding.x : WORLD_W * 0.55);

    this.sequence = {
      active: true,
      phase: 'ACT1_BUNKER',
      timer: 0,
      phaseTimer: 0,
      targetX,
      impactX: targetX,
      impactY: this.getGroundY(targetX),
      keysTurned: 0,
      launchSlammed: false,
      hexScrollSeed: 0,
      bunkerSparks: [],
      missileY: 0,
      stageSeparated: false,
      boosterOffsetX: 0,
      boosterOffsetY: 0,
      boosterAngle: 0,
      warheadPitch: 0,
      whiteFlashAlpha: 0,
      obliterated: false,
      scorchedGround: false,
      craterRadius: 0,
      shockwallRadius: 0,
      glitchTimer: 0,
      klaxonCooldown: 0,
      roarTriggered: false,
      sepTriggered: false,
      whistleTriggered: false,
      oblitSfxTriggered: false,
      boomSfxTriggered: false,
      callout1Ptt: false,
      callout2Ptt: false,
    };

    this.sound.playAlarmKlaxon(true);
    this.emitSfxCue('klaxon');
  }

  private createBlankHeroCutscene(
    kind: HeroCutsceneKind,
    targetUnitId: number | null,
    targetX: number,
    targetY: number,
    faction: Faction
  ): HeroCutsceneState {
    return {
      active: true,
      kind,
      timer: 0,
      duration: 5.0,
      targetUnitId,
      targetX,
      targetY,
      faction,
      sparks: [],
      crashSpawned: false,
      beepCooldown: 0,
      rotorCooldown: 0,
      rotorStep: 0,
      squelchTriggered: false,
      klaxonCooldown: 0,
      waterSfxTriggered: false,
      callout1Ptt: false,
      callout2Ptt: false,
      crackleCooldown: 0,
      cue1Done: false,
      cue2Done: false,
      cue3Done: false,
      cue4Done: false,
    };
  }

  /** 5.0-second Hero Cutaway: CHOPPER_MAYDAY */
  public triggerChopperMaydayCutscene(unit?: Unit, isManual = false): void {
    if (this.sequence.active || this.heroCutscene.active) return;

    const target = unit ?? this.units.find((u) => u.alive && u.kind === 'chopper');
    const targetX = target ? target.x : this.camera.x;
    const targetY = target ? target.y : 380;
    const faction: Faction = target ? target.faction : 'blue';

    if (target && target.alive) {
      target.alive = false;
      target.deathTimer = 0;
      target.hp = 0;
    }

    if (!isManual) {
      this.heroCutsceneCooldown = 12.0;
      this.chopperMaydayTriggeredThisScenario = true;
    }

    this.heroCutscene = this.createBlankHeroCutscene(
      'CHOPPER_MAYDAY',
      target ? target.id : null,
      targetX,
      targetY,
      faction
    );

    this.sound.playCockpitWarningBeep();
    this.sound.playChopperMaydayAudio(5.0);
    this.emitSfxCue('chopper_mayday');
    this.addTrauma(0.45);
  }

  /** 5.0-second Hero Cutaway: SHIP_SINKING (Naval / Hormuz / Taiwan theaters) */
  public triggerShipSinkingCutscene(unit?: Unit, isManual = false): void {
    if (this.sequence.active || this.heroCutscene.active) return;

    const target = unit ?? this.units.find((u) => u.alive && u.kind === 'warship');
    const fallbackX =
      this.scenario.id === 'hormuz'
        ? 1820
        : this.scenario.id === 'taiwan'
          ? 700
          : this.camera.x;
    const targetX = target ? target.x : fallbackX;
    const targetY = target ? target.y : this.scenario.groundBaseY + 14;
    const faction: Faction = target ? target.faction : 'red';

    if (!isManual) {
      this.heroCutsceneCooldown = 12.0;
    }

    this.heroCutscene = this.createBlankHeroCutscene(
      'SHIP_SINKING',
      target ? target.id : null,
      targetX,
      targetY,
      faction
    );

    this.sound.playShipHullCrunch();
    this.sound.playNavalKlaxon();
    this.emitSfxCue('ship_hit');
    this.emitSfxCue('klaxon');
    this.triggerHitStopAndSplit(3, 12, 6);
    this.triggerImpactJuice(0, 0.85, '#fb923c');
    this.addTrauma(0.62);
  }

  /** 5.0-second Hero Cutaway: SATELLITE_ORBIT_LOCK */
  public triggerSatelliteOrbitCutscene(customTargetX?: number): void {
    if (this.sequence.active || this.heroCutscene.active) return;
    const enemyTarget =
      this.units.find(
        (u) => u.alive && u.faction === 'red' && (u.kind === 'tank_heavy' || u.kind === 'bunker' || u.kind === 'nuclear_silo')
      ) ?? this.units.find((u) => u.alive && u.faction === 'red');
    const targetX = customTargetX ?? (enemyTarget ? enemyTarget.x : WORLD_W * 0.62);
    const targetY = this.getGroundY(targetX);

    this.heroCutscene = this.createBlankHeroCutscene(
      'SATELLITE_ORBIT_LOCK',
      enemyTarget ? enemyTarget.id : null,
      targetX,
      targetY,
      'blue'
    );

    this.sound.playSatelliteOrbitHum(4.8);
    this.emitSfxCue('orbit_lock');
    this.addTrauma(0.2);
  }

  /** 5.0-second Hero Cutaway: TANK_INTERIOR_CREW */
  public triggerTankCrewCutscene(unit?: Unit): void {
    if (this.sequence.active || this.heroCutscene.active) return;
    const tank =
      unit ??
      this.units.find((u) => u.alive && (u.kind === 'tank_heavy' || u.kind === 'tank_light'));
    const targetX = tank ? tank.x : this.camera.x;
    const targetY = tank ? tank.y : this.getGroundY(targetX);
    const faction: Faction = tank ? tank.faction : 'blue';

    this.heroCutscene = this.createBlankHeroCutscene(
      'TANK_INTERIOR_CREW',
      tank ? tank.id : null,
      targetX,
      targetY,
      faction
    );

    this.sound.playRadioPTT(-0.2);
    this.addTrauma(0.26);
  }

  /** 5.0-second Hero Cutaway: MEDIC_CPR_EVAC */
  public triggerMedicEvacCutscene(): void {
    if (this.sequence.active || this.heroCutscene.active) return;
    const ally =
      this.units.find((u) => u.alive && u.faction === 'blue' && u.kind === 'rifleman') ??
      this.units.find((u) => u.alive);
    const targetX = ally ? ally.x : this.camera.x;
    const targetY = this.getGroundY(targetX);

    this.heroCutscene = this.createBlankHeroCutscene(
      'MEDIC_CPR_EVAC',
      ally ? ally.id : null,
      targetX,
      targetY,
      'blue'
    );

    this.sound.playFlareHiss(4.6);
    this.emitSfxCue('medic_evac');
    this.addTrauma(0.18);
  }

  /** 5.0-second Hero Cutaway: SOLDIER_ADVANCE_RELOAD */
  public triggerSoldierAdvanceCutscene(unit?: Unit): void {
    if (this.sequence.active || this.heroCutscene.active) return;
    const soldier =
      unit ??
      this.units.find((u) => u.alive && u.kind === 'rifleman');
    const targetX = soldier ? soldier.x : this.camera.x;
    const targetY = this.getGroundY(targetX);
    const faction: Faction = soldier ? soldier.faction : 'blue';

    this.heroCutscene = this.createBlankHeroCutscene(
      'SOLDIER_ADVANCE_RELOAD',
      soldier ? soldier.id : null,
      targetX,
      targetY,
      faction
    );

    this.sound.playRadioPTT(-0.25);
    this.addTrauma(0.2);
  }

  private initWeather(): void {
    const count = this.scenario.weather === 'snow' ? 95 : this.scenario.weather === 'rain' ? 110 : 60;
    for (let i = 0; i < count; i++) {
      this.weather.push(this.createWeatherParticle(true));
    }
  }

  private createWeatherParticle(randomY: boolean): WeatherParticle {
    const w = this.scenario.weather;
    const x = Math.random() * this.worldWidth;
    const y = randomY ? 120 + Math.random() * 920 : 100;
    if (w === 'snow') {
      return {
        x,
        y,
        vx: this.scenario.windX + (Math.random() - 0.5) * 40,
        vy: 90 + Math.random() * 75,
        size: 2.5 + Math.random() * 3.5,
        alpha: 0.45 + Math.random() * 0.45,
        length: 0,
      };
    }
    if (w === 'rain') {
      return {
        x,
        y,
        vx: this.scenario.windX * 1.4,
        vy: 560 + Math.random() * 240,
        size: 1.5,
        alpha: 0.28 + Math.random() * 0.3,
        length: 18 + Math.random() * 14,
      };
    }
    if (w === 'embers') {
      return {
        x,
        y: randomY ? 350 + Math.random() * 650 : 990,
        vx: this.scenario.windX + (Math.random() - 0.5) * 50,
        vy: -(45 + Math.random() * 85),
        size: 2 + Math.random() * 3,
        alpha: 0.55 + Math.random() * 0.45,
        length: 0,
      };
    }
    return {
      x,
      y: 220 + Math.random() * 760,
      vx: this.scenario.windX * 1.5 + Math.random() * 55,
      vy: (Math.random() - 0.5) * 20,
      size: 2 + Math.random() * 3.5,
      alpha: 0.2 + Math.random() * 0.28,
      length: 8 + Math.random() * 16,
    };
  }

  public update(dt: number): void {
    const clampedDt = Math.min(0.033, Math.max(0.001, dt));
    this.explosionCountThisFrame = 0;
    this.sfxCuesThisFrame = [];
    this.sfxClock += clampedDt;

    // Always advance RGB chromatic split, 2-frame ink impact flash & camera micro-shake even during HIT_STOP
    this.camera.rgbSplitFrames = Math.max(0, this.camera.rgbSplitFrames - 1);
    this.camera.impactInkFrames = Math.max(0, this.camera.impactInkFrames - 1);
    this.ewJamTimer = Math.max(0, this.ewJamTimer - clampedDt);
    if (this.sequence.active && this.sequence.phase === 'ACT4_OBLITERATION') {
      this.ewJamTimer = Math.max(this.ewJamTimer, 0.35);
    }
    if (this.xrayPenetration.active) {
      this.xrayPenetration.timer += clampedDt;
      for (const sp of this.xrayPenetration.spall) {
        sp.x += sp.vx * clampedDt;
        sp.y += sp.vy * clampedDt;
      }
      if (this.xrayPenetration.timer >= this.xrayPenetration.duration) {
        this.xrayPenetration.active = false;
      }
    }

    if (this.camera.hitStopFrames > 0) {
      this.camera.hitStopFrames -= 1;
      if (this.kargilMode) {
        const maxDuration =
          this.continuousCampaignId === 'SIM_LONGEWALA_1971'
            ? LONGEWALA_DURATION_SEC
            : KARGIL_DURATION_SEC;
        // Keep timeline clock synced to wall time during 50ms impact freeze
        this.kargilTime = Math.min(maxDuration, this.kargilTime + clampedDt);
        this.scenarioElapsed += clampedDt;
      }
      this.updateCameraShakeAndFlash(clampedDt);
      return;
    }

    if (this.kargilMode && this.kargilController) {
      this.kargilController.step(this as KargilEngineHost, clampedDt);
      const simDt = clampedDt * this.camera.timeScale;
      this.scenarioElapsed = this.kargilTime;
      this.transitionFlash = 0;
      this.intensityScore = Math.max(0, this.intensityScore - clampedDt * 6);
      this.updateWeather(simDt);
      this.updateBuildings(simDt);
      this.updateCallouts(simDt);
      this.updateUnits(simDt);
      this.updateProjectiles(simDt);
      this.updateParticles(simDt);
      this.updateDynamicLights(simDt);
      this.updateShockwaves(simDt);
      this.updateCasings(simDt);
      this.updateDroppedMags(simDt);
      this.updateDecoyFlares(simDt);
      this.updateCameraShakeAndFlash(clampedDt);
      return;
    }

    if (this.camera.shellFollowHoldTimer > 0) {
      this.camera.shellFollowHoldTimer = Math.max(0, this.camera.shellFollowHoldTimer - clampedDt);
    }

    if (this.camera.tankCycleLockTimer > 0) {
      this.camera.tankCycleLockTimer = Math.max(0, this.camera.tankCycleLockTimer - clampedDt);
    }

    if (this.camera.macroLockTimer > 0) {
      this.camera.macroLockTimer = Math.max(0, this.camera.macroLockTimer - clampedDt);
      const trackedStillFlying =
        this.camera.macroTargetProjectileId !== null &&
        this.projectiles.some((p) => p.id === this.camera.macroTargetProjectileId && p.alive);
      if (
        this.camera.macroLockTimer <= 0 ||
        this.cameraMode !== 'SHELL_FOLLOW_CAM' ||
        (!trackedStillFlying && !this.xrayPenetration.active && this.camera.shellFollowHoldTimer <= 0)
      ) {
        this.camera.timeScale = 1.0;
        this.camera.macroLockTimer = 0;
        this.camera.shellFollowHoldTimer = 0;
        this.camera.macroTargetProjectileId = null;
      }
    } else {
      this.camera.timeScale = 1.0;
    }

    const simDt = clampedDt * this.camera.timeScale;

    this.scenarioElapsed += clampedDt;
    this.transitionFlash = Math.max(0, this.transitionFlash - clampedDt * 2.5);
    this.intensityScore = Math.max(0, this.intensityScore - clampedDt * 7.5);

    if (this.forgeState.active) {
      const prevPhase = this.forgeState.phase;
      this.forgeState.timer += simDt;
      const ft = this.forgeState.timer;
      if (ft < 1.25) {
        this.forgeState.phase = 'DEPLOY';
        for (const u of this.units) {
          if (u.alive) u.fireCooldown = Math.max(u.fireCooldown, 1.3 - ft);
        }
      } else if (ft < 2.15) {
        this.forgeState.phase = 'AIM';
        if (prevPhase !== 'AIM') {
          this.spawnCallout(WORLD_W * 0.5, this.scenario.groundBaseY - 190, 'WEAPONS LOCK', 'blue');
        }
        for (const u of this.units) {
          if (u.alive) u.fireCooldown = Math.max(u.fireCooldown, 2.2 - ft);
        }
      } else if (ft < 4.35) {
        this.forgeState.phase = 'FIRE';
        if (prevPhase !== 'FIRE') {
          this.spawnCallout(WORLD_W * 0.5, this.scenario.groundBaseY - 190, 'SALVO AWAY!', 'red');
          let stagger = 0;
          for (const u of this.units) {
            if (u.alive) {
              u.fireCooldown = Math.min(u.fireCooldown, 0.08 + (stagger % 4) * 0.14);
              stagger += 1;
            }
          }
        }
      } else {
        this.forgeState.phase = 'IMPACT';
      }
    } else {
      this.reinforcementTimer -= simDt;
      if (this.reinforcementTimer <= 0 && this.scenarioElapsed < this.scenario.durationSec - 4.0) {
        this.reinforcementTimer = 4.6;
        this.spawnWaveReinforcements();
      }
    }

    if (!this.sequence.active && !this.heroCutscene.active) {
      this.heroCutsceneCooldown = Math.max(0, this.heroCutsceneCooldown - clampedDt);
    }

    this.updateSustainedSequence(simDt);
    this.updateHeroCutscene(simDt);
    this.updateWeather(simDt);
    this.updateCars(simDt);
    this.updateBuildings(simDt);
    this.updateCallouts(simDt);
    this.updateUnits(simDt);
    this.updateProjectiles(simDt);
    this.updateParticles(simDt);
    this.updateDynamicLights(simDt);
    this.updateShockwaves(simDt);
    this.updateCasings(simDt);
    this.updateDroppedMags(simDt);
    this.updateDecoyFlares(simDt);
    this.updateCamera(clampedDt);

    if (this.mapZoomTransition.active) {
      this.mapZoomTransition.progress += clampedDt / Math.max(0.1, this.mapZoomTransition.duration);
      if (
        this.mapZoomTransition.heroCutscene === 'SHIP_SINKING' &&
        !this.heroCutscene.active &&
        this.mapZoomTransition.progress >= 0.42
      ) {
        this.triggerShipSinkingCutscene(undefined, true);
      }
      if (this.mapZoomTransition.progress >= 1) {
        const targetMode = this.mapZoomTransition.targetCameraMode;
        const targetCutscene = this.mapZoomTransition.heroCutscene;
        this.mapZoomTransition.active = false;
        this.mapZoomTransition.progress = 0;
        this.cameraModeTransition.active = false;
        this.cameraMode = targetMode;
        if (targetMode !== 'SHELL_FOLLOW_CAM') {
          this.camera.timeScale = 1.0;
          this.camera.macroLockTimer = 0;
          this.camera.shellFollowHoldTimer = 0;
          this.camera.macroTargetProjectileId = null;
        }
        if (targetMode !== 'TANK_TURRET_GIMBAL') {
          this.camera.tankCycleLockTimer = 0;
        }
        if (targetCutscene === 'SHIP_SINKING' && !this.heroCutscene.active) {
          this.triggerShipSinkingCutscene(undefined, true);
        }
      }
    }

    if (this.autoCycleEnabled && !this.forgeState.active && !this.sequence.active && !this.heroCutscene.active) {
      const blueCount = this.units.filter((u) => u.alive && u.faction === 'blue').length;
      const redCount = this.units.filter((u) => u.alive && u.faction === 'red').length;

      if (blueCount === 0 || redCount === 0) {
        this.wipeoutHoldTimer += clampedDt;
        if (this.wipeoutHoldTimer >= 1.8) {
          this.nextScenario();
        }
      } else if (this.scenarioElapsed >= this.scenario.durationSec) {
        this.nextScenario();
      }
    }
  }

  private spawnBunkerSparks(x: number, y: number, count: number, color = '#fde047'): void {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * (0.1 + Math.random() * 0.8);
      const spd = 140 + Math.random() * 260;
      this.sequence.bunkerSparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.22,
        color,
      });
    }
  }

  private spawnHeroSparks(x: number, y: number, count: number, color = '#fde047'): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 160 + Math.random() * 320;
      this.heroCutscene.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 90,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.25,
        color,
      });
    }
  }

  private updateHeroCutscene(dt: number): void {
    const hero = this.heroCutscene;
    if (!hero.active) return;

    hero.timer += dt;
    for (const sp of hero.sparks) {
      sp.life += dt;
      sp.vy += 680 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
    }
    hero.sparks = hero.sparks.filter((s) => s.life < s.maxLife);

    if (hero.kind === 'CHOPPER_MAYDAY') {
      const progress = Math.min(1, hero.timer / hero.duration);

      // Radio PTT click when comic callout bubbles appear across 5.0s
      if (hero.timer >= 0.25 && !hero.callout1Ptt) {
        hero.callout1Ptt = true;
        this.sound.playRadioPTT(-0.35);
      }
      if (hero.timer >= 1.65 && !hero.callout2Ptt) {
        hero.callout2Ptt = true;
        this.sound.playRadioPTT(0.35);
      }

      // Urgent 2.8 kHz double-chirp MASTER CAUTION alarm
      hero.beepCooldown -= dt;
      if (hero.beepCooldown <= 0) {
        hero.beepCooldown = 0.48;
        this.sound.playCockpitWarningBeep();
      }

      // Cockpit instrument sparks & electrical crackle
      hero.crackleCooldown -= dt;
      if (Math.random() < dt * 7.5) {
        const sparkX = 280 + Math.random() * 520;
        const sparkY = 920 + Math.random() * 220;
        this.spawnHeroSparks(sparkX, sparkY, 4, Math.random() > 0.4 ? '#fde047' : '#38bdf8');
        if (hero.crackleCooldown <= 0) {
          hero.crackleCooldown = 0.2;
          this.sound.playCockpitCrackle();
        }
      }

      // Radio squelch when static bubble hits ("BRACE! BR—[STATIC]")
      if (hero.timer >= 3.35 && !hero.squelchTriggered) {
        hero.squelchTriggered = true;
        this.sound.playRadioPTT(0);
        this.sound.playRadioSquelch();
        this.spawnHeroSparks(540, 1020, 14, '#fde047');
      }

      // Continuous handheld cockpit micro-shake intensifying toward impact
      this.camera.trauma = Math.max(this.camera.trauma, 0.32 + progress * 0.32);

      // At 5.0s cut back to battlefield right as the chopper crashes in a fireball!
      if (hero.timer >= hero.duration) {
        const gy = this.getGroundY(hero.targetX);
        this.camera.x = hero.targetX;
        this.camera.targetX = hero.targetX;
        this.camera.y = CAMERA_PIVOT_Y;
        this.camera.targetY = CAMERA_PIVOT_Y;

        this.detonateExplosion(
          hero.targetX,
          gy - 18,
          145,
          95,
          hero.faction === 'blue' ? 'red' : 'blue',
          0.78,
          false,
          true
        );
        this.spawnCallout(hero.targetX, gy - 95, 'CHOPPER DOWN!', hero.faction);
        this.craters.push({ x: hero.targetX, y: gy, radius: 58, alpha: 0.9 });
        this.props.push({
          id: this.nextId++,
          x: hero.targetX,
          y: gy,
          kind: 'burning_wreck',
          scale: 1.15,
          flip: Math.random() > 0.5,
          hp: 999,
        });

        hero.active = false;
        hero.kind = 'IDLE';
      }
      return;
    }

    if (hero.kind === 'SHIP_SINKING') {
      // Radio PTT click when crew callout bubbles appear across 5.0s
      if (hero.timer >= 0.35 && !hero.callout1Ptt) {
        hero.callout1Ptt = true;
        this.sound.playRadioPTT(0.25);
      }
      if (hero.timer >= 2.25 && !hero.callout2Ptt) {
        hero.callout2Ptt = true;
        this.sound.playRadioPTT(-0.3);
      }

      // Rushing seawater flood SFX + deep metallic hull groan
      if (hero.timer >= 0.25 && !hero.waterSfxTriggered) {
        hero.waterSfxTriggered = true;
        this.sound.playRushingWater(4.7);
        this.sound.playShipHullGroan(4.5);
      }

      // Naval klaxon pulse
      hero.klaxonCooldown -= dt;
      if (hero.klaxonCooldown <= 0) {
        hero.klaxonCooldown = 0.72;
        this.sound.playNavalKlaxon();
        this.emitSfxCue('klaxon');
      }

      // Hull breach sparks
      if (hero.timer < 3.6 && Math.random() < dt * 8) {
        this.spawnHeroSparks(610 + (Math.random() - 0.5) * 90, 860 + (Math.random() - 0.5) * 80, 4, '#fb923c');
      }

      // Continuous handheld hull micro-shake vibrating harder during breach & klaxons
      this.camera.trauma = Math.max(
        this.camera.trauma,
        0.28 + (hero.timer < 1.1 ? 0.34 : hero.klaxonCooldown > 0.45 ? 0.14 : 0.04)
      );

      if (hero.timer >= hero.duration) {
        this.camera.x = hero.targetX;
        this.camera.targetX = hero.targetX;
        this.detonateExplosion(
          hero.targetX,
          hero.targetY - 22,
          125,
          70,
          hero.faction === 'blue' ? 'red' : 'blue',
          0.65,
          false,
          true
        );
        this.spawnCallout(hero.targetX, hero.targetY - 90, 'SHIP TAKING WATER!', hero.faction);

        hero.active = false;
        hero.kind = 'IDLE';
      }
      return;
    }

    if (hero.kind === 'SATELLITE_ORBIT_LOCK') {
      if (hero.timer >= 0.3 && !hero.callout1Ptt) {
        hero.callout1Ptt = true;
        this.sound.playRadioPTT(0.2);
      }
      if (hero.timer >= 2.15 && !hero.cue1Done) {
        hero.cue1Done = true;
        this.sound.playOrbitLaserPing(false);
        this.emitSfxCue('orbit_lock');
      }
      if (hero.timer >= 3.35 && !hero.cue2Done) {
        hero.cue2Done = true;
        this.sound.playOrbitLaserPing(true);
        this.sound.playRadioPTT(-0.2);
        this.emitSfxCue('orbit_lock');
        this.addTrauma(0.32);
      }
      this.camera.trauma = Math.max(this.camera.trauma, hero.cue2Done ? 0.16 : 0.05);

      if (hero.timer >= hero.duration) {
        const gy = this.getGroundY(hero.targetX);
        this.camera.x = hero.targetX;
        this.camera.targetX = hero.targetX;
        this.detonateExplosion(hero.targetX, gy - 14, 155, 140, 'blue', 0.85, false, true);
        this.spawnCallout(hero.targetX, gy - 96, 'ORBITAL IMPACT!', 'blue');
        hero.active = false;
        hero.kind = 'IDLE';
      }
      return;
    }

    if (hero.kind === 'TANK_INTERIOR_CREW') {
      if (hero.timer >= 0.25 && !hero.callout1Ptt) {
        hero.callout1Ptt = true;
        this.sound.playRadioPTT(-0.25);
      }
      // 1.25s: crew slams 120mm shell into breech
      if (hero.timer >= 1.25 && !hero.cue1Done) {
        hero.cue1Done = true;
        this.sound.playBreechSlam();
        this.emitSfxCue('breech_slam');
        this.addTrauma(0.35);
        this.spawnHeroSparks(540, 820, 8, '#fbbf24');
      }
      // 1.85s: cannon fires & heavy breech recoil kick
      if (hero.timer >= 1.85 && !hero.cue2Done) {
        hero.cue2Done = true;
        this.sound.playTankFire(0);
        this.emitSfxCue('cannon_fire');
        this.addTrauma(0.75);
      }
      // 3.05s: sudden armor-piercing spark breach & hatch smoke
      if (hero.timer >= 3.05 && !hero.cue3Done) {
        hero.cue3Done = true;
        this.sound.playArmorBreachSpark();
        this.sound.playCockpitWarningBeep();
        this.emitSfxCue('explosion');
        this.addTrauma(0.84);
        this.spawnHeroSparks(810, 440, 22, '#ff6a00');
      }
      if (hero.timer >= 3.55 && !hero.callout2Ptt) {
        hero.callout2Ptt = true;
        this.sound.playRadioPTT(0.25);
      }
      if (hero.timer >= 3.05 && Math.random() < dt * 11) {
        this.spawnHeroSparks(770 + (Math.random() - 0.5) * 80, 460 + (Math.random() - 0.5) * 90, 4, '#fde047');
      }
      this.camera.trauma = Math.max(
        this.camera.trauma,
        hero.timer >= 3.05 ? 0.36 : hero.timer >= 1.85 ? 0.25 : 0.1
      );

      if (hero.timer >= hero.duration) {
        const gy = this.getGroundY(hero.targetX);
        this.camera.x = hero.targetX;
        this.camera.targetX = hero.targetX;
        this.spawnImpactSparks(hero.targetX, gy - 32, '#ff6a00');
        this.spawnSmokePuff(hero.targetX, gy - 42, 22, '#334155');
        this.spawnCallout(hero.targetX, gy - 88, 'ARMOR PENETRATED!', hero.faction);
        hero.active = false;
        hero.kind = 'IDLE';
      }
      return;
    }

    if (hero.kind === 'MEDIC_CPR_EVAC') {
      if (hero.timer >= 0.3 && !hero.callout1Ptt) {
        hero.callout1Ptt = true;
        this.sound.playRadioPTT(-0.3);
      }
      // Rhythmic ~110 BPM CPR chest compression thumps from 0.4s..3.6s
      if (hero.timer >= 0.4 && hero.timer <= 3.65) {
        hero.beepCooldown -= dt;
        if (hero.beepCooldown <= 0) {
          hero.beepCooldown = 0.54;
          this.sound.playCprThump();
        }
      }
      if (hero.timer >= 2.45 && !hero.callout2Ptt) {
        hero.callout2Ptt = true;
        this.sound.playRadioPTT(0.3);
      }
      if (hero.timer >= 3.6 && !hero.cue1Done) {
        hero.cue1Done = true;
        this.sound.playChopperMaydayAudio(1.4);
      }
      if (Math.random() < dt * 9) {
        this.spawnHeroSparks(735 + (Math.random() - 0.5) * 26, 480 + (Math.random() - 0.5) * 32, 3, '#ff2a2a');
      }
      this.camera.trauma = Math.max(this.camera.trauma, hero.timer >= 3.6 ? 0.22 : 0.08);

      if (hero.timer >= hero.duration) {
        const gy = this.getGroundY(hero.targetX);
        this.camera.x = hero.targetX;
        this.camera.targetX = hero.targetX;
        this.spawnCallout(hero.targetX, gy - 82, 'EVAC COMPLETE!', 'blue');
        hero.active = false;
        hero.kind = 'IDLE';
      }
      return;
    }

    if (hero.kind === 'SOLDIER_ADVANCE_RELOAD') {
      // Footsteps while advancing (0.25s, 0.62s, 1.00s)
      if (hero.timer < 1.35) {
        hero.rotorCooldown -= dt;
        if (hero.rotorCooldown <= 0) {
          hero.rotorCooldown = 0.36;
          this.sound.playFootstep();
        }
      }
      // 1.45s: drops to a knee
      if (hero.timer >= 1.45 && !hero.cue1Done) {
        hero.cue1Done = true;
        this.sound.playFootstep();
      }
      // 2.05s: ejects empty magazine
      if (hero.timer >= 2.05 && !hero.cue2Done) {
        hero.cue2Done = true;
        this.sound.playReloadClick(0);
        this.emitSfxCue('reload_click');
      }
      // 2.85s: slams fresh magazine in
      if (hero.timer >= 2.85 && !hero.cue3Done) {
        hero.cue3Done = true;
        this.sound.playReloadClick(0.1);
        this.emitSfxCue('reload_click');
      }
      // 3.55s: racks bolt
      if (hero.timer >= 3.55 && !hero.cue4Done) {
        hero.cue4Done = true;
        this.sound.playReloadClick(-0.1);
        this.emitSfxCue('reload_click');
        this.spawnHeroSparks(580, 620, 8, '#fde047');
      }
      // 4.15s..4.55s: 3-round burst
      if (hero.timer >= 4.15 && hero.rotorStep < 3) {
        const shotTimes = [4.15, 4.33, 4.51];
        if (hero.timer >= shotTimes[hero.rotorStep]) {
          hero.rotorStep += 1;
          this.sound.playRifle(0);
          this.emitSfxCue('gun_burst');
          this.addTrauma(0.28);
          this.spawnHeroSparks(820, 560, 10, '#fde047');
        }
      }
      this.camera.trauma = Math.max(this.camera.trauma, hero.timer < 1.4 ? 0.14 : 0.08);

      if (hero.timer >= hero.duration) {
        const gy = this.getGroundY(hero.targetX);
        this.camera.x = hero.targetX;
        this.camera.targetX = hero.targetX;
        this.spawnCallout(hero.targetX, gy - 76, 'MAG LOCKED // ENGAGING!', hero.faction);
        hero.active = false;
        hero.kind = 'IDLE';
      }
    }
  }

  private updateSustainedSequence(dt: number): void {
    const seq = this.sequence;
    if (!seq.active) return;

    seq.timer += dt;
    seq.glitchTimer = Math.max(0, seq.glitchTimer - dt);

    // Update Act 1 mechanical sparks
    for (const sp of seq.bunkerSparks) {
      sp.life += dt;
      sp.vy += 680 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
    }
    seq.bunkerSparks = seq.bunkerSparks.filter((s) => s.life < s.maxLife);

    // ACT 1 (0.0s - 2.2s): Underground Launch Bunker Cutaway
    if (seq.timer < 2.2) {
      seq.phase = 'ACT1_BUNKER';
      seq.phaseTimer = seq.timer;
      seq.hexScrollSeed += dt * 18;

      if (seq.phaseTimer >= 0.08 && !seq.callout1Ptt) {
        seq.callout1Ptt = true;
        this.sound.playRadioPTT(-0.4);
      }
      if (seq.phaseTimer >= 0.55 && !seq.callout2Ptt) {
        seq.callout2Ptt = true;
        this.sound.playRadioPTT(0.4);
      }

      seq.klaxonCooldown -= dt;
      if (seq.klaxonCooldown <= 0) {
        seq.klaxonCooldown = 0.36;
        this.sound.playAlarmKlaxon(true);
        this.emitSfxCue('klaxon');
      }

      if (seq.timer >= 0.42 && seq.keysTurned < 1) {
        seq.keysTurned = 1;
        this.sound.playKeyTurnClick(0);
        this.emitSfxCue('reload_click');
        this.spawnBunkerSparks(290, 960, 12, '#4ade80');
      }
      if (seq.timer >= 0.9 && seq.keysTurned < 2) {
        seq.keysTurned = 2;
        this.sound.playKeyTurnClick(1);
        this.emitSfxCue('reload_click');
        this.spawnBunkerSparks(540, 960, 12, '#4ade80');
      }
      if (seq.timer >= 1.38 && seq.keysTurned < 3) {
        seq.keysTurned = 3;
        this.sound.playKeyTurnClick(2);
        this.emitSfxCue('reload_click');
        this.spawnBunkerSparks(790, 960, 14, '#4ade80');
      }
      if (seq.timer >= 1.72 && !seq.launchSlammed) {
        seq.launchSlammed = true;
        this.sound.playLaunchSlam();
        this.emitSfxCue('explosion');
        this.addTrauma(0.48);
        this.spawnBunkerSparks(540, 1135, 22, '#fde047');
      }

      // Continuous handheld bunker camera micro-shake
      this.camera.trauma = Math.max(
        this.camera.trauma,
        0.18 + (seq.launchSlammed ? 0.24 : seq.klaxonCooldown > 0.22 ? 0.1 : 0)
      );
      return;
    }

    // ACT 2 (2.2s - 4.4s): Silo Ignition & Atmospheric Ascent
    if (seq.timer < 4.4) {
      seq.phase = 'ACT2_ASCENT';
      seq.phaseTimer = seq.timer - 2.2;
      if (!seq.roarTriggered) {
        seq.roarTriggered = true;
        this.sound.playRocketRoar(2.2);
        this.emitSfxCue('jet_missile');
        this.addTrauma(0.55);
      }

      // 0.0 -> 0.45s silo hatch blows open, 0.45 -> 2.2s missile streaks up to space
      if (seq.phaseTimer < 0.45) {
        seq.missileY = 0;
        this.camera.trauma = Math.max(this.camera.trauma, 0.34);
      } else {
        const climbT = (seq.phaseTimer - 0.45) / 1.75;
        seq.missileY = Math.min(1, climbT * climbT * 0.65 + climbT * 0.35);
        this.camera.trauma = Math.max(this.camera.trauma, 0.26);
      }
      return;
    }

    // ACT 3 (4.4s - 5.8s): Stage Separation & Reentry Dive
    if (seq.timer < 5.8) {
      seq.phase = 'ACT3_REENTRY';
      seq.phaseTimer = seq.timer - 4.4;

      if (!seq.sepTriggered) {
        seq.sepTriggered = true;
        seq.stageSeparated = true;
        this.sound.playStageSepClunk();
        this.emitSfxCue('reload_click');
        this.addTrauma(0.34);
      }

      // Booster detaches and tumbles away
      seq.boosterOffsetX -= 110 * dt;
      seq.boosterOffsetY += 265 * dt;
      seq.boosterAngle -= 2.3 * dt;

      if (seq.phaseTimer < 0.45) {
        // Upper space separation & pitch-over initiation
        const pitchInit = seq.phaseTimer / 0.45;
        seq.warheadPitch = pitchInit * 0.72;
        seq.missileY = 1.0;
        this.camera.trauma = Math.max(this.camera.trauma, 0.16);
      } else {
        // Plunge back through atmosphere wrapped in white-hot plasma streak
        if (!seq.whistleTriggered) {
          seq.whistleTriggered = true;
          this.sound.playReentryWhistle(0.95);
        }
        const diveT = (seq.phaseTimer - 0.45) / 0.95;
        seq.warheadPitch = 0.72 + Math.min(1, diveT * 1.45) * 1.72;
        seq.missileY = Math.max(0, 1.0 - diveT * diveT);
        this.camera.trauma = Math.max(this.camera.trauma, 0.24 + diveT * 0.26);
      }
      return;
    }

    // ACT 4 (5.8s - 8.0s): Total Obliteration, Crater & Cracked Screen
    if (seq.timer < 8.0) {
      seq.phase = 'ACT4_OBLITERATION';
      seq.phaseTimer = seq.timer - 5.8;

      if (!seq.obliterated) {
        seq.obliterated = true;
        seq.scorchedGround = true;
        seq.glitchTimer = 2.2;
        seq.craterRadius = 520;
        seq.shockwallRadius = 40;
        seq.whiteFlashAlpha = 0;

        if (!seq.oblitSfxTriggered) {
          seq.oblitSfxTriggered = true;
          this.sound.playNukeFlashSilence();
          this.emitSfxCue('nuke_flash');
        }

        // Frame camera directly on ground zero for full devastation view
        const gy = this.getGroundY(seq.impactX);
        seq.impactY = gy;
        this.camera.x = seq.impactX;
        this.camera.targetX = seq.impactX;
        this.camera.y = CAMERA_PIVOT_Y;
        this.camera.targetY = CAMERA_PIVOT_Y;
        this.camera.zoom = 0.88;
        this.camera.targetZoom = 0.88;

        // ZERO SURVIVORS: vaporize every unit, vehicle, prop, and collapse all structures
        this.units = [];
        this.projectiles = [];
        this.props = [];
        this.cars = [];
        this.callouts = [];
        for (const b of this.buildings) {
          b.hp = 0;
          b.collapsing = true;
          b.collapseProgress = 1;
        }
        this.craters = [
          {
            x: seq.impactX,
            y: gy,
            radius: 420,
            alpha: 1.0,
          },
        ];

        // Massive full-screen fireball, debris, 3-frame HIT_STOP, and 12-frame ±6px RGB split (zero strobe!)
        this.explosionCountThisFrame += 1;
        this.addTrauma(1.0);
        this.triggerHitStopAndSplit(3, 12, 6);
        this.triggerImpactJuice(0, 1.0, '#ffffff');
        this.spawnNuclearFireballParticles(seq.impactX, gy);
      }

      if (seq.phaseTimer >= 0.25 && !seq.boomSfxTriggered) {
        seq.boomSfxTriggered = true;
        this.sound.playNukeBoom(true);
        this.emitSfxCue('nuke_boom');
      }

      // Smooth non-strobing thermal fade curve (gentle swell -> slow fade)
      seq.whiteFlashAlpha =
        seq.phaseTimer < 0.28
          ? (seq.phaseTimer / 0.28) * 0.56
          : Math.max(0, 0.56 * (1 - (seq.phaseTimer - 0.28) / 1.35));

      // Edge-to-edge supersonic shockwave wall across entire 1080x1920 frame
      seq.shockwallRadius = 40 + seq.phaseTimer * 1850;
      return;
    }

    // 8.0s sequence cleanly ends
    seq.active = false;
    seq.phase = 'IDLE';
    seq.whiteFlashAlpha = 0;
  }

  private spawnNuclearFireballParticles(x: number, y: number): void {
    this.shockwaves.push({
      x,
      y,
      radius: 20,
      maxRadius: 960,
      life: 0,
      maxLife: 1.35,
      color: '#ffffff',
      lineWidth: 16,
      elliptical: false,
    });
    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius: 1120,
      life: 0,
      maxLife: 1.75,
      color: 'rgba(251, 146, 60, 0.92)',
      lineWidth: 10,
      elliptical: true,
    });

    this.particles.push({
      x,
      y: y - 40,
      vx: 0,
      vy: -55,
      size: 220,
      endSize: 320,
      life: 0,
      maxLife: 0.65,
      color: '#ffffff',
      outline: false,
      gravity: 0,
      rotation: 0,
      rotSpeed: 0,
      kind: 'fire_core',
    });

    const fireColors = ['#ffffff', '#fff7ed', '#fbbf24', '#ff6a00', '#dc2626'];
    for (let i = 0; i < 54; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 420;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 180,
        y: y - 20 + (Math.random() - 0.5) * 90,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 190 - Math.random() * 140,
        size: 56 + Math.random() * 78,
        endSize: 18,
        life: 0,
        maxLife: 0.8 + Math.random() * 0.9,
        color: fireColors[i % fireColors.length],
        outline: i > 14,
        gravity: -85,
        rotation: Math.random() * Math.PI,
        rotSpeed: 0,
        kind: 'fire',
      });
    }

    for (let i = 0; i < 16; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 210,
        y: y - 24 + (Math.random() - 0.5) * 65,
        vx: (Math.random() - 0.5) * 190,
        vy: -(140 + Math.random() * 190),
        size: (55 + Math.random() * 42) * 0.5,
        endSize: (145 + Math.random() * 55) * 0.5,
        life: 0,
        maxLife: 0.34 + Math.random() * 0.22,
        color: i % 2 === 0 ? '#1e293b' : '#0f172a',
        outline: true,
        gravity: -28,
        rotation: 0,
        rotSpeed: 0,
        kind: 'smoke',
      });
    }

    this.spawnArmorDebris(x, y - 20, 52);
  }

  private spawnWaveReinforcements(): void {
    const closeUp = this.isCloseUpCamera();
    const blueUnits = this.units.filter((u) => u.alive && u.faction === 'blue');
    const redUnits = this.units.filter((u) => u.alive && u.faction === 'red');

    if (closeUp) {
      const blueTanks = blueUnits.filter((u) => u.kind === 'tank_light' || u.kind === 'tank_heavy').length;
      const redTanks = redUnits.filter((u) => u.kind === 'tank_light' || u.kind === 'tank_heavy').length;
      const blueSquad = blueUnits.filter((u) => u.kind === 'rifleman' || u.kind === 'rocket' || u.kind === 'mortar').length;
      const redSquad = redUnits.filter((u) => u.kind === 'rifleman' || u.kind === 'rocket' || u.kind === 'mortar').length;

      if (this.cameraMode === 'TANK_TURRET_GIMBAL' || this.cameraMode === 'SHELL_FOLLOW_CAM') {
        if (blueTanks < 1) this.spawnUnit('blue', 'tank_heavy', 1240);
        if (redTanks < 1) this.spawnUnit('red', 'tank_heavy', 2160);
      } else if (this.cameraMode === 'SOLDIER_RUN_RELOAD') {
        if (blueSquad < 1) this.spawnUnit('blue', 'rifleman', 1320);
        if (redSquad < 1) this.spawnUnit('red', 'rifleman', 2080);
      } else if (this.cameraMode === 'JET_CLOSEUP') {
        if (!blueUnits.some((u) => u.kind === 'fighter_jet')) this.spawnUnit('blue', 'fighter_jet', 820, 350);
        if (!redUnits.some((u) => u.kind === 'fighter_jet')) this.spawnUnit('red', 'fighter_jet', 2680, 390);
      }
      return;
    }

    const blueAlive = blueUnits.length;
    const redAlive = redUnits.length;

    if (blueAlive < 10) {
      if (this.scenario.id === 'hormuz') {
        this.spawnUnit('blue', 'drone', 520);
      } else {
        this.spawnUnit('blue', 'rifleman', 460 + Math.random() * 240);
        if (Math.random() < 0.65) this.spawnUnit('blue', 'drone', 640);
      }
    }
    if (redAlive < 10) {
      if (this.scenario.id === 'hormuz') {
        this.spawnUnit('red', 'drone', 3020);
      } else {
        this.spawnUnit('red', 'rifleman', WORLD_W - 480 - Math.random() * 220);
        if (Math.random() < 0.65) this.spawnUnit('red', 'drone', WORLD_W - 640);
      }
    }
  }

  private updateWeather(dt: number): void {
    for (let i = 0; i < this.weather.length; i++) {
      const p = this.weather[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (this.scenario.weather === 'embers') {
        p.vx += Math.sin(this.scenarioElapsed * 4 + i) * 18 * dt;
        if (p.y < 140 || p.x < -20 || p.x > this.worldWidth + 20) {
          this.weather[i] = this.createWeatherParticle(false);
        }
      } else if (p.y > 1060 || p.x < -40 || p.x > this.worldWidth + 40) {
        const fresh = this.createWeatherParticle(false);
        if (this.scenario.weather === 'dust' || this.scenario.weather === 'sea_spray') {
          fresh.x = p.vx > 0 ? -20 : this.worldWidth + 20;
          fresh.y = 220 + Math.random() * 760;
        }
        this.weather[i] = fresh;
      }
    }
  }

  private updateCars(dt: number): void {
    for (const c of this.cars) {
      if (!c.alive) continue;
      if (c.airborne) {
        c.vy += 640 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.angle += c.spin * dt;
        const gy = this.getGroundY(c.x);
        if (c.y >= gy - 3) {
          c.y = gy - 3;
          c.vy = -c.vy * 0.25;
          c.vx *= 0.6;
          c.spin *= 0.35;
          if (Math.abs(c.vy) < 35) {
            c.airborne = false;
            c.vx = 0;
            c.spin = 0;
            this.spawnDustBurst(c.x, gy, 5);
          }
        }
      } else {
        const speedMult = this.sequence.active ? 2.4 : 1.0;
        c.x += c.vx * speedMult * dt;
        c.y = this.getGroundY(c.x) - 4;
        if (c.x < 80) {
          c.x = 80;
          c.dir = 1;
          c.vx = Math.abs(c.vx) || 65;
        } else if (c.x > WORLD_W - 80) {
          c.x = WORLD_W - 80;
          c.dir = -1;
          c.vx = -(Math.abs(c.vx) || 65);
        }
      }
    }
  }

  private updateBuildings(dt: number): void {
    for (const b of this.buildings) {
      if (b.collapsing && b.collapseProgress < 1) {
        b.collapseProgress = Math.min(1, b.collapseProgress + dt * 0.85);
        if (Math.random() < 0.35) {
          this.spawnSmokePuff(
            b.x + (Math.random() - 0.5) * b.width,
            b.y - b.height * (1 - b.collapseProgress) * 0.5,
            22,
            '#334155'
          );
        }
      }
    }
  }

  private updateCallouts(dt: number): void {
    for (const c of this.callouts) {
      c.life += dt;
      c.y -= 18 * dt;
    }
    this.callouts = this.callouts.filter((c) => c.life < c.maxLife);
  }

  private spawnCallout(x: number, y: number, text: string, faction: Faction): void {
    if (this.callouts.length > 6) this.callouts.shift();
    this.callouts.push({
      id: this.nextId++,
      x,
      y,
      text,
      faction,
      life: 0,
      maxLife: 1.45,
    });
    const pan = (x - this.camera.x) / (CANVAS_W * 0.5);
    this.sound.playRadioPTT(pan);
  }

  private findTarget(u: Unit): Unit | null {
    const enemies = this.units.filter((other) => other.alive && other.faction !== u.faction);
    if (enemies.length === 0) return null;

    let best: Unit | null = null;
    let bestScore = -Infinity;

    for (const e of enemies) {
      const dist = Math.hypot(e.x - u.x, e.y - u.y);
      let priority = 0;

      if (u.kind === 'aa_turret' || u.kind === 'sam_dome') {
        priority += e.kind === 'chopper' || e.kind === 'drone' ? 450 : 0;
      } else if (u.kind === 'drone' || u.kind === 'rocket' || u.kind === 'tank_heavy') {
        if (
          e.kind === 'tank_heavy' ||
          e.kind === 'tank_light' ||
          e.kind === 'bunker' ||
          e.kind === 'sam_dome' ||
          e.kind === 'warship'
        ) {
          priority += 260;
        }
      }

      const score = priority - dist * 0.65;
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private updateUnits(dt: number): void {
    for (const u of this.units) {
      if (!u.alive) {
        u.deathTimer += dt;
        if (
          u.kind === 'rifleman' ||
          u.kind === 'paratrooper' ||
          u.kind === 'rocket' ||
          u.kind === 'mortar'
        ) {
          u.vy += 680 * dt;
          u.x += u.vx * dt;
          u.y += u.vy * dt;
          u.ragdollAngle += u.ragdollSpin * dt;
          const gy = this.getGroundY(u.x);
          if (u.y >= gy) {
            u.y = gy;
            u.vx *= 0.72;
            u.vy = 0;
            u.ragdollSpin *= 0.5;
          }
        }
        continue;
      }

      u.hitFlash = Math.max(0, u.hitFlash - dt * 6);
      u.recoil = Math.max(0, u.recoil - dt * 52);
      u.barrelHeat = Math.max(0, (u.barrelHeat ?? 0) - dt * 0.34);
      u.reloadProgress = Math.max(0, u.reloadProgress - dt * 0.9);
      u.muzzleFlashTimer = Math.max(0, u.muzzleFlashTimer - dt);
      u.stateTimer += dt;
      u.hoverPhase += dt * 4.5;
      u.rotorPhase += dt * 42;
      u.crouchBlend += ((u.crouching ? 1 : 0) - u.crouchBlend) * Math.min(1, dt * 9);
      u.calloutCooldown -= dt;

      if (this.kargilMode) {
        continue;
      }

      // Soldier reload animation: eject empty magazine + bolt-rack spark + click SFX
      if (u.kind === 'rifleman' || u.kind === 'paratrooper') {
        if (u.reloadProgress > 0.65 && !u.magEjectedThisReload) {
          u.magEjectedThisReload = true;
          const pan = (u.x - this.camera.x) / (CANVAS_W * 0.5);
          this.droppedMags.push({
            x: u.x + u.facing * 9,
            y: u.y - (32 - u.crouchBlend * 10),
            vx: -u.facing * (35 + Math.random() * 25),
            vy: -55 - Math.random() * 35,
            angle: 0,
            spin: (Math.random() > 0.5 ? 1 : -1) * 14,
            life: 0,
            maxLife: 1.5,
            color: this.factionThemes[u.faction].armorShadow,
          });
          this.spawnImpactSparks(u.x + u.facing * 12, u.y - (36 - u.crouchBlend * 10), '#fde047');
          this.sound.playReloadClick(pan);
          this.emitSfxCue('reload_click');
        } else if (u.reloadProgress < 0.15) {
          u.magEjectedThisReload = false;
        }
      }

      const target = this.findTarget(u);
      u.targetId = target ? target.id : null;
      if (target) {
        u.facing = target.x >= u.x ? 1 : -1;
      }

      if (u.kind === 'nuclear_silo') {
        if (!this.sequence.active) {
          u.hatchOpen = Math.max(0, u.hatchOpen - dt * 0.8);
        }
        continue;
      }

      if (u.kind === 'warship') {
        // Patrol ocean channel cleanly across wider Strait bounds
        const minWater = this.scenario.id === 'hormuz' ? 920 : 240;
        const maxWater = this.scenario.id === 'hormuz' ? 2680 : WORLD_W - 240;
        const dir = u.faction === 'blue' ? 1 : -1;
        u.x += Math.sin(u.stateTimer * 0.4 + u.id) * u.moveSpeed * dt + dir * 5 * dt;
        u.x = Math.max(minWater, Math.min(maxWater, u.x));
        u.y = this.scenario.groundBaseY + (u.isSubmarine ? 18 : 14) + Math.sin(u.stateTimer * 2 + u.id) * 2.5;
        if (target) {
          u.aimAngle = Math.atan2(target.y - 24 - (u.y - 22), target.x - u.x);
          u.turretAngle = u.aimAngle;
          this.handleUnitFiring(u, target, u.y - 22, dt);
        }
        continue;
      }

      if (u.kind === 'paratrooper' && u.parachuteOpen) {
        const gy = this.getGroundY(u.x);
        u.y += 88 * dt;
        u.x += Math.sin(u.hoverPhase * 0.6) * 28 * dt + this.scenario.windX * 0.18 * dt;
        if (u.y >= gy) {
          u.y = gy;
          u.parachuteOpen = false;
          u.kind = 'rifleman';
          this.spawnDustBurst(u.x, gy, 5);
        }
      } else if (u.kind === 'fighter_jet') {
        // Supersonic fighter sweep with banking, afterburners, decoy flares & incoming flak
        if (u.x < 180) u.facing = 1;
        if (u.x > WORLD_W - 180) u.facing = -1;
        const desiredVx = u.facing * u.moveSpeed;
        u.vx += (desiredVx - u.vx) * Math.min(1, dt * 2.2);
        u.x += u.vx * dt;
        const cruiseAlt = 330 + Math.sin(u.stateTimer * 1.45 + u.id) * 68;
        u.vy = (cruiseAlt - u.y) * 2.4;
        u.y += u.vy * dt;
        u.bankAngle = Math.sin(u.stateTimer * 2.1 + u.id) * 0.42;
        u.afterburnerPulse = (u.afterburnerPulse ?? 0) + dt * 28;
        u.aimAngle = u.facing === 1 ? Math.atan2(u.vy, Math.abs(u.vx)) : Math.PI - Math.atan2(u.vy, Math.abs(u.vx));

        // Afterburner exhaust ember/smoke trail (compact so JET_CLOSEUP stays razor sharp)
        if (Math.random() < dt * 24) {
          this.particles.push({
            x: u.x - u.facing * 48,
            y: u.y + (Math.random() - 0.5) * 5,
            vx: -u.facing * 135 + (Math.random() - 0.5) * 28,
            vy: (Math.random() - 0.5) * 22,
            size: 5.5,
            endSize: 12,
            life: 0,
            maxLife: 0.28,
            color: Math.random() > 0.32 ? '#fb923c' : '#cbd5e1',
            outline: false,
            gravity: -15,
            rotation: 0,
            rotSpeed: 0,
            kind: Math.random() > 0.45 ? 'spark' : 'smoke',
          });
        }

        // Pop countermeasure decoy flares periodically
        u.flareCooldown = (u.flareCooldown ?? 0.5) - dt;
        if (u.flareCooldown <= 0) {
          u.flareCooldown = this.cameraMode === 'JET_CLOSEUP' ? 1.45 : 2.6;
          for (let f = 0; f < 3; f++) {
            this.decoyFlares.push({
              x: u.x - u.facing * (18 + f * 7),
              y: u.y + 8,
              vx: -u.facing * (65 + f * 30) + (Math.random() - 0.5) * 25,
              vy: 95 + f * 35 + Math.random() * 25,
              life: 0,
              maxLife: 1.35 + f * 0.15,
              trailTimer: 0,
            });
          }
        }

        // Dramatic incoming mid-air flak bursts near the jet during dogfights / JET_CLOSEUP
        if (this.cameraMode === 'JET_CLOSEUP' && Math.random() < dt * 2.1) {
          const flakX = u.x + u.facing * (110 + Math.random() * 210);
          const flakY = u.y + (Math.random() - 0.5) * 140;
          this.projectiles.push({
            id: this.nextId++,
            faction: u.faction === 'blue' ? 'red' : 'blue',
            kind: 'flak_burst',
            x: flakX,
            y: flakY + 180,
            prevX: flakX,
            prevY: flakY + 180,
            vx: (Math.random() - 0.5) * 40,
            vy: -780,
            gravity: 0,
            damage: 14,
            blastRadius: 64,
            age: 0,
            maxAge: 0.24,
            targetId: null,
            smokeTimer: 0,
            alive: true,
          });
        }
      } else if (u.kind === 'chopper') {
        const targetCenter = target ? target.x - u.facing * 280 : WORLD_W * 0.5;
        const desiredX = Math.max(
          260,
          Math.min(WORLD_W - 260, targetCenter + Math.sin(u.stateTimer * 0.75) * 220)
        );
        const dx = desiredX - u.x;
        u.vx += (Math.max(-u.moveSpeed, Math.min(u.moveSpeed, dx * 1.4)) - u.vx) * dt * 2.5;
        u.x += u.vx * dt;
        const desiredY = 340 + Math.sin(u.stateTimer * 1.6) * 45;
        u.y += (desiredY - u.y) * dt * 2.2;
      } else if (u.kind === 'drone') {
        if (target) {
          const dist = Math.hypot(target.x - u.x, target.y - u.y);
          if (!u.diveLocked && dist < 580 && u.stateTimer > 1.0) {
            u.diveLocked = true;
          }
          if (u.diveLocked) {
            const angle = Math.atan2(target.y - 12 - u.y, target.x - u.x);
            const diveSpeed = 350;
            u.vx = Math.cos(angle) * diveSpeed;
            u.vy = Math.sin(angle) * diveSpeed;
            u.x += u.vx * dt;
            u.y += u.vy * dt;
            u.aimAngle = angle;

            if (dist < 28 || u.y >= this.getGroundY(u.x) - 6) {
              this.detonateExplosion(u.x, u.y, 82, 130, u.faction, 0.45, false);
              u.alive = false;
              u.deathTimer = 2.0;
              continue;
            }
          } else {
            const approachX = u.x + u.facing * u.moveSpeed * dt;
            const gy = this.getGroundY(approachX);
            const cruiseY = gy - 320 + Math.sin(u.hoverPhase) * 26;
            u.x = approachX;
            u.y += (cruiseY - u.y) * dt * 3;
            u.aimAngle = Math.atan2(target.y - u.y, target.x - u.x);
          }
        }
      } else {
        // Ground unit movement & panic running during alarm
        if (u.panicRunning && u.kind === 'rifleman') {
          u.crouching = false;
          u.facing = -1;
          u.x = Math.max(100, u.x - u.moveSpeed * 1.65 * dt);
          u.walkPhase += dt * 15;
          u.y = this.getGroundY(u.x);
          continue;
        }

        // Dynamic sprint-through-smoke -> crouch-behind-cover -> reload cadence in SOLDIER_RUN_RELOAD
        if (
          this.cameraMode === 'SOLDIER_RUN_RELOAD' &&
          u.id === this.camera.soldierFocusUnitId &&
          u.kind === 'rifleman'
        ) {
          const cycleT = u.stateTimer % 3.2;
          if (cycleT < 1.35) {
            u.crouching = false;
            const stepX = u.x + u.facing * (u.moveSpeed * 1.55) * dt;
            if (!(this.scenario.id === 'hormuz' && this.isOceanAt(stepX))) {
              u.x = stepX;
            }
            u.walkPhase += dt * 14;
            if (Math.random() < dt * 6) this.spawnDustBurst(u.x, u.y, 2);
          } else {
            u.crouching = true;
            if (cycleT > 1.35 && cycleT < 1.55 && u.reloadProgress <= 0.1) {
              u.reloadProgress = 1.0;
              u.magEjectedThisReload = false;
            }
          }
        } else if (u.moveSpeed > 0 && target) {
          const dist = Math.abs(target.x - u.x);
          const nextStepX = u.x + u.facing * u.moveSpeed * dt;
          const blockedByOcean = this.scenario.id === 'hormuz' && this.isOceanAt(nextStepX);

          const nearCover = this.props.some(
            (p) =>
              (p.kind === 'sandbag' || p.kind === 'rock' || p.kind === 'trench' || p.kind === 'blast_wall') &&
              Math.abs(p.x - u.x) < 44
          );

          if (!blockedByOcean && dist > u.preferredRange * 0.85) {
            u.crouching = false;
            u.x = nextStepX;
            u.walkPhase += dt * (u.kind === 'rifleman' ? 11 : 5);
            if ((u.kind === 'tank_light' || u.kind === 'tank_heavy') && Math.random() < dt * 11) {
              this.pendingDecals.push({
                kind: 'tread',
                x: u.x - u.facing * 12,
                y: this.getGroundY(u.x),
                radius: u.kind === 'tank_heavy' ? 14 : 11,
              });
            }
          } else if (!blockedByOcean && dist < u.preferredRange * 0.35 && (u.kind === 'rifleman' || u.kind === 'rocket')) {
            u.crouching = false;
            u.x -= u.facing * (u.moveSpeed * 0.55) * dt;
            u.walkPhase += dt * 8;
          } else {
            u.crouching =
              (u.kind === 'rifleman' || u.kind === 'rocket') &&
              (nearCover || Math.sin(u.id + u.stateTimer * 0.6) > -0.15);
          }
        }
        u.x = Math.max(90, Math.min(WORLD_W - 90, u.x));
        u.y = this.getGroundY(u.x);
      }

      if (target && u.kind !== 'drone') {
        const muzzleOriginY =
          u.kind === 'tank_light' || u.kind === 'tank_heavy'
            ? u.y - 38 * u.scale
            : u.kind === 'bunker' || u.kind === 'aa_turret' || u.kind === 'sam_dome' || u.kind === 'coastal_battery'
              ? u.y - 28 * u.scale
              : u.kind === 'chopper'
                ? u.y + 12
                : u.kind === 'fighter_jet'
                  ? u.y + 10
                  : u.y - (38 - u.crouchBlend * 11);

        const desiredAim = Math.atan2(target.y - 24 - muzzleOriginY, target.x - u.x);
        if (u.kind !== 'fighter_jet') {
          u.aimAngle = desiredAim;
        }
        u.turretAngle = desiredAim;

        const dist = Math.hypot(target.x - u.x, target.y - u.y);
        if (dist <= u.preferredRange * 1.25) {
          this.handleUnitFiring(u, target, muzzleOriginY, dt);
        }
      }
    }

    this.units = this.units.filter((u) => u.alive || u.deathTimer < 2.2);
  }

  private handleUnitFiring(u: Unit, target: Unit, muzzleY: number, dt: number): void {
    if (this.weaponsHold) return;
    const pan = (u.x - this.camera.x) / (CANVAS_W * 0.5);

    if (u.burstRemaining > 0) {
      u.burstCooldown -= dt;
      if (u.burstCooldown <= 0) {
        u.burstRemaining -= 1;
        u.burstCooldown = u.kind === 'aa_turret' || u.kind === 'bunker' ? 0.085 : 0.11;
        this.fireWeapon(u, target, muzzleY, pan);
      }
      return;
    }

    const macroBoost =
      (this.cameraMode === 'TANK_TURRET_GIMBAL' || this.cameraMode === 'SHELL_FOLLOW_CAM') &&
      (u.kind === 'tank_light' || u.kind === 'tank_heavy')
        ? 1.55
        : 1.0;
    u.fireCooldown -= dt * macroBoost;
    if (u.fireCooldown > 0) return;

    if (u.kind === 'rifleman' || u.kind === 'paratrooper') {
      u.burstRemaining = 3;
      u.burstCooldown = 0;
      u.fireCooldown = 1.15 + Math.random() * 0.55;
      u.reloadProgress = 1.0;
      u.magEjectedThisReload = false;

      if (u.calloutCooldown <= 0 && Math.random() < 0.35) {
        u.calloutCooldown = 4.5 + Math.random() * 4;
        const phrase = CALLOUT_PHRASES[Math.floor(Math.random() * CALLOUT_PHRASES.length)];
        this.spawnCallout(u.x, u.y - 72, phrase, u.faction);
      }
    } else if (u.kind === 'bunker' || u.kind === 'aa_turret') {
      u.burstRemaining = 5;
      u.burstCooldown = 0;
      u.fireCooldown = 0.85 + Math.random() * 0.45;
    } else if (u.kind === 'chopper') {
      u.burstRemaining = 4;
      u.burstCooldown = 0;
      u.fireCooldown = 1.45 + Math.random() * 0.5;
    } else if (u.kind === 'fighter_jet') {
      u.fireCooldown = 1.35 + Math.random() * 0.45;
      this.fireWeapon(u, target, muzzleY, pan);
    } else if (u.kind === 'sam_dome' || u.kind === 'coastal_battery') {
      u.burstRemaining = u.isMlrs ? 4 : 2;
      u.burstCooldown = u.isMlrs ? 0.14 : 0.2;
      u.fireCooldown = u.isMlrs ? 2.4 + Math.random() * 0.5 : 2.0 + Math.random() * 0.5;
    } else if (u.kind === 'warship') {
      u.burstRemaining = u.isSubmarine ? 3 : 2;
      u.burstCooldown = 0.22;
      u.fireCooldown = 2.1 + Math.random() * 0.6;
    } else if (u.kind === 'tank_light' || u.kind === 'tank_heavy') {
      u.fireCooldown = u.kind === 'tank_heavy' ? 2.1 + Math.random() * 0.5 : 1.7 + Math.random() * 0.45;
      u.reloadProgress = 1.0;
      this.fireWeapon(u, target, muzzleY, pan);
    } else if (u.kind === 'mortar') {
      u.fireCooldown = 2.5 + Math.random() * 0.7;
      this.fireWeapon(u, target, muzzleY, pan);
    } else if (u.kind === 'rocket') {
      u.fireCooldown = 2.2 + Math.random() * 0.6;
      this.fireWeapon(u, target, muzzleY, pan);
    }
  }

  private fireWeapon(u: Unit, target: Unit, muzzleY: number, pan: number): void {
    const dirX = Math.cos(u.aimAngle);
    const dirY = Math.sin(u.aimAngle);
    this.intensityScore += 2.2;

    if (u.kind === 'rifleman' || u.kind === 'paratrooper') {
      if (this.isStrayBulletSuppressed()) return;
      const mx = u.x + dirX * 28;
      const my = muzzleY + dirY * 28;
      const a = u.aimAngle + (Math.random() - 0.5) * 0.08;
      const speed = 980;
      u.muzzleFlashTimer = 0.065;

      this.projectiles.push({
        id: this.nextId++,
        faction: u.faction,
        kind: 'bullet',
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        gravity: 22,
        damage: 14,
        blastRadius: 0,
        age: 0,
        maxAge: 1.3,
        targetId: null,
        smokeTimer: 0,
        alive: true,
      });

      this.spawnMuzzleFlash(mx, my, a, 12, '#fde047');
      this.spawnCasing(u.x + u.facing * 6, muzzleY - 2, -u.facing * (45 + Math.random() * 45));
      this.sound.playRifle(pan);
      if (this.sfxClock - this.lastGunCueTime >= 0.045) {
        this.lastGunCueTime = this.sfxClock;
        this.emitSfxCue('gun_burst');
      }
    } else if (u.kind === 'bunker' || u.kind === 'aa_turret') {
      if (this.isStrayBulletSuppressed()) return;
      const mx = u.x + dirX * 36;
      const my = muzzleY + dirY * 36;
      const a = u.aimAngle + (Math.random() - 0.5) * 0.08;
      const speed = 1140;
      u.recoil = 6;
      u.muzzleFlashTimer = 0.06;

      const projId = this.nextId++;
      this.projectiles.push({
        id: projId,
        faction: u.faction,
        kind: u.kind === 'aa_turret' ? 'tracer_cyan' : 'tracer_red',
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        gravity: 10,
        damage: 16,
        blastRadius: 0,
        age: 0,
        maxAge: 1.4,
        targetId: null,
        smokeTimer: 0,
        alive: true,
      });

      this.spawnMuzzleFlash(mx, my, a, 18, this.factionThemes[u.faction].tracer);
      this.spawnCasing(u.x - u.facing * 6, muzzleY - 4, -u.facing * (55 + Math.random() * 45));
      this.sound.playHeavyGun(pan);
      if (this.sfxClock - this.lastGunCueTime >= 0.045) {
        this.lastGunCueTime = this.sfxClock;
        this.emitSfxCue('gun_burst');
      }

      if (
        this.cameraMode === 'SHELL_FOLLOW_CAM' &&
        this.camera.macroLockTimer <= 0 &&
        !this.units.some((t) => t.alive && (t.kind === 'tank_heavy' || t.kind === 'tank_light'))
      ) {
        this.camera.macroSourceUnitId = u.id;
        this.camera.macroTargetProjectileId = projId;
        this.camera.shellFollowHoldTimer = 0.2;
        this.camera.macroLockTimer = 2.6;
        this.camera.timeScale = 0.45;
      }
    } else if (u.kind === 'fighter_jet') {
      const mx = u.x + u.facing * 24;
      const my = u.y + 12;
      const launchAngle = Math.atan2(target.y - my, target.x - mx);
      const speed = 780;
      u.muzzleFlashTimer = 0.09;

      this.projectiles.push({
        id: this.nextId++,
        faction: u.faction,
        kind: 'aa_missile',
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: Math.cos(launchAngle) * speed,
        vy: Math.sin(launchAngle) * speed,
        gravity: 0,
        damage: 105,
        blastRadius: 74,
        age: 0,
        maxAge: 2.6,
        targetId: target.id,
        smokeTimer: 0,
        alive: true,
      });

      this.spawnMuzzleFlash(mx, my, launchAngle, 20, '#fef08a');
      this.spawnSmokePuff(mx - u.facing * 12, my, 15, '#e2e8f0');
      this.intensityScore += 7;
      this.sound.playJetMissile(pan);
      this.emitSfxCue('jet_missile');
    } else if (u.kind === 'sam_dome' || u.kind === 'coastal_battery' || u.kind === 'warship') {
      // High-arcing SAM / Coastal Interceptor Missile
      const launchX = u.x + u.facing * 14;
      const launchY = u.y - 34;
      const dx = target.x - launchX;
      const flightTime = 1.65;
      const g = 310;
      const vx = dx / flightTime;
      const vy = (target.y - 16 - launchY - 0.5 * g * flightTime * flightTime) / flightTime;

      this.projectiles.push({
        id: this.nextId++,
        faction: u.faction,
        kind: 'sam_interceptor',
        x: launchX,
        y: launchY,
        prevX: launchX,
        prevY: launchY,
        vx,
        vy,
        gravity: g,
        damage: 95,
        blastRadius: 76,
        age: 0,
        maxAge: 3.2,
        targetId: target.id,
        smokeTimer: 0,
        alive: true,
      });

      this.spawnSmokePuff(launchX, launchY, 18, '#e2e8f0');
      this.intensityScore += 6;
      this.sound.playMissileLaunch(pan);
      this.emitSfxCue(u.kind === 'warship' ? 'cannon_fire' : 'jet_missile');
      const activeSamCount = this.projectiles.filter(
        (pr) => pr.alive && (pr.kind === 'sam_interceptor' || pr.kind === 'aa_missile')
      ).length;
      if (u.kind === 'sam_dome' || activeSamCount >= 2) {
        this.ewJamTimer = Math.max(this.ewJamTimer, 0.85);
      }
    } else if (u.kind === 'tank_light' || u.kind === 'tank_heavy') {
      u.recoil = this.cameraMode === 'TANK_TURRET_GIMBAL' ? 24 : 18;
      u.barrelHeat = 1.0;
      u.muzzleFlashTimer = 0.14;
      const barrelLen = u.kind === 'tank_heavy' ? 68 : 56;
      const mx = u.x + dirX * barrelLen;
      const my = muzzleY + dirY * barrelLen;
      const speed = u.kind === 'tank_heavy' ? 880 : 800;

      // Slightly flatter trajectory during SHELL_FOLLOW_CAM so APFSDS shells track smoothly straight into target armor
      const shellGravity = this.cameraMode === 'SHELL_FOLLOW_CAM' ? 42 : 95;
      const shellLift = this.cameraMode === 'SHELL_FOLLOW_CAM' ? 14 : 35;

      const projId = this.nextId++;
      this.projectiles.push({
        id: projId,
        faction: u.faction,
        kind: 'shell',
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: dirX * speed,
        vy: dirY * speed - shellLift,
        gravity: shellGravity,
        damage: u.kind === 'tank_heavy' ? 110 : 80,
        blastRadius: u.kind === 'tank_heavy' ? 84 : 66,
        age: 0,
        maxAge: 2.6,
        targetId: null,
        smokeTimer: 0,
        alive: true,
      });

      this.spawnMuzzleFlash(mx, my, u.aimAngle, 34, '#fb923c');
      this.spawnImpactSparks(mx, my, '#ff9e1b');
      this.spawnCasing(u.x - u.facing * 12, muzzleY - 4, -u.facing * (70 + Math.random() * 35));
      if (this.cameraMode === 'TANK_TURRET_GIMBAL') {
        this.casings.push({
          x: u.x - u.facing * 14,
          y: muzzleY - 8,
          vx: -u.facing * (92 + Math.random() * 35),
          vy: -(140 + Math.random() * 55),
          angle: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 20,
          life: 0,
          maxLife: 1.15,
          size: 7.5,
        });
      }
      this.spawnDustBurst(u.x, u.y, 6);
      this.addTrauma(0.26);
      this.camVelX -= u.facing * 45;
      this.intensityScore += 9;
      this.sound.playTankFire(pan);
      this.emitSfxCue('cannon_fire');

      if (this.cameraMode === 'TANK_TURRET_GIMBAL') {
        // Lock onto firing tank turret through its entire firing cycle without mid-shot target swapping
        if (this.camera.macroSourceUnitId === null || this.camera.macroSourceUnitId === u.id) {
          this.camera.macroSourceUnitId = u.id;
          this.camera.tankCycleLockTimer = 1.65;
        }
        this.camera.macroTargetProjectileId = null;
        this.camera.shellFollowHoldTimer = 0;
        this.camera.macroLockTimer = 0;
        this.camera.timeScale = 1.0;
      } else if (this.cameraMode === 'SHELL_FOLLOW_CAM' && this.camera.macroLockTimer <= 0) {
        // 0.20s muzzle flash hold, then 0.45x slow-mo tight APFSDS shell track into target impact
        this.camera.macroSourceUnitId = u.id;
        this.camera.macroTargetProjectileId = projId;
        this.camera.shellFollowHoldTimer = 0.2;
        this.camera.macroLockTimer = 3.2;
        this.camera.timeScale = 0.45;
      }
    } else if (u.kind === 'mortar') {
      const dx = target.x - u.x + (Math.random() - 0.5) * 70;
      const flightTime = 1.65;
      const g = 460;
      const vx = dx / flightTime;
      const dy = target.y - (u.y - 22);
      const vy = (dy - 0.5 * g * flightTime * flightTime) / flightTime;

      const mx = u.x + u.facing * 12;
      const my = u.y - 28;
      u.recoil = 8;
      u.muzzleFlashTimer = 0.09;

      this.projectiles.push({
        id: this.nextId++,
        faction: u.faction,
        kind: 'mortar',
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx,
        vy,
        gravity: g,
        damage: 95,
        blastRadius: 90,
        age: 0,
        maxAge: 3.2,
        targetId: null,
        smokeTimer: 0,
        alive: true,
      });

      this.spawnMuzzleFlash(mx, my, -Math.PI / 2 + u.facing * 0.35, 22, '#fcd34d');
      this.intensityScore += 6;
      this.sound.playMortarFire(pan);
      this.emitSfxCue('cannon_fire');
    } else if (u.kind === 'rocket') {
      const mx = u.x + dirX * 28;
      const my = muzzleY + dirY * 28;
      const speed = 540;
      u.recoil = 7;

      this.projectiles.push({
        id: this.nextId++,
        faction: u.faction,
        kind: 'rocket',
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: dirX * speed,
        vy: dirY * speed,
        gravity: 0,
        damage: 95,
        blastRadius: 68,
        age: 0,
        maxAge: 2.5,
        targetId: target.id,
        smokeTimer: 0,
        alive: true,
      });

      this.spawnSmokePuff(u.x - dirX * 18, muzzleY - dirY * 18, 16, '#cbd5e1');
      this.intensityScore += 6;
      this.sound.playMissileLaunch(pan);
      this.emitSfxCue('jet_missile');
    } else if (u.kind === 'chopper') {
      if (this.isStrayBulletSuppressed()) return;
      const mx = u.x + u.facing * 32;
      const my = u.y + 14;
      const a = u.aimAngle + (Math.random() - 0.5) * 0.08;
      const speed = 1000;
      u.muzzleFlashTimer = 0.06;

      this.projectiles.push({
        id: this.nextId++,
        faction: u.faction,
        kind: 'tracer_cyan',
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        gravity: 10,
        damage: 18,
        blastRadius: 0,
        age: 0,
        maxAge: 1.8,
        targetId: null,
        smokeTimer: 0,
        alive: true,
      });

      this.spawnMuzzleFlash(mx, my, a, 16, this.factionThemes[u.faction].tracer);
      this.sound.playHeavyGun(pan);
      if (this.sfxClock - this.lastGunCueTime >= 0.045) {
        this.lastGunCueTime = this.sfxClock;
        this.emitSfxCue('gun_burst');
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      p.prevX = p.x;
      p.prevY = p.y;
      p.age += dt;
      if (p.age > p.maxAge) {
        if (p.kind === 'flak_burst') {
          this.detonateExplosion(p.x, p.y, 64, p.damage, p.faction, 0.25, false, false);
        }
        p.alive = false;
        continue;
      }

      if ((p.kind === 'rocket' || p.kind === 'aa_missile') && p.targetId !== null) {
        const tgt = this.units.find((u) => u.id === p.targetId && u.alive);
        if (tgt) {
          const desired = Math.atan2(tgt.y - 12 - p.y, tgt.x - p.x);
          const speed = Math.hypot(p.vx, p.vy);
          const cur = Math.atan2(p.vy, p.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turnRate = p.kind === 'aa_missile' ? 4.4 : 3.0;
          const nextA = cur + Math.max(-turnRate * dt, Math.min(turnRate * dt, diff));
          p.vx = Math.cos(nextA) * speed;
          p.vy = Math.sin(nextA) * speed;
        }
      }

      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (
        p.kind === 'mortar' ||
        p.kind === 'rocket' ||
        p.kind === 'aa_missile' ||
        p.kind === 'shell' ||
        p.kind === 'sam_interceptor' ||
        p.kind === 'ballistic_nuke' ||
        p.kind === 'lgb_bomb'
      ) {
        p.smokeTimer -= dt;
        if (p.smokeTimer <= 0) {
          p.smokeTimer =
            p.kind === 'ballistic_nuke'
              ? 0.014
              : p.kind === 'shell'
                ? 0.025
                : p.kind === 'lgb_bomb'
                  ? 0.022
                  : 0.018;
          this.spawnSmokePuff(
            p.x,
            p.y,
            p.kind === 'ballistic_nuke' ? 26 : p.kind === 'lgb_bomb' ? 12 : p.kind === 'mortar' ? 14 : 11,
            p.kind === 'ballistic_nuke' || p.kind === 'aa_missile' || p.kind === 'lgb_bomb' ? '#f8fafc' : '#94a3b8'
          );
        }
      }

      // Mid-air missile-vs-missile intercept check (SAM / AAM vs incoming rockets, missiles, mortars, nukes)
      if ((p.kind === 'sam_interceptor' || p.kind === 'aa_missile') && p.y < this.getGroundY(p.x) - 20) {
        let interceptedMissile = false;
        for (const ep of this.projectiles) {
          if (!ep.alive || ep.faction === p.faction) continue;
          if (
            ep.kind !== 'rocket' &&
            ep.kind !== 'aa_missile' &&
            ep.kind !== 'ballistic_nuke' &&
            ep.kind !== 'mortar'
          ) {
            continue;
          }
          if (Math.hypot(ep.x - p.x, ep.y - p.y) < 36) {
            const epTheme = this.factionThemes[ep.faction];
            this.spawnInterceptExplosion(ep.x, ep.y, p.vx, p.vy, epTheme.primary, epTheme.armor);
            this.addTrauma(0.38);
            this.emitSfxCue('explosion');
            ep.alive = false;
            p.alive = false;
            interceptedMissile = true;
            break;
          }
        }
        if (interceptedMissile) continue;
      }

      // Ballistic Nuke & Kargil Paveway LGB ignore intermediate units until exact detonation!
      if (!p.isNuclear && !(p.kind === 'lgb_bomb' && this.kargilMode)) {
        let hit = false;
        for (const u of this.units) {
          if (!u.alive || u.faction === p.faction) continue;
          const hitW =
            u.kind === 'tank_heavy' || u.kind === 'warship'
              ? 52
              : u.kind === 'tank_light' || u.kind === 'chopper' || u.kind === 'sam_dome' || u.kind === 'fighter_jet'
                ? 44
                : u.kind === 'drone'
                  ? 26
                  : 18;
          const hitH =
            u.kind === 'tank_heavy' || u.kind === 'tank_light'
              ? 44
              : u.kind === 'chopper' || u.kind === 'fighter_jet'
                ? 32
                : u.kind === 'drone'
                  ? 24
                  : 46;
          const centerY = u.kind === 'drone' || u.kind === 'chopper' || u.kind === 'fighter_jet' ? u.y : u.y - hitH * 0.5;

          if (Math.abs(p.x - u.x) < hitW && Math.abs(p.y - centerY) < hitH * 0.7) {
            const isHeavyMissile =
              p.kind === 'rocket' ||
              p.kind === 'sam_interceptor' ||
              p.kind === 'aa_missile' ||
              p.kind === 'shell' ||
              p.kind === 'mortar';
            const isAirborneTarget = u.kind === 'fighter_jet' || u.kind === 'drone' || u.kind === 'chopper';
            if (
              this.cameraMode === 'SHELL_FOLLOW_CAM' &&
              p.kind === 'shell' &&
              (u.kind === 'tank_light' || u.kind === 'tank_heavy')
            ) {
              this.triggerXRayPenetration(u);
              this.camera.macroLockTimer = Math.max(this.camera.macroLockTimer, 0.85);
            }
            if (isAirborneTarget) {
              this.damageUnit(u, Math.max(p.damage, p.blastRadius > 0 ? p.damage * 1.1 : p.damage), p.vx, isHeavyMissile, p.vy);
              if (u.alive && p.blastRadius > 0) {
                const uTheme = this.factionThemes[u.faction];
                this.spawnInterceptExplosion(p.x, p.y, p.vx, p.vy, uTheme.primary, uTheme.armor);
              } else {
                this.spawnImpactSparks(p.x, p.y, '#fde047');
              }
            } else if (p.blastRadius > 0) {
              this.detonateExplosion(p.x, p.y, p.blastRadius, p.damage, p.faction, 0.35, false, isHeavyMissile);
            } else {
              this.damageUnit(u, p.damage, p.vx, isHeavyMissile, p.vy);
              // Armor debris & sparks (Zero gore!)
              this.spawnImpactSparks(p.x, p.y, '#fde047');
              this.spawnArmorDebris(p.x, p.y, 3);
            }
            p.alive = false;
            hit = true;
            break;
          }
        }
        if (hit) continue;
      }

      if (p.kind === 'lgb_bomb' && this.kargilMode) {
        continue;
      }

      const gy = this.getGroundY(p.x);
      if (p.y >= gy) {
        if (this.isOceanAt(p.x)) {
          if (p.isNuclear) {
            this.detonateExplosion(p.x, gy, p.blastRadius, p.damage, p.faction, 1.0, true);
          } else {
            this.spawnWaterSplash(p.x, gy, p.blastRadius);
          }
        } else if (p.isNuclear) {
          this.detonateExplosion(p.x, gy, p.blastRadius, p.damage, p.faction, 1.0, true);
          this.craters.push({ x: p.x, y: gy, radius: 130, alpha: 0.95 });
        } else if (p.blastRadius > 0) {
          this.detonateExplosion(p.x, gy, p.blastRadius, p.damage, p.faction, 0.42, false);
          this.craters.push({ x: p.x, y: gy, radius: p.blastRadius * 0.38, alpha: 0.85 });
          if (this.craters.length > 30) this.craters.shift();
        } else {
          this.spawnDustBurst(p.x, gy, 3);
        }
        p.alive = false;
      }
    }

    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  private isHeavyUnit(kind: UnitKind): boolean {
    return (
      kind === 'tank_light' ||
      kind === 'tank_heavy' ||
      kind === 'bunker' ||
      kind === 'aa_turret' ||
      kind === 'chopper' ||
      kind === 'sam_dome' ||
      kind === 'warship' ||
      kind === 'coastal_battery' ||
      kind === 'nuclear_silo'
    );
  }

  private triggerHitStopAndSplit(stopFrames = 3, splitFrames = 12, splitPx = 6): void {
    this.camera.hitStopFrames = Math.max(this.camera.hitStopFrames, stopFrames);
    this.camera.rgbSplitFrames = Math.max(this.camera.rgbSplitFrames, splitFrames);
    this.camera.rgbSplitPx = Math.max(this.camera.rgbSplitPx, splitPx);
  }

  private triggerImpactJuice(
    _flashAmount: number,
    aberrationAmount: number,
    _color = '#ffffff'
  ): void {
    // Full-screen flashes removed (zero strobing); normal hits flash only hit units locally
    this.camera.screenFlash = 0;
    this.camera.aberration = Math.min(1.0, Math.max(this.camera.aberration, aberrationAmount));
  }

  private damageUnit(
    u: Unit,
    amount: number,
    impulseX = 0,
    fromHeavyMissile = false,
    impulseY = 0
  ): void {
    const coverMult = u.crouching ? 0.65 : 1.0;
    const effectiveDamage = amount * coverMult;
    const prevHp = u.hp;
    u.hp -= effectiveDamage;
    if (
      this.cameraMode === 'TANK_TURRET_GIMBAL' &&
      u.id === this.camera.macroSourceUnitId &&
      this.camera.tankCycleLockTimer > 0
    ) {
      u.hp = Math.max(60, u.hp);
    }
    u.hitFlash = 1.0;

    const isHeavy = this.isHeavyUnit(u.kind);
    const inCameraRange =
      Math.abs(u.x - this.camera.x) * this.camera.zoom < CANVAS_W * 0.65;

    // Critical hit on heavy unit visible to camera -> chromatic aberration (no full-screen flash)
    if (
      isHeavy &&
      inCameraRange &&
      u.alive &&
      (effectiveDamage >= 65 || (prevHp >= u.maxHp * 0.35 && u.hp < u.maxHp * 0.35))
    ) {
      this.triggerImpactJuice(0, 0.52, '#fef08a');
    }

    // Major missile hit on warship -> 3-frame HIT_STOP + ±6px RGB split (and Hero Cutaway if armed)
    if (u.kind === 'warship' && (fromHeavyMissile || effectiveDamage >= 55 || u.hp <= 0)) {
      this.emitSfxCue('ship_hit');
      if (
        this.heroCutsceneMode === 'COOLDOWN_12S' &&
        this.heroCutsceneCooldown <= 0 &&
        !this.sequence.active &&
        !this.heroCutscene.active
      ) {
        this.triggerShipSinkingCutscene(u, false);
      } else if (inCameraRange) {
        this.triggerHitStopAndSplit(3, 12, 6);
      }
    }

    if (u.hp <= 0 && u.alive) {
      u.alive = false;
      u.deathTimer = 0;

      // Hero Cutaway Auto-Trigger: CHOPPER_MAYDAY on first chopper shot down (COOLDOWN_12S)
      if (
        u.kind === 'chopper' &&
        this.heroCutsceneMode === 'COOLDOWN_12S' &&
        !this.chopperMaydayTriggeredThisScenario &&
        this.heroCutsceneCooldown <= 0 &&
        !this.sequence.active &&
        !this.heroCutscene.active
      ) {
        this.triggerChopperMaydayCutscene(u, false);
        return;
      }

      if (u.kind === 'fighter_jet' || u.kind === 'drone' || u.kind === 'chopper') {
        const pal = this.factionThemes[u.faction];
        this.spawnInterceptExplosion(
          u.x,
          u.y,
          impulseX || u.vx,
          impulseY || u.vy,
          pal.primary,
          pal.armor
        );
        this.addTrauma(0.5);
        this.emitSfxCue('explosion');
        if (inCameraRange) {
          this.triggerImpactJuice(0.42, 0.72, '#fb923c');
        }
        return;
      }

      if (isHeavy) {
        if (u.kind !== 'warship') {
          this.pendingDecals.push({
            kind: 'wreck',
            x: u.x,
            y: this.getGroundY(u.x),
            radius: u.kind === 'tank_heavy' ? 42 : 32,
          });
        }
        if (inCameraRange) {
          this.triggerImpactJuice(0.46, 0.8, '#fb923c');
        }
        this.detonateExplosion(
          u.x,
          u.y - 24,
          96,
          45,
          u.faction === 'blue' ? 'red' : 'blue',
          0.55,
          false,
          true
        );
      } else {
        // Stylized comic armor-debris knockback (NO gore!)
        u.vx = Math.sign(impulseX || -u.facing) * (85 + Math.random() * 95);
        u.vy = -(175 + Math.random() * 95);
        u.ragdollSpin = (Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 6);
        this.spawnImpactSparks(u.x, u.y - 24, '#fbbf24');
        this.spawnArmorDebris(u.x, u.y - 24, 5);
      }
    }
  }

  private triggerXRayPenetration(u: Unit): void {
    const spall: XRayPenetrationState['spall'] = [];
    for (let i = 0; i < 18; i++) {
      const ang = (Math.random() - 0.5) * 1.15;
      const spd = 120 + Math.random() * 210;
      spall.push({
        x: -24,
        y: (Math.random() - 0.5) * 16,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
      });
    }
    this.xrayPenetration = {
      active: true,
      timer: 0,
      duration: 0.8,
      targetX: u.x,
      targetY: u.y - 30,
      faction: u.faction,
      spall,
    };
  }

  private detonateExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    attackerFaction: Faction,
    traumaBoost: number,
    isNuclear: boolean,
    fromHeavyMissile = false
  ): void {
    this.explosionCountThisFrame += 1;
    this.addTrauma(traumaBoost);
    this.intensityScore += isNuclear ? 30 : 14 * traumaBoost;

    // 10-frame dynamic explosion ground bloom & directional shadow cast + permanent battlefield scar decal
    this.dynamicLights.push({
      x,
      y,
      radius: Math.max(115, radius * 2.15),
      color: isNuclear ? '#ffffff' : '#ff8c2a',
      life: 0,
      maxLife: 10 / 60,
      isBlast: true,
    });
    if (!this.isOceanAt(x)) {
      this.pendingDecals.push({
        kind: isNuclear || radius >= 75 ? 'crater' : 'scorch',
        x,
        y: this.getGroundY(x),
        radius: isNuclear ? 220 : Math.max(24, radius * 0.56),
      });
    }

    // Close-to-camera explosion shock -> chromatic aberration & hit-stop (zero full-screen strobe)
    const horizScreenDist = Math.abs(x - this.camera.x) * this.camera.zoom;
    const screenY = CAMERA_PIVOT_Y + (y - this.camera.y) * this.camera.zoom;
    const onScreen = horizScreenDist < 460 && screenY > -80 && screenY < CANVAS_H + 80;
    if (isNuclear || onScreen) {
      const proximity = isNuclear ? 1.0 : Math.max(0, 1 - horizScreenDist / 460);
      const shockPower = Math.min(1.0, traumaBoost * 1.45 * (0.42 + 0.58 * proximity));
      if (isNuclear || shockPower >= 0.25) {
        this.triggerImpactJuice(
          0,
          isNuclear ? 1.0 : shockPower * 0.85,
          isNuclear ? '#ffffff' : '#fb923c'
        );
      }
      if (isNuclear || (fromHeavyMissile && (damage >= 65 || radius >= 65))) {
        this.triggerHitStopAndSplit(3, 12, 6);
        this.camera.impactInkFrames = 0;
      }
    }
    if (isNuclear || (fromHeavyMissile && radius >= 82)) {
      this.ewJamTimer = Math.max(this.ewJamTimer, isNuclear ? 2.2 : 0.72);
    }

    if (isNuclear) {
      this.sound.playNukeShockwave(true);
      this.emitSfxCue('nuke_flash');
      this.sequence.impactX = x;
      this.sequence.impactY = y;
      this.sequence.glitchTimer = 2.4;

      // Collapse buildings within blast radius!
      for (const b of this.buildings) {
        if (Math.abs(b.x - x) < radius * 1.45) {
          b.collapsing = true;
        }
      }
      // Toss road cars into the air!
      for (const c of this.cars) {
        const d = Math.abs(c.x - x);
        if (d < radius * 1.65) {
          c.airborne = true;
          c.vx = Math.sign(c.x - x || 1) * (190 + Math.random() * 220);
          c.vy = -(310 + Math.random() * 260);
          c.spin = (Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 8);
        }
      }
    } else {
      const pan = (x - this.camera.x) / (CANVAS_W * 0.5);
      this.sound.playExplosion(traumaBoost * 2.1, pan);
      this.emitSfxCue('explosion');

      // Damage nearby destructible buildings on regular artillery/missile hits too
      for (const b of this.buildings) {
        if (!b.collapsing && Math.abs(b.x - x) < radius + b.width * 0.5) {
          b.hp -= damage * 1.1;
          if (b.hp <= 0) b.collapsing = true;
        }
      }
    }

    for (const u of this.units) {
      if (!u.alive || (!isNuclear && u.faction === attackerFaction)) continue;
      const d = Math.hypot(u.x - x, u.y - 16 - y);
      if (d <= radius) {
        const falloff = 1 - (d / radius) * 0.6;
        this.damageUnit(u, damage * falloff, (u.x - x) * 5, fromHeavyMissile || radius >= 75);
      }
    }

    // Expanding shockwave rings
    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius: isNuclear ? 620 : radius * 1.5,
      life: 0,
      maxLife: isNuclear ? 1.15 : 0.4,
      color: isNuclear ? '#ffffff' : '#fef08a',
      lineWidth: isNuclear ? 12 : 6,
      elliptical: y >= this.getGroundY(x) - 45,
    });
    this.shockwaves.push({
      x,
      y,
      radius: 6,
      maxRadius: isNuclear ? 820 : radius * 2.0,
      life: 0,
      maxLife: isNuclear ? 1.45 : 0.55,
      color: isNuclear ? 'rgba(251, 146, 60, 0.85)' : 'rgba(255,255,255,0.68)',
      lineWidth: isNuclear ? 6 : 3,
      elliptical: false,
    });

    // Bright white/orange fireball core held 6-8+ frames
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: isNuclear ? -35 : -12,
      size: isNuclear ? 135 : Math.max(26, radius * 0.62),
      endSize: isNuclear ? 165 : Math.max(22, radius * 0.54),
      life: 0,
      maxLife: isNuclear ? 0.34 : 0.135,
      color: '#ffffff',
      outline: false,
      gravity: 0,
      rotation: 0,
      rotSpeed: 0,
      kind: 'fire_core',
    });

    const fireCount = isNuclear ? 34 : 16;
    const fireColors = ['#ffffff', '#fff7ed', '#ff9e1b', '#ff6a00', '#ef4444'];
    for (let i = 0; i < fireCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (isNuclear ? 65 : 20) + Math.random() * (isNuclear ? 260 : 145);
      this.particles.push({
        x: x + (Math.random() - 0.5) * (isNuclear ? 70 : 16),
        y: y + (Math.random() - 0.5) * (isNuclear ? 40 : 16),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (isNuclear ? 110 : 45),
        size: (isNuclear ? 42 : 18) + Math.random() * (isNuclear ? 52 : 26),
        endSize: 8,
        life: 0,
        maxLife: isNuclear ? 0.6 + Math.random() * 0.45 : i < 5 ? 0.16 + Math.random() * 0.05 : 0.3 + Math.random() * 0.24,
        color: fireColors[i % fireColors.length],
        outline: i > 6,
        gravity: isNuclear ? -65 : -40,
        rotation: Math.random() * Math.PI,
        rotSpeed: 0,
        kind: 'fire',
      });
    }

    const smokeCount = isNuclear ? 14 : 6;
    for (let i = 0; i < smokeCount; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * (isNuclear ? 95 : 18),
        y: y - 8 + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * (isNuclear ? 140 : 65) + this.scenario.windX * 0.3,
        vy: -(isNuclear ? 110 + Math.random() * 120 : 50 + Math.random() * 85),
        size: ((isNuclear ? 38 : 16) + Math.random() * 18) * 0.5,
        endSize: ((isNuclear ? 96 : 36) + Math.random() * 20) * 0.5,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.22,
        color: i % 2 === 0 ? '#334155' : '#1e293b',
        outline: false,
        gravity: -22,
        rotation: 0,
        rotSpeed: 0,
        kind: 'smoke',
      });
    }

    // Ground impact soil/gravel ejecta fountain when detonating near terrain
    if (!this.isOceanAt(x) && y >= this.getGroundY(x) - 90) {
      const ejectaCount = isNuclear ? 18 : 7;
      for (let i = 0; i < ejectaCount; i++) {
        const spread = (Math.random() - 0.5) * 0.95;
        const vyUp = -(190 + Math.random() * (isNuclear ? 340 : 185));
        const vxSpread = Math.sin(spread) * (95 + Math.random() * 140) + this.scenario.windX * 0.25;
        this.particles.push({
          x: x + (Math.random() - 0.5) * 26,
          y: this.getGroundY(x) - 4,
          vx: vxSpread,
          vy: vyUp,
          size: (isNuclear ? 14 : 6) + Math.random() * 6,
          endSize: 2.5,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.35,
          color: i % 2 === 0 ? '#475569' : '#78350f',
          outline: false,
          gravity: 560,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 14,
          kind: 'debris',
        });
      }
    }

    this.spawnImpactSparks(x, y - 6, '#ff9e1b');
    this.spawnArmorDebris(x, y - 4, isNuclear ? 36 : 16);
  }

  private spawnInterceptExplosion(
    x: number,
    y: number,
    impactVx: number,
    impactVy: number,
    primaryColor: string,
    armorColor: string
  ): void {
    const impactAng = Math.hypot(impactVx, impactVy) > 5 ? Math.atan2(impactVy, impactVx) : -Math.PI * 0.5;

    this.dynamicLights.push({
      x,
      y,
      radius: 175,
      color: '#ff9e1b',
      life: 0,
      maxLife: 0.24,
      isBlast: true,
    });

    // Oversized bright white-orange peak bloom (~0.22s) masking destroyed sprite removal
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 62,
      endSize: 86,
      life: 0,
      maxLife: 0.22,
      color: '#ffffff',
      outline: false,
      gravity: 0,
      rotation: 0,
      rotSpeed: 0,
      kind: 'fire_core',
    });

    // Dual expanding intercept shockwave rings
    this.shockwaves.push({
      x,
      y,
      radius: 12,
      maxRadius: 155,
      life: 0,
      maxLife: 0.44,
      color: '#fde047',
      lineWidth: 6,
      elliptical: false,
    });
    this.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius: 215,
      life: 0,
      maxLife: 0.58,
      color: 'rgba(255,255,255,0.78)',
      lineWidth: 3.5,
      elliptical: false,
    });

    // Core fireballs
    const fireCols = ['#ffffff', '#fff7ed', '#fde047', '#fb923c', '#ef4444'];
    for (let i = 0; i < 10; i++) {
      const a = impactAng + (Math.random() - 0.5) * 2.4;
      const spd = 25 + Math.random() * 145;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 24,
        size: 20 + Math.random() * 24,
        endSize: 6,
        life: 0,
        maxLife: 0.2 + Math.random() * 0.2,
        color: fireCols[i % fireCols.length],
        outline: i > 4,
        gravity: -35,
        rotation: Math.random() * Math.PI,
        rotSpeed: 0,
        kind: 'fire',
      });
    }

    // Dense dark smoke plume
    for (let i = 0; i < 8; i++) {
      const a = impactAng + (Math.random() - 0.5) * Math.PI * 1.4;
      const spd = 20 + Math.random() * 75;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 22,
        y: y + (Math.random() - 0.5) * 22,
        vx: Math.cos(a) * spd + this.scenario.windX * 0.25,
        vy: Math.sin(a) * spd - 38 - Math.random() * 45,
        size: 16 + Math.random() * 14,
        endSize: 42 + Math.random() * 18,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        color: i % 2 === 0 ? '#0f172a' : '#1e293b',
        outline: false,
        gravity: -28,
        rotation: 0,
        rotSpeed: 0,
        kind: 'smoke',
      });
    }

    // 14 spinning angular vector debris shards flying along the impact vector
    const shardPalette = [primaryColor, armorColor, '#334155', '#1e293b', '#94a3b8'];
    for (let i = 0; i < 14; i++) {
      const cone = ((i / 13) - 0.5) * 2.3 + (Math.random() - 0.5) * 0.45;
      const ang = impactAng + cone + (i % 5 === 0 ? Math.PI : 0);
      const spd = 195 + Math.random() * 245;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        size: 8.5 + Math.random() * 6.5,
        endSize: 7.5,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.42,
        color: shardPalette[i % shardPalette.length],
        outline: true,
        gravity: 380,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 14),
        kind: 'debris',
      });
    }

    // 10 orange-white velocity spark streaks
    for (let i = 0; i < 10; i++) {
      const ang = impactAng + (Math.random() - 0.5) * Math.PI * 1.9;
      const spd = 220 + Math.random() * 260;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 4.8,
        endSize: 1.5,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.18,
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fde047' : '#fb923c',
        outline: false,
        gravity: 220,
        rotation: 0,
        rotSpeed: 0,
        kind: 'spark',
      });
    }
  }

  private spawnArmorDebris(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * (0.08 + Math.random() * 0.84);
      const spd = 150 + Math.random() * 320;
      const isSpark = i % 2 === 0;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: isSpark ? 5 : 7 + Math.random() * 6,
        endSize: isSpark ? 1 : 5,
        life: 0,
        maxLife: isSpark ? 0.35 + Math.random() * 0.25 : 0.65 + Math.random() * 0.4,
        color: isSpark ? '#fde047' : '#475569',
        outline: !isSpark,
        gravity: isSpark ? 260 : 640,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 18,
        kind: isSpark ? 'spark' : 'debris',
      });
    }
  }

  private spawnMuzzleFlash(x: number, y: number, angle: number, size: number, color: string): void {
    this.dynamicLights.push({
      x,
      y,
      radius: Math.max(64, size * 4.2),
      color,
      life: 0,
      maxLife: 0.11,
      isBlast: false,
    });
    // Directional starburst & side-baffle muzzle blast cone
    this.particles.push({
      x,
      y,
      vx: Math.cos(angle) * 22,
      vy: Math.sin(angle) * 22,
      size: size * 1.15,
      endSize: size * 0.55,
      life: 0,
      maxLife: 0.09,
      color,
      outline: false,
      gravity: 0,
      rotation: angle,
      rotSpeed: 0,
      kind: 'muzzle_cone',
    });

    // Forward burning propellant sparks
    const sparkCount = size >= 24 ? 6 : 3;
    for (let i = 0; i < sparkCount; i++) {
      const a = angle + (Math.random() - 0.5) * 0.58;
      const spd = 210 + Math.random() * (size >= 24 ? 260 : 150);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: size >= 24 ? 4.2 : 2.8,
        endSize: 1,
        life: 0,
        maxLife: 0.16 + Math.random() * 0.14,
        color: i % 2 === 0 ? '#fef08a' : color,
        outline: false,
        gravity: 220,
        rotation: a,
        rotSpeed: 0,
        kind: 'spark',
      });
    }

    // Heavy cannon overpressure wave & propellant smoke puff
    if (size >= 22) {
      this.shockwaves.push({
        x: x + Math.cos(angle) * 14,
        y: y + Math.sin(angle) * 14,
        radius: 6,
        maxRadius: size * 2.1,
        life: 0,
        maxLife: 0.22,
        color: 'rgba(253, 224, 71, 0.58)',
        lineWidth: 3.2,
        elliptical: false,
      });
      this.spawnSmokePuff(x + Math.cos(angle) * 16, y + Math.sin(angle) * 16, size * 1.4, '#475569');
    }
  }

  private updateDynamicLights(dt: number): void {
    for (const light of this.dynamicLights) {
      light.life += dt;
    }
    this.dynamicLights = this.dynamicLights.filter((l) => l.life < l.maxLife);
  }

  private spawnSmokePuff(x: number, y: number, size: number, color: string): void {
    this.particles.push({
      x,
      y,
      vx: this.scenario.windX * 0.2 + (Math.random() - 0.5) * 18,
      vy: -24 - Math.random() * 20,
      size: size * 0.22,
      endSize: size * 0.5,
      life: 0,
      maxLife: 0.26 + Math.random() * 0.2,
      color,
      outline: false,
      gravity: -10,
      rotation: 0,
      rotSpeed: 0,
      kind: 'smoke',
    });
  }

  private spawnWaterSplash(x: number, y: number, blastRadius: number): void {
    const isHeavy = blastRadius > 0;
    const scale = isHeavy ? Math.max(0.7, Math.min(1.6, blastRadius / 55)) : 0.38;

    // Reduced elliptical water ripple shockwave (no crater, no fire, no blast light)
    this.shockwaves.push({
      x,
      y,
      radius: 5,
      maxRadius: Math.max(22, (isHeavy ? blastRadius * 0.65 : 22)),
      life: 0,
      maxLife: isHeavy ? 0.42 : 0.28,
      color: 'rgba(224, 242, 254, 0.84)',
      lineWidth: isHeavy ? 4 : 2.2,
      elliptical: true,
    });
    if (isHeavy) {
      this.shockwaves.push({
        x,
        y,
        radius: 3,
        maxRadius: Math.max(32, blastRadius * 0.95),
        life: 0,
        maxLife: 0.58,
        color: 'rgba(56, 189, 248, 0.62)',
        lineWidth: 2.5,
        elliptical: true,
      });
    }

    // Tall vertical water-column plume
    const columnCount = isHeavy ? 12 : 4;
    for (let i = 0; i < columnCount; i++) {
      const frac = i / Math.max(1, columnCount - 1);
      this.particles.push({
        x: x + (Math.random() - 0.5) * (isHeavy ? 18 : 6),
        y: y - 2,
        vx: (Math.random() - 0.5) * (isHeavy ? 52 : 28),
        vy: -((isHeavy ? 165 : 80) + (1 - Math.abs(frac - 0.5)) * (isHeavy ? 185 : 75)) * scale,
        size: (isHeavy ? 7 : 3) + Math.random() * (isHeavy ? 6 : 2),
        endSize: (isHeavy ? 12 : 2) + Math.random() * (isHeavy ? 7 : 1.5),
        life: 0,
        maxLife: (isHeavy ? 0.42 : 0.26) + Math.random() * 0.22,
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#bae6fd' : '#38bdf8',
        outline: false,
        gravity: 560,
        rotation: 0,
        rotSpeed: 0,
        kind: 'water_splash',
      });
    }

    // Side spray & surface foam droplets that fan out and settle cleanly
    if (isHeavy) {
      for (let i = 0; i < 8; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        this.particles.push({
          x: x + dir * (4 + Math.random() * 8),
          y: y - 3,
          vx: dir * (42 + Math.random() * 85) * scale,
          vy: -(85 + Math.random() * 115) * scale,
          size: 4 + Math.random() * 4.5,
          endSize: 2,
          life: 0,
          maxLife: 0.36 + Math.random() * 0.2,
          color: i % 2 === 0 ? '#e0f2fe' : '#7dd3fc',
          outline: false,
          gravity: 520,
          rotation: 0,
          rotSpeed: 0,
          kind: 'water_splash',
        });
      }
    }
  }

  private spawnDustBurst(x: number, y: number, count: number): void {
    const dustColor =
      this.scenario.id === 'antarctica'
        ? '#e2f1ff'
        : this.scenario.id === 'ladakh'
          ? '#c7a27c'
          : '#64748b';
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y - 4,
        vx: (Math.random() - 0.5) * 95,
        vy: -(32 + Math.random() * 75),
        size: 7 + Math.random() * 8,
        endSize: 16,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.25,
        color: dustColor,
        outline: false,
        gravity: 80,
        rotation: 0,
        rotSpeed: 0,
        kind: 'snow_puff',
      });
    }
  }

  private spawnImpactSparks(x: number, y: number, color: string): void {
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: 4.5,
        endSize: 1,
        life: 0,
        maxLife: 0.22 + Math.random() * 0.14,
        color,
        outline: false,
        gravity: 340,
        rotation: 0,
        rotSpeed: 0,
        kind: 'spark',
      });
    }
  }

  private spawnCasing(x: number, y: number, vx: number): void {
    this.casings.push({
      x,
      y,
      vx: vx + (Math.random() - 0.5) * 30,
      vy: -(110 + Math.random() * 65),
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 22,
      life: 0,
      maxLife: 0.9,
      size: 4.5,
    });
  }

  private updateParticles(dt: number): void {
    const trailsToAdd: typeof this.particles = [];
    for (const p of this.particles) {
      p.life += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.rotSpeed * dt;
      if (p.isBouncy) {
        const gy = this.getGroundY(p.x);
        if (p.y >= gy) {
          p.y = gy;
          p.vy = -Math.abs(p.vy) * 0.42;
          p.vx *= 0.68;
          p.rotSpeed *= 0.55;
        }
      }
      if (
        p.kind === 'debris' &&
        p.life < 0.34 &&
        Math.hypot(p.vx, p.vy) > 130 &&
        Math.random() < dt * 26
      ) {
        trailsToAdd.push({
          x: p.x,
          y: p.y,
          vx: p.vx * 0.08,
          vy: -14,
          size: 4.5,
          endSize: 12,
          life: 0,
          maxLife: 0.28,
          color: '#334155',
          outline: false,
          gravity: -12,
          rotation: 0,
          rotSpeed: 0,
          kind: 'smoke',
        });
      }
    }
    if (trailsToAdd.length > 0) {
      this.particles.push(...trailsToAdd);
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
  }

  private updateShockwaves(dt: number): void {
    for (const s of this.shockwaves) {
      s.life += dt;
      const t = Math.min(1, s.life / s.maxLife);
      const easeOut = 1 - Math.pow(1 - t, 3);
      s.radius = s.maxRadius * easeOut;
    }
    this.shockwaves = this.shockwaves.filter((s) => s.life < s.maxLife);
  }

  private updateCasings(dt: number): void {
    for (const c of this.casings) {
      c.life += dt;
      c.vy += 560 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.angle += c.spin * dt;
      const gy = this.getGroundY(c.x);
      if (c.y >= gy) {
        c.y = gy;
        c.vy = -c.vy * 0.35;
        c.vx *= 0.6;
        c.spin *= 0.4;
      }
    }
    this.casings = this.casings.filter((c) => c.life < c.maxLife);
  }

  private updateDroppedMags(dt: number): void {
    for (const m of this.droppedMags) {
      m.life += dt;
      m.vy += 640 * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.angle += m.spin * dt;
      const gy = this.getGroundY(m.x);
      if (m.y >= gy) {
        m.y = gy;
        m.vy = -m.vy * 0.25;
        m.vx *= 0.5;
        m.spin *= 0.3;
      }
    }
    this.droppedMags = this.droppedMags.filter((m) => m.life < m.maxLife);
  }

  private updateDecoyFlares(dt: number): void {
    for (const f of this.decoyFlares) {
      f.life += dt;
      f.vy += 180 * dt;
      f.vx *= 1 - Math.min(0.4, dt * 1.1);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.trailTimer -= dt;
      if (f.trailTimer <= 0) {
        f.trailTimer = 0.032;
        this.spawnSmokePuff(f.x, f.y, 12, '#f8fafc');
      }
    }
    this.decoyFlares = this.decoyFlares.filter((f) => f.life < f.maxLife);
  }

  private addTrauma(amount: number): void {
    this.camera.trauma = Math.min(1.0, this.camera.trauma + amount);
  }

  private updateCamera(dt: number): void {
    const active = this.units.filter((u) => u.alive);

    // Find frontline collision X (midpoint between rightmost blue and leftmost red)
    const blueUnits = active.filter((u) => u.faction === 'blue');
    const redUnits = active.filter((u) => u.faction === 'red');
    const maxBlueX = blueUnits.length ? Math.max(...blueUnits.map((u) => u.x)) : WORLD_W * 0.45;
    const minRedX = redUnits.length ? Math.min(...redUnits.map((u) => u.x)) : WORLD_W * 0.55;
    const frontlineX = (maxBlueX + minRedX) * 0.5;

    const effectiveMode = this.mapZoomTransition.active
      ? this.mapZoomTransition.targetCameraMode
      : this.cameraMode;

    if (effectiveMode === 'LOCKED_WIDE' || effectiveMode === 'TACTICAL_MAP') {
      this.camera.targetX = WORLD_W * 0.5;
      this.camera.targetY = CAMERA_PIVOT_Y;
      this.camera.targetZoom = 0.36;
    } else if (effectiveMode === 'BIRDS_EYE_OVERWATCH') {
      // Top-down UAV drone overwatch framing the battlefield
      this.camera.targetX = frontlineX;
      this.camera.targetY = CAMERA_PIVOT_Y;
      this.camera.targetZoom = 0.62;
    } else if (effectiveMode === 'TANK_TURRET_GIMBAL') {
      // Closer 3.1x turret gimbal lock with barrel lead & gimbal inertia
      let lockedTank =
        this.camera.macroSourceUnitId !== null
          ? active.find(
              (u) =>
                u.id === this.camera.macroSourceUnitId &&
                (u.kind === 'tank_heavy' || u.kind === 'tank_light' || u.kind === 'bunker' || u.kind === 'aa_turret')
            )
          : undefined;

      if (lockedTank && this.camera.tankCycleLockTimer <= 0 && lockedTank.fireCooldown > 0.75) {
        const nextReadyTank = active.find(
          (u) =>
            u.id !== lockedTank!.id &&
            (u.kind === 'tank_heavy' || u.kind === 'tank_light') &&
            u.fireCooldown < 0.45
        );
        if (nextReadyTank) {
          lockedTank = nextReadyTank;
        }
      }

      let focusTank =
        lockedTank ??
        active.find((u) => u.kind === 'tank_heavy' || u.kind === 'tank_light') ??
        active.find((u) => u.kind === 'bunker' || u.kind === 'aa_turret');
      if (!focusTank) {
        this.ensureCameraSubjectExists('TANK_TURRET_GIMBAL');
        focusTank = this.units.find((u) => u.alive && (u.kind === 'tank_heavy' || u.kind === 'tank_light'));
      }
      if (focusTank) {
        this.camera.macroSourceUnitId = focusTank.id;
        this.camera.targetZoom = 3.1 - Math.min(0.18, focusTank.recoil * 0.008);
        this.camera.targetY = focusTank.y - 40;
        const halfView = (CANVAS_W * 0.5) / this.camera.targetZoom;
        const barrelLead = focusTank.facing * 32 - focusTank.recoil * focusTank.facing * 0.6;
        this.camera.targetX = Math.max(halfView, Math.min(WORLD_W - halfView, focusTank.x + barrelLead));
      }
    } else if (effectiveMode === 'SHELL_FOLLOW_CAM') {
      // Hold 0.20s on muzzle flash, then track flying APFSDS shell at 0.45x slow-mo into target impact & X-Ray
      const focusTank =
        (this.camera.macroSourceUnitId !== null
          ? active.find((u) => u.id === this.camera.macroSourceUnitId)
          : undefined) ??
        active.find((u) => u.kind === 'tank_heavy' || u.kind === 'tank_light') ??
        active.find((u) => u.kind === 'bunker' || u.kind === 'aa_turret');
      const trackedProj =
        this.camera.macroTargetProjectileId !== null
          ? this.projectiles.find((p) => p.id === this.camera.macroTargetProjectileId && p.alive)
          : undefined;

      if (this.xrayPenetration.active) {
        this.camera.targetZoom = 2.75;
        this.camera.targetY = this.xrayPenetration.targetY - 12;
        const halfView = (CANVAS_W * 0.5) / this.camera.targetZoom;
        this.camera.targetX = Math.max(halfView, Math.min(WORLD_W - halfView, this.xrayPenetration.targetX));
      } else if (this.camera.shellFollowHoldTimer > 0 && focusTank) {
        this.camera.targetZoom = 2.65;
        this.camera.targetY = focusTank.y - 38;
        const halfView = (CANVAS_W * 0.5) / this.camera.targetZoom;
        this.camera.targetX = Math.max(halfView, Math.min(WORLD_W - halfView, focusTank.x + focusTank.facing * 52));
      } else if (trackedProj && this.camera.macroLockTimer > 0) {
        this.camera.targetZoom = 3.1;
        this.camera.targetY = Math.max(220, Math.min(920, trackedProj.y - 18));
        const halfView = (CANVAS_W * 0.5) / this.camera.targetZoom;
        this.camera.targetX = Math.max(
          halfView,
          Math.min(WORLD_W - halfView, trackedProj.x + trackedProj.vx * 0.045)
        );
      } else {
        let idleTank = focusTank;
        if (!idleTank) {
          this.ensureCameraSubjectExists('SHELL_FOLLOW_CAM');
          idleTank = this.units.find((u) => u.alive && (u.kind === 'tank_heavy' || u.kind === 'tank_light'));
        }
        if (idleTank) {
          this.camera.macroSourceUnitId = idleTank.id;
          this.camera.targetZoom = 2.6;
          this.camera.targetY = idleTank.y - 36;
          const halfView = (CANVAS_W * 0.5) / this.camera.targetZoom;
          this.camera.targetX = Math.max(halfView, Math.min(WORLD_W - halfView, idleTank.x + idleTank.facing * 32));
        }
      }
    } else if (effectiveMode === 'JET_CLOSEUP') {
      let focusJet =
        (this.camera.jetFocusUnitId !== null
          ? active.find((u) => u.id === this.camera.jetFocusUnitId && u.kind === 'fighter_jet')
          : undefined) ?? active.find((u) => u.kind === 'fighter_jet');
      if (!focusJet) {
        this.ensureCameraSubjectExists('JET_CLOSEUP');
        focusJet = this.units.find((u) => u.alive && u.kind === 'fighter_jet');
      }
      if (focusJet) {
        this.camera.jetFocusUnitId = focusJet.id;
        this.camera.targetZoom = 2.15;
        this.camera.targetY = focusJet.y + 45;
        const halfView = (CANVAS_W * 0.5) / this.camera.targetZoom;
        const jetLead = focusJet.facing * 65 + focusJet.vx * 0.08;
        this.camera.targetX = Math.max(halfView, Math.min(WORLD_W - halfView, focusJet.x + jetLead));
      }
    } else if (effectiveMode === 'SOLDIER_RUN_RELOAD') {
      let focusSoldier =
        (this.camera.soldierFocusUnitId !== null
          ? active.find((u) => u.id === this.camera.soldierFocusUnitId && u.kind === 'rifleman')
          : undefined) ?? active.find((u) => u.kind === 'rifleman');
      if (!focusSoldier) {
        this.ensureCameraSubjectExists('SOLDIER_RUN_RELOAD');
        focusSoldier = this.units.find((u) => u.alive && u.kind === 'rifleman');
      }
      if (focusSoldier) {
        this.camera.soldierFocusUnitId = focusSoldier.id;
        this.camera.targetZoom = 2.45;
        this.camera.targetY = focusSoldier.y - 38;
        const halfView = (CANVAS_W * 0.5) / this.camera.targetZoom;
        this.camera.targetX = Math.max(halfView, Math.min(WORLD_W - halfView, focusSoldier.x + focusSoldier.facing * 42));
      }
    } else if (effectiveMode === 'TRENCH_POV') {
      // Low-angle Metal Slug side-scroller view (ground at y = 0.78H..0.84H!)
      const focusX = blueUnits.length ? maxBlueX + 140 : frontlineX;
      this.camera.targetZoom = 1.25;
      this.camera.targetY = 285;
      const halfView = (CANVAS_W * 0.5) / this.camera.targetZoom;
      this.camera.targetX = Math.max(halfView, Math.min(WORLD_W - halfView, focusX));
    } else if (effectiveMode === 'MISSILE_TRACK') {
      const tracked =
        this.projectiles.find((p) => p.alive && (p.kind === 'ballistic_nuke' || p.kind === 'sam_interceptor')) ??
        this.projectiles.find((p) => p.alive && (p.kind === 'mortar' || p.kind === 'rocket'));

      if (tracked) {
        this.camera.targetZoom = tracked.isNuclear ? 0.78 : 0.92;
        this.camera.targetY = Math.max(460, Math.min(680, tracked.y + 180));
        const halfView = (CANVAS_W * 0.5) / this.camera.targetZoom;
        this.camera.targetX = Math.max(halfView, Math.min(WORLD_W - halfView, tracked.x));
      } else if (this.sequence.active && this.sequence.phase === 'ACT4_OBLITERATION') {
        this.camera.targetZoom = 0.86;
        this.camera.targetY = CAMERA_PIVOT_Y;
        const halfView = (CANVAS_W * 0.5) / this.camera.targetZoom;
        this.camera.targetX = Math.max(halfView, Math.min(WORLD_W - halfView, this.sequence.impactX));
      } else {
        const silo = this.units.find((u) => u.alive && (u.kind === 'nuclear_silo' || u.kind === 'sam_dome'));
        this.camera.targetZoom = 1.04;
        this.camera.targetY = CAMERA_PIVOT_Y;
        const halfView = (CANVAS_W * 0.5) / this.camera.targetZoom;
        this.camera.targetX = Math.max(halfView, Math.min(WORLD_W - halfView, silo ? silo.x + 140 : frontlineX));
      }
    } else {
      // PAN_CLASH: Smoothly sweep across the wider 3600px multi-zone battlefield following frontline & active blasts
      const zoomBoost = Math.min(0.18, this.intensityScore * 0.008);
      this.camera.targetZoom = 1.0 + zoomBoost;
      this.camera.targetY = CAMERA_PIVOT_Y;
      const halfView = (CANVAS_W * 0.5) / this.camera.targetZoom;
      const latestBlast = this.dynamicLights.find((l) => l.isBlast);
      const hotspotBias = latestBlast ? (latestBlast.x - frontlineX) * 0.25 : 0;
      const panSweep = Math.sin(this.scenarioElapsed * 0.28) * 340;
      const desiredX = frontlineX + panSweep + hotspotBias;
      this.camera.targetX = Math.max(halfView, Math.min(WORLD_W - halfView, desiredX));
    }

    if (this.cameraModeTransition.active && !this.mapZoomTransition.active) {
      const tr = this.cameraModeTransition;
      tr.elapsed += dt;
      const u = Math.max(0, Math.min(1, tr.elapsed / Math.max(0.1, tr.duration)));
      // Quintic S-curve for smooth departure and velvet deceleration across mode switches
      const ease =
        u < 0.5 ? 16 * u * u * u * u * u : 1 - Math.pow(-2 * u + 2, 5) * 0.5;

      const targetZoom = Math.max(0.2, this.camera.targetZoom);
      const fromZoom = Math.max(0.2, tr.fromZoom);
      const nextX = tr.fromX + (this.camera.targetX - tr.fromX) * ease;
      const nextY = tr.fromY + (this.camera.targetY - tr.fromY) * ease;
      // Logarithmic perceptual zoom interpolation eliminates linear zoom warp
      const nextZoom = Math.exp(
        Math.log(fromZoom) + (Math.log(targetZoom) - Math.log(fromZoom)) * ease,
      );

      const safeDt = Math.max(1e-4, dt);
      this.camVelX = (nextX - this.camera.x) / safeDt;
      this.camVelY = (nextY - this.camera.y) / safeDt;
      this.camVelZoom = (nextZoom - this.camera.zoom) / safeDt;
      this.camera.x = nextX;
      this.camera.y = nextY;
      this.camera.zoom = nextZoom;

      if (u >= 1) {
        tr.active = false;
      }
      this.updateCameraShakeAndFlash(dt);
      return;
    }

    // Critically-damped gimbal spring inertia across X, Y & zoom
    const stiffness =
      effectiveMode === 'SHELL_FOLLOW_CAM' &&
      this.camera.shellFollowHoldTimer <= 0 &&
      this.camera.macroTargetProjectileId !== null
        ? 110
        : this.mapZoomTransition.active
          ? 85
          : this.isCloseUpCamera()
            ? 56
            : 18;
    const damping = 2 * Math.sqrt(stiffness) * 0.92;

    const ax = (this.camera.targetX - this.camera.x) * stiffness - this.camVelX * damping;
    const ay = (this.camera.targetY - this.camera.y) * stiffness - this.camVelY * damping;
    this.camVelX += ax * dt;
    this.camVelY += ay * dt;
    this.camera.x += this.camVelX * dt;
    this.camera.y += this.camVelY * dt;

    if (this.mapZoomTransition.active) {
      const p = Math.max(0, Math.min(1, this.mapZoomTransition.progress));
      const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      const desiredZoom = 1.05 + (this.camera.targetZoom - 1.05) * ease;
      const az = (desiredZoom - this.camera.zoom) * 80 - this.camVelZoom * 16;
      this.camVelZoom += az * dt;
      this.camera.zoom += this.camVelZoom * dt;
    } else {
      const az = (this.camera.targetZoom - this.camera.zoom) * stiffness - this.camVelZoom * damping;
      this.camVelZoom += az * dt;
      this.camera.zoom += this.camVelZoom * dt;
    }

    this.updateCameraShakeAndFlash(dt);
  }

  private updateCameraShakeAndFlash(dt: number): void {
    this.camera.trauma = Math.max(0, this.camera.trauma - dt * 1.35);
    this.camera.screenFlash = Math.max(0, this.camera.screenFlash - dt * 5.2);
    this.camera.aberration = Math.max(0, this.camera.aberration - dt * 2.8);
    const shake = this.camera.trauma * this.camera.trauma;

    // Continuous organic handheld micro-shake inside Bunker, Cockpit, and Sinking Ship cutaways
    const inCutaway =
      (this.sequence.active &&
        (this.sequence.phase === 'ACT1_BUNKER' ||
          this.sequence.phase === 'ACT2_ASCENT' ||
          this.sequence.phase === 'ACT3_REENTRY')) ||
      (this.heroCutscene.active && this.heroCutscene.kind !== 'IDLE');

    if (inCutaway) {
      const t = this.sequence.active ? this.sequence.timer : this.heroCutscene.timer;
      const hhX = Math.sin(t * 17.3) * 3.2 + Math.cos(t * 29.1) * 1.8;
      const hhY = Math.cos(t * 21.7) * 2.8 + Math.sin(t * 33.4) * 1.6;
      const hhAngle = Math.sin(t * 11.4) * 0.0035;
      this.camera.shakeX = hhX + (Math.random() * 2 - 1) * 14 * shake;
      this.camera.shakeY = hhY + (Math.random() * 2 - 1) * 10 * shake;
      this.camera.shakeAngle = hhAngle + (Math.random() * 2 - 1) * 0.008 * shake;
    } else {
      const t = this.scenarioElapsed;
      const floatX = Math.sin(t * 1.6) * 1.4 + Math.cos(t * 2.9) * 0.7;
      const floatY = Math.cos(t * 1.3) * 1.1 + Math.sin(t * 2.4) * 0.6;
      const floatAngle = Math.sin(t * 0.9) * 0.0012;
      this.camera.shakeX = floatX + (Math.random() * 2 - 1) * 14 * shake;
      this.camera.shakeY = floatY + (Math.random() * 2 - 1) * 10 * shake;
      this.camera.shakeAngle = floatAngle + (Math.random() * 2 - 1) * 0.008 * shake;
    }
  }

  public getHudSnapshot(): SimHudSnapshot {
    return {
      scenarioId: this.scenario.id,
      scenarioName: this.forgeState.active
        ? `FORGE // ${this.forgeState.mapId.replace(/_/g, ' ')}`
        : this.scenario.name,
      scenarioSubtitle: this.forgeState.active
        ? `${this.forgeState.unitA.replace(/_/g, ' ')} VS ${this.forgeState.unitB.replace(/_/g, ' ')}`
        : this.scenario.subtitle,
      cameraMode: this.cameraMode,
      opticsMode: this.opticsMode,
      stylePreset: this.stylePreset,
      forgeActive: this.forgeState.active,
      forgePhase: this.forgeState.phase,
      forgeMapId: this.forgeState.mapId,
      scenarioElapsed: this.scenarioElapsed,
      scenarioDuration: this.scenario.durationSec,
      blueAlive: this.units.filter((u) => u.alive && u.faction === 'blue').length,
      redAlive: this.units.filter((u) => u.alive && u.faction === 'red').length,
      intensity: this.intensityScore,
      sequenceActive: this.sequence.active,
      sequencePhase: this.sequence.phase,
      heroCutsceneMode: this.heroCutsceneMode,
      heroCutsceneActive: this.heroCutscene.active,
      heroCutsceneKind: this.heroCutscene.kind,
      heroCutsceneCooldown: this.heroCutsceneCooldown,
      mapTransitionActive: this.mapZoomTransition.active,
    };
  }
}
