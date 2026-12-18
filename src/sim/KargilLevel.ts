import type { SoundEngine } from '../audio/SoundEngine';
import type {
  BattleCamera,
  Crater,
  DecoyFlare,
  DestructibleBuilding,
  DynamicLight,
  Faction,
  Particle,
  Projectile,
  ScenarioPalette,
  Shockwave,
  TerrainProp,
  Unit,
  UnitKind,
} from './types';

export const KARGIL_DURATION_SEC = 45.5;
export const KARGIL_WORLD_W = 9200;
export const KARGIL_GROUND_BASE_Y = 980;
export const KARGIL_DT = 1 / 60;
export const KARGIL_LGB_RELEASE_T = 34.45;
export const KARGIL_LGB_IMPACT_T = 37.3;
export const KARGIL_SLOWMO_SCALE = 0.55;
export const KARGIL_PT5060_X = 7180;

export interface KargilBeatMeta {
  index: number;
  id: string;
  label: string;
  shortLabel: string;
  startSec: number;
  endSec: number;
  caption: string;
}

export const KARGIL_BEATS: KargilBeatMeta[] = [
  {
    index: 1,
    id: 'NH1A_CONVOY',
    label: 'NH-1A Highway Convoy',
    shortLabel: 'NH-1A',
    startSec: 0.0,
    endSec: 7.5,
    caption: 'MAY 1999 // NH-1A DRAS CORRIDOR UNDER FIRE',
  },
  {
    index: 2,
    id: 'VALLEY_AMBUSH',
    label: 'Valley Air Ambush',
    shortLabel: 'Ambush',
    startSec: 7.5,
    endSec: 15.5,
    caption: 'STINGER RIDGE LOCK // FLARES OUT OVER THE GORGE',
  },
  {
    index: 3,
    id: 'GWALIOR_SCRAMBLE',
    label: 'Gwalior Forward Base',
    shortLabel: 'Gwalior',
    startSec: 15.5,
    endSec: 24.5,
    caption: '04:15 HRS GWALIOR // MIRAGE 2000 SCRAMBLE',
  },
  {
    index: 4,
    id: 'HIGH_CLIMB',
    label: 'High-Altitude Climb',
    shortLabel: 'Climb',
    startSec: 24.5,
    endSec: 34.0,
    caption: '30,000 FT CLIMB // LASER LOCK ON PT 5060',
  },
  {
    index: 5,
    id: 'LGB_STRIKE',
    label: 'Laser-Guided Strike',
    shortLabel: 'Strike',
    startSec: 34.0,
    endSec: 39.5,
    caption: 'PAVEWAY II AWAY // DIRECT HIT AT PT 5060',
  },
  {
    index: 6,
    id: 'DAWN_VICTORY',
    label: 'Dawn Victory',
    shortLabel: 'Dawn',
    startSec: 39.5,
    endSec: 45.5,
    caption: 'OPERATION VIJAY // TRICOLOR ON THE RIDGE',
  },
];

export interface KargilCamKeyframe {
  t: number;
  x: number;
  y: number;
  zoom: number;
}

/**
 * Strictly monotonic time keyframes across 0.0 -> 45.5s.
 * Every segment has continuous non-zero velocity through the Catmull-Rom spline.
 */
export const KARGIL_CAM_KEYFRAMES: KargilCamKeyframe[] = [
  { t: 0.0, x: 640, y: 675, zoom: 1.02 },
  { t: 4.0, x: 1240, y: 658, zoom: 1.08 },
  { t: 7.5, x: 2050, y: 625, zoom: 0.96 },
  { t: 11.4, x: 2680, y: 552, zoom: 0.92 },
  { t: 15.5, x: 4180, y: 668, zoom: 1.04 },
  { t: 20.2, x: 4680, y: 676, zoom: 1.12 },
  { t: 24.5, x: 5320, y: 560, zoom: 1.0 },
  { t: 29.5, x: 5760, y: 265, zoom: 0.94 },
  { t: 34.0, x: 6480, y: 318, zoom: 0.96 },
  { t: 35.8, x: 6860, y: 478, zoom: 0.92 },
  { t: 37.3, x: 7140, y: 522, zoom: 1.05 },
  { t: 39.5, x: 7210, y: 505, zoom: 0.96 },
  { t: 42.6, x: 7280, y: 492, zoom: 1.06 },
  { t: 45.5, x: 7390, y: 472, zoom: 0.92 },
];

export interface KargilLaserDesignator {
  active: boolean;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  pulse: number;
}

export type ContinuousCampaignId = 'SIM_KARGIL_1999' | 'SIM_LONGEWALA_1971';

export interface ContinuousLevelController {
  step(host: KargilEngineHost, wallDt: number): void;
}

export interface KargilEngineHost {
  worldWidth: number;
  weaponsHold: boolean;
  kargilMode: boolean;
  continuousCampaignId: ContinuousCampaignId | null;
  kargilTime: number;
  kargilCaption: string;
  kargilEndTitleLine1: string;
  kargilEndTitleLine2: string;
  kargilLaser: KargilLaserDesignator;
  kargilSkyNightAlpha: number;
  kargilDawnAlpha: number;
  kargilEndCardAlpha: number;
  camera: BattleCamera;
  units: Unit[];
  projectiles: Projectile[];
  particles: Particle[];
  shockwaves: Shockwave[];
  decoyFlares: DecoyFlare[];
  craters: Crater[];
  props: TerrainProp[];
  buildings: DestructibleBuilding[];
  dynamicLights: DynamicLight[];
  getGroundY(x: number): number;
  spawnUnit(faction: Faction, kind: UnitKind, x: number, customY?: number): Unit;
  allocateId(): number;
  triggerExternalExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    attackerFaction: Faction,
    traumaBoost: number,
    heavy: boolean,
  ): void;
  spawnExternalMuzzleFlash(x: number, y: number, angle: number, size: number, color: string): void;
  spawnExternalSmoke(x: number, y: number, size: number, color: string): void;
  spawnExternalDust(x: number, y: number, count: number): void;
  triggerExternalHitStop(stopFrames: number, splitFrames: number, splitPx: number): void;
}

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
 * Computes unbroken terrain heightfield across the entire 9200px Kargil theater:
 * NH-1A highway -> Valley Gorge & Stinger Ridge -> Flat Gwalior Airbase -> Pt 5060 Massif -> Dawn Ridge.
 */
export function getKargilTerrainY(wx: number, base = KARGIL_GROUND_BASE_Y): number {
  // Zone 1: NH-1A mountain highway climb (0..1850)
  const nhEnd = 1850;
  // Zone 2: Valley Gorge + Stinger Ridge peak around 3080 (1850..3850)
  const valleyBase =
    26 * Math.sin(clamp((wx - 1850) / 1100, 0, 1) * Math.PI) -
    172 * Math.exp(-Math.pow((wx - 3080) / 390, 2));
  // Zone 3: Dead-flat Gwalior Forward Airbase apron (3920..5360)
  const gwaliorFlatWeight =
    smoothstep(3740, 4000, wx) * (1 - smoothstep(5300, 5620, wx));
  // Zone 4: Approach slope + lower infantry terrace (6560) + Pt 5060 summit massif (7180)
  const lowerClimb = 72 * smoothstep(5550, 6500, wx);
  const terraceShelf = 18 * Math.exp(-Math.pow((wx - 6580) / 190, 2));
  const pt5060Peak = 148 * Math.exp(-Math.pow((wx - KARGIL_PT5060_X) / 480, 2));
  const summitTail = 135 * smoothstep(6900, 7450, wx) * (1 - 0.12 * smoothstep(7800, 9200, wx));

  let offset = 12 - 44 * smoothstep(0, nhEnd, wx);

  if (wx > 1850) {
    offset = -32 + valleyBase;
  }
  if (wx > 3740 && wx <= 5620) {
    const preFlat = offset;
    const gwaliorY = 8;
    offset = lerp(preFlat, gwaliorY, gwaliorFlatWeight);
  }
  if (wx > 5300) {
    const climbOffset =
      8 -
      lowerClimb -
      terraceShelf -
      Math.max(pt5060Peak, summitTail) +
      Math.sin(wx * 0.015) * 6 * smoothstep(5550, 6100, wx) * (1 - smoothstep(7080, 7320, wx));
    offset = lerp(offset, climbOffset, smoothstep(5300, 5620, wx));
  }

  return base + offset;
}

/** Smooth continuous Catmull-Rom evaluation across KARGIL_CAM_KEYFRAMES (never brakes to 0). */
export function evaluateKargilCamera(tSec: number): {
  x: number;
  y: number;
  zoom: number;
  vx: number;
  vy: number;
} {
  const keys = KARGIL_CAM_KEYFRAMES;
  const t = clamp(tSec, 0, KARGIL_DURATION_SEC);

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

/**
 * Computes exact world-space coordinate of a fighter jet's belly centerline pylon,
 * matching drawUnit (scale 1.25) + drawFighterJet (rotate(tilt), scale(facing, 1)).
 */
export function getJetBellyPylonWorldPos(u: Unit): { x: number; y: number } {
  const tilt =
    u.customTilt !== undefined
      ? u.customTilt
      : Math.max(-0.28, Math.min(0.28, u.vy * 0.0022));
  const fx = u.facing * 2;
  const fy = 17.5;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  return {
    x: u.x + 1.25 * (fx * cos - fy * sin),
    y: u.y + 1.25 * (fx * sin + fy * cos),
  };
}

/** Smooth continuous atmospheric sky palette across alpine twilight -> Gwalior night -> starry climb -> dawn. */
export function getKargilDynamicPalette(tSec: number, basePalette: ScenarioPalette): ScenarioPalette {
  const nightW =
    smoothstep(13.8, 17.2, tSec) * (1 - smoothstep(38.8, 42.5, tSec));
  const starW = smoothstep(23.5, 28.0, tSec) * (1 - smoothstep(36.0, 39.5, tSec));
  const dawnW = smoothstep(38.8, 43.2, tSec);

  let skyTop = lerpHexColor('#0d1c33', '#040914', nightW);
  let skyMid = lerpHexColor('#1c3354', '#0b1426', nightW);
  let skyBottom = lerpHexColor('#324d73', '#15233b', nightW);
  let horizonGlow = lerpHexColor('#64748b', '#1e293b', nightW);

  if (starW > 0.01) {
    skyTop = lerpHexColor(skyTop, '#02050d', starW * 0.85);
    skyMid = lerpHexColor(skyMid, '#070f21', starW * 0.65);
  }
  if (dawnW > 0.01) {
    skyTop = lerpHexColor(skyTop, '#172542', dawnW);
    skyMid = lerpHexColor(skyMid, '#58394e', dawnW * 0.82);
    skyBottom = lerpHexColor(skyBottom, '#d97706', dawnW * 0.78);
    horizonGlow = lerpHexColor(horizonGlow, '#fbbf24', dawnW);
  }

  let farRidge = lerpHexColor('#2a374b', '#0c1524', nightW * 0.72);
  let midRidge = lerpHexColor('#1c2738', '#0f1827', nightW * 0.65);
  if (dawnW > 0.01) {
    farRidge = lerpHexColor(farRidge, '#3b2d42', dawnW * 0.62);
    midRidge = lerpHexColor(midRidge, '#261e30', dawnW * 0.55);
  }

  return {
    ...basePalette,
    skyTop,
    skyMid,
    skyBottom,
    horizonGlow,
    farRidge,
    midRidge,
    fogColor: 'rgba(0, 0, 0, 0)',
  };
}

export function getKargilBeatAt(tSec: number): KargilBeatMeta {
  const t = clamp(tSec, 0, KARGIL_DURATION_SEC);
  for (const beat of KARGIL_BEATS) {
    if (t < beat.endSec) return beat;
  }
  return KARGIL_BEATS[KARGIL_BEATS.length - 1];
}

/**
 * Choreographs the unbroken 45.5s Kargil 1999 continuous level directly inside BattleEngine.
 * Uses deterministic wall-time + frame step counters (zero pop-in/out, exact weapon parentage).
 */
export class KargilLevelController {
  private firedNH1ABunker = false;
  private firedNH1ATank1 = false;
  private firedNH1ATank2 = false;
  private firedStingerSam = false;
  private launchedFlares = false;
  private stingerIntercepted = false;
  private firedTankRetaliation = false;
  private detonatedRidgeBlast = false;
  private flakWaveFlags = [false, false, false, false];
  private releasedLgb = false;
  private impactedPt5060 = false;
  private victorySmokeCooldown = 0;

  private convoyTanks: Unit[] = [];
  private convoyTroops: Unit[] = [];
  private forwardRedBunker: Unit | null = null;
  private ridgeTrooper: Unit | null = null;
  private ridgeBunker: Unit | null = null;
  private patrolJets: Unit[] = [];
  private gwaliorCrew: Unit[] = [];
  private mirageLead: Unit | null = null;
  private mirageWing: Unit | null = null;
  private aaBattery: Unit | null = null;
  private climbingInfantry: Unit[] = [];
  private pt5060BunkerUnit: Unit | null = null;
  private pt5060Building: DestructibleBuilding | null = null;
  private victoryTank: Unit | null = null;
  private victorySoldiers: Unit[] = [];

  private hangarProp: TerrainProp | null = null;
  private radarProp: TerrainProp | null = null;
  private flagProp: TerrainProp | null = null;
  private activeLgbId: number | null = null;
  private activeSamId: number | null = null;

  public resetAndPopulate(host: KargilEngineHost): void {
    this.firedNH1ABunker = false;
    this.firedNH1ATank1 = false;
    this.firedNH1ATank2 = false;
    this.firedStingerSam = false;
    this.launchedFlares = false;
    this.stingerIntercepted = false;
    this.firedTankRetaliation = false;
    this.detonatedRidgeBlast = false;
    this.flakWaveFlags = [false, false, false, false];
    this.releasedLgb = false;
    this.impactedPt5060 = false;
    this.victorySmokeCooldown = 0;
    this.activeLgbId = null;
    this.activeSamId = null;

    host.worldWidth = KARGIL_WORLD_W;
    host.kargilMode = true;
    host.continuousCampaignId = 'SIM_KARGIL_1999';
    host.kargilTime = 0;
    host.weaponsHold = true;
    host.kargilCaption = KARGIL_BEATS[0].caption;
    host.kargilEndTitleLine1 = '26 JUL 1999';
    host.kargilEndTitleLine2 = 'PEAKS RECLAIMED';
    host.kargilLaser = { active: false, fromX: 0, fromY: 0, toX: KARGIL_PT5060_X, toY: 750, pulse: 0 };
    host.kargilSkyNightAlpha = 0;
    host.kargilDawnAlpha = 0;
    host.kargilEndCardAlpha = 0;

    // Terrain structures & static tactical landmarks anchored across 0..9200
    this.hangarProp = {
      id: host.allocateId(),
      x: 4180,
      y: host.getGroundY(4180),
      kind: 'hangar',
      scale: 1.0,
      flip: false,
      hp: 9999,
      stateValue: 0.08, // blast doors begin cracked open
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
      x: KARGIL_PT5060_X + 68,
      y: host.getGroundY(KARGIL_PT5060_X + 68),
      kind: 'flag_pole',
      scale: 1.05,
      flip: false,
      hp: 9999,
      stateValue: 0, // Inserted & hoisted only after 40.0s in Beat 6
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
    addDecorProp(2180, 'sandbag', 1.1, true);
    addDecorProp(2960, 'rock', 1.25, false);
    addDecorProp(3140, 'sandbag', 1.15, true);
    addDecorProp(4620, 'blast_wall', 1.1, false);
    addDecorProp(5850, 'rock', 1.3, false);
    addDecorProp(6540, 'rock', 1.2, true);
    addDecorProp(7050, 'dragons_teeth', 1.0, false);

    // Pt 5060 Enemy Reinforced Concrete Bunker (target of Beat 5 Paveway II strike)
    this.pt5060Building = {
      id: host.allocateId(),
      x: KARGIL_PT5060_X,
      y: host.getGroundY(KARGIL_PT5060_X),
      width: 146,
      height: 82,
      floors: 2,
      style: 'coastal_bunker',
      hp: 1000,
      maxHp: 1000,
      collapsing: false,
      collapseProgress: 0,
      tilt: 0.04,
      windowSeed: 1999,
    };
    host.buildings.push(this.pt5060Building);

    // 1. NH-1A Convoy (2 Hero MBTs + 4 Infantry)
    const t1 = host.spawnUnit('blue', 'tank_heavy', 540);
    t1.kargilRole = 'nh1a_tank_1';
    t1.moveSpeed = 0;
    const t2 = host.spawnUnit('blue', 'tank_light', 340);
    t2.kargilRole = 'nh1a_tank_2';
    t2.moveSpeed = 0;
    this.convoyTanks = [t1, t2];

    this.convoyTroops = [];
    for (let i = 0; i < 4; i++) {
      const s = host.spawnUnit('blue', 'rifleman', 710 + i * 56);
      s.kargilRole = 'nh1a_troop';
      s.moveSpeed = 0;
      this.convoyTroops.push(s);
    }

    // Forward enemy bunker & ridge Stinger MANPADS post
    this.forwardRedBunker = host.spawnUnit('red', 'bunker', 2220);
    this.forwardRedBunker.kargilRole = 'nh1a_bunker';
    this.forwardRedBunker.hp = 600;
    this.forwardRedBunker.maxHp = 600;

    this.ridgeBunker = host.spawnUnit('red', 'bunker', 3095);
    this.ridgeBunker.kargilRole = 'ridge_bunker';
    this.ridgeBunker.hp = 600;

    this.ridgeTrooper = host.spawnUnit('red', 'rocket', 3025);
    this.ridgeTrooper.kargilRole = 'stinger_manpads';
    this.ridgeTrooper.facing = -1;
    this.ridgeTrooper.moveSpeed = 0;

    // 2. Beat 2 Valley Ambush Patrol Jets (wait safely far off-screen left, wide echelon spacing)
    const pj1 = host.spawnUnit('blue', 'fighter_jet', -260, 245);
    pj1.kargilRole = 'patrol_jet_1';
    pj1.facing = 1;
    pj1.vx = 0;
    const pj2 = host.spawnUnit('blue', 'fighter_jet', -760, 405);
    pj2.kargilRole = 'patrol_jet_2';
    pj2.facing = 1;
    pj2.vx = 0;
    this.patrolJets = [pj1, pj2];

    // 3. Gwalior Ground Crew (positioned behind apron behind Mirage roll path) & Mirage 2000 Strike Flight
    this.gwaliorCrew = [];
    for (const gx of [4265, 4590]) {
      const crew = host.spawnUnit('blue', 'rifleman', gx, host.getGroundY(gx) - 15);
      crew.kargilRole = 'gwalior_crew';
      crew.facing = -1;
      crew.moveSpeed = 0;
      crew.scale = 0.88;
      this.gwaliorCrew.push(crew);
    }

    this.mirageLead = host.spawnUnit('blue', 'fighter_jet', 4180, host.getGroundY(4180) - 18);
    this.mirageLead.kargilRole = 'mirage_lead';
    this.mirageLead.facing = 1;
    this.mirageLead.carriedOrdnance = 'lgb_paveway';
    this.mirageLead.customTilt = 0;
    this.mirageLead.vx = 0;
    this.mirageLead.vy = 0;

    // Wingman remains far off-screen left until post-Gwalior climb at t=22.8s
    this.mirageWing = host.spawnUnit('blue', 'fighter_jet', -2400, 260);
    this.mirageWing.kargilRole = 'mirage_wing';
    this.mirageWing.facing = 1;
    this.mirageWing.vx = 0;
    this.mirageWing.vy = 0;

    // 4. Valley AA Flak Battery
    this.aaBattery = host.spawnUnit('red', 'aa_turret', 5950);
    this.aaBattery.kargilRole = 'aa_flak';
    this.aaBattery.facing = -1;

    // 5. Lower slope climbing Blue infantry below Pt 5060
    this.climbingInfantry = [];
    for (let i = 0; i < 2; i++) {
      const ci = host.spawnUnit('blue', 'rifleman', 6430 + i * 74);
      ci.kargilRole = 'climb_infantry';
      ci.facing = 1;
      ci.moveSpeed = 0;
      this.climbingInfantry.push(ci);
    }

    this.pt5060BunkerUnit = host.spawnUnit('red', 'bunker', KARGIL_PT5060_X + 18);
    this.pt5060BunkerUnit.kargilRole = 'pt5060_turret';
    this.pt5060BunkerUnit.facing = -1;
    this.pt5060BunkerUnit.hp = 1200;
    this.pt5060BunkerUnit.maxHp = 1200;

    // 6. Dawn Victory Tank & Flag Squad (continuously positioned along lower ridge approach, advance to crater in Beat 6)
    this.victoryTank = host.spawnUnit('blue', 'tank_heavy', 6660);
    this.victoryTank.kargilRole = 'victory_tank';
    this.victoryTank.facing = 1;
    this.victoryTank.moveSpeed = 0;

    this.victorySoldiers = [];
    for (let i = 0; i < 2; i++) {
      const vs = host.spawnUnit('blue', 'rifleman', 6860 + i * 52);
      vs.kargilRole = 'victory_soldier';
      vs.facing = 1;
      vs.moveSpeed = 0;
      this.victorySoldiers.push(vs);
    }

    this.syncAtTime(host, 0, KARGIL_DT);
  }

  public getTimeScaleAt(tSec: number): number {
    if (tSec >= 34.0 && tSec < 38.8) {
      return KARGIL_SLOWMO_SCALE;
    }
    return 1.0;
  }

  public step(host: KargilEngineHost, wallDt: number): void {
    const nextT = Math.min(KARGIL_DURATION_SEC, host.kargilTime + wallDt);
    host.kargilTime = nextT;
    const scale = this.getTimeScaleAt(nextT);
    host.camera.timeScale = scale;
    const simDt = wallDt * scale;
    this.syncAtTime(host, nextT, simDt);
  }

  private syncAtTime(host: KargilEngineHost, t: number, simDt: number): void {
    const beat = getKargilBeatAt(t);
    host.kargilCaption = beat.caption;
    host.kargilSkyNightAlpha =
      smoothstep(13.8, 17.2, t) * (1 - smoothstep(38.8, 42.5, t));
    host.kargilDawnAlpha = smoothstep(38.8, 43.2, t);
    host.kargilEndCardAlpha = smoothstep(41.4, 43.2, t);

    // Director-mode weaponsHold zones (buildup march, Gwalior scramble, Climb/Descent focus, Dawn Victory)
    host.weaponsHold =
      t < 4.2 || (t >= 15.2 && t < 25.0) || (t >= 33.4 && t < 45.6);

    // Continuous Catmull-Rom camera spline (never stops!)
    const camPose = evaluateKargilCamera(t);
    host.camera.x = camPose.x;
    host.camera.targetX = camPose.x;
    host.camera.y = camPose.y;
    host.camera.targetY = camPose.y;
    host.camera.zoom = camPose.zoom;
    host.camera.targetZoom = camPose.zoom;

    // ------------------------------------------------------------------------
    // BEAT 1 (0.0 -> 7.5s): NH-1A Convoy
    // ------------------------------------------------------------------------
    const tankProgress = smoothstep(0.0, 9.2, t);
    const tankVelRate = smoothstepDeriv(0.0, 9.2, t);
    const t1X = lerp(520, 1520, tankProgress);
    const t2X = lerp(330, 1310, tankProgress);
    if (this.convoyTanks[0]?.alive) {
      const t1 = this.convoyTanks[0];
      t1.x = t1X;
      t1.y = host.getGroundY(t1X);
      t1.vx = (1520 - 520) * tankVelRate;
      t1.moveSpeed = t < 9.1 ? Math.max(12, Math.abs(t1.vx)) : 0;
      t1.walkPhase = (t1X - 520) * 0.16;
      const aimElev1 = lerp(-0.19, -0.32, smoothstep(2.0, 11.1, t));
      this.applyTankShotDynamics(t1, t, [4.65, 11.35], aimElev1);
    }
    if (this.convoyTanks[1]?.alive) {
      const t2 = this.convoyTanks[1];
      t2.x = t2X;
      t2.y = host.getGroundY(t2X);
      t2.vx = (1310 - 330) * tankVelRate;
      t2.moveSpeed = t < 9.1 ? Math.max(12, Math.abs(t2.vx)) : 0;
      t2.walkPhase = (t2X - 330) * 0.16;
      const aimElev2 = lerp(-0.17, -0.26, smoothstep(1.8, 6.4, t));
      this.applyTankShotDynamics(t2, t, [6.45], aimElev2);
    }

    const marchLin = clamp(t / 7.5, 0, 1);
    const troopMarch = lerp(marchLin, smoothstep(0.0, 7.5, t), 0.55);
    const troopLinRate = t < 7.5 ? 1 / 7.5 : 0;
    const troopRate = 0.45 * troopLinRate + 0.55 * smoothstepDeriv(0.0, 7.5, t);
    this.convoyTroops.forEach((s, idx) => {
      if (!s.alive) return;
      const x0 = 690 + idx * 54;
      const x1 = 1620 + idx * 48;
      const sx = lerp(x0, x1, troopMarch);
      const speedPx = (x1 - x0) * troopRate;
      s.x = sx;
      s.y = host.getGroundY(sx);
      s.vx = speedPx;
      s.moveSpeed = t < 7.45 ? Math.max(45, Math.abs(speedPx)) : 0;
      s.walkPhase = idx * 1.45 + (sx - x0) * 0.145;
      s.crouching = t >= 4.2 && t <= 7.8 && idx % 2 === 1;
      s.aimAngle = -0.04 + (t < 7.45 ? Math.sin(s.walkPhase) * 0.055 : 0);
    });

    // Scripted Beat 1 muzzle-origin gunfire (precise & readable, zero spam)
    if (t >= 4.2 && !this.firedNH1ABunker && this.forwardRedBunker?.alive) {
      this.firedNH1ABunker = true;
      const bx = this.forwardRedBunker.x - 36;
      const by = this.forwardRedBunker.y - 22;
      host.spawnExternalMuzzleFlash(bx, by, Math.PI, 16, '#fb7185');
      for (let k = 0; k < 3; k++) {
        host.projectiles.push({
          id: host.allocateId(),
          faction: 'red',
          kind: 'tracer_red',
          x: bx - k * 28,
          y: by,
          prevX: bx - k * 28,
          prevY: by,
          vx: -960,
          vy: 12 + k * 8,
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

    if (t >= 4.65 && !this.firedNH1ATank1 && this.convoyTanks[0]?.alive) {
      this.firedNH1ATank1 = true;
      this.fireExactTankShell(host, this.convoyTanks[0], 2220, host.getGroundY(2220) - 24, 0.85);
    }
    if (t >= 6.45 && !this.firedNH1ATank2 && this.convoyTanks[1]?.alive) {
      this.firedNH1ATank2 = true;
      this.fireExactTankShell(host, this.convoyTanks[1], 2220, host.getGroundY(2220) - 24, 0.82);
    }

    // ------------------------------------------------------------------------
    // BEAT 2 (7.5 -> 15.5s): Valley Air Ambush (Zero Pop-In / Pop-Out!)
    // Patrol jets enter strictly from off-screen left around t=5.2s, fly across valley with wide echelon gap, and exit completely off-screen right before t=22s.
    // ------------------------------------------------------------------------
    if (t >= 5.2 && t <= 21.5) {
      const pT = t - 5.2; // 0..16.3s -> reaches x > 9590 cleanly off-screen right
      const speed = 635;
      const baseSwoop = Math.sin(pT * 1.05) * 44 - smoothstep(6.2, 8.8, pT) * 125;
      this.patrolJets.forEach((jet, idx) => {
        if (!jet.alive) return;
        const prevX = jet.x;
        const prevY = jet.y;
        const worldX = -260 - idx * 500 + pT * speed;
        const swoopY = (idx === 0 ? 245 : 405) + baseSwoop + idx * Math.sin(pT * 0.7) * 16;
        jet.x = worldX;
        jet.y = swoopY;
        jet.vx = speed;
        jet.vy = (swoopY - prevY) / Math.max(1e-4, simDt);
        jet.customTilt = clamp(jet.vy * 0.0014, -0.25, 0.25);
        jet.bankAngle = Math.sin(pT * 1.65 + idx * 0.4) * 0.3;
        jet.afterburnerPulse = (jet.afterburnerPulse ?? 0) + simDt * 30;
        if (Math.abs(worldX - prevX) < 300 && worldX < 9400) {
          this.emitJetExhaust(host, jet);
        }
      });
    } else if (t < 5.2) {
      // Parked off-stage left well outside 9:16 & 16:9 viewport
      this.patrolJets.forEach((jet, idx) => {
        jet.x = -260 - idx * 500;
        jet.y = idx === 0 ? 245 : 405;
        jet.vx = 0;
        jet.vy = 0;
      });
    } else {
      // Exited completely beyond world right boundary (never linger stationary in Climb/Strike beats)
      this.patrolJets.forEach((jet, idx) => {
        jet.x = 11600 + idx * 500;
        jet.y = 140 + idx * 140;
        jet.vx = 0;
        jet.vy = 0;
      });
    }

    // Stinger SAM fires directly from Stinger Ridge launcher nozzle at t=8.95s toward trailing patrol jet
    if (t >= 8.95 && !this.firedStingerSam && this.ridgeTrooper?.alive && this.patrolJets[1]?.alive) {
      this.firedStingerSam = true;
      const sx = this.ridgeTrooper.x - 16;
      const sy = this.ridgeTrooper.y - 36;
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
      this.ridgeTrooper.recoil = 8;
    }

    // Countermeasure flares released from patrol jets at t=9.25s to spoof incoming Stinger
    if (t >= 9.25 && !this.launchedFlares) {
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

    // Redirect/detonate Stinger cleanly onto flare cloud around t=10.15s so patrol jet survives cleanly!
    if (t >= 10.15 && !this.stingerIntercepted && this.activeSamId !== null) {
      this.stingerIntercepted = true;
      const sam = host.projectiles.find((p) => p.id === this.activeSamId && p.alive);
      if (sam) {
        host.triggerExternalExplosion(sam.x, sam.y, 76, 0, 'red', 0.42, false);
        sam.alive = false;
      }
    }

    // Lead Tank retaliates against Stinger Ridge outpost at t=11.35s -> ridge blast at 12.6s!
    if (t >= 11.35 && !this.firedTankRetaliation && this.convoyTanks[0]?.alive) {
      this.firedTankRetaliation = true;
      this.fireExactTankShell(host, this.convoyTanks[0], 3085, host.getGroundY(3085) - 22, 1.25);
    }
    if (t >= 12.62 && !this.detonatedRidgeBlast) {
      this.detonatedRidgeBlast = true;
      const gy = host.getGroundY(3085);
      if (this.ridgeBunker) {
        this.ridgeBunker.hp = 0;
        this.ridgeBunker.alive = false;
        this.ridgeBunker.deathTimer = 0.2;
      }
      if (this.ridgeTrooper) {
        this.ridgeTrooper.hp = 0;
        this.ridgeTrooper.alive = false;
        this.ridgeTrooper.deathTimer = 0;
      }
      host.triggerExternalExplosion(3085, gy - 16, 105, 0, 'blue', 0.65, false);
      host.craters.push({ x: 3085, y: gy, radius: 56, alpha: 0.9 });
    }

    // ------------------------------------------------------------------------
    // BEAT 3 (15.5 -> 24.5s): Gwalior Forward Base & Mirage Takeoff
    // ------------------------------------------------------------------------
    if (this.hangarProp) {
      this.hangarProp.stateValue = smoothstep(15.2, 17.6, t);
    }
    if (this.radarProp) {
      this.radarProp.stateValue = t * 1.65;
    }

    this.gwaliorCrew.forEach((crew, idx) => {
      const gx = idx === 0 ? 4265 : 4590;
      crew.x = gx;
      crew.y = host.getGroundY(gx) - 15;
      crew.vx = 0;
      crew.moveSpeed = 0;
      crew.walkPhase = Math.sin(t * 5 + idx * 1.2) * 0.25;
      crew.aimAngle = -Math.PI * (0.65 + Math.sin(t * 5.2 + idx) * 0.12);
    });

    // Lead Mirage 2000 continuous motion from inside Hangar (t=15.5..42s -> exits off-screen right)
    if (this.mirageLead) {
      const m = this.mirageLead;
      if (t < 16.0) {
        m.x = 4180;
        m.y = host.getGroundY(4180) - 18;
        m.vx = 0;
        m.vy = 0;
        m.customTilt = 0;
      } else if (t < 18.8) {
        // Taxi smoothly forward along tarmac apron in front of radar dish & crew
        const u = smoothstep(16.0, 18.8, t);
        const mx = lerp(4180, 4430, u);
        m.vx = (mx - m.x) / Math.max(1e-4, simDt);
        m.vy = 0;
        m.x = mx;
        m.y = host.getGroundY(mx) - 18;
        m.customTilt = 0;
        m.afterburnerPulse = (m.afterburnerPulse ?? 0) + simDt * 18;
      } else if (t < 21.8) {
        // Runway takeoff roll acceleration + nose rotation at 21.0s
        const u = (t - 18.8) / 3.0;
        const ease = u * u * (1.5 - 0.5 * u);
        const mx = lerp(4430, 5140, ease);
        m.vx = (mx - m.x) / Math.max(1e-4, simDt);
        const liftOffLift = smoothstep(21.1, 21.8, t) * 34;
        m.y = host.getGroundY(mx) - 18 - liftOffLift;
        m.vy = -liftOffLift * 2.5;
        m.x = mx;
        m.customTilt = -smoothstep(20.9, 21.8, t) * 0.24;
        m.afterburnerPulse = (m.afterburnerPulse ?? 0) + simDt * 34;
        this.emitJetExhaust(host, m);
      } else if (t < 29.5) {
        // Continuous steep zoom-climb into stratosphere across Beats 3 -> 4 (21.8..29.5s)
        const u = (t - 21.8) / 7.7;
        const startY = host.getGroundY(5140) - 52;
        const mx = lerp(5140, 5760, smoothstep(0, 1, u));
        const my = lerp(startY, 155, smoothstep(0, 0.94, u));
        m.vx = (mx - m.x) / Math.max(1e-4, simDt);
        m.vy = (my - m.y) / Math.max(1e-4, simDt);
        m.x = mx;
        m.y = my;
        m.customTilt = clamp(-0.28 + smoothstep(0.6, 1.0, u) * 0.22, -0.32, 0.12);
        m.afterburnerPulse = (m.afterburnerPulse ?? 0) + simDt * 34;
        this.emitJetExhaust(host, m);
      } else if (t < KARGIL_LGB_RELEASE_T) {
        // Smooth C1-continuous cubic Hermite crest -> terminal dive reaching (6560, 228) with exact vx=395, vy=68 at t=34.45s
        const dur = KARGIL_LGB_RELEASE_T - 29.5;
        const u = clamp((t - 29.5) / dur, 0, 1);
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

        const x0 = 5760;
        const x1 = 6560;
        const y0 = 155;
        const y1 = 228;
        const vx0 = 105;
        const vx1 = 395;
        const vy0 = -16;
        const vy1 = 68;

        m.x = h00 * x0 + h10 * vx0 * dur + h01 * x1 + h11 * vx1 * dur;
        m.y = h00 * y0 + h10 * vy0 * dur + h01 * y1 + h11 * vy1 * dur;
        m.vx = dh00 * x0 + dh10 * vx0 * dur + dh01 * x1 + dh11 * vx1 * dur;
        m.vy = dh00 * y0 + dh10 * vy0 * dur + dh01 * y1 + dh11 * vy1 * dur;
        m.customTilt = clamp(Math.atan2(m.vy, m.vx) * 0.92, -0.22, 0.22);
        m.afterburnerPulse = (m.afterburnerPulse ?? 0) + simDt * 34;
        this.emitJetExhaust(host, m);
      } else {
        // Post-release pull-up & exit continuously off-screen right!
        const dtPost = t - KARGIL_LGB_RELEASE_T;
        const pullUp = smoothstep(0.18, 2.2, dtPost);
        const mx = 6560 + 395 * dtPost + 130 * dtPost * dtPost;
        const my = 228 + 68 * Math.min(dtPost, 0.35) - 185 * pullUp * dtPost * 0.55;
        m.vx = 395 + 260 * dtPost;
        m.vy = lerp(68, -165, pullUp);
        m.x = mx;
        m.y = my;
        m.customTilt = clamp(lerp(0.15, -0.26, pullUp), -0.32, 0.2);
        m.afterburnerPulse = (m.afterburnerPulse ?? 0) + simDt * 36;
        if (mx < 9400) this.emitJetExhaust(host, m);
      }
    }

    // Wingman Mirage 2000 remains off-stage far left until 22.8s, enters cleanly from off-screen left, escorts wide high-cover trail (>=400px behind lead) through climb, exits off-screen right
    if (this.mirageWing) {
      const w = this.mirageWing;
      if (t < 22.8) {
        w.x = -2400;
        w.y = 260;
        w.vx = 0;
        w.vy = 0;
        w.customTilt = 0;
      } else if (t < 29.5) {
        const dtW = t - 22.8;
        const u = clamp(dtW / 6.7, 0, 1);
        const wx = lerp(3400, 5310, u);
        const wy = lerp(520, 290, smoothstep(0, 1, u));
        w.vx = (5310 - 3400) / 6.7;
        w.vy = (wy - w.y) / Math.max(1e-4, simDt);
        w.x = wx;
        w.y = wy;
        w.customTilt = clamp(Math.atan2(w.vy, w.vx) * 0.65, -0.26, 0.14);
        w.afterburnerPulse = (w.afterburnerPulse ?? 0) + simDt * 32;
        if (wx > 3500) this.emitJetExhaust(host, w);
      } else if (t < 34.45) {
        // Continues cleanly 420px behind Mirage Lead while ascending over Pt 5060 approach
        const leadX = this.mirageLead?.x ?? 5760;
        const wx = leadX - 420;
        const u = clamp((t - 29.5) / (34.45 - 29.5), 0, 1);
        const wy = lerp(290, 118, smoothstep(0, 1, u));
        w.vx = (this.mirageLead?.vx ?? 280);
        w.vy = (wy - w.y) / Math.max(1e-4, simDt);
        w.x = wx;
        w.y = wy;
        w.customTilt = clamp(Math.atan2(w.vy, Math.max(60, w.vx)) * 0.55, -0.24, 0.12);
        w.afterburnerPulse = (w.afterburnerPulse ?? 0) + simDt * 32;
        this.emitJetExhaust(host, w);
      } else {
        // Exits cleanly above & off-screen right
        const dtPost = t - 34.45;
        const wx = (6560 - 420) + 560 * dtPost + 120 * dtPost * dtPost;
        const wy = 118 - 145 * dtPost;
        w.vx = 560 + 240 * dtPost;
        w.vy = -145;
        w.x = wx;
        w.y = wy;
        w.customTilt = -0.24;
        w.afterburnerPulse = (w.afterburnerPulse ?? 0) + simDt * 34;
        if (wx < 9400) this.emitJetExhaust(host, w);
      }
    }

    // ------------------------------------------------------------------------
    // BEAT 4 (24.5 -> 34.0s): High-Altitude Climb, Flak & Laser Lock onto Pt 5060
    // ------------------------------------------------------------------------
    const flakTimes = [26.2, 27.9, 29.6, 31.3];
    flakTimes.forEach((ft, idx) => {
      if (t >= ft && !this.flakWaveFlags[idx] && this.aaBattery?.alive) {
        this.flakWaveFlags[idx] = true;
        const bx = this.aaBattery.x - 14;
        const by = this.aaBattery.y - 36;
        const targetAirX = (this.mirageLead?.x ?? 5600) + 180 + (idx % 2 === 0 ? -90 : 110);
        const targetAirY = (this.mirageLead?.y ?? 260) + (idx % 2 === 0 ? 95 : -45);
        const flyTime = 0.55;
        const vx = (targetAirX - bx) / flyTime;
        const vy = (targetAirY - by) / flyTime;
        host.spawnExternalMuzzleFlash(bx, by, Math.atan2(vy, vx), 24, '#38bdf8');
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

    // Laser designator beam locks from Mirage chin pod onto Pt 5060 Bunker across 29.8..37.3s
    const bunkerLockY = host.getGroundY(KARGIL_PT5060_X) - 26;
    if (t >= 29.8 && t < KARGIL_LGB_IMPACT_T - 1e-4 && this.mirageLead) {
      const tilt = this.mirageLead.customTilt ?? 0;
      const chinX = this.mirageLead.x + 1.25 * (24 * Math.cos(tilt) - 10 * Math.sin(tilt));
      const chinY = this.mirageLead.y + 1.25 * (24 * Math.sin(tilt) + 10 * Math.cos(tilt));
      host.kargilLaser = {
        active: true,
        fromX: chinX,
        fromY: chinY,
        toX: KARGIL_PT5060_X,
        toY: bunkerLockY,
        pulse: t * 14,
      };
    } else {
      host.kargilLaser.active = false;
    }

    // ------------------------------------------------------------------------
    // BEAT 5 (34.0 -> 39.5s): Parented LGB Drop & Mega Bunker Impact at 37.30s
    // ------------------------------------------------------------------------
    const climbLin = clamp((t - 32.5) / 6.3, 0, 1);
    const climbP = lerp(climbLin, smoothstep(32.5, 38.8, t), 0.55);
    const climbLinRate = t >= 32.5 && t < 38.8 ? 1 / 6.3 : 0;
    const climbRate = 0.45 * climbLinRate + 0.55 * smoothstepDeriv(32.5, 38.8, t);
    this.climbingInfantry.forEach((ci, idx) => {
      if (!ci.alive) return;
      const x0 = 6420 + idx * 72;
      const x1 = 6720 + idx * 72;
      const cx = lerp(x0, x1, climbP);
      const speedPx = (x1 - x0) * climbRate;
      ci.x = cx;
      ci.y = host.getGroundY(cx);
      ci.vx = speedPx;
      ci.moveSpeed = t >= 32.5 && t < 38.75 ? Math.max(30, Math.abs(speedPx)) : 0;
      ci.walkPhase = idx * 1.3 + (cx - x0) * 0.145;
      ci.aimAngle = -0.22 + (t >= 32.5 && t < 38.75 ? Math.sin(ci.walkPhase) * 0.045 : 0);
    });

    // Parented LGB detachment at t = 34.45s
    if (t >= KARGIL_LGB_RELEASE_T - 1e-4 && !this.releasedLgb && this.mirageLead) {
      this.releasedLgb = true;
      this.mirageLead.carriedOrdnance = null;
      const pylon = getJetBellyPylonWorldPos(this.mirageLead);
      const tx = KARGIL_PT5060_X;
      const ty = host.getGroundY(tx) - 22;

      // Exact discrete semi-implicit Euler solution over slow-mo frames from release -> impact
      const releaseFrame = Math.round(KARGIL_LGB_RELEASE_T / KARGIL_DT);
      const impactFrame = Math.round(KARGIL_LGB_IMPACT_T / KARGIL_DT);
      const numSteps = Math.max(1, impactFrame - releaseFrame);
      const h = KARGIL_DT * KARGIL_SLOWMO_SCALE;
      const totalSimFlight = numSteps * h;

      const v0x = (tx - pylon.x) / totalSimFlight;
      const v0y = this.mirageLead.vy;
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
      this.activeLgbId = bomb.id;
      host.projectiles.push(bomb);
    }

    // Mega Bunker Impact at t = 37.30s
    if (t >= KARGIL_LGB_IMPACT_T - 1e-4 && !this.impactedPt5060) {
      this.impactedPt5060 = true;
      const lgb = host.projectiles.find((p) => p.id === this.activeLgbId);
      const ix = KARGIL_PT5060_X;
      const iy = host.getGroundY(ix) - 18;
      if (lgb) {
        lgb.alive = false;
      }

      if (this.pt5060Building) {
        this.pt5060Building.hp = 0;
        this.pt5060Building.collapsing = true;
      }
      if (this.pt5060BunkerUnit) {
        this.pt5060BunkerUnit.hp = 0;
        this.pt5060BunkerUnit.alive = false;
        this.pt5060BunkerUnit.deathTimer = 0;
      }

      // 40ms Hit-Stop (3 frames at 60fps) + damped spring shake + RGB split + crater + 28 bouncy shards
      host.triggerExternalHitStop(3, 14, 8);
      host.triggerExternalExplosion(ix, iy, 185, 0, 'blue', 1.0, false);
      host.craters.push({ x: ix, y: host.getGroundY(ix), radius: 94, alpha: 0.96 });

      // Extra high concentric pressure ring + 28 gravity-bouncing debris shards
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
          color: i % 3 === 0 ? '#64748b' : i % 3 === 1 ? '#475569' : '#f97316',
          outline: true,
          gravity: 560,
          rotation: i * 0.6,
          rotSpeed: (i % 2 === 0 ? 1 : -1) * 11,
          kind: 'debris',
          isBouncy: true,
        });
      }
    }

    // Continuous rising smoke column from shattered Pt 5060 crater (37.3 -> 45.5s)
    if (this.impactedPt5060) {
      this.victorySmokeCooldown -= simDt;
      if (this.victorySmokeCooldown <= 0) {
        this.victorySmokeCooldown = 0.085;
        const gy = host.getGroundY(KARGIL_PT5060_X);
        host.particles.push({
          x: KARGIL_PT5060_X + Math.sin(t * 7.5) * 22,
          y: gy - 12,
          vx: 26 + Math.sin(t * 3.1) * 14,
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
    // BEAT 6 (39.5 -> 45.5s): Dawn Victory — Tank Advance & Tricolor Flag Raise
    // ------------------------------------------------------------------------
    if (this.victoryTank?.alive) {
      const vtProg = smoothstep(39.2, 44.0, t);
      const vx = lerp(6660, 7105, vtProg);
      this.victoryTank.x = vx;
      this.victoryTank.y = host.getGroundY(vx);
      const vtSpeed = (7105 - 6660) * smoothstepDeriv(39.2, 44.0, t);
      this.victoryTank.vx = vtSpeed;
      this.victoryTank.moveSpeed = t >= 39.2 && t <= 43.95 ? Math.max(12, Math.abs(vtSpeed)) : 0;
      this.victoryTank.walkPhase = (vx - 6660) * 0.16;
      this.victoryTank.turretAngle = -0.2;
    }

    const vsLin = clamp((t - 39.2) / 3.8, 0, 1);
    const vsProg = lerp(vsLin, smoothstep(39.2, 43.0, t), 0.55);
    const vsLinRate = t >= 39.2 && t < 43.0 ? 1 / 3.8 : 0;
    const vsRate = 0.45 * vsLinRate + 0.55 * smoothstepDeriv(39.2, 43.0, t);
    this.victorySoldiers.forEach((vs, idx) => {
      if (!vs.alive) return;
      const x0 = 6860 + idx * 48;
      const x1 = KARGIL_PT5060_X + 24 + idx * 44;
      const sx = lerp(x0, x1, vsProg);
      const speedPx = (x1 - x0) * vsRate;
      vs.x = sx;
      vs.y = host.getGroundY(sx);
      vs.vx = speedPx;
      vs.moveSpeed = t >= 39.2 && t < 42.95 ? Math.max(40, Math.abs(speedPx)) : 0;
      vs.walkPhase = idx * 1.4 + (sx - x0) * 0.145;
      vs.aimAngle = -0.35 + (t >= 39.2 && t < 42.95 ? Math.sin(vs.walkPhase) * 0.05 : 0);
    });

    if (this.flagProp) {
      const existingIdx = host.props.indexOf(this.flagProp);
      if (t >= 40.0) {
        if (existingIdx === -1) {
          host.props.push(this.flagProp);
        }
        this.flagProp.stateValue = smoothstep(40.1, 43.3, t);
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

/** Schedules synced 48kHz stereo SFX cues across all 45.5s of Kargil 1999 (used in offline MP4 export & live playback). */
export function scheduleKargilAudioTrack(
  sound: SoundEngine,
  startTimeSec: number,
  durationSec = KARGIL_DURATION_SEC,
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

  // Beat 1: NH-1A Convoy
  clampPlay(0.15, (at) => sound.playDieselConvoyRumble(4.2, at));
  clampPlay(1.1, (at) => sound.playFootstep(at));
  clampPlay(2.2, (at) => sound.playFootstep(at));
  clampPlay(4.2, (at) => sound.playRifle(0.25, at));
  clampPlay(4.65, (at) => sound.playTankFire(-0.2, at));
  clampPlay(5.5, (at) => sound.playExplosion(0.85, 0.25, at));
  clampPlay(6.45, (at) => sound.playTankFire(-0.18, at));
  clampPlay(7.27, (at) => sound.playExplosion(0.82, 0.2, at));

  // Beat 2: Valley Air Ambush
  clampPlay(7.65, (at) => sound.playJetFlybyWhoosh(2.8, at));
  clampPlay(8.95, (at) => sound.playMissileLaunch(0.1, at));
  clampPlay(9.25, (at) => sound.playFlareHiss(1.4, at));
  clampPlay(10.15, (at) => sound.playExplosion(0.95, 0.15, at));
  clampPlay(11.35, (at) => sound.playTankFire(-0.22, at));
  clampPlay(12.62, (at) => sound.playExplosion(1.15, 0.18, at));

  // Beat 3: Gwalior Base & Scramble
  clampPlay(15.65, (at) => sound.playIndustrialPress(at));
  clampPlay(18.8, (at) => sound.playJetTurbineBed(6.4, false, at));
  clampPlay(21.4, (at) => sound.playRocketRoar(2.4, at));

  // Beat 4: High-Altitude Climb & Flak
  clampPlay(26.2, (at) => sound.playHeavyGun(-0.15, at));
  clampPlay(26.75, (at) => sound.playExplosion(0.55, 0.1, at));
  clampPlay(27.9, (at) => sound.playHeavyGun(0.15, at));
  clampPlay(28.45, (at) => sound.playExplosion(0.55, -0.1, at));
  clampPlay(29.8, (at) => sound.playOrbitLaserPing(true, at));
  clampPlay(31.3, (at) => sound.playHeavyGun(0, at));

  // Beat 5: Slow-Mo Laser-Guided Strike & Mega Impact
  clampPlay(34.45, (at) => sound.playStageSepClunk(at));
  clampPlay(34.55, (at) => sound.playReentryWhistle(2.6, at));
  clampPlay(37.3, (at) => sound.playNukeBoom(true, at));
  clampPlay(37.32, (at) => sound.playExplosion(1.35, 0, at));

  // Beat 6: Dawn Victory
  clampPlay(39.6, (at) => sound.playUrbanWindBed(5.2, at));
  clampPlay(40.1, (at) => sound.playDieselConvoyRumble(3.2, at));
  clampPlay(41.5, (at) => sound.playPaperRustle(at));
}
