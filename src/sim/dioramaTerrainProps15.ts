import * as THREE from 'three';

/**
 * Compute & Iron — Director v47 Additive Asset Pack (15 Terrain, Foliage, Wire & Debris Props)
 *
 * Categories (5 each):
 *  - Terrain & Rock Formations:
 *      alpine_boulder_cluster, desert_mesa_outcrop, snow_drift_ridge,
 *      mud_crater_berm, jagged_cliff_slab
 *  - Stylized Foliage & Cover:
 *      alpine_pine_cel, shattered_trunk_snag, scrub_hedge_row,
 *      reed_bank_marsh, blasted_branch_pile
 *  - Wire, Cable & Urban Metal Debris:
 *      downed_power_pylon, twisted_rebar_slab, steel_i_beam_pile,
 *      hanging_utility_pole, coiled_fiber_drum
 *
 * Guardrails:
 *  - Pure f(t) deterministic animation (zero Math dot random)
 *  - +X forward, y = 0 flush
 *  - #0b1117 cel-ink outlines via EdgesGeometry
 *  - polygonOffset on ground pads/decals
 *  - Environmental props are never monumentalEligible
 */

export const V47_INK_HEX = 0x0b1117;

export type TerrainPropAssetKind =
  | 'alpine_boulder_cluster'
  | 'desert_mesa_outcrop'
  | 'snow_drift_ridge'
  | 'mud_crater_berm'
  | 'jagged_cliff_slab'
  | 'alpine_pine_cel'
  | 'shattered_trunk_snag'
  | 'scrub_hedge_row'
  | 'reed_bank_marsh'
  | 'blasted_branch_pile'
  | 'downed_power_pylon'
  | 'twisted_rebar_slab'
  | 'steel_i_beam_pile'
  | 'hanging_utility_pole'
  | 'coiled_fiber_drum';

export const TERRAIN_PROP_ASSET_KINDS: readonly TerrainPropAssetKind[] = [
  'alpine_boulder_cluster',
  'desert_mesa_outcrop',
  'snow_drift_ridge',
  'mud_crater_berm',
  'jagged_cliff_slab',
  'alpine_pine_cel',
  'shattered_trunk_snag',
  'scrub_hedge_row',
  'reed_bank_marsh',
  'blasted_branch_pile',
  'downed_power_pylon',
  'twisted_rebar_slab',
  'steel_i_beam_pile',
  'hanging_utility_pole',
  'coiled_fiber_drum',
] as const;

export interface V47AssetOptions {
  rockHex?: number;
  foliageHex?: number;
  metalHex?: number;
  inkHex?: number;
  scale?: number;
}

export interface V47AssetHandle {
  kind: TerrainPropAssetKind;
  group: THREE.Group;
  monumentalEligible: boolean;
  update: (t: number) => void;
  dispose: () => void;
}

interface MatSet {
  rock: THREE.MeshStandardMaterial;
  sand: THREE.MeshStandardMaterial;
  snow: THREE.MeshStandardMaterial;
  foliage: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  decal: THREE.MeshStandardMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V47AssetOptions): MatSet {
  const rockHex = opts?.rockHex ?? 0x616770;
  const foliageHex = opts?.foliageHex ?? 0x3b593c;
  const metalHex = opts?.metalHex ?? 0x5c6470;
  const inkHex = opts?.inkHex ?? V47_INK_HEX;

  return {
    rock: new THREE.MeshStandardMaterial({ color: rockHex, roughness: 0.94, metalness: 0.04 }),
    sand: new THREE.MeshStandardMaterial({ color: 0xa68961, roughness: 0.95, metalness: 0.02 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xdce6f0, roughness: 0.88, metalness: 0.02 }),
    foliage: new THREE.MeshStandardMaterial({ color: foliageHex, roughness: 0.9, metalness: 0.02 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x57412e, roughness: 0.92, metalness: 0.03 }),
    metal: new THREE.MeshStandardMaterial({ color: metalHex, roughness: 0.58, metalness: 0.5 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x22262d, roughness: 0.86, metalness: 0.25 }),
    decal: new THREE.MeshStandardMaterial({
      color: 0x2d2924,
      roughness: 0.96,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
    ink: new THREE.LineBasicMaterial({ color: inkHex, transparent: true, opacity: 0.86 }),
  };
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  ink: THREE.LineBasicMaterial,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  edgeDeg = 26
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, edgeDeg), ink));
  parent.add(mesh);
  return mesh;
}

function addPad(
  parent: THREE.Object3D,
  w: number,
  d: number,
  mat: THREE.Material,
  ink: THREE.LineBasicMaterial
): THREE.Mesh {
  return addPart(parent, new THREE.BoxGeometry(w, 0.03, d), mat, ink, 0, 0.015, 0, 0, 0, 0, 45);
}

function disposeGroup(group: THREE.Group): void {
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

function buildAlpineBoulderCluster(g: THREE.Group, m: MatSet): (t: number) => void {
  addPart(g, new THREE.DodecahedronGeometry(0.92, 0), m.rock, m.ink, -0.25, 0.56, 0.1, 0.2, 0.4, 0.1, 20);
  addPart(g, new THREE.DodecahedronGeometry(0.58, 0), m.rock, m.ink, 0.72, 0.36, -0.32, 0.5, 1.1, 0.3, 20);
  addPart(g, new THREE.DodecahedronGeometry(0.42, 0), m.rock, m.ink, 0.42, 0.24, 0.65, 0.1, 0.8, 0.4, 20);
  return () => {};
}

function buildDesertMesaOutcrop(g: THREE.Group, m: MatSet): (t: number) => void {
  // Stepped flat-top sandstone bluff
  addPart(g, new THREE.CylinderGeometry(1.75, 2.25, 0.68, 7), m.sand, m.ink, 0, 0.34, 0, 0, 0.2, 0, 22);
  addPart(g, new THREE.CylinderGeometry(1.18, 1.55, 0.82, 7), m.sand, m.ink, -0.18, 1.09, 0.12, 0, 0.6, 0, 22);
  addPart(g, new THREE.CylinderGeometry(0.75, 0.96, 0.46, 6), m.sand, m.ink, 0.12, 1.72, -0.1, 0, 0.35, 0, 22);
  return () => {};
}

function buildSnowDriftRidge(g: THREE.Group, m: MatSet): (t: number) => void {
  addPart(g, new THREE.BoxGeometry(3.4, 0.36, 1.35), m.snow, m.ink, 0, 0.18, 0, 0, 0, 0, 32);
  addPart(g, new THREE.ConeGeometry(0.95, 0.68, 5), m.snow, m.ink, -0.65, 0.52, 0.08, 0, 0.5, 0.18, 26);
  addPart(g, new THREE.ConeGeometry(0.78, 0.56, 5), m.snow, m.ink, 0.72, 0.46, -0.12, 0, 1.1, -0.2, 26);
  return () => {};
}

function buildMudCraterBerm(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 3.0, 3.0, m.decal, m.ink);
  // Ring of raised earthen berm chunks around shell crater center
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const h = i % 2 === 0 ? 0.36 : 0.28;
    addPart(
      g,
      new THREE.BoxGeometry(0.86, h, 0.54),
      m.wood,
      m.ink,
      Math.cos(a) * 1.12,
      h / 2,
      Math.sin(a) * 1.12,
      0,
      -a + Math.PI / 2,
      0.14
    );
  }
  return () => {};
}

function buildJaggedCliffSlab(g: THREE.Group, m: MatSet): (t: number) => void {
  addPart(g, new THREE.BoxGeometry(1.85, 2.2, 0.95), m.rock, m.ink, -0.35, 1.1, 0, 0, 0.15, -0.12);
  addPart(g, new THREE.BoxGeometry(1.25, 1.45, 0.85), m.rock, m.ink, 0.72, 0.725, 0.18, 0, -0.2, 0.08);
  return () => {};
}

function buildAlpinePineCel(g: THREE.Group, m: MatSet): (t: number) => void {
  addPart(g, new THREE.CylinderGeometry(0.14, 0.2, 1.1, 7), m.wood, m.ink, 0, 0.55, 0);
  const crown = new THREE.Group();
  crown.position.set(0, 1.0, 0);
  addPart(crown, new THREE.ConeGeometry(1.05, 1.45, 6), m.foliage, m.ink, 0, 0.62, 0);
  addPart(crown, new THREE.ConeGeometry(0.82, 1.25, 6), m.foliage, m.ink, 0, 1.38, 0, 0, 0.5, 0);
  addPart(crown, new THREE.ConeGeometry(0.56, 1.02, 6), m.foliage, m.ink, 0, 2.08, 0, 0, 0.2, 0);
  g.add(crown);
  return (t: number) => {
    crown.rotation.z = Math.sin(t * 1.4) * 0.025;
  };
}

function buildShatteredTrunkSnag(g: THREE.Group, m: MatSet): (t: number) => void {
  addPart(g, new THREE.CylinderGeometry(0.16, 0.28, 1.95, 7), m.wood, m.ink, 0, 0.975, 0, 0, 0, -0.1);
  addPart(g, new THREE.BoxGeometry(0.14, 0.78, 0.14), m.wood, m.ink, 0.24, 1.75, 0.12, 0.35, 0, -0.65);
  addPart(g, new THREE.BoxGeometry(0.12, 0.62, 0.12), m.wood, m.ink, -0.22, 1.48, -0.14, -0.4, 0, 0.72);
  return () => {};
}

function buildScrubHedgeRow(g: THREE.Group, m: MatSet): (t: number) => void {
  addPart(g, new THREE.BoxGeometry(0.92, 0.68, 3.2), m.foliage, m.ink, 0, 0.34, 0);
  addPart(g, new THREE.DodecahedronGeometry(0.52, 0), m.foliage, m.ink, 0.08, 0.64, -0.95, 0, 0.3, 0, 22);
  addPart(g, new THREE.DodecahedronGeometry(0.48, 0), m.foliage, m.ink, -0.06, 0.6, 0.15, 0, 0.8, 0, 22);
  addPart(g, new THREE.DodecahedronGeometry(0.5, 0), m.foliage, m.ink, 0.05, 0.62, 1.05, 0, 1.2, 0, 22);
  return () => {};
}

function buildReedBankMarsh(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.0, 1.6, m.decal, m.ink);
  const stalks: THREE.Mesh[] = [];
  const offsets: Array<[number, number, number]> = [
    [-0.55, 0.65, -0.25], [-0.25, 0.82, 0.2], [0.05, 0.74, -0.35],
    [0.32, 0.88, 0.12], [0.58, 0.62, -0.18], [-0.1, 0.78, 0.42],
  ];
  for (const [x, h, z] of offsets) {
    stalks.push(addPart(g, new THREE.CylinderGeometry(0.025, 0.035, h, 5), m.foliage, m.ink, x, h / 2, z));
  }
  return (t: number) => {
    for (let i = 0; i < stalks.length; i++) {
      stalks[i].rotation.z = Math.sin(t * 1.9 + i * 0.7) * 0.08;
    }
  };
}

function buildBlastedBranchPile(g: THREE.Group, m: MatSet): (t: number) => void {
  addPart(g, new THREE.CylinderGeometry(0.09, 0.12, 2.1, 6), m.wood, m.ink, 0, 0.12, 0.1, 0, 0.25, Math.PI / 2);
  addPart(g, new THREE.CylinderGeometry(0.07, 0.09, 1.75, 6), m.wood, m.ink, -0.18, 0.2, -0.12, 0.22, -0.45, Math.PI / 2);
  addPart(g, new THREE.CylinderGeometry(0.06, 0.08, 1.45, 6), m.wood, m.ink, 0.24, 0.28, 0.04, -0.3, 0.9, Math.PI / 2);
  return () => {};
}

function buildDownedPowerPylon(g: THREE.Group, m: MatSet): (t: number) => void {
  // Collapsed steel lattice pylon resting at y = 0
  addPad(g, 4.2, 2.0, m.decal, m.ink);
  const frame = new THREE.Group();
  frame.position.set(-0.2, 0.34, 0);
  frame.rotation.z = 1.42;
  addPart(frame, new THREE.CylinderGeometry(0.24, 0.62, 3.8, 4), m.metal, m.ink, 0, 0, 0, 0, Math.PI / 4, 0);
  addPart(frame, new THREE.BoxGeometry(0.14, 0.14, 2.25), m.dark, m.ink, 0, 1.15, 0);
  addPart(frame, new THREE.BoxGeometry(0.12, 0.12, 1.65), m.dark, m.ink, 0, 1.72, 0);
  g.add(frame);
  return () => {};
}

function buildTwistedRebarSlab(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.6, 2.0, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(2.1, 0.34, 1.45), m.rock, m.ink, -0.15, 0.26, 0, 0.08, 0.12, -0.18);
  // Exposed bent rebar rods protruding from concrete edge (+X)
  for (let i = -2; i <= 2; i++) {
    addPart(g, new THREE.CylinderGeometry(0.025, 0.025, 0.95, 5), m.dark, m.ink, 1.08, 0.28, i * 0.26, 0, 0.1 * i, Math.PI / 2 - 0.18);
  }
  return () => {};
}

function buildSteelIBeamPile(g: THREE.Group, m: MatSet): (t: number) => void {
  for (const [y, z, ry] of [
    [0.14, -0.34, 0.06],
    [0.14, 0.34, -0.04],
    [0.42, 0, 0.14],
  ] as const) {
    const beam = new THREE.Group();
    beam.position.set(0, y, z);
    beam.rotation.y = ry;
    addPart(beam, new THREE.BoxGeometry(3.2, 0.08, 0.32), m.metal, m.ink, 0, 0.1, 0);
    addPart(beam, new THREE.BoxGeometry(3.2, 0.08, 0.32), m.metal, m.ink, 0, -0.1, 0);
    addPart(beam, new THREE.BoxGeometry(3.2, 0.18, 0.08), m.dark, m.ink, 0, 0, 0);
    g.add(beam);
  }
  return () => {};
}

function buildHangingUtilityPole(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.4, 1.4, m.decal, m.ink);
  const pole = new THREE.Group();
  pole.rotation.z = -0.22;
  addPart(pole, new THREE.CylinderGeometry(0.11, 0.14, 3.6, 8), m.wood, m.ink, 0, 1.8, 0);
  addPart(pole, new THREE.BoxGeometry(0.14, 0.14, 1.65), m.wood, m.ink, 0, 3.1, 0);
  // Insulators
  for (const z of [-0.65, 0, 0.65]) {
    addPart(pole, new THREE.CylinderGeometry(0.05, 0.05, 0.18, 6), m.metal, m.ink, 0, 3.24, z);
  }
  // Snapped dangling wire line
  const wire = addPart(pole, new THREE.CylinderGeometry(0.02, 0.02, 1.55, 5), m.dark, m.ink, 0.36, 2.52, 0.65, 0, 0, 0.48);
  g.add(pole);
  return (t: number) => {
    wire.rotation.z = 0.48 + Math.sin(t * 2.1) * 0.08;
  };
}

function buildCoiledFiberDrum(g: THREE.Group, m: MatSet): (t: number) => void {
  // Heavy subsea/field fiber-optic cable spool
  addPad(g, 1.6, 1.6, m.decal, m.ink);
  addPart(g, new THREE.CylinderGeometry(0.68, 0.68, 0.1, 14), m.wood, m.ink, 0, 0.68, -0.36, Math.PI / 2, 0, 0);
  addPart(g, new THREE.CylinderGeometry(0.68, 0.68, 0.1, 14), m.wood, m.ink, 0, 0.68, 0.36, Math.PI / 2, 0, 0);
  addPart(g, new THREE.CylinderGeometry(0.52, 0.52, 0.62, 12), m.dark, m.ink, 0, 0.68, 0, Math.PI / 2, 0, 0);
  // Wheel chocks
  addPart(g, new THREE.BoxGeometry(0.24, 0.16, 0.88), m.metal, m.ink, -0.45, 0.08, 0);
  addPart(g, new THREE.BoxGeometry(0.24, 0.16, 0.88), m.metal, m.ink, 0.45, 0.08, 0);
  return () => {};
}

export function createTerrainPropAsset(
  kind: TerrainPropAssetKind,
  opts?: V47AssetOptions
): V47AssetHandle {
  const group = new THREE.Group();
  group.name = `v47_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};

  switch (kind) {
    case 'alpine_boulder_cluster':
      update = buildAlpineBoulderCluster(group, mats);
      break;
    case 'desert_mesa_outcrop':
      update = buildDesertMesaOutcrop(group, mats);
      break;
    case 'snow_drift_ridge':
      update = buildSnowDriftRidge(group, mats);
      break;
    case 'mud_crater_berm':
      update = buildMudCraterBerm(group, mats);
      break;
    case 'jagged_cliff_slab':
      update = buildJaggedCliffSlab(group, mats);
      break;
    case 'alpine_pine_cel':
      update = buildAlpinePineCel(group, mats);
      break;
    case 'shattered_trunk_snag':
      update = buildShatteredTrunkSnag(group, mats);
      break;
    case 'scrub_hedge_row':
      update = buildScrubHedgeRow(group, mats);
      break;
    case 'reed_bank_marsh':
      update = buildReedBankMarsh(group, mats);
      break;
    case 'blasted_branch_pile':
      update = buildBlastedBranchPile(group, mats);
      break;
    case 'downed_power_pylon':
      update = buildDownedPowerPylon(group, mats);
      break;
    case 'twisted_rebar_slab':
      update = buildTwistedRebarSlab(group, mats);
      break;
    case 'steel_i_beam_pile':
      update = buildSteelIBeamPile(group, mats);
      break;
    case 'hanging_utility_pole':
      update = buildHangingUtilityPole(group, mats);
      break;
    case 'coiled_fiber_drum':
      update = buildCoiledFiberDrum(group, mats);
      break;
  }

  if (opts?.scale && opts.scale !== 1) {
    group.scale.setScalar(opts.scale);
  }

  return {
    kind,
    group,
    monumentalEligible: false,
    update,
    dispose: () => disposeGroup(group),
  };
}
