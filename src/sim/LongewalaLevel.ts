import type { SoundEngine } from '../audio/SoundEngine';
import {
  getJetBellyPylonWorldPos,
  type KargilBeatMeta,
  type KargilCamKeyframe,
  type KargilEngineHost,
} from './KargilLevel';
import type {
  DestructibleBuilding,
  Projectile,
  ScenarioPalette,
  TerrainProp,
  Unit,
} from './types';

export const LONGEWALA_DURATION_SEC = 42.0;
export const LONGEWALA_WORLD_W = 8800;
export const LONGEWALA_GROUND_BASE_Y = 980;
export const LONGEWALA_DT = 1 / 60;
export const LONGEWALA_ORDNANCE_RELEASE_T = 31.65;
export const LONGEWALA_ORDNANCE_IMPACT_T = 34.4;
export const LONGEWALA_SLOWMO_SCALE = 0.55;
export const LONGEWALA_TARGET_X = 6960;

export const LONGEWALA_BEATS: KargilBeatMeta[] = [
  {
    index: 1,
    id: 'THAR_FRONTIER',
    label: 'Longewala Desert Hold',
    shortLabel: 'Thar Hold',
    startSec: 0.0,
    endSec: 6.8,
    caption: '04 DEC 1971 // 23 PUNJAB POST HOLDS THE THAR FRONTIER',
  },
  {
    index: 2,
    id: 'ARMOR_COLUMN_CLASH',
    label: 'Midnight Armor Clash',
    shortLabel: 'Armor',
    startSec: 6.8,
    endSec: 14.5,
    caption: 'T-59 REGIMENT ADVANCE // RECOILLESS & ROCKET SALVO',
  },
  {
    index: 3,
    id: 'JALIPA_SCRAMBLE',
    label: 'Jalipa Strip Scramble',
    shortLabel: 'Jalipa',
    startSec: 14.5,
    endSec: 22.8,
    caption: '05:45 HRS JALIPA STRIP // HAL HUNTER TAXI & SCRAMBLE',
  },
  {
    index: 4,
    id: 'DUNE_STRIKE_RUN',
    label: 'Desert Attack Run',
    shortLabel: 'Attack Run',
    startSec: 22.8,
    endSec: 31.2,
    caption: 'SANDSTORM SKIMMING // TARGET LOCK ON ARMOR DEPOT',
  },
  {
    index: 5,
    id: 'ORDNANCE_STRIKE',
    label: 'Direct Depot Strike',
    shortLabel: 'Strike',
    startSec: 31.2,
    endSec: 37.2,
    caption: 'ORDNANCE AWAY // DIRECT HIT AT LONGEWALA RIDGE',
  },
  {
    index: 6,
    id: 'DESERT_DAWN_VICTORY',
    label: 'Thar Dawn Victory',
    shortLabel: 'Dawn',
    startSec: 37.2,
    endSec: 42.0,
    caption: '05 DEC 1971 // LONGEWALA HELD AT FIRST LIGHT',
  },
];

/**
 * Strictly monotonic time keyframes across 0.0 -> 42.0s.
 * Every segment has continuous non-zero velocity through the Catmull-Rom spline.
 */
export const LONGEWALA_CAM_KEYFRAMES: KargilCamKeyframe[] = [
  { t: 0.0, x: 620, y: 678, zoom: 1.02 },
  { t: 3.6, x: 1180, y: 662, zoom: 1.07 },
  { t: 6.8, x: 1980, y: 632, zoom: 0.96 },
  { t: 10.6, x: 2660, y: 558, zoom: 0.92 },
  { t: 14.5, x: 4180, y: 670, zoom: 1.04 },
  { t: 18.8, x: 4680, y: 676, zoom: 1.11 },
  { t: 22.8, x: 5300, y: 565, zoom: 1.0 },
  { t: 27.4, x: 5740, y: 278, zoom: 0.94 },
  { t: 31.2, x: 6300, y: 326, zoom: 0.96 },
  { t: 33.0, x: 6650, y: 480, zoom: 0.93 },
  { t: 34.4, x: 6920, y: 526, zoom: 1.05 },
  { t: 37.2, x: 7000, y: 510, zoom: 0.96 },
  { t: 39.6, x: 7060, y: 496, zoom: 1.05 },
  { t: 42.0, x: 7160, y: 478, zoom: 0.92 },
];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function smoothstepDeriv(edge0: number, edge1: number, x: number): number {
  const span = Math.max(1e-5, edge1 - edge0);
  const t = (x - edge0) / span;
  if (t <= 0 || t >= 1) return 0;
  return (6 * t * (1 - t)) / span;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpHexColor(hexA: string, hexB: string, t: number): string {
  const tc = clamp(t, 0, 1);
  const parse = (h: string): [number, number, number] => {
    const clean = h.replace('#', '');
    const full =
      clean.length === 3
        ? clean
            .split('')
            .map((c) => c + c)
            .join('')
        : clean;
    const n = parseInt(full, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  const r = Math.round(lerp(r1, r2, tc));
  const g = Math.round(lerp(g1, g2, tc));
  const b = Math.round(lerp(b1, b2, tc));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * Computes unbroken terrain heightfield across the 8800px Thar desert corridor:
 * Longewala Desert Track -> Rolling Dune Ridge -> Dead-Flat Jalipa PSP Strip -> Enemy Armor Depot Ridge.
 */
export function getLongewalaTerrainY(wx: number, base = LONGEWALA_GROUND_BASE_Y): number {
  const trackEnd = 1850;
  const duneBasin =
    22 * Math.sin(clamp((wx - 1850) / 1100, 0, 1) * Math.PI) -
    138 * Math.exp(-Math.pow((wx - 3040) / 410, 2));
  const jalipaFlatWeight =
    smoothstep(3740, 3980, wx) * (1 - smoothstep(5300, 5600, wx));

  const duneApproach = 56 * smoothstep(5550, 6480, wx);
  const lowerShelf = 14 * Math.exp(-Math.pow((wx - 6460) / 210, 2));
  const depotRidge = 136 * Math.exp(-Math.pow((wx - LONGEWALA_TARGET_X) / 490, 2));
  const ridgeTail =
    118 * smoothstep(6700, 7250, wx) * (1 - 0.14 * smoothstep(7600, 8800, wx));

  let offset = 10 - 34 * smoothstep(0, trackEnd, wx) + Math.sin(wx * 0.008) * 6;

  if (wx > 1850) {
    offset = -24 + duneBasin;
  }
  if (wx > 3740 && wx <= 5600) {
    const preFlat = offset;
    const jalipaY = 8;
    offset = lerp(preFlat, jalipaY, jalipaFlatWeight);
  }
  if (wx > 5300) {
    const climbOffset =
      8 -
      duneApproach -
      lowerShelf -
      Math.max(depotRidge, ridgeTail) +
      Math.sin(wx * 0.012) * 5 * smoothstep(5550, 6100, wx) * (1 - smoothstep(6860, 7120, wx));
    offset = lerp(offset, climbOffset, smoothstep(5300, 5600, wx));
  }

  return base + offset;
}

/** Smooth continuous Catmull-Rom evaluation across LONGEWALA_CAM_KEYFRAMES. */
export function evaluateLongewalaCamera(tSec: number): {
  x: number;
  y: number;
  zoom: number;
  vx: number;
  vy: number;
} {
  const keys = LONGEWALA_CAM_KEYFRAMES;
  const t = clamp(tSec, 0, LONGEWALA_DURATION_SEC);

  let seg = 0;
  for (let i = 0; i < keys.length - 1; i++) {
    if (t <= keys[i + 1].t || i === keys.length - 2) {
      seg = i;
      break;
    }
  }

  const k1 = keys[seg];
  const k2 = keys[seg + 1];
  const k0 =
    seg > 0
      ? keys[seg - 1]
      : {
          t: k1.t - (k2.t - k1.t),
          x: k1.x - (k2.x - k1.x),
          y: k1.y - (k2.y - k1.y),
          zoom: k1.zoom,
        };
  const k3 =
    seg + 2 < keys.length
      ? keys[seg + 2]
      : {
          t: k2.t + (k2.t - k1.t),
          x: k2.x + (k2.x - k1.x),
          y: k2.y + (k2.y - k1.y),
          zoom: k2.zoom,
        };

  const dtSeg = Math.max(1e-4, k2.t - k1.t);
  const u = clamp((t - k1.t) / dtSeg, 0, 1);
  const u2 = u * u;
  const u3 = u2 * u;

  const cr = (p0: number, p1: number, p2: number, p3: number): number =>
    0.5 *
    (2 * p1 +
      (-p0 + p2) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * u3);

  const crDeriv = (p0: number, p1: number, p2: number, p3: number): number =>
    (0.5 *
      (-p0 +
        p2 +
        2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * u +
        3 * (-p0 + 3 * p1 - 3 * p2 + p3) * u2)) /
    dtSeg;

  return {
    x: cr(k0.x, k1.x, k2.x, k3.x),
    y: cr(k0.y, k1.y, k2.y, k3.y),
    zoom: clamp(cr(k0.zoom, k1.zoom, k2.zoom, k3.zoom), 0.72, 1.35),
    vx: crDeriv(k0.x, k1.x, k2.x, k3.x),
    vy: crDeriv(k0.y, k1.y, k2.y, k3.y),
  };
}

/** Desert night -> Jalipa pre-dawn -> golden Thar desert sunrise palette. */
export function getLongewalaDynamicPalette(
  tSec: number,
  basePalette: ScenarioPalette,
): ScenarioPalette {
  const deepNightW = 1 - smoothstep(23.5, 34.0, tSec);
  const preDawnW = smoothstep(22.0, 32.5, tSec) * (1 - smoothstep(36.5, 40.5, tSec));
  const sunriseW = smoothstep(36.2, 41.2, tSec);

  let skyTop = lerpHexColor('#081020', '#020611', deepNightW);
  let skyMid = lerpHexColor('#1a2842', '#091122', deepNightW);
  let skyBottom = lerpHexColor('#3a3245', '#151c2e', deepNightW);
  let horizonGlow = lerpHexColor('#7c4a2b', '#27243a', deepNightW);

  if (preDawnW > 0.01) {
    skyTop = lerpHexColor(skyTop, '#0d182d', preDawnW * 0.7);
    skyMid = lerpHexColor(skyMid, '#3f2c42', preDawnW * 0.75);
    skyBottom = lerpHexColor(skyBottom, '#b45309', preDawnW * 0.65);
    horizonGlow = lerpHexColor(horizonGlow, '#f59e0b', preDawnW * 0.8);
  }
  if (sunriseW > 0.01) {
    skyTop = lerpHexColor(skyTop, '#1f2947', sunriseW);
    skyMid = lerpHexColor(skyMid, '#7c3f36', sunriseW * 0.85);
    skyBottom = lerpHexColor(skyBottom, '#ea8c2c', sunriseW * 0.88);
    horizonGlow = lerpHexColor(horizonGlow, '#fde047', sunriseW);
  }

  let farRidge = lerpHexColor('#4a3423', '#161b2a', deepNightW * 0.75);
  let midRidge = lerpHexColor('#382416', '#101420', deepNightW * 0.72);
  if (sunriseW > 0.01) {
    farRidge = lerpHexColor(farRidge, '#7a4b2a', sunriseW * 0.75);
    midRidge = lerpHexColor(midRidge, '#57331b', sunriseW * 0.75);
  }

  return {
    ...basePalette,
    skyTop,
    skyMid,
    skyBottom,
    horizonGlow,
    farRidge,
    midRidge,
    nearTerrain: '#4b2d18',
    groundTop: lerpHexColor('#b8864c', '#d6a15c', Math.max(0.25, sunriseW)),
    groundMid: '#7d5029',
    groundDeep: '#3d2412',
    subterranean: '#211208',
    ambientParticleColor: '#fbbf24',
    accentLight: '#f59e0b',
    fogColor: 'rgba(0, 0, 0, 0)',
  };
}

export function getLongewalaBeatAt(tSec: number): KargilBeatMeta {
  const t = clamp(tSec, 0, LONGEWALA_DURATION_SEC);
  for (const beat of LONGEWALA_BEATS) {
    if (t < beat.endSec) return beat;
  }
  return LONGEWALA_BEATS[LONGEWALA_BEATS.length - 1];
}

/**
 * Choreographs the unbroken 42.0s Battle of Longewala 1971 continuous level directly inside BattleEngine.
 * Uses deterministic wall-time + frame counters (zero pop-in/out, exact parented ordnance release).
 */
export class LongewalaLevelController {
  private firedRedOutpost = false;
  private firedHeroTank1 = false;
  private firedHeroTank2 = false;
  private firedSa7Sam = false;
  private launchedFlares = false;
  private samIntercepted = false;
  private firedDuneRetaliation = false;
  private detonatedDuneRidge = false;
  private flakWaveFlags = [false, false, false, false];
  private releasedOrdnance = false;
  private impactedDepot = false;
  private victorySmokeCooldown = 0;

  private vanguardTanks: Unit[] = [];
  private outpostTroops: Unit[] = [];
  private forwardRedTank: Unit | null = null;
  private duneManpads: Unit | null = null;
  private duneBunker: Unit | null = null;
  private patrolJets: Unit[] = [];
  private jalipaCrew: Unit[] = [];
  private hunterLead: Unit | null = null;
  private hunterWing: Unit | null = null;
  private desertAaBattery: Unit | null = null;
  private assaultInfantry: Unit[] = [];
  private depotBunkerUnit: Unit | null = null;
  private depotBuilding: DestructibleBuilding | null = null;
  private victoryTank: Unit | null = null;
  private victorySoldiers: Unit[] = [];

  private hangarProp: TerrainProp | null = null;
  private radarProp: TerrainProp | null = null;
  private flagProp: TerrainProp | null = null;
  private activeOrdnanceId: number | null = null;
  private activeSamId: number | null = null;

  public resetAndPopulate(host: KargilEngineHost): void {
    this.firedRedOutpost = false;
    this.firedHeroTank1 = false;
    this.firedHeroTank2 = false;
    this.firedSa7Sam = false;
    this.launchedFlares = false;
    this.samIntercepted = false;
    this.firedDuneRetaliation = false;
    this.detonatedDuneRidge = false;
    this.flakWaveFlags = [false, false, false, false];
    this.releasedOrdnance = false;
    this.impactedDepot = false;
    this.victorySmokeCooldown = 0;
    this.activeOrdnanceId = null;
    this.activeSamId = null;

    host.worldWidth = LONGEWALA_WORLD_W;
    host.kargilMode = true;
    host.continuousCampaignId = 'SIM_LONGEWALA_1971';
    host.kargilTime = 0;
    host.weaponsHold = true;
    host.kargilCaption = LONGEWALA_BEATS[0].caption;
    host.kargilEndTitleLine1 = '05 DEC 1971';
    host.kargilEndTitleLine2 = 'LONGEWALA HELD';
    host.kargilLaser = {
      active: false,
      fromX: 0,
      fromY: 0,
      toX: LONGEWALA_TARGET_X,
      toY: 750,
      pulse: 0,
    };
    host.kargilSkyNightAlpha = 1;
    host.kargilDawnAlpha = 0;
    host.kargilEndCardAlpha = 0;

    // Static desert & Jalipa structures anchored across 0..8800
    this.hangarProp = {
      id: host.allocateId(),
      x: 4180,
      y: host.getGroundY(4180),
      kind: 'hangar',
      scale: 1.0,
      flip: false,
      hp: 9999,
      stateValue: 0.08,
    };
    this.radarProp = {
      id: host.allocateId(),
      x: 4480,
      y: host.getGroundY(4480) - 18,
      kind: 'radar_dish',
      scale: 0.78,
      flip: false,
      hp: 9999,
      stateValue: 0,
    };
    this.flagProp = {
      id: host.allocateId(),
      x: LONGEWALA_TARGET_X + 68,
      y: host.getGroundY(LONGEWALA_TARGET_X + 68),
      kind: 'flag_pole',
      scale: 1.05,
      flip: false,
      hp: 9999,
      stateValue: 0, // Mounted ONLY after victory in Beat 6 (t >= 37.2s)
    };
    host.props.push(this.hangarProp, this.radarProp);

    const addDecorProp = (x: number, kind: TerrainProp['kind'], scale = 1.0, flip = false) => {
      host.props.push({
        id: host.allocateId(),
        x,
        y: host.getGroundY(x),
        kind,
        scale,
        flip,
        hp: 300,
      });
    };
    addDecorProp(780, 'sandbag', 1.15, false);
    addDecorProp(2120, 'sandbag', 1.1, true);
    addDecorProp(2930, 'rock', 1.2, false);
    addDecorProp(3100, 'sandbag', 1.15, true);
    addDecorProp(4620, 'blast_wall', 1.08, false);
    addDecorProp(5810, 'rock', 1.22, false);
    addDecorProp(6440, 'sandbag', 1.1, false);
    addDecorProp(6840, 'dragons_teeth', 1.0, false);

    // Enemy Armor Depot Bunker at Longewala Ridge (target of Beat 5 Hunter strike)
    this.depotBuilding = {
      id: host.allocateId(),
      x: LONGEWALA_TARGET_X,
      y: host.getGroundY(LONGEWALA_TARGET_X),
      width: 146,
      height: 82,
      floors: 2,
      style: 'coastal_bunker',
      hp: 1000,
      maxHp: 1000,
      collapsing: false,
      collapseProgress: 0,
      tilt: 0.04,
      windowSeed: 1971,
    };
    host.buildings.push(this.depotBuilding);

    // 1. Longewala Frontier Tanks & 23 Punjab Infantry
    const t1 = host.spawnUnit('blue', 'tank_light', 520);
    t1.kargilRole = 'longewala_tank_1';
    t1.moveSpeed = 0;
    const t2 = host.spawnUnit('blue', 'tank_heavy', 320);
    t2.kargilRole = 'longewala_tank_2';
    t2.moveSpeed = 0;
    this.vanguardTanks = [t1, t2];

    this.outpostTroops = [];
    for (let i = 0; i < 4; i++) {
      const s = host.spawnUnit('blue', i === 3 ? 'rocket' : 'rifleman', 690 + i * 54);
      s.kargilRole = 'longewala_troop';
      s.moveSpeed = 0;
      this.outpostTroops.push(s);
    }

    // Forward enemy T-59 Scout Tank & Dune SAM ridge outpost
    this.forwardRedTank = host.spawnUnit('red', 'tank_light', 2180);
    this.forwardRedTank.kargilRole = 'red_scout_tank';
    this.forwardRedTank.facing = -1;
    this.forwardRedTank.hp = 600;
    this.forwardRedTank.maxHp = 600;

    this.duneBunker = host.spawnUnit('red', 'bunker', 3055);
    this.duneBunker.kargilRole = 'dune_bunker';
    this.duneBunker.hp = 600;

    this.duneManpads = host.spawnUnit('red', 'rocket', 2985);
    this.duneManpads.kargilRole = 'sa7_manpads';
    this.duneManpads.facing = -1;
    this.duneManpads.moveSpeed = 0;

    // 2. Patrol Hunters (off-screen left, wide echelon separation)
    const pj1 = host.spawnUnit('blue', 'fighter_jet', -260, 245);
    pj1.kargilRole = 'patrol_jet_1';
    pj1.facing = 1;
    pj1.vx = 0;
    const pj2 = host.spawnUnit('blue', 'fighter_jet', -780, 410);
    pj2.kargilRole = 'patrol_jet_2';
    pj2.facing = 1;
    pj2.vx = 0;
    this.patrolJets = [pj1, pj2];

    // 3. Jalipa Ground Crew (behind runway) & Lead HAL Hunter Strike Jet
    this.jalipaCrew = [];
    for (const gx of [4265, 4590]) {
      const crew = host.spawnUnit('blue', 'rifleman', gx, host.getGroundY(gx) - 15);
      crew.kargilRole = 'jalipa_crew';
      crew.facing = -1;
      crew.moveSpeed = 0;
      crew.scale = 0.88;
      this.jalipaCrew.push(crew);
    }

    this.hunterLead = host.spawnUnit('blue', 'fighter_jet', 4180, host.getGroundY(4180) - 18);
    this.hunterLead.kargilRole = 'mirage_lead'; // Reused by telemetry bridge for ordnance status
    this.hunterLead.facing = 1;
    this.hunterLead.carriedOrdnance = 'lgb_paveway';
    this.hunterLead.customTilt = 0;
    this.hunterLead.vx = 0;
    this.hunterLead.vy = 0;

    // Wingman Hunter off-screen left until climb transition
    this.hunterWing = host.spawnUnit('blue', 'fighter_jet', -2400, 260);
    this.hunterWing.kargilRole = 'hunter_wing';
    this.hunterWing.facing = 1;
    this.hunterWing.vx = 0;
    this.hunterWing.vy = 0;

    // 4. Enemy Desert AA Flak Gun
    this.desertAaBattery = host.spawnUnit('red', 'aa_turret', 5880);
    this.desertAaBattery.kargilRole = 'desert_aa';
    this.desertAaBattery.facing = -1;

    // 5. Assault Infantry advancing along lower desert dune shelf
    this.assaultInfantry = [];
    for (let i = 0; i < 2; i++) {
      const ai = host.spawnUnit('blue', 'rifleman', 6280 + i * 72);
      ai.kargilRole = 'assault_infantry';
      ai.facing = 1;
      ai.moveSpeed = 0;
      this.assaultInfantry.push(ai);
    }

    this.depotBunkerUnit = host.spawnUnit('red', 'bunker', LONGEWALA_TARGET_X + 18);
    this.depotBunkerUnit.kargilRole = 'depot_turret';
    this.depotBunkerUnit.facing = -1;
    this.depotBunkerUnit.hp = 1200;
    this.depotBunkerUnit.maxHp = 1200;

    // 6. Victory Tank & Flag Squad advancing at first light
    this.victoryTank = host.spawnUnit('blue', 'tank_heavy', 6480);
    this.victoryTank.kargilRole = 'victory_tank';
    this.victoryTank.facing = 1;
    this.victoryTank.moveSpeed = 0;

    this.victorySoldiers = [];
    for (let i = 0; i < 2; i++) {
      const vs = host.spawnUnit('blue', 'rifleman', 6660 + i * 50);
      vs.kargilRole = 'victory_soldier';
      vs.facing = 1;
      vs.moveSpeed = 0;
      this.victorySoldiers.push(vs);
    }

    this.syncAtTime(host, 0, LONGEWALA_DT);
  }

  public getTimeScaleAt(tSec: number): number {
    if (tSec >= 31.2 && tSec < 35.8) {
      return LONGEWALA_SLOWMO_SCALE;
    }
    return 1.0;
  }

  public step(host: KargilEngineHost, wallDt: number): void {
    const nextT = Math.min(LONGEWALA_DURATION_SEC, host.kargilTime + wallDt);
    host.kargilTime = nextT;
    const scale = this.getTimeScaleAt(nextT);
    host.camera.timeScale = scale;
    const simDt = wallDt * scale;
    this.syncAtTime(host, nextT, simDt);
  }

  private syncAtTime(host: KargilEngineHost, t: number, simDt: number): void {
    const beat = getLongewalaBeatAt(t);
    host.kargilCaption = beat.caption;
    host.kargilSkyNightAlpha = 1 - smoothstep(26.5, 36.8, t);
    host.kargilDawnAlpha = smoothstep(35.8, 40.8, t);
    host.kargilEndCardAlpha = smoothstep(38.2, 40.2, t);

    host.weaponsHold =
      t < 3.8 || (t >= 14.2 && t < 23.0) || (t >= 30.8 && t < 42.2);

    const camPose = evaluateLongewalaCamera(t);
    host.camera.x = camPose.x;
    host.camera.targetX = camPose.x;
    host.camera.y = camPose.y;
    host.camera.targetY = camPose.y;
    host.camera.zoom = camPose.zoom;
    host.camera.targetZoom = camPose.zoom;

    // ------------------------------------------------------------------------
    // BEAT 1 (0.0 -> 6.8s): Thar Border Track & Outpost Hold
    // ------------------------------------------------------------------------
    const tankProgress = smoothstep(0.0, 8.6, t);
    const tankVelRate = smoothstepDeriv(0.0, 8.6, t);
    const t1X = lerp(520, 1490, tankProgress);
    const t2X = lerp(320, 1270, tankProgress);
    if (this.vanguardTanks[0]?.alive) {
      const t1 = this.vanguardTanks[0];
      t1.x = t1X;
      t1.y = host.getGroundY(t1X);
      t1.vx = (1490 - 520) * tankVelRate;
      t1.moveSpeed = t < 8.5 ? Math.max(12, Math.abs(t1.vx)) : 0;
      t1.walkPhase = (t1X - 520) * 0.16;
      const aimElev1 = lerp(-0.18, -0.3, smoothstep(1.8, 10.6, t));
      this.applyTankShotDynamics(t1, t, [4.25, 10.75], aimElev1);
    }
    if (this.vanguardTanks[1]?.alive) {
      const t2 = this.vanguardTanks[1];
      t2.x = t2X;
      t2.y = host.getGroundY(t2X);
      t2.vx = (1270 - 320) * tankVelRate;
      t2.moveSpeed = t < 8.5 ? Math.max(12, Math.abs(t2.vx)) : 0;
      t2.walkPhase = (t2X - 320) * 0.16;
      const aimElev2 = lerp(-0.16, -0.25, smoothstep(1.8, 6.0, t));
      this.applyTankShotDynamics(t2, t, [5.95], aimElev2);
    }

    const marchLin = clamp(t / 6.8, 0, 1);
    const troopMarch = lerp(marchLin, smoothstep(0.0, 6.8, t), 0.55);
    const troopLinRate = t < 6.8 ? 1 / 6.8 : 0;
    const troopRate = 0.45 * troopLinRate + 0.55 * smoothstepDeriv(0.0, 6.8, t);
    this.outpostTroops.forEach((s, idx) => {
      if (!s.alive) return;
      const x0 = 690 + idx * 54;
      const x1 = 1580 + idx * 46;
      const sx = lerp(x0, x1, troopMarch);
      const speedPx = (x1 - x0) * troopRate;
      s.x = sx;
      s.y = host.getGroundY(sx);
      s.vx = speedPx;
      s.moveSpeed = t < 6.75 ? Math.max(45, Math.abs(speedPx)) : 0;
      s.walkPhase = idx * 1.45 + (sx - x0) * 0.145;
      s.crouching = t >= 3.8 && t <= 7.1 && idx % 2 === 1;
      s.aimAngle = -0.04 + (t < 6.75 ? Math.sin(s.walkPhase) * 0.055 : 0);
    });

    if (t >= 3.8 && !this.firedRedOutpost && this.forwardRedTank?.alive) {
      this.firedRedOutpost = true;
      const bx = this.forwardRedTank.x - 42;
      const by = this.forwardRedTank.y - 26;
      host.spawnExternalMuzzleFlash(bx, by, Math.PI, 18, '#fb7185');
      for (let k = 0; k < 3; k++) {
        host.projectiles.push({
          id: host.allocateId(),
          faction: 'red',
          kind: 'tracer_red',
          x: bx - k * 28,
          y: by,
          prevX: bx - k * 28,
          prevY: by,
          vx: -940,
          vy: 10 + k * 8,
          gravity: 12,
          damage: 0,
          blastRadius: 0,
          age: 0,
          maxAge: 0.72,
          targetId: null,
          smokeTimer: 0,
          alive: true,
        });
      }
    }

    if (t >= 4.25 && !this.firedHeroTank1 && this.vanguardTanks[0]?.alive) {
      this.firedHeroTank1 = true;
      this.fireExactTankShell(
        host,
        this.vanguardTanks[0],
        2180,
        host.getGroundY(2180) - 22,
        0.85,
      );
    }
    if (t >= 5.95 && !this.firedHeroTank2 && this.vanguardTanks[1]?.alive) {
      this.firedHeroTank2 = true;
      this.fireExactTankShell(
        host,
        this.vanguardTanks[1],
        2180,
        host.getGroundY(2180) - 22,
        0.82,
      );
    }

    // ------------------------------------------------------------------------
    // BEAT 2 (6.8 -> 14.5s): Midnight Armor Clash & Patrol Hunters
    // ------------------------------------------------------------------------
    if (t >= 4.8 && t <= 20.5) {
      const pT = t - 4.8;
      const speed = 640;
      const baseSwoop = Math.sin(pT * 1.05) * 40 - smoothstep(6.0, 8.6, pT) * 120;
      this.patrolJets.forEach((jet, idx) => {
        if (!jet.alive) return;
        const prevX = jet.x;
        const prevY = jet.y;
        const worldX = -260 - idx * 520 + pT * speed;
        const swoopY = (idx === 0 ? 245 : 410) + baseSwoop + idx * Math.sin(pT * 0.7) * 14;
        jet.x = worldX;
        jet.y = swoopY;
        jet.vx = speed;
        jet.vy = (swoopY - prevY) / Math.max(1e-4, simDt);
        jet.customTilt = clamp(jet.vy * 0.0014, -0.25, 0.25);
        jet.bankAngle = Math.sin(pT * 1.65 + idx * 0.4) * 0.3;
        jet.afterburnerPulse = (jet.afterburnerPulse ?? 0) + simDt * 30;
        if (Math.abs(worldX - prevX) < 300 && worldX < 9000) {
          this.emitJetExhaust(host, jet);
        }
      });
    } else if (t < 4.8) {
      this.patrolJets.forEach((jet, idx) => {
        jet.x = -260 - idx * 520;
        jet.y = idx === 0 ? 245 : 410;
        jet.vx = 0;
        jet.vy = 0;
      });
    } else {
      this.patrolJets.forEach((jet, idx) => {
        jet.x = 11400 + idx * 520;
        jet.y = 140 + idx * 140;
        jet.vx = 0;
        jet.vy = 0;
      });
    }

    if (t >= 8.4 && !this.firedSa7Sam && this.duneManpads?.alive && this.patrolJets[1]?.alive) {
      this.firedSa7Sam = true;
      const sx = this.duneManpads.x - 16;
      const sy = this.duneManpads.y - 36;
      const jet2 = this.patrolJets[1];
      const ang = Math.atan2(jet2.y - sy, jet2.x - sx);
      const samSpeed = 690;
      const sam: Projectile = {
        id: host.allocateId(),
        faction: 'red',
        kind: 'sam_interceptor',
        x: sx,
        y: sy,
        prevX: sx,
        prevY: sy,
        vx: Math.cos(ang) * samSpeed,
        vy: Math.sin(ang) * samSpeed,
        gravity: 35,
        damage: 10,
        blastRadius: 68,
        age: 0,
        maxAge: 2.2,
        targetId: jet2.id,
        smokeTimer: 0,
        alive: true,
      };
      this.activeSamId = sam.id;
      host.projectiles.push(sam);
      host.spawnExternalSmoke(sx, sy, 22, '#e2e8f0');
      this.duneManpads.recoil = 8;
    }

    if (t >= 8.75 && !this.launchedFlares) {
      this.launchedFlares = true;
      for (const jet of this.patrolJets) {
        for (let f = 0; f < 4; f++) {
          host.decoyFlares.push({
            x: jet.x - 24 - f * 10,
            y: jet.y + 10,
            vx: 140 - f * 48,
            vy: 85 + f * 30,
            life: 0,
            maxLife: 1.5,
            trailTimer: 0,
          });
        }
      }
    }

    if (t >= 9.65 && !this.samIntercepted && this.activeSamId !== null) {
      this.samIntercepted = true;
      const sam = host.projectiles.find((p) => p.id === this.activeSamId && p.alive);
      if (sam) {
        host.triggerExternalExplosion(sam.x, sam.y, 74, 0, 'red', 0.42, false);
        sam.alive = false;
      }
    }

    if (t >= 10.75 && !this.firedDuneRetaliation && this.vanguardTanks[0]?.alive) {
      this.firedDuneRetaliation = true;
      this.fireExactTankShell(
        host,
        this.vanguardTanks[0],
        3045,
        host.getGroundY(3045) - 22,
        1.15,
      );
    }
    if (t >= 11.92 && !this.detonatedDuneRidge) {
      this.detonatedDuneRidge = true;
      const gy = host.getGroundY(3045);
      if (this.duneBunker) {
        this.duneBunker.hp = 0;
        this.duneBunker.alive = false;
        this.duneBunker.deathTimer = 0.2;
      }
      if (this.duneManpads) {
        this.duneManpads.hp = 0;
        this.duneManpads.alive = false;
        this.duneManpads.deathTimer = 0;
      }
      host.triggerExternalExplosion(3045, gy - 16, 102, 0, 'blue', 0.65, false);
      host.craters.push({ x: 3045, y: gy, radius: 56, alpha: 0.9 });
    }

    // ------------------------------------------------------------------------
    // BEAT 3 (14.5 -> 22.8s): Jalipa Strip & HAL Hunter Scramble
    // ------------------------------------------------------------------------
    if (this.hangarProp) {
      this.hangarProp.stateValue = smoothstep(14.3, 16.6, t);
    }
    if (this.radarProp) {
      this.radarProp.stateValue = t * 1.65;
    }

    this.jalipaCrew.forEach((crew, idx) => {
      const gx = idx === 0 ? 4265 : 4590;
      crew.x = gx;
      crew.y = host.getGroundY(gx) - 15;
      crew.vx = 0;
      crew.moveSpeed = 0;
      crew.walkPhase = Math.sin(t * 5 + idx * 1.2) * 0.25;
      crew.aimAngle = -Math.PI * (0.65 + Math.sin(t * 5.2 + idx) * 0.12);
    });

    // Lead Hunter continuous flight: Hangar -> PSP Runway -> Low-Level Climb -> Strike Dive -> Off-Screen Right
    if (this.hunterLead) {
      const m = this.hunterLead;
      if (t < 15.1) {
        m.x = 4180;
        m.y = host.getGroundY(4180) - 18;
        m.vx = 0;
        m.vy = 0;
        m.customTilt = 0;
      } else if (t < 17.8) {
        const u = smoothstep(15.1, 17.8, t);
        const mx = lerp(4180, 4430, u);
        m.vx = (mx - m.x) / Math.max(1e-4, simDt);
        m.vy = 0;
        m.x = mx;
        m.y = host.getGroundY(mx) - 18;
        m.customTilt = 0;
        m.afterburnerPulse = (m.afterburnerPulse ?? 0) + simDt * 18;
      } else if (t < 20.5) {
        const u = (t - 17.8) / 2.7;
        const ease = u * u * (1.5 - 0.5 * u);
        const mx = lerp(4430, 5140, ease);
        m.vx = (mx - m.x) / Math.max(1e-4, simDt);
        const liftOffLift = smoothstep(19.8, 20.5, t) * 34;
        m.y = host.getGroundY(mx) - 18 - liftOffLift;
        m.vy = -liftOffLift * 2.5;
        m.x = mx;
        m.customTilt = -smoothstep(19.6, 20.5, t) * 0.24;
        m.afterburnerPulse = (m.afterburnerPulse ?? 0) + simDt * 34;
        this.emitJetExhaust(host, m);
      } else if (t < 27.4) {
        const u = (t - 20.5) / 6.9;
        const startY = host.getGroundY(5140) - 52;
        const mx = lerp(5140, 5740, smoothstep(0, 1, u));
        const my = lerp(startY, 170, smoothstep(0, 0.94, u));
        m.vx = (mx - m.x) / Math.max(1e-4, simDt);
        m.vy = (my - m.y) / Math.max(1e-4, simDt);
        m.x = mx;
        m.y = my;
        m.customTilt = clamp(-0.27 + smoothstep(0.6, 1.0, u) * 0.21, -0.32, 0.12);
        m.afterburnerPulse = (m.afterburnerPulse ?? 0) + simDt * 34;
        this.emitJetExhaust(host, m);
      } else if (t < LONGEWALA_ORDNANCE_RELEASE_T) {
        // C1 Hermite dive reaching (6350, 232) with exact vx=390, vy=64 at t=31.65s
        const dur = LONGEWALA_ORDNANCE_RELEASE_T - 27.4;
        const u = clamp((t - 27.4) / dur, 0, 1);
        const u2 = u * u;
        const u3 = u2 * u;
        const h00 = 2 * u3 - 3 * u2 + 1;
        const h10 = u3 - 2 * u2 + u;
        const h01 = -2 * u3 + 3 * u2;
        const h11 = u3 - u2;
        const dh00 = (6 * u2 - 6 * u) / dur;
        const dh10 = (3 * u2 - 4 * u + 1) / dur;
        const dh01 = (-6 * u2 + 6 * u) / dur;
        const dh11 = (3 * u2 - 2 * u) / dur;

        const x0 = 5740;
        const x1 = 6350;
        const y0 = 170;
        const y1 = 232;
        const vx0 = 110;
        const vx1 = 390;
        const vy0 = -14;
        const vy1 = 64;

        m.x = h00 * x0 + h10 * vx0 * dur + h01 * x1 + h11 * vx1 * dur;
        m.y = h00 * y0 + h10 * vy0 * dur + h01 * y1 + h11 * vy1 * dur;
        m.vx = dh00 * x0 + dh10 * vx0 * dur + dh01 * x1 + dh11 * vx1 * dur;
        m.vy = dh00 * y0 + dh10 * vy0 * dur + dh01 * y1 + dh11 * vy1 * dur;
        m.customTilt = clamp(Math.atan2(m.vy, m.vx) * 0.92, -0.22, 0.22);
        m.afterburnerPulse = (m.afterburnerPulse ?? 0) + simDt * 34;
        this.emitJetExhaust(host, m);
      } else {
        const dtPost = t - LONGEWALA_ORDNANCE_RELEASE_T;
        const pullUp = smoothstep(0.18, 2.2, dtPost);
        const mx = 6350 + 390 * dtPost + 130 * dtPost * dtPost;
        const my = 232 + 64 * Math.min(dtPost, 0.35) - 185 * pullUp * dtPost * 0.55;
        m.vx = 390 + 260 * dtPost;
        m.vy = lerp(64, -165, pullUp);
        m.x = mx;
        m.y = my;
        m.customTilt = clamp(lerp(0.14, -0.26, pullUp), -0.32, 0.2);
        m.afterburnerPulse = (m.afterburnerPulse ?? 0) + simDt * 36;
        if (mx < 9000) this.emitJetExhaust(host, m);
      }
    }

    // Wingman Hunter remains off-screen left until climb at t=21.2s, trails >=420px behind
    if (this.hunterWing) {
      const w = this.hunterWing;
      if (t < 21.2) {
        w.x = -2400;
        w.y = 260;
        w.vx = 0;
        w.vy = 0;
        w.customTilt = 0;
      } else if (t < 27.4) {
        const dtW = t - 21.2;
        const u = clamp(dtW / 6.2, 0, 1);
        const wx = lerp(3400, 5290, u);
        const wy = lerp(520, 300, smoothstep(0, 1, u));
        w.vx = (5290 - 3400) / 6.2;
        w.vy = (wy - w.y) / Math.max(1e-4, simDt);
        w.x = wx;
        w.y = wy;
        w.customTilt = clamp(Math.atan2(w.vy, w.vx) * 0.65, -0.26, 0.14);
        w.afterburnerPulse = (w.afterburnerPulse ?? 0) + simDt * 32;
        if (wx > 3500) this.emitJetExhaust(host, w);
      } else if (t < LONGEWALA_ORDNANCE_RELEASE_T) {
        const leadX = this.hunterLead?.x ?? 5740;
        const wx = leadX - 420;
        const u = clamp((t - 27.4) / (LONGEWALA_ORDNANCE_RELEASE_T - 27.4), 0, 1);
        const wy = lerp(300, 120, smoothstep(0, 1, u));
        w.vx = this.hunterLead?.vx ?? 280;
        w.vy = (wy - w.y) / Math.max(1e-4, simDt);
        w.x = wx;
        w.y = wy;
        w.customTilt = clamp(Math.atan2(w.vy, Math.max(60, w.vx)) * 0.55, -0.24, 0.12);
        w.afterburnerPulse = (w.afterburnerPulse ?? 0) + simDt * 32;
        this.emitJetExhaust(host, w);
      } else {
        const dtPost = t - LONGEWALA_ORDNANCE_RELEASE_T;
        const wx = 6350 - 420 + 550 * dtPost + 120 * dtPost * dtPost;
        const wy = 120 - 145 * dtPost;
        w.vx = 550 + 240 * dtPost;
        w.vy = -145;
        w.x = wx;
        w.y = wy;
        w.customTilt = -0.24;
        w.afterburnerPulse = (w.afterburnerPulse ?? 0) + simDt * 34;
        if (wx < 9000) this.emitJetExhaust(host, w);
      }
    }

    // ------------------------------------------------------------------------
    // BEAT 4 (22.8 -> 31.2s): Desert Flak & Target Lock on Enemy Armor Depot
    // ------------------------------------------------------------------------
    const flakTimes = [24.4, 26.0, 27.6, 29.2];
    flakTimes.forEach((ft, idx) => {
      if (t >= ft && !this.flakWaveFlags[idx] && this.desertAaBattery?.alive) {
        this.flakWaveFlags[idx] = true;
        const bx = this.desertAaBattery.x - 14;
        const by = this.desertAaBattery.y - 36;
        const targetAirX = (this.hunterLead?.x ?? 5600) + 180 + (idx % 2 === 0 ? -90 : 110);
        const targetAirY = (this.hunterLead?.y ?? 260) + (idx % 2 === 0 ? 95 : -45);
        const flyTime = 0.55;
        const vx = (targetAirX - bx) / flyTime;
        const vy = (targetAirY - by) / flyTime;
        host.spawnExternalMuzzleFlash(bx, by, Math.atan2(vy, vx), 24, '#f59e0b');
        host.projectiles.push({
          id: host.allocateId(),
          faction: 'red',
          kind: 'flak_burst',
          x: bx,
          y: by,
          prevX: bx,
          prevY: by,
          vx,
          vy,
          gravity: 0,
          damage: 0,
          blastRadius: 64,
          age: 0,
          maxAge: flyTime,
          targetId: null,
          smokeTimer: 0,
          alive: true,
        });
      }
    });

    const depotLockY = host.getGroundY(LONGEWALA_TARGET_X) - 26;
    if (t >= 27.5 && t < LONGEWALA_ORDNANCE_IMPACT_T - 1e-4 && this.hunterLead) {
      const tilt = this.hunterLead.customTilt ?? 0;
      const chinX = this.hunterLead.x + 1.25 * (24 * Math.cos(tilt) - 10 * Math.sin(tilt));
      const chinY = this.hunterLead.y + 1.25 * (24 * Math.sin(tilt) + 10 * Math.cos(tilt));
      host.kargilLaser = {
        active: true,
        fromX: chinX,
        fromY: chinY,
        toX: LONGEWALA_TARGET_X,
        toY: depotLockY,
        pulse: t * 14,
      };
    } else {
      host.kargilLaser.active = false;
    }

    // ------------------------------------------------------------------------
    // BEAT 5 (31.2 -> 37.2s): Parented Ordnance Drop & Depot Impact at 34.40s
    // ------------------------------------------------------------------------
    const assaultLin = clamp((t - 29.8) / 6.0, 0, 1);
    const assaultP = lerp(assaultLin, smoothstep(29.8, 35.8, t), 0.55);
    const assaultLinRate = t >= 29.8 && t < 35.8 ? 1 / 6.0 : 0;
    const assaultRate = 0.45 * assaultLinRate + 0.55 * smoothstepDeriv(29.8, 35.8, t);
    this.assaultInfantry.forEach((ai, idx) => {
      if (!ai.alive) return;
      const x0 = 6260 + idx * 70;
      const x1 = 6560 + idx * 70;
      const cx = lerp(x0, x1, assaultP);
      const speedPx = (x1 - x0) * assaultRate;
      ai.x = cx;
      ai.y = host.getGroundY(cx);
      ai.vx = speedPx;
      ai.moveSpeed = t >= 29.8 && t < 35.75 ? Math.max(30, Math.abs(speedPx)) : 0;
      ai.walkPhase = idx * 1.3 + (cx - x0) * 0.145;
      ai.aimAngle = -0.18 + (t >= 29.8 && t < 35.75 ? Math.sin(ai.walkPhase) * 0.045 : 0);
    });

    if (
      t >= LONGEWALA_ORDNANCE_RELEASE_T - 1e-4 &&
      !this.releasedOrdnance &&
      this.hunterLead
    ) {
      this.releasedOrdnance = true;
      this.hunterLead.carriedOrdnance = null;
      const pylon = getJetBellyPylonWorldPos(this.hunterLead);
      const tx = LONGEWALA_TARGET_X;
      const ty = host.getGroundY(tx) - 22;

      const releaseFrame = Math.round(LONGEWALA_ORDNANCE_RELEASE_T / LONGEWALA_DT);
      const impactFrame = Math.round(LONGEWALA_ORDNANCE_IMPACT_T / LONGEWALA_DT);
      const numSteps = Math.max(1, impactFrame - releaseFrame);
      const h = LONGEWALA_DT * LONGEWALA_SLOWMO_SCALE;
      const totalSimFlight = numSteps * h;

      const v0x = (tx - pylon.x) / totalSimFlight;
      const v0y = this.hunterLead.vy;
      const dy = ty - pylon.y;
      const gravity = (dy - v0y * totalSimFlight) / (0.5 * h * h * numSteps * (numSteps + 1));

      const bomb: Projectile = {
        id: host.allocateId(),
        faction: 'blue',
        kind: 'lgb_bomb',
        x: pylon.x,
        y: pylon.y,
        prevX: pylon.x,
        prevY: pylon.y,
        vx: v0x,
        vy: v0y,
        gravity,
        damage: 2500,
        blastRadius: 195,
        age: 0,
        maxAge: totalSimFlight + 0.5,
        targetId: null,
        targetX: tx,
        targetY: ty,
        smokeTimer: 0,
        alive: true,
      };
      this.activeOrdnanceId = bomb.id;
      host.projectiles.push(bomb);
    }

    if (t >= LONGEWALA_ORDNANCE_IMPACT_T - 1e-4 && !this.impactedDepot) {
      this.impactedDepot = true;
      const bomb = host.projectiles.find((p) => p.id === this.activeOrdnanceId);
      const ix = LONGEWALA_TARGET_X;
      const iy = host.getGroundY(ix) - 18;
      if (bomb) {
        bomb.alive = false;
      }

      if (this.depotBuilding) {
        this.depotBuilding.hp = 0;
        this.depotBuilding.collapsing = true;
      }
      if (this.depotBunkerUnit) {
        this.depotBunkerUnit.hp = 0;
        this.depotBunkerUnit.alive = false;
        this.depotBunkerUnit.deathTimer = 0;
      }

      host.triggerExternalHitStop(3, 14, 8);
      host.triggerExternalExplosion(ix, iy, 185, 0, 'blue', 1.0, false);
      host.craters.push({ x: ix, y: host.getGroundY(ix), radius: 94, alpha: 0.96 });

      host.shockwaves.push({
        x: ix,
        y: iy,
        radius: 16,
        maxRadius: 420,
        life: 0,
        maxLife: 0.78,
        color: '#fbbf24',
        lineWidth: 8,
        elliptical: false,
      });

      for (let i = 0; i < 28; i++) {
        const ang = -Math.PI * (0.12 + (i / 27) * 0.76);
        const spd = 240 + ((i * 73) % 290);
        host.particles.push({
          x: ix + ((i % 7) - 3) * 14,
          y: iy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 120,
          size: 7 + (i % 5) * 2.4,
          endSize: 6,
          life: 0,
          maxLife: 1.85 + (i % 4) * 0.25,
          color: i % 3 === 0 ? '#92400e' : i % 3 === 1 ? '#475569' : '#f97316',
          outline: true,
          gravity: 560,
          rotation: i * 0.6,
          rotSpeed: (i % 2 === 0 ? 1 : -1) * 11,
          kind: 'debris',
          isBouncy: true,
        });
      }
    }

    if (this.impactedDepot) {
      this.victorySmokeCooldown -= simDt;
      if (this.victorySmokeCooldown <= 0) {
        this.victorySmokeCooldown = 0.085;
        const gy = host.getGroundY(LONGEWALA_TARGET_X);
        host.particles.push({
          x: LONGEWALA_TARGET_X + Math.sin(t * 7.5) * 22,
          y: gy - 12,
          vx: 28 + Math.sin(t * 3.1) * 14,
          vy: -125 - Math.abs(Math.cos(t * 5.2)) * 45,
          size: 24,
          endSize: 72,
          life: 0,
          maxLife: 2.1,
          color: Math.floor(t * 10) % 2 === 0 ? '#334155' : '#1e293b',
          outline: false,
          gravity: -18,
          rotation: 0,
          rotSpeed: 0,
          kind: 'smoke',
        });
      }
    }

    // ------------------------------------------------------------------------
    // BEAT 6 (37.2 -> 42.0s): First Light Thar Victory & Tricolor Hoist
    // ------------------------------------------------------------------------
    if (this.victoryTank?.alive) {
      const vtProg = smoothstep(36.8, 40.8, t);
      const vx = lerp(6480, 6885, vtProg);
      this.victoryTank.x = vx;
      this.victoryTank.y = host.getGroundY(vx);
      const vtSpeed = (6885 - 6480) * smoothstepDeriv(36.8, 40.8, t);
      this.victoryTank.vx = vtSpeed;
      this.victoryTank.moveSpeed = t >= 36.8 && t <= 40.75 ? Math.max(12, Math.abs(vtSpeed)) : 0;
      this.victoryTank.walkPhase = (vx - 6480) * 0.16;
      this.victoryTank.turretAngle = -0.18;
    }

    const vsLin = clamp((t - 36.8) / 3.6, 0, 1);
    const vsProg = lerp(vsLin, smoothstep(36.8, 40.4, t), 0.55);
    const vsLinRate = t >= 36.8 && t < 40.4 ? 1 / 3.6 : 0;
    const vsRate = 0.45 * vsLinRate + 0.55 * smoothstepDeriv(36.8, 40.4, t);
    this.victorySoldiers.forEach((vs, idx) => {
      if (!vs.alive) return;
      const x0 = 6660 + idx * 50;
      const x1 = LONGEWALA_TARGET_X + 24 + idx * 44;
      const sx = lerp(x0, x1, vsProg);
      const speedPx = (x1 - x0) * vsRate;
      vs.x = sx;
      vs.y = host.getGroundY(sx);
      vs.vx = speedPx;
      vs.moveSpeed = t >= 36.8 && t < 40.35 ? Math.max(40, Math.abs(speedPx)) : 0;
      vs.walkPhase = idx * 1.4 + (sx - x0) * 0.145;
      vs.aimAngle = -0.3 + (t >= 36.8 && t < 40.35 ? Math.sin(vs.walkPhase) * 0.05 : 0);
    });

    if (this.flagProp) {
      const existingIdx = host.props.indexOf(this.flagProp);
      if (t >= 37.2) {
        if (existingIdx === -1) {
          host.props.push(this.flagProp);
        }
        this.flagProp.stateValue = smoothstep(37.3, 40.2, t);
      } else {
        if (existingIdx !== -1) {
          host.props.splice(existingIdx, 1);
        }
        this.flagProp.stateValue = 0;
      }
    }
  }

  private applyTankShotDynamics(
    tank: Unit,
    t: number,
    fireTimes: number[],
    baseAngle: number,
  ): void {
    let latestAge = -1;
    for (const ft of fireTimes) {
      const age = t - ft;
      if (age >= 0 && age < 0.75 && (latestAge < 0 || age < latestAge)) {
        latestAge = age;
      }
    }
    if (latestAge >= 0) {
      const recoilWave = Math.exp(-latestAge * 5.2);
      tank.recoil = 28 * recoilWave;
      tank.turretAngle = baseAngle - 0.08 * Math.exp(-latestAge * 5.8);
    } else {
      tank.recoil = 0;
      tank.turretAngle = baseAngle;
    }
  }

  private fireExactTankShell(
    host: KargilEngineHost,
    tank: Unit,
    targetX: number,
    targetY: number,
    flightTime: number,
  ): void {
    const barrelLen = tank.kind === 'tank_heavy' ? 68 : 56;
    const muzzleOriginY = tank.y - 38 * tank.scale;
    const g = 185;
    const dxEst = targetX - (tank.x + barrelLen);
    const dyEst = targetY - muzzleOriginY;
    const roughAng = Math.atan2(dyEst - 0.5 * g * flightTime * flightTime, dxEst);
    tank.turretAngle = roughAng;
    tank.aimAngle = roughAng;
    tank.recoil = 28;
    tank.barrelHeat = 1.0;
    tank.muzzleFlashTimer = 0.14;

    const dirX = Math.cos(roughAng);
    const dirY = Math.sin(roughAng);
    const mx = tank.x + dirX * barrelLen;
    const my = muzzleOriginY + dirY * barrelLen;
    const vx = (targetX - mx) / flightTime;
    const vy = (targetY - my - 0.5 * g * flightTime * flightTime) / flightTime;

    host.projectiles.push({
      id: host.allocateId(),
      faction: tank.faction,
      kind: 'shell',
      x: mx,
      y: my,
      prevX: mx,
      prevY: my,
      vx,
      vy,
      gravity: g,
      damage: 110,
      blastRadius: 80,
      age: 0,
      maxAge: flightTime + 0.35,
      targetId: null,
      smokeTimer: 0,
      alive: true,
    });
    host.spawnExternalMuzzleFlash(mx, my, roughAng, 32, '#fb923c');
    host.spawnExternalDust(tank.x, tank.y, 5);
  }

  private emitJetExhaust(host: KargilEngineHost, jet: Unit): void {
    const tilt = jet.customTilt ?? 0;
    const tailX = jet.x - Math.cos(tilt) * 56;
    const tailY = jet.y - Math.sin(tilt) * 56;
    host.particles.push({
      x: tailX,
      y: tailY,
      vx: -jet.vx * 0.18,
      vy: -jet.vy * 0.18,
      size: 6.5,
      endSize: 16,
      life: 0,
      maxLife: 0.32,
      color: Math.floor((jet.afterburnerPulse ?? 0) * 2) % 2 === 0 ? '#fb923c' : '#cbd5e1',
      outline: false,
      gravity: -8,
      rotation: 0,
      rotSpeed: 0,
      kind: 'smoke',
    });
  }
}

/** Schedules synced 48kHz stereo SFX cues across all 42.0s of Longewala 1971. */
export function scheduleLongewalaAudioTrack(
  sound: SoundEngine,
  startTimeSec: number,
  durationSec = LONGEWALA_DURATION_SEC,
  offsetSec = 0,
  playbackRate = 1,
): void {
  const t0 = Math.max(0, startTimeSec);
  const rate = Math.max(0.25, Math.min(2, playbackRate));
  const safeOffset = Math.max(0, offsetSec);
  const endWindow = safeOffset + Math.max(0, durationSec);
  const clampPlay = (cueTime: number, fn: (atTime: number) => void) => {
    if (cueTime >= safeOffset && cueTime < endWindow) {
      fn(t0 + (cueTime - safeOffset) / rate);
    }
  };

  // Beat 1: Thar Border Hold
  clampPlay(0.15, (at) => sound.playDieselConvoyRumble(3.8, at));
  clampPlay(1.0, (at) => sound.playFootstep(at));
  clampPlay(2.1, (at) => sound.playFootstep(at));
  clampPlay(3.8, (at) => sound.playRifle(0.25, at));
  clampPlay(4.25, (at) => sound.playTankFire(-0.2, at));
  clampPlay(5.1, (at) => sound.playExplosion(0.85, 0.25, at));
  clampPlay(5.95, (at) => sound.playTankFire(-0.18, at));
  clampPlay(6.77, (at) => sound.playExplosion(0.82, 0.2, at));

  // Beat 2: Midnight Armor Clash & Air Patrol
  clampPlay(7.1, (at) => sound.playJetFlybyWhoosh(2.8, at));
  clampPlay(8.4, (at) => sound.playMissileLaunch(0.1, at));
  clampPlay(8.75, (at) => sound.playFlareHiss(1.4, at));
  clampPlay(9.65, (at) => sound.playExplosion(0.95, 0.15, at));
  clampPlay(10.75, (at) => sound.playTankFire(-0.22, at));
  clampPlay(11.92, (at) => sound.playExplosion(1.15, 0.18, at));

  // Beat 3: Jalipa Strip Scramble
  clampPlay(14.65, (at) => sound.playIndustrialPress(at));
  clampPlay(17.8, (at) => sound.playJetTurbineBed(6.2, false, at));
  clampPlay(20.1, (at) => sound.playRocketRoar(2.2, at));

  // Beat 4: Desert Attack Run & Flak
  clampPlay(24.4, (at) => sound.playHeavyGun(-0.15, at));
  clampPlay(24.95, (at) => sound.playExplosion(0.55, 0.1, at));
  clampPlay(26.0, (at) => sound.playHeavyGun(0.15, at));
  clampPlay(26.55, (at) => sound.playExplosion(0.55, -0.1, at));
  clampPlay(27.5, (at) => sound.playOrbitLaserPing(true, at));
  clampPlay(29.2, (at) => sound.playHeavyGun(0, at));

  // Beat 5: Slow-Mo Ordnance Strike & Depot Explosion
  clampPlay(31.65, (at) => sound.playStageSepClunk(at));
  clampPlay(31.75, (at) => sound.playReentryWhistle(2.5, at));
  clampPlay(34.4, (at) => sound.playNukeBoom(true, at));
  clampPlay(34.42, (at) => sound.playExplosion(1.35, 0, at));

  // Beat 6: Dawn Hold & Tricolor
  clampPlay(37.2, (at) => sound.playUrbanWindBed(4.4, at));
  clampPlay(37.6, (at) => sound.playDieselConvoyRumble(3.0, at));
  clampPlay(38.8, (at) => sound.playPaperRustle(at));
}
