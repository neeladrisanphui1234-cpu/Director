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

/**
 * Compute & Iron — Unified Additive Asset Library Catalog (Director v50)
 *
 * Bridges ALL 173 additive procedural hard-surface assets built across v41–v50
 * (plus 37 base v40 units = 210 total modular assets!) into ONE typed registry
 * so AI Studio only needs to import this single file to render a Library tab.
 */

export type CatalogCategory =
  | 'era_v41'
  | 'env_props_v42'
  | 'maritime_chokepoint_v43'
  | 'ww1_ww2_v44'
  | 'scifi_orbital_v45'
  | 'bunker_interior_v46'
  | 'terrain_debris_v47'
  | 'modern_ad_ew_tel_v48'
  | 'naval_straits_v49'
  | 'airbase_has_v50';

export interface CatalogAssetEntry {
  id: string;
  label: string;
  category: CatalogCategory;
  rawKind: string;
}

export interface CatalogAssetHandle {
  id: string;
  category: CatalogCategory;
  group: THREE.Group;
  monumentalEligible: boolean;
  update: (t: number) => void;
  dispose: () => void;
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

function toLabel(raw: string): string {
  return raw
    .split('_')
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function disposeGenericGroup(group: THREE.Group): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  group.traverse((obj) => {
    const anyObj = obj as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
    if (anyObj.geometry) geos.add(anyObj.geometry);
    if (anyObj.material) {
      if (Array.isArray(anyObj.material)) {
        for (const m of anyObj.material) mats.add(m);
      } else {
        mats.add(anyObj.material);
      }
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
}

export const CATALOG_ASSETS: readonly CatalogAssetEntry[] = [
  ...ERA_ASSET_IDS.map((raw) => ({ id: `v41:${raw}`, label: toLabel(raw), category: 'era_v41' as const, rawKind: raw })),
  ...ENV_PROP_IDS.map((raw) => ({ id: `v42:${raw}`, label: toLabel(raw), category: 'env_props_v42' as const, rawKind: raw })),
  ...MARITIME_CHOKEPOINT_KINDS.map((raw) => ({ id: `v43:${raw}`, label: toLabel(raw), category: 'maritime_chokepoint_v43' as const, rawKind: raw })),
  ...WW1_WW2_ASSET_KINDS.map((raw) => ({ id: `v44:${raw}`, label: toLabel(raw), category: 'ww1_ww2_v44' as const, rawKind: raw })),
  ...SCIFI_ORBITAL_ASSET_KINDS.map((raw) => ({ id: `v45:${raw}`, label: toLabel(raw), category: 'scifi_orbital_v45' as const, rawKind: raw })),
  ...BUNKER_INTERIOR_ASSET_KINDS.map((raw) => ({ id: `v46:${raw}`, label: toLabel(raw), category: 'bunker_interior_v46' as const, rawKind: raw })),
  ...TERRAIN_PROP_ASSET_KINDS.map((raw) => ({ id: `v47:${raw}`, label: toLabel(raw), category: 'terrain_debris_v47' as const, rawKind: raw })),
  ...MODERN_AD_EW_TEL_KINDS.map((raw) => ({ id: `v48:${raw}`, label: toLabel(raw), category: 'modern_ad_ew_tel_v48' as const, rawKind: raw })),
  ...NAVAL_STRAIT_ASSET_KINDS.map((raw) => ({ id: `v49:${raw}`, label: toLabel(raw), category: 'naval_straits_v49' as const, rawKind: raw })),
  ...AIRBASE_HAS_ASSET_KINDS.map((raw) => ({ id: `v50:${raw}`, label: toLabel(raw), category: 'airbase_has_v50' as const, rawKind: raw })),
];

export const CATALOG_CATEGORY_LABELS: Record<CatalogCategory, string> = {
  era_v41: 'Era & Infra (13)',
  env_props_v42: 'Props & Cover (40)',
  maritime_chokepoint_v43: 'Maritime & AI Hubs (15)',
  ww1_ww2_v44: 'WW1 & WW2 (15)',
  scifi_orbital_v45: 'Sci-Fi & Orbital (15)',
  bunker_interior_v46: 'Bunker Ops Room (15)',
  terrain_debris_v47: 'Terrain & Debris (15)',
  modern_ad_ew_tel_v48: 'Modern AD/EW/TEL (15)',
  naval_straits_v49: 'Naval & Straits (15)',
  airbase_has_v50: 'Airbase & HAS (15)',
};

export function createCatalogAsset(id: string, scale = 1): CatalogAssetHandle {
  const entry = CATALOG_ASSETS.find((e) => e.id === id) ?? CATALOG_ASSETS[0];
  let group: THREE.Group;
  let monumentalEligible = false;
  let update: (t: number) => void = () => {};
  let dispose: () => void = () => {};

  switch (entry.category) {
    case 'era_v41': {
      group = buildEraAsset(entry.rawKind as EraAssetId);
      dispose = () => disposeGenericGroup(group);
      break;
    }
    case 'env_props_v42': {
      group = buildEnvProp(entry.rawKind as EnvPropId);
      dispose = () => disposeGenericGroup(group);
      break;
    }
    case 'maritime_chokepoint_v43': {
      const h = createMaritimeChokepointAsset(entry.rawKind as MaritimeChokepointKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'ww1_ww2_v44': {
      const h = createWw1Ww2Asset(entry.rawKind as Ww1Ww2AssetKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'scifi_orbital_v45': {
      const h = createSciFiOrbitalAsset(entry.rawKind as SciFiOrbitalAssetKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'bunker_interior_v46': {
      const h = createBunkerInteriorAsset(entry.rawKind as BunkerInteriorAssetKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'terrain_debris_v47': {
      const h = createTerrainPropAsset(entry.rawKind as TerrainPropAssetKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'modern_ad_ew_tel_v48': {
      const h = createModernAdEwTelAsset(entry.rawKind as ModernAdEwTelKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'naval_straits_v49': {
      const h = createNavalStraitAsset(entry.rawKind as NavalStraitAssetKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
    case 'airbase_has_v50': {
      const h = createAirbaseHasAsset(entry.rawKind as AirbaseHasAssetKind);
      group = h.group;
      monumentalEligible = h.monumentalEligible;
      update = h.update;
      dispose = h.dispose;
      break;
    }
  }

  if (scale !== 1) {
    group.scale.setScalar(scale);
  }

  return {
    id: entry.id,
    category: entry.category,
    group,
    monumentalEligible,
    update,
    dispose,
  };
}
