import * as THREE from 'three';
import {
  CAMO_PRESETS,
  CamoPalette,
  CamoPresetId,
  createFreighter,
  createFrigate,
  createMissileBoat,
  createSubmarine,
  disposeSeaAssetGroup,
  resolveCamoPalette,
  Vec3Tuple,
} from './dioramaSeaAssets';
import type { CameraKeyframe, CameraKeyframeEase } from './dioramaAutoFrame';
export type { CameraKeyframe, CameraKeyframeEase };
import {
  createCargoPlane,
  createCruiseMissile,
  createFighterJet,
  createHelicopter,
  updateAirAssetAnimation,
} from './dioramaAirAssets';
import {
  createArmoredTruck,
  createArtillery,
  createBunker,
  createRadarDome,
  createTank,
  GroundAssetRefs,
} from './dioramaGroundAssets';
import {
  BackdropOptions,
  BackdropResult,
  createBackdrop,
  createTerrain,
  TerrainResult,
  WORLD_BACKDROP_LABELS,
  WORLD_TERRAIN_ATMOSPHERE,
  WORLD_TERRAIN_LABELS,
  WorldAtmospherePreset,
  WorldBackdropType,
  WorldTerrainType,
} from './dioramaWorldAssets';
import {
  cameraShake,
  celExplosion,
  createCelExplosionFx,
  createFlareVolleyFx,
  createLockReticleFx,
  createMissileTrailFx,
  createMuzzleFlashFx,
  createTracerBurstFx,
  flareVolley,
  lockReticle,
  missileTrail,
  muzzleFlash,
  tracerBurst,
} from './dioramaFx2D';
import {
  ActionBeatBuildContext,
  ActionBeatRuntime,
  ActionScaleOverrideMap,
  buildAirDogfightPassBeat,
  buildAirToGroundStrikeBeat,
  buildCiwsInterceptBeat,
  buildFleetNightEscapeBeat,
  buildGroundTankDuelBeat,
  buildHarborOilStrikeBeat,
  buildHeliRaidDeployBeat,
  buildMinefieldStealthPassBeat,
  buildNavalMissileStrikeBeat,
  buildOrbitalAsatInterceptBeat,
  buildSubTorpedoStrikeBeat,
} from './dioramaActionBeats';
import {
  buildAirfieldScrambleRaidExpBeat,
  buildBridgeBombingRunExpBeat,
  buildCarrierCatapultLaunchBeat,
  buildCoolingTowerStrikeBeat,
  buildFpvDroneConvoyStrikeExpBeat,
  buildOrbitalReentryInterceptBeat,
  buildRocketArtilleryBarrageBeat,
  buildSamBatteryAmbushBeat,
  buildSpaagDroneSwarmDefenseBeat,
  buildTelBallisticLaunchExpBeat,
} from './dioramaActionBeatsExp';
import {
  buildArmorColumnBreakthroughBeat,
  buildAwacsStealthInterceptBeat,
  buildCarrierFleetAirRaidBeat,
  buildCoastalMineSweepDetonationBeat,
  buildDualCruiseMissileCityPassBeat,
  buildKesslerDebrisCascadeBeat,
  buildMountainArtilleryDuelBeat,
  buildNightCargoAirdropBeat,
  buildStraitTankerBlockadeBeat,
  buildSubmarineEmergencySurfaceBeat,
} from './dioramaActionBeatsExp2';
import {
  buildMarchingColumnAmbushBeat,
  buildParatroopNightDropBeat,
  buildTrenchInfantryAssaultBeat,
  buildUrbanSquadPushBeat,
} from './dioramaActionBeatsExp3';
import {
  buildBunkerLaunchCountdownBeat,
  buildHqWarRoomBriefingBeat,
  buildRadarWallAlertLockBeat,
} from './dioramaActionBeatsExp4';
import {
  createAirDefenseSpaag,
  createAirfieldHangar,
  createBallisticMissileTel,
  createBridgeSpan,
  createIfvTracked,
  createPowerPlantCoolingTower,
  createRocketArtillery,
  createSamLauncher,
  createSupplyConvoyTruck,
} from './dioramaGroundExp';
import {
  createAircraftCarrier,
  createCorvette,
  createDestroyer,
  createOilTanker,
  createPatrolBoat,
  createSeaMine,
} from './dioramaSeaExp';
import {
  createAwacsPlane,
  createFpvQuadcopter,
  createReconDrone,
  createStealthBomber,
  createStealthFighter,
  updateAirExpAnimation,
} from './dioramaAirExp';
import {
  createAsatInterceptor,
  createOrbitalEarthBackdrop,
  createOrbitalEarthTerrain,
  createOrbitalRocket,
  createReconSatellite,
  createSpaceStationModule,
  ORBITAL_EARTH_ATMOSPHERE,
} from './dioramaSpaceAssets';

// ============================================================================
// 1. CAMO REGISTRY
// ============================================================================

export const CAMO_REGISTRY: Record<string, CamoPalette> = {
  ...CAMO_PRESETS,
};

export function registerCamoPreset(palette: CamoPalette): void {
  CAMO_REGISTRY[palette.id] = palette;
}

export function getRegisteredCamos(): CamoPalette[] {
  return Object.values(CAMO_REGISTRY);
}

// ============================================================================
// 2. SHARED IFF TINT & SCALE NORMALIZATION
// ============================================================================

export type IffSide = 'A' | 'B' | 'neutral';

export const DEFAULT_IFF_FLAG_A = '#38bdf8'; // Cool cyan-blue (friendly)
export const DEFAULT_IFF_FLAG_B = '#f97316'; // Warm amber-red (opposing)
export const CREW_CANONICAL_SCALE = 0.42;

const IFF_RIM_TINT_A = new THREE.Color(0x1b6396);
const IFF_RIM_TINT_B = new THREE.Color(0x8a2c14);

/**
 * Apply subtle directional/emissive IFF rim-light tint so opposing units
 * read apart in <0.5s while keeping camo base colors faithful.
 */
export function applyIffTint(
  group: THREE.Object3D,
  iffSide: IffSide,
  flagColor?: string,
): void {
  if (iffSide === 'neutral') return;
  const baseTint = iffSide === 'A' ? IFF_RIM_TINT_A : IFF_RIM_TINT_B;
  const customTint = flagColor
    ? new THREE.Color(flagColor).lerp(baseTint, 0.55)
    : baseTint;

  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.isContactShadow) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!(mat instanceof THREE.MeshStandardMaterial) && !(mat instanceof THREE.MeshToonMaterial)) {
        continue;
      }
      // Preserve brightly glowing amber windows, canopies, and accents; nudge matte hull/deck materials
      if (mat.emissiveIntensity >= 0.2) continue;
      mat.emissive.copy(customTint);
      mat.emissiveIntensity = iffSide === 'A' ? 0.14 : 0.18;
    }
  });
}

// ============================================================================
// 3. UNIT REGISTRY (KEYED BY DOMAIN: 'sea' | 'air' | 'ground')
// ============================================================================

export type UnitDomain = 'sea' | 'air' | 'ground' | 'space';

export type UnitRole =
  | 'escort'
  | 'attacker'
  | 'target'
  | 'stealth'
  | 'transport'
  | 'interceptor'
  | 'utility'
  | 'ordnance'
  | 'armor'
  | 'apc'
  | 'artillery'
  | 'radar'
  | 'fortification'
  | 'carrier'
  | 'ifv'
  | 'sam'
  | 'spaag'
  | 'recon'
  | 'satellite'
  | 'launch'
  | 'station';

export interface UnitCreateOptions {
  flagColor?: string;
  iffSide?: IffSide;
  scaleOverride?: number;
  useCanonicalScale?: boolean;
}

export interface UnitRefs extends GroundAssetRefs {
  forwardAnchor: Vec3Tuple;
  aftAnchor: Vec3Tuple;
  weaponAnchor: Vec3Tuple;
  weaponAnchorObject?: THREE.Object3D;
  flameAnchorObject?: THREE.Object3D;
  deckSlots: Vec3Tuple[];
}

export interface RegisteredUnitInstance {
  id: string;
  domain: UnitDomain;
  role: UnitRole;
  defaultScale: number;
  canonicalScale: number;
  noHumanCrew?: boolean;
  group: THREE.Group;
  refs: UnitRefs;
  forwardAnchor: Vec3Tuple;
  aftAnchor: Vec3Tuple;
  weaponAnchor: Vec3Tuple;
  weaponAnchorObject?: THREE.Object3D;
  flameAnchorObject?: THREE.Object3D;
  deckSlots: Vec3Tuple[];
  groundRefs?: GroundAssetRefs;
  update: (timeSec: number, active?: boolean) => void;
  animateAt: (timeSec: number, active?: boolean) => void;
  setCamo: (camo: CamoPresetId) => void;
  dispose: () => void;
}

export interface UnitRegistryEntry {
  id: string;
  name: string;
  subtitle: string;
  domain: UnitDomain;
  role: UnitRole;
  defaultScale: number;
  canonicalScale: number;
  noHumanCrew?: boolean;
  create: (camo?: CamoPresetId, options?: UnitCreateOptions) => RegisteredUnitInstance;
}

function colorDistSq(a: THREE.Color, b: THREE.Color): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return dr * dr + dg * dg + db * db;
}

function createMaterialTrackedSetCamo(group: THREE.Object3D): (camo: CamoPresetId) => void {
  const hullMats = new Set<THREE.MeshStandardMaterial>();
  const hullLightMats = new Set<THREE.MeshStandardMaterial>();
  const deckMats = new Set<THREE.MeshStandardMaterial>();
  const accentMats = new Set<THREE.MeshStandardMaterial>();

  const white = new THREE.Color(0xffffff);
  const roleSwatches = Object.values(CAMO_REGISTRY).map((p) => {
    const hull = new THREE.Color(p.hull);
    return {
      hull,
      hullLight14: hull.clone().lerp(white, 0.14),
      hullLight16: hull.clone().lerp(white, 0.16),
      deck: new THREE.Color(p.deck),
      accent: new THREE.Color(p.accent),
    };
  });

  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      for (const sw of roleSwatches) {
        if (colorDistSq(mat.color, sw.hull) < 1e-4) {
          hullMats.add(mat);
          break;
        }
        if (
          colorDistSq(mat.color, sw.hullLight14) < 1e-4 ||
          colorDistSq(mat.color, sw.hullLight16) < 1e-4
        ) {
          hullLightMats.add(mat);
          break;
        }
        if (colorDistSq(mat.color, sw.deck) < 1e-4) {
          deckMats.add(mat);
          break;
        }
        if (colorDistSq(mat.color, sw.accent) < 1e-4 && mat.emissiveIntensity < 0.25) {
          accentMats.add(mat);
          break;
        }
      }
    }
  });

  return (nextCamo: CamoPresetId) => {
    const palette = CAMO_REGISTRY[nextCamo] ?? resolveCamoPalette(nextCamo);
    const hullColor = new THREE.Color(palette.hull);
    const hullLightColor = hullColor.clone().lerp(white, 0.14);
    const deckColor = new THREE.Color(palette.deck);
    const accentColor = new THREE.Color(palette.accent);

    hullMats.forEach((m) => m.color.copy(hullColor));
    hullLightMats.forEach((m) => m.color.copy(hullLightColor));
    deckMats.forEach((m) => m.color.copy(deckColor));
    accentMats.forEach((m) => {
      m.color.copy(accentColor);
      m.emissive.copy(accentColor);
    });
  };
}

function finalizeUnit(
  entry: Omit<UnitRegistryEntry, 'create'>,
  built: {
    group: THREE.Group;
    forwardAnchor: Vec3Tuple;
    aftAnchor: Vec3Tuple;
    weaponAnchor: Vec3Tuple;
    weaponAnchorObject?: THREE.Object3D;
    flameAnchorObject?: THREE.Object3D;
    deckSlots?: Vec3Tuple[];
    groundRefs?: GroundAssetRefs;
    animateAt: (timeSec: number, active?: boolean) => void;
    setCamo?: (camo: CamoPresetId) => void;
  },
  options: UnitCreateOptions = {},
): RegisteredUnitInstance {
  const scale =
    options.scaleOverride ??
    (options.useCanonicalScale !== false ? entry.canonicalScale : entry.defaultScale);
  built.group.scale.setScalar(scale);

  // Build uniform setCamo before IFF tinting so initial palette swatches are captured cleanly
  const rawSetCamo = built.setCamo ?? createMaterialTrackedSetCamo(built.group);

  if (options.iffSide && options.iffSide !== 'neutral') {
    applyIffTint(built.group, options.iffSide, options.flagColor);
  }

  const deckSlots = built.deckSlots ?? [];
  const refs: UnitRefs = {
    ...(built.groundRefs ?? {}),
    forwardAnchor: built.forwardAnchor,
    aftAnchor: built.aftAnchor,
    weaponAnchor: built.weaponAnchor,
    weaponAnchorObject: built.weaponAnchorObject,
    flameAnchorObject: built.flameAnchorObject,
    deckSlots,
  };

  const update = (timeSec: number, active = true) => {
    const safeT = Number.isFinite(timeSec) ? timeSec : 0;
    built.animateAt(safeT, active);
  };

  const setCamo = (camo: CamoPresetId) => {
    rawSetCamo(camo);
    if (options.iffSide && options.iffSide !== 'neutral') {
      applyIffTint(built.group, options.iffSide, options.flagColor);
    }
  };

  return {
    id: entry.id,
    domain: entry.domain,
    role: entry.role,
    defaultScale: entry.defaultScale,
    canonicalScale: entry.canonicalScale,
    noHumanCrew: entry.noHumanCrew,
    group: built.group,
    refs,
    forwardAnchor: built.forwardAnchor,
    aftAnchor: built.aftAnchor,
    weaponAnchor: built.weaponAnchor,
    weaponAnchorObject: built.weaponAnchorObject,
    flameAnchorObject: built.flameAnchorObject,
    deckSlots,
    groundRefs: built.groundRefs,
    update,
    animateAt: update,
    setCamo,
    dispose: () => disposeSeaAssetGroup(built.group),
  };
}

function slotsToTuples(slots: { x: number; y: number; z: number }[]): Vec3Tuple[] {
  return slots.map((s) => [s.x, s.y, s.z]);
}

export const UNIT_REGISTRY: Record<string, UnitRegistryEntry> = {
  // ---- SEA DOMAIN (4) ----
  frigate: {
    id: 'frigate',
    name: 'Frigate',
    subtitle: 'Stealth Escort · 4 Deck Slots',
    domain: 'sea',
    role: 'escort',
    defaultScale: 1.0,
    canonicalScale: 1.0,
    create(camo = 'naval_slate', options = {}) {
      const a = createFrigate(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.bowAnchor,
          aftAnchor: a.sternAnchor,
          weaponAnchor: a.weaponAnchor,
          deckSlots: a.deckSlots,
          animateAt: () => {},
        },
        options,
      );
    },
  },
  missile_boat: {
    id: 'missile_boat',
    name: 'Missile Boat',
    subtitle: 'Osa / Vidyut FAC · +X Launchers',
    domain: 'sea',
    role: 'attacker',
    defaultScale: 1.0,
    canonicalScale: 0.92,
    create(camo = 'naval_slate', options = {}) {
      const a = createMissileBoat(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.bowAnchor,
          aftAnchor: a.sternAnchor,
          weaponAnchor: a.weaponAnchor,
          deckSlots: a.deckSlots,
          animateAt: () => {},
        },
        options,
      );
    },
  },
  freighter: {
    id: 'freighter',
    name: 'Freighter',
    subtitle: 'Container Target · 3 Deck Slots',
    domain: 'sea',
    role: 'target',
    defaultScale: 1.0,
    canonicalScale: 1.04,
    create(camo = 'urban_grey', options = {}) {
      const a = createFreighter(camo, options.flagColor ?? DEFAULT_IFF_FLAG_B);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.bowAnchor,
          aftAnchor: a.sternAnchor,
          weaponAnchor: a.weaponAnchor,
          deckSlots: a.deckSlots,
          animateAt: () => {},
        },
        options,
      );
    },
  },
  submarine: {
    id: 'submarine',
    name: 'Submarine',
    subtitle: 'Attack Sub · Shrouded Prop',
    domain: 'sea',
    role: 'stealth',
    defaultScale: 1.0,
    canonicalScale: 0.95,
    create(camo = 'night_stealth', options = {}) {
      const a = createSubmarine(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.bowAnchor,
          aftAnchor: a.sternAnchor,
          weaponAnchor: a.weaponAnchor,
          deckSlots: a.deckSlots,
          animateAt: () => {},
        },
        options,
      );
    },
  },

  // ---- AIR DOMAIN (4) ----
  cargo_plane: {
    id: 'cargo_plane',
    name: 'Cargo Plane',
    subtitle: 'IL-76 / C-17 · T-Tail · 4 Turbines',
    domain: 'air',
    role: 'transport',
    defaultScale: 1.0,
    canonicalScale: 0.86,
    create(camo = 'naval_slate', options = {}) {
      const a = createCargoPlane(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.noseAnchor,
          aftAnchor: a.tailAnchor,
          weaponAnchor: a.weaponAnchor,
          animateAt: (t, active = true) => updateAirAssetAnimation(a, t, active, 0),
        },
        options,
      );
    },
  },
  fighter_jet: {
    id: 'fighter_jet',
    name: 'Fighter Jet',
    subtitle: 'Delta Swept · Afterburners',
    domain: 'air',
    role: 'interceptor',
    defaultScale: 1.0,
    canonicalScale: 0.68,
    create(camo = 'naval_slate', options = {}) {
      const a = createFighterJet(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.noseAnchor,
          aftAnchor: a.tailAnchor,
          weaponAnchor: a.weaponAnchor,
          animateAt: (t, active = true) => updateAirAssetAnimation(a, t, active, 1.3),
        },
        options,
      );
    },
  },
  helicopter: {
    id: 'helicopter',
    name: 'Helicopter',
    subtitle: 'Utility / Attack · Twin Rotors',
    domain: 'air',
    role: 'utility',
    defaultScale: 1.0,
    canonicalScale: 0.76,
    create(camo = 'olive_drab', options = {}) {
      const a = createHelicopter(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.noseAnchor,
          aftAnchor: a.tailAnchor,
          weaponAnchor: a.weaponAnchor,
          animateAt: (t, active = true) => updateAirAssetAnimation(a, t, active, 2.5),
        },
        options,
      );
    },
  },
  cruise_missile: {
    id: 'cruise_missile',
    name: 'Cruise Missile',
    subtitle: 'Styx / BrahMos · +X Nose · -X Exhaust',
    domain: 'air',
    role: 'ordnance',
    defaultScale: 0.55,
    canonicalScale: 0.48,
    create(camo = 'naval_slate', options = {}) {
      const a = createCruiseMissile(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.noseAnchor,
          aftAnchor: a.tailAnchor,
          weaponAnchor: a.weaponAnchor,
          animateAt: (t, active = true) => updateAirAssetAnimation(a, t, active, 3.7),
        },
        options,
      );
    },
  },

  // ---- GROUND DOMAIN (5) ----
  tank: {
    id: 'tank',
    name: 'Tank',
    subtitle: 'Sloped Hull · Rotating Turret · Recoil',
    domain: 'ground',
    role: 'armor',
    defaultScale: 1.0,
    canonicalScale: 1.0,
    create(camo = 'desert_tan', options = {}) {
      const a = createTank(camo);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: [2.05, 0.54, 0],
          aftAnchor: [-1.82, 0.68, 0],
          weaponAnchor: [3.3, 1.27, 0],
          weaponAnchorObject: a.weaponAnchor,
          deckSlots: slotsToTuples(a.groundSlots),
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },
  armored_truck: {
    id: 'armored_truck',
    name: 'Truck',
    subtitle: '6x6 APC · Cab · Ribbed Troop Bay',
    domain: 'ground',
    role: 'apc',
    defaultScale: 1.0,
    canonicalScale: 0.98,
    create(camo = 'olive_drab', options = {}) {
      const a = createArmoredTruck(camo);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: [2.08, 0.84, 0],
          aftAnchor: [-2.08, 0.72, 0],
          weaponAnchor: [0.98, 1.84, 0],
          weaponAnchorObject: a.weaponAnchor,
          deckSlots: slotsToTuples(a.groundSlots),
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },
  artillery: {
    id: 'artillery',
    name: 'Artillery',
    subtitle: 'Field Howitzer · Trails · Recoil',
    domain: 'ground',
    role: 'artillery',
    defaultScale: 1.0,
    canonicalScale: 0.95,
    create(camo = 'olive_drab', options = {}) {
      const a = createArtillery(camo);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: [0.64, 0.88, 0],
          aftAnchor: [-2.12, 0.14, 0],
          weaponAnchor: [3.0, 0.96, 0],
          weaponAnchorObject: a.weaponAnchor,
          deckSlots: slotsToTuples(a.groundSlots),
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },
  radar_dome: {
    id: 'radar_dome',
    name: 'Radar',
    subtitle: 'Geodesic Dome · Dish · Beacon',
    domain: 'ground',
    role: 'radar',
    defaultScale: 1.0,
    canonicalScale: 1.05,
    create(camo = 'urban_grey', options = {}) {
      const a = createRadarDome(camo, { mode: 'dome' });
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: [1.52, 0.35, 0],
          aftAnchor: [-1.54, 0.35, 0],
          weaponAnchor: [0.95, 1.75, 0],
          weaponAnchorObject: a.weaponAnchor,
          deckSlots: slotsToTuples(a.groundSlots),
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },
  bunker: {
    id: 'bunker',
    name: 'Bunker',
    subtitle: 'Concrete Pillbox · Slit · Sandbags',
    domain: 'ground',
    role: 'fortification',
    defaultScale: 1.0,
    canonicalScale: 1.05,
    create(camo = 'olive_drab', options = {}) {
      const a = createBunker(camo);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: [1.52, 0.84, 0],
          aftAnchor: [-1.62, 0.48, 0],
          weaponAnchor: [1.46, 0.84, 0],
          weaponAnchorObject: a.weaponAnchor,
          deckSlots: slotsToTuples(a.groundSlots),
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },

  // ---- SEA EXPANSION PACK 1 (4) ----
  aircraft_carrier: {
    id: 'aircraft_carrier',
    name: 'Carrier',
    subtitle: 'Angled Deck · Ski Jump · 6 Deck Slots',
    domain: 'sea',
    role: 'carrier',
    defaultScale: 1.0,
    canonicalScale: 1.12,
    noHumanCrew: true,
    create(camo = 'naval_slate', options = {}) {
      const a = createAircraftCarrier(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.bowAnchor,
          aftAnchor: a.sternAnchor,
          weaponAnchor: a.weaponAnchor,
          deckSlots: a.deckSlots,
          animateAt: () => {},
        },
        options,
      );
    },
  },
  destroyer: {
    id: 'destroyer',
    name: 'Destroyer',
    subtitle: 'SPY Array · Forward VLS Grid · Helipad',
    domain: 'sea',
    role: 'escort',
    defaultScale: 1.0,
    canonicalScale: 1.04,
    noHumanCrew: true,
    create(camo = 'naval_slate', options = {}) {
      const a = createDestroyer(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.bowAnchor,
          aftAnchor: a.sternAnchor,
          weaponAnchor: a.weaponAnchor,
          deckSlots: a.deckSlots,
          animateAt: () => {},
        },
        options,
      );
    },
  },
  corvette: {
    id: 'corvette',
    name: 'Corvette',
    subtitle: 'Stealth Tumblehome · AShM Launchers',
    domain: 'sea',
    role: 'escort',
    defaultScale: 1.0,
    canonicalScale: 0.94,
    noHumanCrew: true,
    create(camo = 'naval_slate', options = {}) {
      const a = createCorvette(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.bowAnchor,
          aftAnchor: a.sternAnchor,
          weaponAnchor: a.weaponAnchor,
          deckSlots: a.deckSlots,
          animateAt: () => {},
        },
        options,
      );
    },
  },
  patrol_boat: {
    id: 'patrol_boat',
    name: 'Patrol Boat',
    subtitle: 'Fast Interceptor · Radar Arch',
    domain: 'sea',
    role: 'attacker',
    defaultScale: 1.0,
    canonicalScale: 0.88,
    noHumanCrew: true,
    create(camo = 'naval_slate', options = {}) {
      const a = createPatrolBoat(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.bowAnchor,
          aftAnchor: a.sternAnchor,
          weaponAnchor: a.weaponAnchor,
          deckSlots: a.deckSlots,
          animateAt: () => {},
        },
        options,
      );
    },
  },
  oil_tanker: {
    id: 'oil_tanker',
    name: 'Oil Tanker',
    subtitle: 'VLCC Supertanker · Deck Pipelines',
    domain: 'sea',
    role: 'transport',
    defaultScale: 1.0,
    canonicalScale: 1.08,
    noHumanCrew: true,
    create(camo = 'naval_slate', options = {}) {
      const a = createOilTanker(camo, options.flagColor ?? DEFAULT_IFF_FLAG_B);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.bowAnchor,
          aftAnchor: a.sternAnchor,
          weaponAnchor: a.weaponAnchor,
          deckSlots: a.deckSlots,
          animateAt: () => {},
        },
        options,
      );
    },
  },
  sea_mine: {
    id: 'sea_mine',
    name: 'Sea Mine',
    subtitle: 'Moored Horned Contact Mine · Chain Anchor',
    domain: 'sea',
    role: 'attacker',
    defaultScale: 1.0,
    canonicalScale: 0.85,
    noHumanCrew: true,
    create(camo = 'night_stealth', options = {}) {
      const a = createSeaMine(camo, options.flagColor ?? DEFAULT_IFF_FLAG_B);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.bowAnchor,
          aftAnchor: a.sternAnchor,
          weaponAnchor: a.weaponAnchor,
          deckSlots: a.deckSlots,
          animateAt: (t) => {
            a.group.position.y = Math.sin(t * 1.45) * 0.08;
            a.group.rotation.z = Math.sin(t * 0.95) * 0.09;
            a.group.rotation.x = Math.cos(t * 1.15) * 0.06;
          },
        },
        options,
      );
    },
  },

  // ---- AIR EXPANSION PACK 1 (4) ----
  stealth_bomber: {
    id: 'stealth_bomber',
    name: 'Stealth Bomber',
    subtitle: 'Flying Wing · Serrated Trailing Edge',
    domain: 'air',
    role: 'stealth',
    defaultScale: 1.0,
    canonicalScale: 0.82,
    noHumanCrew: true,
    create(camo = 'night_stealth', options = {}) {
      const a = createStealthBomber(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.noseAnchor,
          aftAnchor: a.tailAnchor,
          weaponAnchor: a.weaponAnchor,
          animateAt: (t, active = true) => updateAirExpAnimation(a, t, active, 0),
        },
        options,
      );
    },
  },
  stealth_fighter: {
    id: 'stealth_fighter',
    name: 'Stealth Fighter',
    subtitle: 'Twin Canted Tails · Chined Nose',
    domain: 'air',
    role: 'interceptor',
    defaultScale: 1.0,
    canonicalScale: 0.72,
    noHumanCrew: true,
    create(camo = 'naval_slate', options = {}) {
      const a = createStealthFighter(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.noseAnchor,
          aftAnchor: a.tailAnchor,
          weaponAnchor: a.weaponAnchor,
          animateAt: (t, active = true) => updateAirExpAnimation(a, t, active, 1.1),
        },
        options,
      );
    },
  },
  recon_drone: {
    id: 'recon_drone',
    name: 'Recon Drone',
    subtitle: 'High-Aspect Wing · Nose Gimbal · Pusher',
    domain: 'air',
    role: 'recon',
    defaultScale: 1.0,
    canonicalScale: 0.76,
    noHumanCrew: true,
    create(camo = 'urban_grey', options = {}) {
      const a = createReconDrone(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.noseAnchor,
          aftAnchor: a.tailAnchor,
          weaponAnchor: a.weaponAnchor,
          animateAt: (t, active = true) => updateAirExpAnimation(a, t, active, 2.2),
        },
        options,
      );
    },
  },
  awacs_plane: {
    id: 'awacs_plane',
    name: 'AWACS',
    subtitle: 'Spinning Dorsal Rotodome · Early Warning',
    domain: 'air',
    role: 'radar',
    defaultScale: 1.0,
    canonicalScale: 0.86,
    noHumanCrew: true,
    create(camo = 'naval_slate', options = {}) {
      const a = createAwacsPlane(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.noseAnchor,
          aftAnchor: a.tailAnchor,
          weaponAnchor: a.weaponAnchor,
          animateAt: (t, active = true) => updateAirExpAnimation(a, t, active, 3.0),
        },
        options,
      );
    },
  },
  fpv_quadcopter: {
    id: 'fpv_quadcopter',
    name: 'FPV Drone',
    subtitle: 'X-Frame Quadcopter · Warhead & Seeker Lens',
    domain: 'air',
    role: 'ordnance',
    defaultScale: 1.0,
    canonicalScale: 0.72,
    noHumanCrew: true,
    create(camo = 'night_stealth', options = {}) {
      const a = createFpvQuadcopter(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.noseAnchor,
          aftAnchor: a.tailAnchor,
          weaponAnchor: a.weaponAnchor,
          animateAt: (t, active = true) => updateAirExpAnimation(a, t, active, 0.8),
        },
        options,
      );
    },
  },

  // ---- GROUND EXPANSION PACK 1 (4) ----
  ifv_tracked: {
    id: 'ifv_tracked',
    name: 'Tracked IFV',
    subtitle: 'Autocannon · Twin ATGM Pod · Tracked',
    domain: 'ground',
    role: 'ifv',
    defaultScale: 1.0,
    canonicalScale: 0.98,
    noHumanCrew: true,
    create(camo = 'olive_drab', options = {}) {
      const a = createIfvTracked(camo);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.forwardAnchor,
          aftAnchor: a.aftAnchor,
          weaponAnchor: [2.1, 1.32, 0],
          weaponAnchorObject: a.weaponAnchor,
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },
  sam_launcher: {
    id: 'sam_launcher',
    name: 'SAM Launcher',
    subtitle: 'Tilting 4-Canister TELAR · Track Radar',
    domain: 'ground',
    role: 'sam',
    defaultScale: 1.0,
    canonicalScale: 1.02,
    noHumanCrew: true,
    create(camo = 'olive_drab', options = {}) {
      const a = createSamLauncher(camo);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.forwardAnchor,
          aftAnchor: a.aftAnchor,
          weaponAnchor: [1.4, 2.0, 0],
          weaponAnchorObject: a.weaponAnchor,
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },
  rocket_artillery: {
    id: 'rocket_artillery',
    name: 'MLRS Truck',
    subtitle: '6x6 Chassis · 12-Tube Rocket Pod',
    domain: 'ground',
    role: 'artillery',
    defaultScale: 1.0,
    canonicalScale: 1.02,
    noHumanCrew: true,
    create(camo = 'desert_tan', options = {}) {
      const a = createRocketArtillery(camo);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.forwardAnchor,
          aftAnchor: a.aftAnchor,
          weaponAnchor: [0.3, 1.6, 0],
          weaponAnchorObject: a.weaponAnchor,
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },
  air_defense_spaag: {
    id: 'air_defense_spaag',
    name: 'SPAAG',
    subtitle: 'Twin Autocannons · Spinning Search Dish',
    domain: 'ground',
    role: 'spaag',
    defaultScale: 1.0,
    canonicalScale: 0.98,
    noHumanCrew: true,
    create(camo = 'urban_grey', options = {}) {
      const a = createAirDefenseSpaag(camo);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.forwardAnchor,
          aftAnchor: a.aftAnchor,
          weaponAnchor: [1.8, 1.9, 0],
          weaponAnchorObject: a.weaponAnchor,
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },
  supply_convoy_truck: {
    id: 'supply_convoy_truck',
    name: 'Supply Truck',
    subtitle: '6x6 Flatbed · Ribbed Canopy · Spinning Wheels',
    domain: 'ground',
    role: 'transport',
    defaultScale: 1.0,
    canonicalScale: 1.0,
    noHumanCrew: true,
    create(camo = 'olive_drab', options = {}) {
      const a = createSupplyConvoyTruck(camo);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.forwardAnchor,
          aftAnchor: a.aftAnchor,
          weaponAnchor: [2.35, 1.1, 0],
          weaponAnchorObject: a.weaponAnchor,
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },
  ballistic_missile_tel: {
    id: 'ballistic_missile_tel',
    name: 'Missile TEL',
    subtitle: '8x8 Heavy Erector-Launcher · Elevating Tube',
    domain: 'ground',
    role: 'artillery',
    defaultScale: 1.0,
    canonicalScale: 1.06,
    noHumanCrew: true,
    create(camo = 'olive_drab', options = {}) {
      const a = createBallisticMissileTel(camo);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.forwardAnchor,
          aftAnchor: a.aftAnchor,
          weaponAnchor: [3.1, 2.2, 0],
          weaponAnchorObject: a.weaponAnchor,
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },
  bridge_span: {
    id: 'bridge_span',
    name: 'Bridge Span',
    subtitle: 'Concrete/Steel Truss · Lane Markings',
    domain: 'ground',
    role: 'fortification',
    defaultScale: 1.0,
    canonicalScale: 1.0,
    noHumanCrew: true,
    create(camo = 'urban_grey', options = {}) {
      const a = createBridgeSpan(camo);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.forwardAnchor,
          aftAnchor: a.aftAnchor,
          weaponAnchor: [0, 2.46, 0],
          weaponAnchorObject: a.weaponAnchor,
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },
  power_plant_cooling_tower: {
    id: 'power_plant_cooling_tower',
    name: 'Cooling Towers',
    subtitle: 'Hyperbolic Pair · Turbine Hall & Steam Ring',
    domain: 'ground',
    role: 'target',
    defaultScale: 1.0,
    canonicalScale: 1.0,
    noHumanCrew: true,
    create(camo = 'urban_grey', options = {}) {
      const a = createPowerPlantCoolingTower(camo);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.forwardAnchor,
          aftAnchor: a.aftAnchor,
          weaponAnchor: [-1.95, 4.95, 0.2],
          weaponAnchorObject: a.weaponAnchor,
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },
  airfield_hangar: {
    id: 'airfield_hangar',
    name: 'Aircraft Hangar',
    subtitle: 'Hardened Arched Shelter · Open Apron',
    domain: 'ground',
    role: 'fortification',
    defaultScale: 1.0,
    canonicalScale: 1.0,
    noHumanCrew: true,
    create(camo = 'urban_grey', options = {}) {
      const a = createAirfieldHangar(camo);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.forwardAnchor,
          aftAnchor: a.aftAnchor,
          weaponAnchor: [2.3, 1.25, 0],
          weaponAnchorObject: a.weaponAnchor,
          groundRefs: a.refs,
          animateAt: (t, active = true) => a.update(active ? t : 0),
          setCamo: a.setCamo,
        },
        options,
      );
    },
  },

  // ---- SPACE DOMAIN (4) ----
  recon_satellite: {
    id: 'recon_satellite',
    name: 'Recon Sat',
    subtitle: 'Solar Wings · Gold Foil · Optical Lens',
    domain: 'space',
    role: 'satellite',
    defaultScale: 1.0,
    canonicalScale: 0.92,
    noHumanCrew: true,
    create(camo = 'snow_arctic', options = {}) {
      const a = createReconSatellite(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.noseAnchor,
          aftAnchor: a.tailAnchor,
          weaponAnchor: a.weaponAnchor,
          animateAt: a.animateAt,
        },
        options,
      );
    },
  },
  orbital_rocket: {
    id: 'orbital_rocket',
    name: 'Orbital Rocket',
    subtitle: 'Multi-Stage · Base Fins · Flame Anchor',
    domain: 'space',
    role: 'launch',
    defaultScale: 1.0,
    canonicalScale: 0.88,
    noHumanCrew: true,
    create(camo = 'snow_arctic', options = {}) {
      const a = createOrbitalRocket(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.noseAnchor,
          aftAnchor: a.tailAnchor,
          weaponAnchor: a.weaponAnchor,
          flameAnchorObject: a.flameAnchor,
          animateAt: a.animateAt,
        },
        options,
      );
    },
  },
  asat_interceptor: {
    id: 'asat_interceptor',
    name: 'ASAT Killer',
    subtitle: 'Kinetic Kill Dart · DACS Thrusters',
    domain: 'space',
    role: 'interceptor',
    defaultScale: 1.0,
    canonicalScale: 0.84,
    noHumanCrew: true,
    create(camo = 'night_stealth', options = {}) {
      const a = createAsatInterceptor(camo, options.flagColor ?? DEFAULT_IFF_FLAG_B);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.noseAnchor,
          aftAnchor: a.tailAnchor,
          weaponAnchor: a.weaponAnchor,
          flameAnchorObject: a.flameAnchor,
          animateAt: a.animateAt,
        },
        options,
      );
    },
  },
  space_station_module: {
    id: 'space_station_module',
    name: 'Space Station',
    subtitle: 'Docked Cylinders · Solar Truss · Cupola',
    domain: 'space',
    role: 'station',
    defaultScale: 1.0,
    canonicalScale: 0.94,
    noHumanCrew: true,
    create(camo = 'snow_arctic', options = {}) {
      const a = createSpaceStationModule(camo, options.flagColor ?? DEFAULT_IFF_FLAG_A);
      return finalizeUnit(
        this,
        {
          group: a.group,
          forwardAnchor: a.noseAnchor,
          aftAnchor: a.tailAnchor,
          weaponAnchor: a.weaponAnchor,
          animateAt: a.animateAt,
        },
        options,
      );
    },
  },
};

export function registerUnit(entry: UnitRegistryEntry): void {
  UNIT_REGISTRY[entry.id] = entry;
}

export function getUnitsByDomain(domain: UnitDomain): UnitRegistryEntry[] {
  return Object.values(UNIT_REGISTRY).filter((u) => u.domain === domain);
}

// ============================================================================
// 4. TERRAIN & BACKDROP REGISTRIES
// ============================================================================

export type RegisteredTerrainId = WorldTerrainType | 'orbital_earth' | (string & {});
export type RegisteredBackdropId = WorldBackdropType | 'orbital_earth' | (string & {});

export interface TerrainRegistryEntry {
  id: RegisteredTerrainId;
  label: string;
  atmosphere: WorldAtmospherePreset;
  create: () => TerrainResult;
}

export const TERRAIN_REGISTRY: Record<string, TerrainRegistryEntry> = {
  ocean: {
    id: 'ocean',
    label: WORLD_TERRAIN_LABELS.ocean,
    atmosphere: WORLD_TERRAIN_ATMOSPHERE.ocean,
    create: () => createTerrain('ocean'),
  },
  desert_dunes: {
    id: 'desert_dunes',
    label: WORLD_TERRAIN_LABELS.desert_dunes,
    atmosphere: WORLD_TERRAIN_ATMOSPHERE.desert_dunes,
    create: () => createTerrain('desert_dunes'),
  },
  snow_ridges: {
    id: 'snow_ridges',
    label: WORLD_TERRAIN_LABELS.snow_ridges,
    atmosphere: WORLD_TERRAIN_ATMOSPHERE.snow_ridges,
    create: () => createTerrain('snow_ridges'),
  },
  runway_tarmac: {
    id: 'runway_tarmac',
    label: WORLD_TERRAIN_LABELS.runway_tarmac,
    atmosphere: WORLD_TERRAIN_ATMOSPHERE.runway_tarmac,
    create: () => createTerrain('runway_tarmac'),
  },
  muddy_plains: {
    id: 'muddy_plains',
    label: WORLD_TERRAIN_LABELS.muddy_plains,
    atmosphere: WORLD_TERRAIN_ATMOSPHERE.muddy_plains,
    create: () => createTerrain('muddy_plains'),
  },
  orbital_earth: {
    id: 'orbital_earth',
    label: 'Orbital Earth',
    atmosphere: ORBITAL_EARTH_ATMOSPHERE,
    create: () => createOrbitalEarthTerrain(),
  },
};

export interface BackdropRegistryEntry {
  id: RegisteredBackdropId;
  label: string;
  supportsFireMode: boolean;
  create: (options?: BackdropOptions) => BackdropResult;
}

export const BACKDROP_REGISTRY: Record<string, BackdropRegistryEntry> = {
  open_sea: {
    id: 'open_sea',
    label: WORLD_BACKDROP_LABELS.open_sea,
    supportsFireMode: false,
    create: (options) => createBackdrop('open_sea', options),
  },
  mountain_range: {
    id: 'mountain_range',
    label: WORLD_BACKDROP_LABELS.mountain_range,
    supportsFireMode: false,
    create: (options) => createBackdrop('mountain_range', options),
  },
  city_blocks: {
    id: 'city_blocks',
    label: WORLD_BACKDROP_LABELS.city_blocks,
    supportsFireMode: false,
    create: (options) => createBackdrop('city_blocks', options),
  },
  harbor_cranes: {
    id: 'harbor_cranes',
    label: WORLD_BACKDROP_LABELS.harbor_cranes,
    supportsFireMode: false,
    create: (options) => createBackdrop('harbor_cranes', options),
  },
  fuel_tanks: {
    id: 'fuel_tanks',
    label: WORLD_BACKDROP_LABELS.fuel_tanks,
    supportsFireMode: true,
    create: (options) => createBackdrop('fuel_tanks', options),
  },
  orbital_earth: {
    id: 'orbital_earth',
    label: 'Orbital Earth',
    supportsFireMode: false,
    create: () => createOrbitalEarthBackdrop(),
  },
};

export interface RegistryWorldHandle {
  group: THREE.Group;
  getTerrainType: () => RegisteredTerrainId;
  getBackdropType: () => RegisteredBackdropId;
  getFireMode: () => boolean;
  getAtmosphere: () => WorldAtmospherePreset;
  setTerrain: (terrainId: string) => void;
  setBackdrop: (backdropId: string, options?: BackdropOptions) => void;
  setFireMode: (enabled: boolean) => void;
  update: (t: number) => void;
  dispose: () => void;
}

export function createWorldFromRegistry(options: {
  terrain?: string;
  backdrop?: string;
  fireMode?: boolean;
} = {}): RegistryWorldHandle {
  const group = new THREE.Group();
  const fallbackTerrain = Object.values(TERRAIN_REGISTRY)[0];
  const fallbackBackdrop = Object.values(BACKDROP_REGISTRY)[0];

  let terrainEntry = TERRAIN_REGISTRY[options.terrain ?? 'ocean'] ?? fallbackTerrain;
  let backdropEntry = BACKDROP_REGISTRY[options.backdrop ?? 'open_sea'] ?? fallbackBackdrop;
  let fireMode = Boolean(options.fireMode);
  let lastTime = 0;

  let activeTerrain = terrainEntry.create();
  let activeBackdrop = backdropEntry.create({ fireMode });
  group.add(activeTerrain.group);
  group.add(activeBackdrop.group);

  return {
    group,
    getTerrainType: () => terrainEntry.id,
    getBackdropType: () => backdropEntry.id,
    getFireMode: () => fireMode,
    getAtmosphere: () => activeTerrain.atmosphere,
    setTerrain: (nextId: string) => {
      const nextEntry = TERRAIN_REGISTRY[nextId];
      if (!nextEntry || nextEntry.id === terrainEntry.id) return;
      group.remove(activeTerrain.group);
      activeTerrain.dispose();
      terrainEntry = nextEntry;
      activeTerrain = terrainEntry.create();
      group.add(activeTerrain.group);
      activeTerrain.update(lastTime);
    },
    setBackdrop: (nextId: string, nextOpts: BackdropOptions = {}) => {
      const nextEntry = BACKDROP_REGISTRY[nextId];
      if (!nextEntry) return;
      if (typeof nextOpts.fireMode === 'boolean') {
        fireMode = nextOpts.fireMode;
      }
      if (nextEntry.id === backdropEntry.id) {
        activeBackdrop.setFireMode(fireMode);
        return;
      }
      group.remove(activeBackdrop.group);
      activeBackdrop.dispose();
      backdropEntry = nextEntry;
      activeBackdrop = backdropEntry.create({ fireMode });
      group.add(activeBackdrop.group);
      activeBackdrop.update(lastTime);
    },
    setFireMode: (enabled: boolean) => {
      fireMode = enabled;
      activeBackdrop.setFireMode(enabled);
      activeBackdrop.update(lastTime);
    },
    update: (t: number) => {
      lastTime = t;
      activeTerrain.update(t);
      activeBackdrop.update(t);
    },
    dispose: () => {
      activeTerrain.dispose();
      activeBackdrop.dispose();
    },
  };
}

// ============================================================================
// 5. FX REGISTRY
// ============================================================================

export const FX_REGISTRY = {
  muzzleFlash: {
    id: 'muzzleFlash',
    create: createMuzzleFlashFx,
    evaluate: muzzleFlash,
  },
  tracerBurst: {
    id: 'tracerBurst',
    create: createTracerBurstFx,
    evaluate: tracerBurst,
  },
  missileTrail: {
    id: 'missileTrail',
    create: createMissileTrailFx,
    evaluate: missileTrail,
  },
  lockReticle: {
    id: 'lockReticle',
    create: createLockReticleFx,
    evaluate: lockReticle,
  },
  celExplosion: {
    id: 'celExplosion',
    create: createCelExplosionFx,
    evaluate: celExplosion,
  },
  flareVolley: {
    id: 'flareVolley',
    create: createFlareVolleyFx,
    evaluate: flareVolley,
  },
  cameraShake: {
    id: 'cameraShake',
    evaluate: cameraShake,
  },
} as const;

// ============================================================================
// 6. ACTION REGISTRY
// ============================================================================

export type ActionPresetId =
  | 'NAVAL_MISSILE_STRIKE'
  | 'AIR_DOGFIGHT_PASS'
  | 'GROUND_TANK_DUEL'
  | 'AIR_TO_GROUND_STRIKE'
  | 'CIWS_INTERCEPT'
  | 'HELI_RAID_DEPLOY'
  | 'ORBITAL_ASAT_INTERCEPT'
  | 'MINEFIELD_STEALTH_PASS'
  | 'SUB_TORPEDO_STRIKE'
  | 'HARBOR_OIL_STRIKE'
  | 'FLEET_NIGHT_ESCAPE'
  | 'FPV_DRONE_CONVOY_STRIKE'
  | 'TEL_BALLISTIC_LAUNCH'
  | 'BRIDGE_BOMBING_RUN'
  | 'AIRFIELD_SCRAMBLE_RAID'
  | 'SAM_BATTERY_AMBUSH'
  | 'ROCKET_ARTILLERY_BARRAGE'
  | 'SPAAG_DRONE_SWARM_DEFENSE'
  | 'CARRIER_CATAPULT_LAUNCH'
  | 'COOLING_TOWER_STRIKE'
  | 'ORBITAL_REENTRY_INTERCEPT'
  | 'STRAIT_TANKER_BLOCKADE'
  | 'CARRIER_FLEET_AIR_RAID'
  | 'MOUNTAIN_ARTILLERY_DUEL'
  | 'ARMOR_COLUMN_BREAKTHROUGH'
  | 'AWACS_STEALTH_INTERCEPT'
  | 'NIGHT_CARGO_AIRDROP'
  | 'COASTAL_MINE_SWEEP_DETONATION'
  | 'SUBMARINE_EMERGENCY_SURFACE'
  | 'DUAL_CRUISE_MISSILE_CITY_PASS'
  | 'KESSLER_DEBRIS_CASCADE'
  | 'TRENCH_INFANTRY_ASSAULT'
  | 'MARCHING_COLUMN_AMBUSH'
  | 'PARATROOP_NIGHT_DROP'
  | 'URBAN_SQUAD_PUSH'
  | 'HQ_WAR_ROOM_BRIEFING'
  | 'RADAR_WALL_ALERT_LOCK'
  | 'BUNKER_LAUNCH_COUNTDOWN'
  | (string & {});

export type ActionCameraMode =
  | 'auto'
  | 'orbit'
  | 'chase'
  | 'flyby'
  | 'topdown'
  | 'low_angle'
  | 'manual'
  | 'spline';

export interface ActionCameraSpec {
  mode: ActionCameraMode;
  pos?: Vec3Tuple;
  target?: Vec3Tuple;
  fov?: number;
  offsetMode?: 'world' | 'relative';
  keyframes?: CameraKeyframe[];
}

export interface ActionRegistryDefaults {
  duration: number;
  world: {
    terrain: RegisteredTerrainId;
    backdrop: RegisteredBackdropId;
    fireMode: boolean;
  };
  camera?: ActionCameraSpec;
  camoA: CamoPresetId;
  camoB: CamoPresetId;
  flagA: string;
  flagB: string;
  scaleOverride?: ActionScaleOverrideMap;
  seed: number;
}

export interface ActionRegistryEntry {
  id: ActionPresetId;
  shortLabel: string;
  title: string;
  subtitle: string;
  defaults: ActionRegistryDefaults;
  build: (ctx: ActionBeatBuildContext) => ActionBeatRuntime;
}

export const ACTION_REGISTRY: Record<string, ActionRegistryEntry> = {
  NAVAL_MISSILE_STRIKE: {
    id: 'NAVAL_MISSILE_STRIKE',
    shortLabel: 'Naval Strike',
    title: 'Naval Missile Strike',
    subtitle: 'Missile Boat launches sea-skimmer into fuel depot / target',
    defaults: {
      duration: 4.5,
      world: { terrain: 'ocean', backdrop: 'fuel_tanks', fireMode: false },
      camoA: 'naval_slate',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 1971,
    },
    build: buildNavalMissileStrikeBeat,
  },
  AIR_DOGFIGHT_PASS: {
    id: 'AIR_DOGFIGHT_PASS',
    shortLabel: 'Dogfight',
    title: 'Air Dogfight Pass',
    subtitle: 'Sweeping jet pursuit, target lock, flare decoy & airburst',
    defaults: {
      duration: 4.5,
      world: { terrain: 'snow_ridges', backdrop: 'mountain_range', fireMode: false },
      camoA: 'naval_slate',
      camoB: 'olive_drab',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 1971,
    },
    build: buildAirDogfightPassBeat,
  },
  GROUND_TANK_DUEL: {
    id: 'GROUND_TANK_DUEL',
    shortLabel: 'Tank Duel',
    title: 'Ground Tank Duel',
    subtitle: 'Turret tracking, recoil kick, AP tracer & hull shock',
    defaults: {
      duration: 4.5,
      world: { terrain: 'desert_dunes', backdrop: 'mountain_range', fireMode: false },
      camoA: 'desert_tan',
      camoB: 'olive_drab',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 1971,
    },
    build: buildGroundTankDuelBeat,
  },
  AIR_TO_GROUND_STRIKE: {
    id: 'AIR_TO_GROUND_STRIKE',
    shortLabel: 'Air Strike',
    title: 'Air-to-Ground Strike',
    subtitle: 'Strafing dive over Radar Dome & Bunker with dual ordnance',
    defaults: {
      duration: 4.5,
      world: { terrain: 'muddy_plains', backdrop: 'mountain_range', fireMode: false },
      camoA: 'urban_grey',
      camoB: 'olive_drab',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 1971,
    },
    build: buildAirToGroundStrikeBeat,
  },
  CIWS_INTERCEPT: {
    id: 'CIWS_INTERCEPT',
    shortLabel: 'CIWS',
    title: 'CIWS Intercept',
    subtitle: 'Frigate searchlight lock + rapid tracer mid-air kill',
    defaults: {
      duration: 4.5,
      world: { terrain: 'ocean', backdrop: 'open_sea', fireMode: false },
      camoA: 'naval_slate',
      camoB: 'night_stealth',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 1971,
    },
    build: buildCiwsInterceptBeat,
  },
  HELI_RAID_DEPLOY: {
    id: 'HELI_RAID_DEPLOY',
    shortLabel: 'Heli Raid',
    title: 'Heli Raid Deploy',
    subtitle: 'Chopper hover fast-rope crew deploy + APC advance',
    defaults: {
      duration: 4.5,
      world: { terrain: 'runway_tarmac', backdrop: 'city_blocks', fireMode: false },
      camoA: 'olive_drab',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 1971,
    },
    build: buildHeliRaidDeployBeat,
  },
  ORBITAL_ASAT_INTERCEPT: {
    id: 'ORBITAL_ASAT_INTERCEPT',
    shortLabel: 'Orbital ASAT',
    title: 'Orbital ASAT Intercept',
    subtitle: 'Kinetic kill vehicle pursues Recon Sat above curved Earth limb',
    defaults: {
      duration: 4.5,
      world: { terrain: 'orbital_earth', backdrop: 'orbital_earth', fireMode: false },
      camera: { mode: 'chase', fov: 44 },
      camoA: 'snow_arctic',
      camoB: 'night_stealth',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2026,
    },
    build: buildOrbitalAsatInterceptBeat,
  },
  MINEFIELD_STEALTH_PASS: {
    id: 'MINEFIELD_STEALTH_PASS',
    shortLabel: 'Minefield Pass',
    title: 'Minefield Stealth Pass',
    subtitle: '3 Missile Boats weave silently past bobbing sea mines with sonar pings',
    defaults: {
      duration: 4.5,
      world: { terrain: 'ocean', backdrop: 'open_sea', fireMode: false },
      camera: { mode: 'low_angle', fov: 36 },
      camoA: 'night_stealth',
      camoB: 'naval_slate',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 1971,
    },
    build: buildMinefieldStealthPassBeat,
  },
  SUB_TORPEDO_STRIKE: {
    id: 'SUB_TORPEDO_STRIKE',
    shortLabel: 'Sub Torpedo',
    title: 'Submarine Torpedo Strike',
    subtitle: 'Periscope-depth submarine torpedoes oil tanker with tall plume & list',
    defaults: {
      duration: 4.5,
      world: { terrain: 'ocean', backdrop: 'open_sea', fireMode: false },
      camera: { mode: 'auto', fov: 36 },
      camoA: 'night_stealth',
      camoB: 'naval_slate',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 1971,
    },
    build: buildSubTorpedoStrikeBeat,
  },
  HARBOR_OIL_STRIKE: {
    id: 'HARBOR_OIL_STRIKE',
    shortLabel: 'Harbor Strike',
    title: 'Harbor Oil Terminal Strike',
    subtitle: 'Sea-skimming missile hits fuel depot with cascading double-tank blast',
    defaults: {
      duration: 4.8,
      world: { terrain: 'ocean', backdrop: 'fuel_tanks', fireMode: false },
      camera: { mode: 'low_angle', fov: 36 },
      camoA: 'naval_slate',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 1971,
    },
    build: buildHarborOilStrikeBeat,
  },
  FLEET_NIGHT_ESCAPE: {
    id: 'FLEET_NIGHT_ESCAPE',
    shortLabel: 'Night Escape',
    title: 'Fleet Night Escape',
    subtitle: '3 Missile Boats break out toward camera as burning harbor glows behind',
    defaults: {
      duration: 4.5,
      world: { terrain: 'ocean', backdrop: 'fuel_tanks', fireMode: true },
      camera: { mode: 'low_angle', fov: 38 },
      camoA: 'naval_slate',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 1971,
    },
    build: buildFleetNightEscapeBeat,
  },
  FPV_DRONE_CONVOY_STRIKE: {
    id: 'FPV_DRONE_CONVOY_STRIKE',
    shortLabel: 'FPV Convoy',
    title: 'FPV Drone Convoy Strike',
    subtitle: 'X-frame quadcopter dives on moving supply trucks with blast & tilt',
    defaults: {
      duration: 4.5,
      world: { terrain: 'muddy_plains', backdrop: 'mountain_range', fireMode: false },
      camera: { mode: 'auto', fov: 36 },
      camoA: 'night_stealth',
      camoB: 'olive_drab',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2024,
    },
    build: buildFpvDroneConvoyStrikeExpBeat,
  },
  TEL_BALLISTIC_LAUNCH: {
    id: 'TEL_BALLISTIC_LAUNCH',
    shortLabel: 'TEL Launch',
    title: 'Ballistic TEL Launch',
    subtitle: '8x8 erector raises canister and fires vertical-to-arc ballistic plume',
    defaults: {
      duration: 4.8,
      world: { terrain: 'desert_dunes', backdrop: 'mountain_range', fireMode: false },
      camera: { mode: 'low_angle', fov: 36 },
      camoA: 'desert_tan',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2025,
    },
    build: buildTelBallisticLaunchExpBeat,
  },
  BRIDGE_BOMBING_RUN: {
    id: 'BRIDGE_BOMBING_RUN',
    shortLabel: 'Bridge Run',
    title: 'Bridge Bombing Run',
    subtitle: 'Stealth bomber drops staggered munitions across steel truss span',
    defaults: {
      duration: 4.8,
      world: { terrain: 'muddy_plains', backdrop: 'mountain_range', fireMode: false },
      camera: { mode: 'auto', fov: 38 },
      camoA: 'night_stealth',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2025,
    },
    build: buildBridgeBombingRunExpBeat,
  },
  AIRFIELD_SCRAMBLE_RAID: {
    id: 'AIRFIELD_SCRAMBLE_RAID',
    shortLabel: 'Airfield Raid',
    title: 'Airfield Scramble Raid',
    subtitle: 'Cruise missile hits hangar as fighter jet scrambles down the runway',
    defaults: {
      duration: 4.8,
      world: { terrain: 'runway_tarmac', backdrop: 'city_blocks', fireMode: false },
      camera: { mode: 'low_angle', fov: 38 },
      camoA: 'naval_slate',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2026,
    },
    build: buildAirfieldScrambleRaidExpBeat,
  },
  SAM_BATTERY_AMBUSH: {
    id: 'SAM_BATTERY_AMBUSH',
    shortLabel: 'SAM Ambush',
    title: 'SAM Battery Ambush',
    subtitle: 'Radar-guided twin vertical interceptors ambush stealth fighter with flares',
    defaults: {
      duration: 4.8,
      world: { terrain: 'desert_dunes', backdrop: 'mountain_range', fireMode: false },
      camera: { mode: 'auto', fov: 38 },
      camoA: 'desert_tan',
      camoB: 'night_stealth',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2026,
    },
    build: buildSamBatteryAmbushBeat,
  },
  ROCKET_ARTILLERY_BARRAGE: {
    id: 'ROCKET_ARTILLERY_BARRAGE',
    shortLabel: 'MLRS Barrage',
    title: 'Rocket Artillery Barrage',
    subtitle: 'Twin MLRS trucks launch rapid 6-rocket salvo across snow ridges',
    defaults: {
      duration: 4.8,
      world: { terrain: 'snow_ridges', backdrop: 'mountain_range', fireMode: false },
      camera: { mode: 'low_angle', fov: 38 },
      camoA: 'snow_arctic',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2026,
    },
    build: buildRocketArtilleryBarrageBeat,
  },
  SPAAG_DRONE_SWARM_DEFENSE: {
    id: 'SPAAG_DRONE_SWARM_DEFENSE',
    shortLabel: 'SPAAG Swarm',
    title: 'SPAAG Drone Swarm Defense',
    subtitle: 'Twin autocannon SPAAG tracks 3 FPV drones and splashes 2 mid-air',
    defaults: {
      duration: 4.6,
      world: { terrain: 'muddy_plains', backdrop: 'city_blocks', fireMode: false },
      camera: { mode: 'auto', fov: 38 },
      camoA: 'olive_drab',
      camoB: 'night_stealth',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2026,
    },
    build: buildSpaagDroneSwarmDefenseBeat,
  },
  CARRIER_CATAPULT_LAUNCH: {
    id: 'CARRIER_CATAPULT_LAUNCH',
    shortLabel: 'Catapult Launch',
    title: 'Carrier Catapult Launch',
    subtitle: 'Fighter jet rockets off angled bow deck with trailing steam plume',
    defaults: {
      duration: 4.6,
      world: { terrain: 'ocean', backdrop: 'open_sea', fireMode: false },
      camera: { mode: 'low_angle', fov: 36 },
      camoA: 'naval_slate',
      camoB: 'naval_slate',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2026,
    },
    build: buildCarrierCatapultLaunchBeat,
  },
  COOLING_TOWER_STRIKE: {
    id: 'COOLING_TOWER_STRIKE',
    shortLabel: 'Cooling Towers',
    title: 'Cooling Tower Strike',
    subtitle: 'Dual cruise missiles skim city skyline into twin hyperbolic towers',
    defaults: {
      duration: 4.8,
      world: { terrain: 'runway_tarmac', backdrop: 'city_blocks', fireMode: false },
      camera: { mode: 'low_angle', fov: 38 },
      camoA: 'naval_slate',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2026,
    },
    build: buildCoolingTowerStrikeBeat,
  },
  ORBITAL_REENTRY_INTERCEPT: {
    id: 'ORBITAL_REENTRY_INTERCEPT',
    shortLabel: 'Reentry Kill',
    title: 'Orbital Reentry Intercept',
    subtitle: 'ASAT kinetic impact shatters descending rocket into radial debris ring',
    defaults: {
      duration: 4.8,
      world: { terrain: 'orbital_earth', backdrop: 'orbital_earth', fireMode: false },
      camera: { mode: 'chase', fov: 42 },
      camoA: 'snow_arctic',
      camoB: 'night_stealth',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2027,
    },
    build: buildOrbitalReentryInterceptBeat,
  },
  STRAIT_TANKER_BLOCKADE: {
    id: 'STRAIT_TANKER_BLOCKADE',
    shortLabel: 'Strait Blockade',
    title: 'Strait Tanker Blockade',
    subtitle: 'Corvette & patrol boat box in halting oil tanker with radar ring & searchlights',
    defaults: {
      duration: 4.8,
      world: { terrain: 'ocean', backdrop: 'open_sea', fireMode: false },
      camera: { mode: 'low_angle', fov: 36 },
      camoA: 'naval_slate',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2028,
    },
    build: buildStraitTankerBlockadeBeat,
  },
  CARRIER_FLEET_AIR_RAID: {
    id: 'CARRIER_FLEET_AIR_RAID',
    shortLabel: 'Fleet Air Raid',
    title: 'Carrier Fleet Air Raid',
    subtitle: 'Carrier & destroyer fire tracers & flak at diving stealth fighters',
    defaults: {
      duration: 4.8,
      world: { terrain: 'ocean', backdrop: 'open_sea', fireMode: false },
      camera: { mode: 'auto', fov: 38 },
      camoA: 'naval_slate',
      camoB: 'night_stealth',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2028,
    },
    build: buildCarrierFleetAirRaidBeat,
  },
  MOUNTAIN_ARTILLERY_DUEL: {
    id: 'MOUNTAIN_ARTILLERY_DUEL',
    shortLabel: 'Artillery Duel',
    title: 'Mountain Artillery Duel',
    subtitle: 'Snow-ridge howitzer battery trades fire with incoming counter-battery shells',
    defaults: {
      duration: 4.8,
      world: { terrain: 'snow_ridges', backdrop: 'mountain_range', fireMode: false },
      camera: { mode: 'low_angle', fov: 38 },
      camoA: 'snow_arctic',
      camoB: 'olive_drab',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2028,
    },
    build: buildMountainArtilleryDuelBeat,
  },
  ARMOR_COLUMN_BREAKTHROUGH: {
    id: 'ARMOR_COLUMN_BREAKTHROUGH',
    shortLabel: 'Armor Push',
    title: 'Armor Column Breakthrough',
    subtitle: 'V-formation tanks & IFV push desert dunes firing into smoking bunker',
    defaults: {
      duration: 4.8,
      world: { terrain: 'desert_dunes', backdrop: 'mountain_range', fireMode: false },
      camera: { mode: 'low_angle', fov: 36 },
      camoA: 'desert_tan',
      camoB: 'olive_drab',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2028,
    },
    build: buildArmorColumnBreakthroughBeat,
  },
  AWACS_STEALTH_INTERCEPT: {
    id: 'AWACS_STEALTH_INTERCEPT',
    shortLabel: 'AWACS Vector',
    title: 'AWACS Stealth Intercept',
    subtitle: 'Spinning radome AWACS cues stealth fighter to splash inbound recon drone',
    defaults: {
      duration: 4.8,
      world: { terrain: 'runway_tarmac', backdrop: 'city_blocks', fireMode: false },
      camera: { mode: 'auto', fov: 38 },
      camoA: 'naval_slate',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2028,
    },
    build: buildAwacsStealthInterceptBeat,
  },
  NIGHT_CARGO_AIRDROP: {
    id: 'NIGHT_CARGO_AIRDROP',
    shortLabel: 'Cargo Airdrop',
    title: 'Night Cargo Airdrop',
    subtitle: 'Cargo plane drops 3 glowing chute crates onto flare-marked drop zone',
    defaults: {
      duration: 4.8,
      world: { terrain: 'muddy_plains', backdrop: 'mountain_range', fireMode: false },
      camera: { mode: 'auto', fov: 38 },
      camoA: 'olive_drab',
      camoB: 'desert_tan',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2028,
    },
    build: buildNightCargoAirdropBeat,
  },
  COASTAL_MINE_SWEEP_DETONATION: {
    id: 'COASTAL_MINE_SWEEP_DETONATION',
    shortLabel: 'Mine Sweep',
    title: 'Coastal Mine Sweep',
    subtitle: 'Corvette clears channel as twin sea mines erupt in towering white plumes',
    defaults: {
      duration: 4.8,
      world: { terrain: 'ocean', backdrop: 'harbor_cranes', fireMode: false },
      camera: { mode: 'low_angle', fov: 36 },
      camoA: 'naval_slate',
      camoB: 'night_stealth',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2028,
    },
    build: buildCoastalMineSweepDetonationBeat,
  },
  SUBMARINE_EMERGENCY_SURFACE: {
    id: 'SUBMARINE_EMERGENCY_SURFACE',
    shortLabel: 'Sub Surface',
    title: 'Submarine Emergency Surface',
    subtitle: 'Attack sub breaches steeply through ocean foam & levels flush at y = 0',
    defaults: {
      duration: 4.6,
      world: { terrain: 'ocean', backdrop: 'open_sea', fireMode: false },
      camera: { mode: 'low_angle', fov: 36 },
      camoA: 'night_stealth',
      camoB: 'naval_slate',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2028,
    },
    build: buildSubmarineEmergencySurfaceBeat,
  },
  DUAL_CRUISE_MISSILE_CITY_PASS: {
    id: 'DUAL_CRUISE_MISSILE_CITY_PASS',
    shortLabel: 'City Pass',
    title: 'Dual Cruise City Pass',
    subtitle: 'Pair of cruise missiles bank around high-rises into burning fuel terminal',
    defaults: {
      duration: 4.8,
      world: { terrain: 'ocean', backdrop: 'fuel_tanks', fireMode: false },
      camera: { mode: 'low_angle', fov: 38 },
      camoA: 'naval_slate',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2028,
    },
    build: buildDualCruiseMissileCityPassBeat,
  },
  KESSLER_DEBRIS_CASCADE: {
    id: 'KESSLER_DEBRIS_CASCADE',
    shortLabel: 'Kessler Halo',
    title: 'Kessler Debris Cascade',
    subtitle: 'Shattered recon sat sprays 24 cel-ink shards into neighboring satellite',
    defaults: {
      duration: 4.8,
      world: { terrain: 'orbital_earth', backdrop: 'orbital_earth', fireMode: false },
      camera: { mode: 'chase', fov: 42 },
      camoA: 'snow_arctic',
      camoB: 'night_stealth',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2028,
    },
    build: buildKesslerDebrisCascadeBeat,
  },
  TRENCH_INFANTRY_ASSAULT: {
    id: 'TRENCH_INFANTRY_ASSAULT',
    shortLabel: 'Trench Assault',
    title: 'Trench Infantry Assault',
    subtitle: 'Wedge squad advances behind IFV into mortar blast, crouch cover & tracers',
    defaults: {
      duration: 5.2,
      world: { terrain: 'muddy_plains', backdrop: 'mountain_range', fireMode: false },
      camera: { mode: 'low_angle', fov: 40 },
      camoA: 'olive_drab',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 1944,
    },
    build: buildTrenchInfantryAssaultBeat,
  },
  MARCHING_COLUMN_AMBUSH: {
    id: 'MARCHING_COLUMN_AMBUSH',
    shortLabel: 'Column Ambush',
    title: 'Marching Column Ambush',
    subtitle: 'Double-file column on desert road hit by flank blast & shockwave scatter',
    defaults: {
      duration: 5.0,
      world: { terrain: 'desert_dunes', backdrop: 'mountain_range', fireMode: false },
      camera: { mode: 'auto', fov: 42 },
      camoA: 'desert_tan',
      camoB: 'olive_drab',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2004,
    },
    build: buildMarchingColumnAmbushBeat,
  },
  PARATROOP_NIGHT_DROP: {
    id: 'PARATROOP_NIGHT_DROP',
    shortLabel: 'Night Drop',
    title: 'Paratroop Night Drop',
    subtitle: 'Cargo plane drops 7 swaying parachutes with flares, roll landing & fan-out',
    defaults: {
      duration: 6.0,
      world: { terrain: 'runway_tarmac', backdrop: 'open_sea', fireMode: false },
      camera: { mode: 'orbit', fov: 42 },
      camoA: 'naval_slate',
      camoB: 'night_stealth',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2026,
    },
    build: buildParatroopNightDropBeat,
  },
  URBAN_SQUAD_PUSH: {
    id: 'URBAN_SQUAD_PUSH',
    shortLabel: 'Urban Push',
    title: 'Urban Squad Push',
    subtitle: '2-team squad bounds beside tank with bouncing smoke grenade & breach blast',
    defaults: {
      duration: 5.4,
      world: { terrain: 'muddy_plains', backdrop: 'city_blocks', fireMode: false },
      camera: { mode: 'low_angle', fov: 40 },
      camoA: 'urban_grey',
      camoB: 'olive_drab',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2029,
    },
    build: buildUrbanSquadPushBeat,
  },
  HQ_WAR_ROOM_BRIEFING: {
    id: 'HQ_WAR_ROOM_BRIEFING',
    shortLabel: 'War Room HQ',
    title: 'HQ War Room Briefing',
    subtitle: 'Slow push-in over tactical holo-table as red strike arcs trace corridor',
    defaults: {
      duration: 5.2,
      world: { terrain: 'runway_tarmac', backdrop: 'city_blocks', fireMode: false },
      camera: { mode: 'auto', fov: 40 },
      camoA: 'night_stealth',
      camoB: 'urban_grey',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2030,
    },
    build: buildHqWarRoomBriefingBeat,
  },
  RADAR_WALL_ALERT_LOCK: {
    id: 'RADAR_WALL_ALERT_LOCK',
    shortLabel: 'Radar Alert',
    title: 'Radar Wall Alert Lock',
    subtitle: 'Curved command wall sweeps incoming bogeys & locks red intercept mode',
    defaults: {
      duration: 5.0,
      world: { terrain: 'runway_tarmac', backdrop: 'city_blocks', fireMode: false },
      camera: { mode: 'auto', fov: 42 },
      camoA: 'naval_slate',
      camoB: 'night_stealth',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2031,
    },
    build: buildRadarWallAlertLockBeat,
  },
  BUNKER_LAUNCH_COUNTDOWN: {
    id: 'BUNKER_LAUNCH_COUNTDOWN',
    shortLabel: 'Bunker Launch',
    title: 'Bunker Launch Countdown',
    subtitle: 'Low-angle dolly past arming console LEDs (T-03 to T-00) & sealing blast door',
    defaults: {
      duration: 5.4,
      world: { terrain: 'muddy_plains', backdrop: 'mountain_range', fireMode: false },
      camera: { mode: 'low_angle', fov: 42 },
      camoA: 'urban_grey',
      camoB: 'night_stealth',
      flagA: DEFAULT_IFF_FLAG_A,
      flagB: DEFAULT_IFF_FLAG_B,
      seed: 2032,
    },
    build: buildBunkerLaunchCountdownBeat,
  },
};

export function registerActionPreset(entry: ActionRegistryEntry): void {
  ACTION_REGISTRY[entry.id] = entry;
}

export function getRegisteredActions(): ActionRegistryEntry[] {
  return Object.values(ACTION_REGISTRY);
}

// ============================================================================
// 7. REGISTRY COUNTS & STATUS BADGE HELPER
// ============================================================================

export interface DioramaRegistryCounts {
  camos: number;
  units: number;
  terrains: number;
  backdrops: number;
  fx: number;
  actions: number;
}

export function getRegistryCounts(): DioramaRegistryCounts {
  return {
    camos: Object.keys(CAMO_REGISTRY).length,
    units: Object.keys(UNIT_REGISTRY).length,
    terrains: Object.keys(TERRAIN_REGISTRY).length,
    backdrops: Object.keys(BACKDROP_REGISTRY).length,
    fx: Object.keys(FX_REGISTRY).length,
    actions: Object.keys(ACTION_REGISTRY).length,
  };
}

export function formatRegistryCountsBadge(counts: DioramaRegistryCounts = getRegistryCounts()): string {
  return `C:${counts.camos} U:${counts.units} T:${counts.terrains} B:${counts.backdrops} A:${counts.actions}`;
}
