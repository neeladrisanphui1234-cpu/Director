import { createMemeHeroV55, type MemeHeroV55Kind } from './dioramaMemePropsV55';
import * as THREE from 'three';
import {
  type EraAssetId,
  buildEraAsset,
} from './dioramaEraPacks';
import {
  ENV_PROP_IDS,
  type EnvPropId,
  buildEnvProp,
} from './dioramaEnvAndProps50';
import {
  MARITIME_CHOKEPOINT_KINDS,
  type MaritimeChokepointKind,
  createMaritimeChokepointAsset,
} from './dioramaMaritimeAndChokepoint15';
import {
  WW1_WW2_ASSET_KINDS,
  type Ww1Ww2AssetKind,
  createWw1Ww2Asset,
} from './dioramaWw1Ww2Assets15';
import {
  SCIFI_ORBITAL_ASSET_KINDS,
  type SciFiOrbitalAssetKind,
  createSciFiOrbitalAsset,
} from './dioramaSciFiOrbitalAssets15';
import {
  BUNKER_INTERIOR_ASSET_KINDS,
  type BunkerInteriorAssetKind,
  createBunkerInteriorAsset,
} from './dioramaBunkerInteriors15';
import {
  TERRAIN_PROP_ASSET_KINDS,
  type TerrainPropAssetKind,
  createTerrainPropAsset,
} from './dioramaTerrainProps15';
import {
  MODERN_AD_EW_TEL_KINDS,
  type ModernAdEwTelKind,
  createModernAdEwTelAsset,
} from './dioramaModernAdEwTel15';
import {
  NAVAL_STRAIT_ASSET_KINDS,
  type NavalStraitAssetKind,
  createNavalStraitAsset,
} from './dioramaNavalStraitAssets15';
import {
  AIRBASE_HAS_ASSET_KINDS,
  type AirbaseHasAssetKind,
  createAirbaseHasAsset,
} from './dioramaAirbaseHasAssets15';
import {
  AI_GRID_CHOKEPOINT_KINDS,
  type AiGridChokepointKind,
  createAiGridChokepointAsset,
} from './dioramaAiGridChokepoint15';
import { disposePolishedGroup } from './dioramaPolishKit';
import {
  type BlackSoldierRig,
  type SoldierActionPose,
  createBlackSilSoldier,
  updateBlackSilSoldierPose,
} from './dioramaBlackSilSoldiers';
import {
  createParachuteCanopy,
  createSilhouetteSoldier,
  updateParachuteDescent,
  updateSoldierPose,
} from './dioramaSquadAssets';

/**
 * Compute & Iron — Unified Additive Asset Library Catalog (Director v52)
 *
 * Reorganizes ALL 188 polished additive hard-surface assets across v41–v52
 * (plus 37 base v40 units = 225 total modular assets) into 7 clean Domain
 * categories + 4 Era tags while preserving every legacy asset ID (`v41:...`–`v52:...`).
 */

export type CatalogCategory =
  | 'ground'
  | 'infantry'
  | 'air'
  | 'sea'
  | 'space'
  | 'interiors_hq'
  | 'ai_grid'
  | 'obstacles_props';

export type CatalogEra = 'modern' | 'ww1' | 'ww2' | 'scifi';

export type CatalogPackId =
  | 'v41'
  | 'v42'
  | 'v43'
  | 'v44'
  | 'v45'
  | 'v46'
  | 'v47'
  | 'v48'
  | 'v49'
  | 'v50'
  | 'v52'
  | 'v55'
  | 'inf';

export interface CatalogAssetEntry {
  id: string;
  label: string;
  category: CatalogCategory;
  era: CatalogEra;
  pack: CatalogPackId;
  rawKind: string;
}

export interface CatalogAssetHandle {
  id: string;
  category: CatalogCategory;
  era: CatalogEra;
  group: THREE.Group;
  monumentalEligible: boolean;
  update: (t: number) => void;
  dispose: () => void;
}

export const CATALOG_CATEGORY_ORDER: readonly CatalogCategory[] = [
  'ground',
  'infantry',
  'air',
  'sea',
  'space',
  'interiors_hq',
  'ai_grid',
  'obstacles_props',
] as const;

export const CATALOG_CATEGORY_LABELS: Record<CatalogCategory, string> = {
  ground: 'Ground',
  infantry: 'Infantry & Squads',
  air: 'Air',
  sea: 'Sea',
  space: 'Space',
  interiors_hq: 'Interiors & HQ',
  ai_grid: 'AI & Power Grid',
  obstacles_props: 'Obstacles & Props',
};

export const CATALOG_ERA_ORDER: readonly CatalogEra[] = [
  'modern',
  'ww1',
  'ww2',
  'scifi',
] as const;

export const CATALOG_ERA_LABELS: Record<CatalogEra, string> = {
  modern: 'Modern',
  ww1: 'WW1',
  ww2: 'WW2',
  scifi: 'Sci-Fi',
};

interface AssetClassification {
  category: CatalogCategory;
  era: CatalogEra;
}

const ERA_ASSET_IDS: readonly EraAssetId[] = [
  'ww1_rhomboid_tank',
  'ww1_biplane',
  'ww2_sherman_tank',
  'ww2_prop_fighter',
  'scifi_hover_tank',
  'scifi_plasma_turret',
  'scifi_drop_pod',
  'canal_lock_gate',
  'lng_tanker',
  'subsea_cable_ship',
  'server_rack_aisle',
  'euv_lithography_bay',
  'hv_substation_pylon',
];

const V41_MAP: Record<EraAssetId, AssetClassification> = {
  ww1_rhomboid_tank: { category: 'ground', era: 'ww1' },
  ww1_biplane: { category: 'air', era: 'ww1' },
  ww2_sherman_tank: { category: 'ground', era: 'ww2' },
  ww2_prop_fighter: { category: 'air', era: 'ww2' },
  scifi_hover_tank: { category: 'ground', era: 'scifi' },
  scifi_plasma_turret: { category: 'ground', era: 'scifi' },
  scifi_drop_pod: { category: 'space', era: 'scifi' },
  canal_lock_gate: { category: 'sea', era: 'modern' },
  lng_tanker: { category: 'sea', era: 'modern' },
  subsea_cable_ship: { category: 'sea', era: 'modern' },
  server_rack_aisle: { category: 'ai_grid', era: 'modern' },
  euv_lithography_bay: { category: 'ai_grid', era: 'modern' },
  hv_substation_pylon: { category: 'ai_grid', era: 'modern' },
};

const V42_OVERRIDES: Partial<Record<EnvPropId, AssetClassification>> = {
  mortar_pit: { category: 'ground', era: 'modern' },
  aa_gun_emplacement: { category: 'ground', era: 'modern' },
  radar_trailer: { category: 'ground', era: 'modern' },
  fuel_bowser_truck: { category: 'ground', era: 'modern' },
  munitions_cart: { category: 'ground', era: 'modern' },
  control_tower: { category: 'air', era: 'modern' },
  helipad_pad: { category: 'air', era: 'modern' },
  tent_command_hq: { category: 'interiors_hq', era: 'modern' },
  transformer_unit: { category: 'ai_grid', era: 'modern' },
  radio_dish_mast: { category: 'ai_grid', era: 'modern' },
  dead_tree_ww1: { category: 'obstacles_props', era: 'ww1' },
  trench_plank_section: { category: 'obstacles_props', era: 'ww1' },
  dragon_teeth_line: { category: 'obstacles_props', era: 'ww2' },
};

const V43_MAP: Record<MaritimeChokepointKind, AssetClassification> = {
  landing_craft_lcvp: { category: 'sea', era: 'modern' },
  naval_mine_moored: { category: 'sea', era: 'modern' },
  sonar_buoy_active: { category: 'sea', era: 'modern' },
  subsea_repeater_pod: { category: 'sea', era: 'modern' },
  coastal_torpedo_tube: { category: 'sea', era: 'modern' },
  gpu_server_rack: { category: 'ai_grid', era: 'modern' },
  liquid_cooling_chiller: { category: 'ai_grid', era: 'modern' },
  subsea_cable_landing_hub: { category: 'ai_grid', era: 'modern' },
  backup_diesel_gen: { category: 'ai_grid', era: 'modern' },
  microwave_relay_mast: { category: 'ai_grid', era: 'modern' },
  anti_tank_hedgehog: { category: 'obstacles_props', era: 'ww2' },
  razor_wire_coil: { category: 'obstacles_props', era: 'modern' },
  mortar_pit_sandbag: { category: 'ground', era: 'modern' },
  uav_launch_rail: { category: 'air', era: 'modern' },
  fuel_bladder_berm: { category: 'obstacles_props', era: 'modern' },
};

const V44_MAP: Record<Ww1Ww2AssetKind, AssetClassification> = {
  ww1_trench_bay_duckboard: { category: 'obstacles_props', era: 'ww1' },
  ww1_mark_v_rhomboid_tank: { category: 'ground', era: 'ww1' },
  ww1_field_howitzer_18pdr: { category: 'ground', era: 'ww1' },
  ww1_observation_periscope_post: { category: 'obstacles_props', era: 'ww1' },
  ww1_biplane_sopwith: { category: 'air', era: 'ww1' },
  ww2_regelbau_612_casemate: { category: 'obstacles_props', era: 'ww2' },
  ww2_tobruk_mg_pit: { category: 'ground', era: 'ww2' },
  ww2_dragons_teeth_row: { category: 'obstacles_props', era: 'ww2' },
  ww2_flak_88_emplacement: { category: 'ground', era: 'ww2' },
  ww2_belgian_gate_obstacle: { category: 'obstacles_props', era: 'ww2' },
  ww2_sherman_silhouette: { category: 'ground', era: 'ww2' },
  ww2_halftrack_scout: { category: 'ground', era: 'ww2' },
  ww2_bailey_bridge_span: { category: 'obstacles_props', era: 'ww2' },
  ww2_ammo_crate_stack: { category: 'obstacles_props', era: 'ww2' },
  ww2_field_radio_tent: { category: 'interiors_hq', era: 'ww2' },
};

const V45_MAP: Record<SciFiOrbitalAssetKind, AssetClassification> = {
  orbital_kinetic_rod_sat: { category: 'space', era: 'scifi' },
  stealth_dropship_vtol: { category: 'air', era: 'scifi' },
  orbital_railgun_turret: { category: 'space', era: 'scifi' },
  debris_shield_panel: { category: 'space', era: 'scifi' },
  ion_relay_beacon: { category: 'space', era: 'scifi' },
  heavy_biped_walker: { category: 'ground', era: 'scifi' },
  recon_spider_drone: { category: 'ground', era: 'scifi' },
  ugv_swarm_carrier: { category: 'ground', era: 'scifi' },
  emp_pylon_tower: { category: 'ai_grid', era: 'scifi' },
  autonomous_sentry_pod: { category: 'ground', era: 'scifi' },
  ai_command_obelisk: { category: 'ai_grid', era: 'scifi' },
  plasma_capacitor_bank: { category: 'ai_grid', era: 'scifi' },
  laser_ciws_dome: { category: 'ground', era: 'scifi' },
  quantum_cryo_pod: { category: 'ai_grid', era: 'scifi' },
  shield_generator_ring: { category: 'ai_grid', era: 'scifi' },
};

const V47_OVERRIDES: Partial<Record<TerrainPropAssetKind, AssetClassification>> = {
  shattered_trunk_snag: { category: 'obstacles_props', era: 'ww1' },
  downed_power_pylon: { category: 'ai_grid', era: 'modern' },
  hanging_utility_pole: { category: 'ai_grid', era: 'modern' },
  coiled_fiber_drum: { category: 'ai_grid', era: 'modern' },
};

const V48_OVERRIDES: Partial<Record<ModernAdEwTelKind, AssetClassification>> = {
  tethered_aerostat_winch: { category: 'air', era: 'modern' },
  mobile_command_shelter: { category: 'interiors_hq', era: 'modern' },
};

const V49_OVERRIDES: Partial<Record<NavalStraitAssetKind, AssetClassification>> = {
  carrier_jet_blast_deflector: { category: 'air', era: 'modern' },
};

function toLabel(raw: string): string {
  return raw
    .split('_')
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

export const CATALOG_ASSETS: readonly CatalogAssetEntry[] = [
  ...ERA_ASSET_IDS.map((raw) => ({
    id: `v41:${raw}`,
    label: toLabel(raw),
    ...V41_MAP[raw],
    pack: 'v41' as const,
    rawKind: raw,
  })),
  ...ENV_PROP_IDS.map((raw) => ({
    id: `v42:${raw}`,
    label: toLabel(raw),
    ...(V42_OVERRIDES[raw] ?? { category: 'obstacles_props' as const, era: 'modern' as const }),
    pack: 'v42' as const,
    rawKind: raw,
  })),
  ...MARITIME_CHOKEPOINT_KINDS.map((raw) => ({
    id: `v43:${raw}`,
    label: toLabel(raw),
    ...V43_MAP[raw],
    pack: 'v43' as const,
    rawKind: raw,
  })),
  ...WW1_WW2_ASSET_KINDS.map((raw) => ({
    id: `v44:${raw}`,
    label: toLabel(raw),
    ...V44_MAP[raw],
    pack: 'v44' as const,
    rawKind: raw,
  })),
  ...SCIFI_ORBITAL_ASSET_KINDS.map((raw) => ({
    id: `v45:${raw}`,
    label: toLabel(raw),
    ...V45_MAP[raw],
    pack: 'v45' as const,
    rawKind: raw,
  })),
  ...BUNKER_INTERIOR_ASSET_KINDS.map((raw) => ({
    id: `v46:${raw}`,
    label: toLabel(raw),
    category: 'interiors_hq' as const,
    era: 'modern' as const,
    pack: 'v46' as const,
    rawKind: raw,
  })),
  ...TERRAIN_PROP_ASSET_KINDS.map((raw) => ({
    id: `v47:${raw}`,
    label: toLabel(raw),
    ...(V47_OVERRIDES[raw] ?? { category: 'obstacles_props' as const, era: 'modern' as const }),
    pack: 'v47' as const,
    rawKind: raw,
  })),
  ...MODERN_AD_EW_TEL_KINDS.map((raw) => ({
    id: `v48:${raw}`,
    label: toLabel(raw),
    ...(V48_OVERRIDES[raw] ?? { category: 'ground' as const, era: 'modern' as const }),
    pack: 'v48' as const,
    rawKind: raw,
  })),
  ...NAVAL_STRAIT_ASSET_KINDS.map((raw) => ({
    id: `v49:${raw}`,
    label: toLabel(raw),
    ...(V49_OVERRIDES[raw] ?? { category: 'sea' as const, era: 'modern' as const }),
    pack: 'v49' as const,
    rawKind: raw,
  })),
  ...AIRBASE_HAS_ASSET_KINDS.map((raw) => ({
    id: `v50:${raw}`,
    label: toLabel(raw),
    category: 'air' as const,
    era: 'modern' as const,
    pack: 'v50' as const,
    rawKind: raw,
  })),
  ...AI_GRID_CHOKEPOINT_KINDS.map((raw) => ({
    id: `v52:${raw}`,
    label: toLabel(raw),
    category: 'ai_grid' as const,
    era: 'modern' as const,
    pack: 'v52' as const,
    rawKind: raw,
  })),
  { id: 'inf:rifleman', label: 'Rifleman (Black-Sil)', category: 'infantry' as const, era: 'modern' as const, pack: 'inf' as const, rawKind: 'rifleman' },
  { id: 'inf:rpg_at_gunner', label: 'RPG / AT Gunner', category: 'infantry' as const, era: 'modern' as const, pack: 'inf' as const, rawKind: 'rpg_at_gunner' },
  { id: 'inf:lmg_gunner', label: 'LMG Gunner', category: 'infantry' as const, era: 'modern' as const, pack: 'inf' as const, rawKind: 'lmg_gunner' },
  { id: 'inf:sniper', label: 'Sniper', category: 'infantry' as const, era: 'modern' as const, pack: 'inf' as const, rawKind: 'sniper' },
  { id: 'inf:radio_operator', label: 'Radio Operator', category: 'infantry' as const, era: 'modern' as const, pack: 'inf' as const, rawKind: 'radio_operator' },
  { id: 'inf:officer', label: 'Officer', category: 'infantry' as const, era: 'modern' as const, pack: 'inf' as const, rawKind: 'officer' },
  { id: 'inf:paratrooper', label: 'Paratrooper (Canopy)', category: 'infantry' as const, era: 'modern' as const, pack: 'inf' as const, rawKind: 'paratrooper' },
  { id: 'inf:squad_rifle_team', label: 'Rifle Fireteam (4x)', category: 'infantry' as const, era: 'modern' as const, pack: 'inf' as const, rawKind: 'squad_rifle_team' },
  { id: 'inf:squad_at_team', label: 'AT Ambush Team (3x)', category: 'infantry' as const, era: 'modern' as const, pack: 'inf' as const, rawKind: 'squad_at_team' },
  { id: 'inf:squad_silhouette_rifle', label: 'Silhouette Rifleman', category: 'infantry' as const, era: 'modern' as const, pack: 'inf' as const, rawKind: 'squad_silhouette_rifle' },
  { id: 'inf:squad_silhouette_team', label: 'Silhouette Squad (4x)', category: 'infantry' as const, era: 'modern' as const, pack: 'inf' as const, rawKind: 'squad_silhouette_team' },
  { id: 'inf:ww1_brodie_trooper', label: 'WW1 Brodie Trooper', category: 'infantry' as const, era: 'ww1' as const, pack: 'inf' as const, rawKind: 'ww1_brodie_trooper' },
  { id: 'inf:scifi_visor_trooper', label: 'Sci-Fi Visor Trooper', category: 'infantry' as const, era: 'scifi' as const, pack: 'inf' as const, rawKind: 'scifi_visor_trooper' },
  { id: 'v55:blue_porta_potty', label: 'Blue Porta-Potty (Jet)', category: 'obstacles_props' as const, era: 'modern' as const, pack: 'v55' as const, rawKind: 'blue_porta_potty' },
  { id: 'v55:ac130u_spooky', label: 'AC-130U Spooky Gunship', category: 'air' as const, era: 'modern' as const, pack: 'v55' as const, rawKind: 'ac130u_spooky' },
];

export function createCatalogAsset(id: string, scale = 1): CatalogAssetHandle {
  const entry = CATALOG_ASSETS.find((e) => e.id === id) ?? CATALOG_ASSETS[0];
  let group: THREE.Group;
  let monumentalEligible = false;
  let update: (t: number) => void = () => {};
  let dispose: () => void = () => {};

  switch (entry.pack) {
    case 'v41': {
      group = buildEraAsset(entry.rawKind as EraAssetId);
      if (typeof group.userData.update === 'function') {
        update = group.userData.update as (t: number) => void;
      }
      dispose = () => disposePolishedGroup(group);
      break;
    }
    case 'v42': {
      group = buildEnvProp(entry.rawKind as EnvPropId);
      if (typeof group.userData.update === 'function') {
        update = group.userData.update as (t: number) => void;
      }
      dispose = () => disposePolishedGroup(group);
      break;
    }
    case 'v43': {
      const h = createMaritimeChokepointAsset(entry.rawKind as MaritimeChokepointKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'v44': {
      const h = createWw1Ww2Asset(entry.rawKind as Ww1Ww2AssetKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'v45': {
      const h = createSciFiOrbitalAsset(entry.rawKind as SciFiOrbitalAssetKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'v46': {
      const h = createBunkerInteriorAsset(entry.rawKind as BunkerInteriorAssetKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'v47': {
      const h = createTerrainPropAsset(entry.rawKind as TerrainPropAssetKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'v48': {
      const h = createModernAdEwTelAsset(entry.rawKind as ModernAdEwTelKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'v49': {
      const h = createNavalStraitAsset(entry.rawKind as NavalStraitAssetKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'v50': {
      const h = createAirbaseHasAsset(entry.rawKind as AirbaseHasAssetKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'v55': {
      const h = createMemeHeroV55(entry.rawKind as MemeHeroV55Kind);
      return {
        id: entry.id,
        category: entry.category,
        era: entry.era,
        group: h.group,
        monumentalEligible: h.monumentalEligible,
        update: h.update,
        dispose: h.dispose,
      };
    }
    case 'v52': {
      const h = createAiGridChokepointAsset(entry.rawKind as AiGridChokepointKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'inf': {
      const k = entry.rawKind;
      const root = new THREE.Group();
      root.name = `infantry_${k}`;
      const rigs: BlackSoldierRig[] = [];
      const sils: THREE.Group[] = [];

      const addBlack = (
        opts: Parameters<typeof createBlackSilSoldier>[0],
        x = 0,
        z = 0,
        pose: SoldierActionPose = 'march',
      ) => {
        const rig = createBlackSilSoldier(opts);
        rig.group.position.set(x, 0, z);
        rig.group.userData.pose = pose;
        root.add(rig.group);
        rigs.push(rig);
        return rig;
      };

      if (k === 'rifleman') {
        addBlack({ helmet: 'ops_core', weapon: 'rifle', hasPlateCarrier: true });
      } else if (k === 'rpg_at_gunner') {
        addBlack({ helmet: 'ops_core', weapon: 'rpg', hasPlateCarrier: true, hasRpgPack: true }, 0, 0, 'fire_burst');
      } else if (k === 'lmg_gunner') {
        addBlack({ helmet: 'nvg_quad', weapon: 'lmg', hasPlateCarrier: true }, 0, 0, 'fire_burst');
      } else if (k === 'sniper') {
        addBlack({ helmet: 'boonie_hood', weapon: 'sniper', hasPlateCarrier: true }, 0, 0, 'crouch_cover');
      } else if (k === 'radio_operator') {
        addBlack({ helmet: 'ops_core', weapon: 'rifle', hasPlateCarrier: true, hasRadioPack: true });
      } else if (k === 'officer') {
        addBlack({ helmet: 'officer_cap', weapon: 'smg_officer', hasPlateCarrier: false });
      } else if (k === 'paratrooper') {
        const para = createParachuteCanopy(0x38bdf8, 0xd6d3d1, 1.0);
        para.soldier.userData.soldierPart = 'uniform';
        root.add(para.root);
        update = (t: number) => {
          const cycle = t % 6.0;
          updateParachuteDescent(
            para,
            cycle,
            0.0,
            2.6,
            new THREE.Vector3(-0.6, 5.2, 0),
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(1.1, 0, 0),
            1,
          );
        };
        dispose = () => disposePolishedGroup(root);
        group = root;
        break;
      } else if (k === 'squad_rifle_team') {
        addBlack({ helmet: 'officer_cap', weapon: 'smg_officer', hasPlateCarrier: false }, 0.8, 0, 'march');
        addBlack({ helmet: 'ops_core', weapon: 'rifle', hasPlateCarrier: true }, 0.1, 0.95, 'march');
        addBlack({ helmet: 'nvg_quad', weapon: 'lmg', hasPlateCarrier: true }, -0.25, -0.95, 'fire_burst');
        addBlack({ helmet: 'ops_core', weapon: 'rifle', hasPlateCarrier: true, hasRadioPack: true }, -0.9, 0.25, 'march');
      } else if (k === 'squad_at_team') {
        addBlack({ helmet: 'ops_core', weapon: 'rpg', hasPlateCarrier: true, hasRpgPack: true }, 0.55, 0, 'fire_burst');
        addBlack({ helmet: 'boonie_hood', weapon: 'sniper', hasPlateCarrier: true }, -0.35, 0.95, 'crouch_cover');
        addBlack({ helmet: 'ops_core', weapon: 'rifle', hasPlateCarrier: true, hasRadioPack: true }, -0.5, -0.95, 'march');
      } else if (k === 'squad_silhouette_rifle') {
        const s = createSilhouetteSoldier(0x38bdf8, 1.0);
        root.add(s);
        sils.push(s);
      } else if (k === 'squad_silhouette_team') {
        const offsets: Array<[number, number]> = [
          [0.75, -0.35],
          [0.2, 0.85],
          [-0.45, -0.85],
          [-0.85, 0.45],
        ];
        for (const [ox, oz] of offsets) {
          const s = createSilhouetteSoldier(0x38bdf8, 0.95);
          s.position.set(ox, 0, oz);
          root.add(s);
          sils.push(s);
        }
      } else if (k === 'ww1_brodie_trooper') {
        addBlack({ helmet: 'ww1_brodie', weapon: 'rifle', hasPlateCarrier: false });
      } else if (k === 'scifi_visor_trooper') {
        addBlack({ helmet: 'scifi_visor', weapon: 'rail_carbine', hasPlateCarrier: true });
      }

      if (rigs.length > 0) {
        update = (t: number) => {
          for (let i = 0; i < rigs.length; i++) {
            const pose = (rigs[i].group.userData.pose as SoldierActionPose) ?? 'march';
            updateBlackSilSoldierPose(rigs[i], pose, t, i * 1.3);
          }
        };
      } else if (sils.length > 0) {
        update = (t: number) => {
          for (let i = 0; i < sils.length; i++) {
            updateSoldierPose(sils[i], i % 2 === 0 ? 'march' : 'fire_burst', t * 6.5 + i * 1.1, {
              recoil: Math.max(0, Math.sin(t * 14 + i)),
            });
          }
        };
      }
      dispose = () => {
        for (const r of rigs) r.dispose();
        disposePolishedGroup(root);
      };
      group = root;
      break;
    }
  }

  if (scale !== 1) {
    group.scale.setScalar(scale);
  }

  return {
    id: entry.id,
    category: entry.category,
    era: entry.era,
    group,
    monumentalEligible,
    update,
    dispose,
  };
}
