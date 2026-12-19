import { SoundEngine } from '../audio/SoundEngine';
import { BattleEngine, WORLD_W } from '../sim/BattleEngine';
import {
  getContinuousCampaignSpec,
  isContinuousCampaignSceneId,
} from '../sim/continuousCampaigns';
import type { ContinuousCampaignId } from '../sim/KargilLevel';
import { BattleRenderer } from '../sim/Renderer';
import { SCENARIOS } from '../sim/scenarios';
import { isForgeSceneId, parseForgeSceneId, type SceneId } from '../sim/sceneCatalog';
import type { BeatGrade, CameraMode, Faction, FactionTheme, ScenarioId, StylePreset } from '../sim/types';

export type SimThemes = Record<Faction, FactionTheme>;

const SIM_STEP_DT = 1 / 60;
const MAX_CACHE_SLOTS = 6;
const MAX_CONTINUOUS_STEPS_PER_FRAME = 180;

interface LiveSimSlot {
  key: string;
  sceneId: SceneId;
  scenarioId: ScenarioId;
  themes: SimThemes;
  cameraMode?: CameraMode;
  grade?: BeatGrade;
  stylePreset: StylePreset;
  engine: BattleEngine;
  renderer: BattleRenderer;
  simT: number;
  stepCount: number;
  rngState: number;
  lastUsed: number;
}

const slotCache = new Map<string, LiveSimSlot>();
let useCounter = 0;

export function isLiveSimScene(sceneId: SceneId): boolean {
  if (sceneId === 'SIM_CHOPPER_MAYDAY' || sceneId === 'SIM_NIGHT_VISION') return false;
  return sceneId.startsWith('SIM_') || isForgeSceneId(sceneId);
}

export function disposeLiveSimCache(): void {
  slotCache.clear();
}

function hashKey(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) || 0x517cc1b7;
}

function withSlotRng<T>(slot: LiveSimSlot, fn: () => T): T {
  const origRandom = Math.random;
  Math.random = () => {
    let t = (slot.rngState = (slot.rngState + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return fn();
  } finally {
    Math.random = origRandom;
  }
}

function withRenderFrameRng<T>(slot: LiveSimSlot, simTimeSec: number, fn: () => T): T {
  const origRandom = Math.random;
  let frameSeed = (hashKey(slot.key) ^ Math.imul(Math.round(simTimeSec * 60), 0x9e3779b1)) >>> 0;
  Math.random = () => {
    let t = (frameSeed = (frameSeed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return fn();
  } finally {
    Math.random = origRandom;
  }
}

function inferScenarioId(
  sceneId: SceneId,
  explicitScenarioId?: ScenarioId,
  theaterLabel?: string,
): ScenarioId {
  const forgeParsed = parseForgeSceneId(sceneId);
  if (forgeParsed) {
    return forgeParsed.scenarioId;
  }
  let base: ScenarioId = explicitScenarioId ?? 'ladakh';
  if (!explicitScenarioId && theaterLabel) {
    const u = theaterLabel.toUpperCase();
    if (u.includes('HORMUZ') || u.includes('RED SEA') || u.includes('MANDEB')) base = 'hormuz';
    else if (u.includes('TAIWAN') || u.includes('KOREA') || u.includes('PARALLEL')) base = 'taiwan';
    else if (u.includes('ARCTIC') || u.includes('POLAR') || u.includes('ANTARCTICA')) base = 'antarctica';
    else if (u.includes('LADAKH') || u.includes('ACTUAL CONTROL')) base = 'ladakh';
    else if (u.includes('GLOBAL') || u.includes('EASTERN EUROPE')) base = 'city_skyline';
  }
  if (sceneId === 'SIM_SHIP_SINKING' && !SCENARIOS[base].hasOceanChannel) {
    return 'hormuz';
  }
  return base;
}

function stepSeconds(slot: LiveSimSlot, seconds: number): void {
  const steps = Math.max(1, Math.round(seconds / SIM_STEP_DT));
  for (let i = 0; i < steps; i++) {
    slot.engine.update(SIM_STEP_DT);
  }
}

function ensureFrontlineChaos(engine: BattleEngine, sceneId: SceneId): void {
  if (isForgeSceneId(sceneId)) return;

  const alive = engine.units.filter((u) => u.alive);
  if (sceneId === 'SIM_DRONE_SWARM') {
    const drones = alive.filter((u) => u.kind === 'drone').length;
    if (drones < 6) {
      engine.dropUnitAtWorldX('drone_swarm', 1120, 'blue');
      engine.dropUnitAtWorldX('drone_swarm', 2380, 'red');
    }
    const sams = alive.filter((u) => u.kind === 'sam_dome' || u.kind === 'aa_turret').length;
    if (sams < 2) {
      engine.dropUnitAtWorldX('sam_dome', 720, 'blue');
      engine.dropUnitAtWorldX('sam_dome', 2840, 'red');
    }
    return;
  }

  if (sceneId === 'SIM_DOGFIGHT_JET_GIMBAL') {
    const blueJets = alive.filter((u) => u.faction === 'blue' && u.kind === 'fighter_jet').length;
    const redJets = alive.filter((u) => u.faction === 'red' && u.kind === 'fighter_jet').length;
    if (blueJets === 0) {
      const j = engine.spawnUnit('blue', 'fighter_jet', 840, 340);
      j.flareCooldown = 0.15;
      engine.camera.jetFocusUnitId = j.id;
    }
    if (redJets === 0) {
      const rj = engine.spawnUnit('red', 'fighter_jet', 2680, 360);
      rj.flareCooldown = 0.25;
    }
    return;
  }

  if (sceneId === 'SIM_TROOPS_SAM_CHAOS') {
    const airTargets = alive.filter((u) => u.kind === 'drone' || u.kind === 'chopper').length;
    if (airTargets < 3) {
      engine.dropUnitAtWorldX('drone_swarm', 2240, 'red');
      engine.spawnUnit('blue', 'chopper', 920, 420);
    }
  }

  if (
    sceneId === 'SIM_PAN_CLASH' ||
    sceneId === 'SIM_BIRDS_EYE' ||
    sceneId === 'SIM_TROOPS_SAM_CHAOS' ||
    sceneId === 'SIM_NIGHT_VISION'
  ) {
    const blueGround = alive.filter((u) => u.faction === 'blue' && u.kind !== 'drone').length;
    const redGround = alive.filter((u) => u.faction === 'red' && u.kind !== 'drone').length;
    if (blueGround < 4) engine.spawnTacticalPreset('infantry_wave', 'blue');
    if (redGround < 4) engine.spawnTacticalPreset('infantry_wave', 'red');
  }
}

function shouldSuppressStrayTracers(sceneId: SceneId): boolean {
  return (
    sceneId !== 'SIM_PAN_CLASH' &&
    sceneId !== 'SIM_SOLDIER_RELOAD' &&
    sceneId !== 'SIM_SOLDIER_ADVANCE' &&
    sceneId !== 'SIM_TROOPS_SAM_CHAOS' &&
    sceneId !== 'SIM_NIGHT_VISION'
  );
}

function initializeSlot(slot: LiveSimSlot): void {
  slot.rngState = hashKey(slot.key);
  slot.simT = 0;
  slot.stepCount = 0;

  withSlotRng(slot, () => {
    const { engine, sceneId, scenarioId, themes } = slot;
    engine.autoCycleEnabled = false;
    engine.setHeroCutsceneMode('MANUAL_ONLY');
    engine.setFactionTheme('blue', themes.blue);
    engine.setFactionTheme('red', themes.red);
    engine.setOpticsMode('TAC_COLOR');
    engine.setStylePreset(slot.stylePreset);
    engine.setCameraMode('PAN_CLASH');
    engine.setSuppressStrayTracers(shouldSuppressStrayTracers(sceneId));

    const forgeParsed = parseForgeSceneId(sceneId);
    if (forgeParsed) {
      engine.startForgeVignette(forgeParsed.mapId, forgeParsed.unitA, forgeParsed.unitB, {
        cameraMode: slot.cameraMode,
        stylePreset: slot.stylePreset,
      });
      engine.autoCycleEnabled = false;
      engine.setHeroCutsceneMode('MANUAL_ONLY');
      engine.setSuppressStrayTracers(
        forgeParsed.unitA === 'JET_STRIKE_FLIGHT' || forgeParsed.unitB === 'JET_STRIKE_FLIGHT',
      );
      if (slot.grade === 'NVG_GREEN') engine.setOpticsMode('NVG_GREEN');
      else if (slot.grade === 'FLIR_WHOT') engine.setOpticsMode('FLIR_WHOT');
      return;
    }

    engine.selectScenario(scenarioId);
    engine.autoCycleEnabled = false;
    engine.setHeroCutsceneMode('MANUAL_ONLY');
    engine.setSuppressStrayTracers(shouldSuppressStrayTracers(sceneId));

    switch (sceneId) {
      case 'SIM_PAN_CLASH': {
        engine.setCameraMode('PAN_CLASH');
        engine.spawnTacticalPreset('armor_column', 'blue');
        engine.spawnTacticalPreset('armor_column', 'red');
        engine.spawnTacticalPreset('infantry_wave', 'blue');
        engine.spawnTacticalPreset('infantry_wave', 'red');
        engine.spawnUnit('blue', 'fighter_jet', 780, 320);
        engine.spawnUnit('red', 'fighter_jet', 2780, 360);
        stepSeconds(slot, 2.4);
        break;
      }

      case 'SIM_BIRDS_EYE': {
        engine.setCameraMode('LOCKED_WIDE');
        engine.spawnTacticalPreset('armor_column', 'blue');
        engine.spawnTacticalPreset('armor_column', 'red');
        engine.spawnTacticalPreset('sam_umbrella', 'blue');
        engine.spawnTacticalPreset('sam_umbrella', 'red');
        engine.spawnTacticalPreset('air_assault', 'blue');
        stepSeconds(slot, 2.2);
        engine.camera.x = WORLD_W * 0.5;
        engine.camera.zoom = 0.52;
        break;
      }

      case 'SIM_TANK_GIMBAL': {
        engine.spawnTacticalPreset('armor_column', 'blue');
        engine.spawnTacticalPreset('armor_column', 'red');
        stepSeconds(slot, 1.35);
        engine.setCameraMode('TANK_TURRET_GIMBAL');
        const focus = engine.units.find(
          (u) => u.alive && u.id === engine.camera.macroSourceUnitId,
        );
        if (focus) focus.fireCooldown = 0.16;
        stepSeconds(slot, 0.25);
        break;
      }

      case 'SIM_SHELL_XRAY': {
        engine.spawnTacticalPreset('armor_column', 'blue');
        engine.spawnTacticalPreset('armor_column', 'red');
        stepSeconds(slot, 1.0);
        engine.setCameraMode('SHELL_FOLLOW_CAM');
        const focus = engine.units.find(
          (u) => u.alive && u.id === engine.camera.macroSourceUnitId,
        );
        if (focus) focus.fireCooldown = 0.08;
        break;
      }

      case 'SIM_SOLDIER_RELOAD': {
        engine.spawnTacticalPreset('infantry_wave', 'blue');
        engine.spawnTacticalPreset('infantry_wave', 'red');
        stepSeconds(slot, 1.0);
        engine.setCameraMode('SOLDIER_RUN_RELOAD');
        const lead = engine.units.find(
          (u) => u.alive && u.id === engine.camera.soldierFocusUnitId,
        );
        if (lead) {
          lead.reloadProgress = 0.92;
          lead.magEjectedThisReload = false;
        }
        break;
      }

      case 'SIM_DOGFIGHT_JET_GIMBAL': {
        engine.setCameraMode('JET_CLOSEUP');
        const jB2 = engine.spawnUnit('blue', 'fighter_jet', 1240, 320);
        const jR2 = engine.spawnUnit('red', 'fighter_jet', 2360, 360);
        jB2.flareCooldown = 0.08;
        jR2.flareCooldown = 0.14;
        engine.spawnUnit('blue', 'sam_dome', 720);
        engine.spawnUnit('red', 'sam_dome', 2840);
        stepSeconds(slot, 0.75);
        break;
      }

      case 'SIM_TROOPS_SAM_CHAOS': {
        engine.setCameraMode('PAN_CLASH');
        engine.spawnTacticalPreset('sam_umbrella', 'blue');
        engine.spawnTacticalPreset('sam_umbrella', 'red');
        engine.spawnTacticalPreset('infantry_wave', 'blue');
        engine.spawnTacticalPreset('infantry_wave', 'red');
        engine.spawnTacticalPreset('armor_column', 'blue');
        engine.spawnTacticalPreset('drone_blitz', 'red');
        engine.spawnTacticalPreset('air_assault', 'red');
        stepSeconds(slot, 2.0);
        break;
      }

      case 'SIM_CHOPPER_MAYDAY': {
        const chopper = engine.spawnUnit('blue', 'chopper', 1180, 360);
        stepSeconds(slot, 0.8);
        engine.triggerChopperMaydayCutscene(chopper, true);
        break;
      }

      case 'SIM_SHIP_SINKING': {
        stepSeconds(slot, 0.8);
        engine.triggerShipSinkingCutscene(undefined, true);
        break;
      }

      case 'SIM_MEDIC_EVAC': {
        stepSeconds(slot, 0.8);
        engine.triggerMedicEvacCutscene();
        break;
      }

      case 'SIM_TANK_CREW': {
        stepSeconds(slot, 0.8);
        engine.triggerTankCrewCutscene();
        break;
      }

      case 'SIM_SOLDIER_ADVANCE': {
        stepSeconds(slot, 0.8);
        engine.triggerSoldierAdvanceCutscene();
        break;
      }

      case 'SIM_SATELLITE_STRIKE': {
        stepSeconds(slot, 0.8);
        engine.triggerSatelliteOrbitCutscene();
        break;
      }

      case 'SIM_NIGHT_VISION': {
        engine.setOpticsMode('NVG_GREEN');
        engine.setCameraMode('PAN_CLASH');
        engine.spawnTacticalPreset('infantry_wave', 'blue');
        engine.spawnTacticalPreset('infantry_wave', 'red');
        engine.spawnTacticalPreset('armor_column', 'blue');
        engine.spawnTacticalPreset('armor_column', 'red');
        engine.spawnTacticalPreset('air_assault', 'blue');
        stepSeconds(slot, 2.2);
        break;
      }

      case 'SIM_DRONE_SWARM': {
        engine.setCameraMode('PAN_CLASH');
        engine.spawnTacticalPreset('sam_umbrella', 'blue');
        engine.spawnTacticalPreset('sam_umbrella', 'red');
        engine.spawnTacticalPreset('drone_blitz', 'blue');
        engine.spawnTacticalPreset('drone_blitz', 'red');
        engine.spawnUnit('blue', 'aa_turret', 1240);
        engine.spawnUnit('red', 'aa_turret', 2360);
        stepSeconds(slot, 1.35);
        ensureFrontlineChaos(engine, sceneId);
        break;
      }

      case 'SIM_NUKE_BUNKER': {
        stepSeconds(slot, 0.8);
        engine.setCameraMode('PAN_CLASH');
        engine.triggerSustainedSequence();
        break;
      }

      case 'SIM_KARGIL_1999':
      case 'SIM_LONGEWALA_1971': {
        engine.startContinuousLevel(sceneId);
        break;
      }

      default:
        stepSeconds(slot, 1.8);
        break;
    }

    if (slot.cameraMode) {
      engine.setCameraMode(slot.cameraMode, { instant: true });
    }
    if (slot.grade === 'NVG_GREEN') {
      engine.setOpticsMode('NVG_GREEN');
    } else if (slot.grade === 'FLIR_WHOT') {
      engine.setOpticsMode('FLIR_WHOT');
    }
  });
}

function getOrCreateSlot(
  sceneId: SceneId,
  scenarioId: ScenarioId,
  themes: SimThemes,
  cacheTag: string,
  cameraMode?: CameraMode,
  grade?: BeatGrade,
  stylePreset: StylePreset = 'BORDERLANDS_INK',
): LiveSimSlot {
  const key = [
    cacheTag,
    sceneId,
    scenarioId,
    themes.blue.id,
    themes.blue.primary,
    themes.red.id,
    themes.red.primary,
    cameraMode ?? '',
    grade ?? '',
    stylePreset,
  ].join('|');

  let slot = slotCache.get(key);
  if (slot) {
    slot.lastUsed = ++useCounter;
    return slot;
  }

  if (slotCache.size >= MAX_CACHE_SLOTS) {
    let oldestKey: string | null = null;
    let oldestUse = Infinity;
    for (const [k, v] of slotCache) {
      if (v.lastUsed < oldestUse) {
        oldestUse = v.lastUsed;
        oldestKey = k;
      }
    }
    if (oldestKey) slotCache.delete(oldestKey);
  }

  const mutedSound = new SoundEngine({ startMuted: true });
  const engine = new BattleEngine(mutedSound);
  const renderer = new BattleRenderer();
  slot = {
    key,
    sceneId,
    scenarioId,
    themes: { blue: themes.blue, red: themes.red },
    cameraMode,
    grade,
    stylePreset,
    engine,
    renderer,
    simT: 0,
    stepCount: 0,
    rngState: hashKey(key),
    lastUsed: ++useCounter,
  };
  initializeSlot(slot);
  slotCache.set(key, slot);
  return slot;
}

function resolveTargetSimTime(sceneId: SceneId, t: number, effectiveDuration: number): number {
  const frac = Math.max(0, Math.min(0.995, t / Math.max(0.5, effectiveDuration)));
  if (sceneId === 'SIM_NUKE_BUNKER') {
    return frac * 7.95;
  }
  if (
    sceneId === 'SIM_CHOPPER_MAYDAY' ||
    sceneId === 'SIM_SHIP_SINKING' ||
    sceneId === 'SIM_MEDIC_EVAC' ||
    sceneId === 'SIM_TANK_CREW' ||
    sceneId === 'SIM_SOLDIER_ADVANCE' ||
    sceneId === 'SIM_SATELLITE_STRIKE'
  ) {
    return frac * 4.95;
  }
  return Math.max(0, t);
}

let widescreenStageCanvas: HTMLCanvasElement | null = null;
let widescreenStageCtx: CanvasRenderingContext2D | null = null;

function getWidescreenStage(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!widescreenStageCanvas) {
    widescreenStageCanvas = document.createElement('canvas');
    widescreenStageCanvas.width = 1080;
    widescreenStageCanvas.height = 1920;
    widescreenStageCtx = widescreenStageCanvas.getContext('2d');
  }
  if (!widescreenStageCtx) return null;
  widescreenStageCtx.clearRect(0, 0, 1080, 1920);
  return { canvas: widescreenStageCanvas, ctx: widescreenStageCtx };
}

/**
 * Renders any `SIM_*` or `FORGE:*` scene onto either 1080×1920 or 1920×1080 context
 * using a cached headless `BattleEngine` + `BattleRenderer` stepped cleanly in `1/60s` increments.
 */
export function renderLiveSimScene(
  ctx: CanvasRenderingContext2D,
  sceneId: SceneId,
  t: number,
  effectiveDuration: number,
  themes: SimThemes,
  opts: {
    scenarioId?: ScenarioId;
    theaterLabel?: string;
    cacheTag?: string;
    cameraMode?: CameraMode;
    grade?: BeatGrade;
    stylePreset?: StylePreset;
  } = {},
): void {
  const scenarioId = inferScenarioId(sceneId, opts.scenarioId, opts.theaterLabel);
  const slot = getOrCreateSlot(
    sceneId,
    scenarioId,
    themes,
    opts.cacheTag ?? 'main',
    opts.cameraMode,
    opts.grade,
    opts.stylePreset ?? 'BORDERLANDS_INK',
  );
  const targetSimT = resolveTargetSimTime(sceneId, t, effectiveDuration);

  const continuousSpec = getContinuousCampaignSpec(sceneId);
  if (continuousSpec) {
    const clampedContinuousT = Math.max(0, Math.min(continuousSpec.durationSec, targetSimT));
    const targetSteps = Math.max(0, Math.round(clampedContinuousT / SIM_STEP_DT));
    if (targetSteps < slot.stepCount) {
      initializeSlot(slot);
    }
    const rawStepsNeeded = targetSteps - slot.stepCount;
    const stepsNeeded = Math.min(rawStepsNeeded, MAX_CONTINUOUS_STEPS_PER_FRAME);
    if (stepsNeeded > 0) {
      withSlotRng(slot, () => {
        for (let i = 0; i < stepsNeeded; i++) {
          try {
            slot.engine.update(SIM_STEP_DT);
          } catch {
            break;
          }
          slot.stepCount += 1;
        }
      });
    }
    slot.simT = slot.stepCount * SIM_STEP_DT;
  } else {
    // If scrubbed backward or looped back to start, deterministically reset & step forward
    if (targetSimT + 0.008 < slot.simT) {
      initializeSlot(slot);
    }

    const delta = targetSimT - slot.simT;
    if (delta > 0.004) {
      const steps = Math.min(600, Math.max(1, Math.round(delta / SIM_STEP_DT)));
      withSlotRng(slot, () => {
        for (let i = 0; i < steps; i++) {
          slot.engine.update(SIM_STEP_DT);
          slot.stepCount += 1;
          if (slot.stepCount % 30 === 0) {
            ensureFrontlineChaos(slot.engine, slot.sceneId);
          }
        }
      });
      slot.simT = targetSimT;
    }
  }

  const cw = ctx.canvas.width || 1080;
  const ch = ctx.canvas.height || 1920;
  if (cw <= ch || continuousSpec) {
    withRenderFrameRng(slot, targetSimT, () => {
      slot.renderer.render(ctx, slot.engine);
    });
    return;
  }

  const stage = getWidescreenStage();
  if (!stage) {
    withRenderFrameRng(slot, targetSimT, () => {
      slot.renderer.render(ctx, slot.engine);
    });
    return;
  }

  withRenderFrameRng(slot, targetSimT, () => {
    slot.renderer.render(stage.ctx, slot.engine);
  });

  // Focal action band crop (y=250..1470 from 1080x1920) centered cleanly in 1920x1080
  // with seamless horizontal edge-bleed flanks (no black pillarbars)
  const sy = 250;
  const sh = 1220;
  const scale = ch / sh;
  const destW = Math.round(1080 * scale);
  const destX = Math.round((cw - destW) * 0.5);
  const edgeSlice = 72;

  ctx.save();
  ctx.clearRect(0, 0, cw, ch);
  if (destX > 0) {
    ctx.drawImage(stage.canvas, 0, sy, edgeSlice, sh, 0, 0, destX + 2, ch);
    ctx.drawImage(stage.canvas, 1080 - edgeSlice, sy, edgeSlice, sh, destX + destW - 2, 0, cw - (destX + destW) + 2, ch);
    const leftShade = ctx.createLinearGradient(0, 0, destX, 0);
    leftShade.addColorStop(0, 'rgba(6, 10, 18, 0.48)');
    leftShade.addColorStop(1, 'rgba(6, 10, 18, 0)');
    ctx.fillStyle = leftShade;
    ctx.fillRect(0, 0, destX, ch);

    const rightShade = ctx.createLinearGradient(destX + destW, 0, cw, 0);
    rightShade.addColorStop(0, 'rgba(6, 10, 18, 0)');
    rightShade.addColorStop(1, 'rgba(6, 10, 18, 0.48)');
    ctx.fillStyle = rightShade;
    ctx.fillRect(destX + destW, 0, cw - (destX + destW), ch);
  }
  ctx.drawImage(stage.canvas, 0, sy, 1080, sh, destX, 0, destW, ch);
  ctx.restore();
}

export interface KargilLiveTelemetry {
  campaignId: ContinuousCampaignId;
  timeSec: number;
  camX: number;
  camY: number;
  zoom: number;
  timeScale: number;
  activeUnits: number;
  lgbReleased: boolean;
  laserLocked: boolean;
}

export function getKargilLiveTelemetry(
  cacheTag = 'preview',
  campaignId?: ContinuousCampaignId,
): KargilLiveTelemetry | null {
  let picked: LiveSimSlot | null = null;
  for (const [, slot] of slotCache) {
    if (!isContinuousCampaignSceneId(slot.sceneId)) continue;
    if (campaignId && slot.sceneId !== campaignId) continue;
    if (slot.key.startsWith(`${cacheTag}|`)) {
      picked = slot;
      break;
    }
    if (!picked || slot.lastUsed > picked.lastUsed) {
      picked = slot;
    }
  }
  if (!picked || !isContinuousCampaignSceneId(picked.sceneId)) return null;
  const spec = getContinuousCampaignSpec(picked.sceneId);
  if (!spec) return null;
  const e = picked.engine;
  const inSlowMo =
    e.kargilTime >= spec.slowMoStartSec && e.kargilTime <= spec.slowMoEndSec;
  const lead = e.units.find((u) => u.kargilRole === 'mirage_lead');
  return {
    campaignId: picked.sceneId,
    timeSec: e.kargilTime,
    camX: e.camera.x,
    camY: e.camera.y,
    zoom: e.camera.zoom,
    timeScale: inSlowMo ? spec.slowMoScale : 1,
    activeUnits: e.units.filter((u) => u.alive).length,
    lgbReleased: lead
      ? lead.carriedOrdnance === null
      : e.kargilTime >= spec.ordnanceReleaseSec,
    laserLocked: e.kargilLaser.active,
  };
}
