import * as THREE from 'three';
import {
  POLISH_INK_HEX,
  addCelMesh,
  addCelPad,
  addContactShadow,
  createBeveledBoxGeo,
  createIBeamGeo,
  createSideExtrudeProfile,
  disposePolishedGroup,
  makeDecalMat,
  makeInkMat,
  makeToonMat,
} from './dioramaPolishKit';

/**
 * Compute & Iron — Director v47 Additive Asset Pack (15 Terrain, Foliage, Wire & Debris Props)
 *
 * Upgraded with 3-band MeshToonMaterial cel-shading, beveled/faceted silhouettes,
 * real extruded I-beams, swaying reeds/pines/wires, soft contact shadow pads at
 * y = 0.008, and polygonOffset ground decals.
 *
 * Guardrails:
 *  - Pure f(t) deterministic animation (zero Math.random())
 *  - +X forward, y = 0 flush grounding
 *  - #0b1117 cel-ink outlines via EdgesGeometry
 *  - polygonOffset on ground pads/decals
 *  - Environmental props are never monumentalEligible
 */

export const V47_INK_HEX = POLISH_INK_HEX;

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
  rock: THREE.MeshToonMaterial;
  rockLight: THREE.MeshToonMaterial;
  sand: THREE.MeshToonMaterial;
  sandDark: THREE.MeshToonMaterial;
  snow: THREE.MeshToonMaterial;
  foliage: THREE.MeshToonMaterial;
  foliageLight: THREE.MeshToonMaterial;
  wood: THREE.MeshToonMaterial;
  woodDark: THREE.MeshToonMaterial;
  metal: THREE.MeshToonMaterial;
  metalRust: THREE.MeshToonMaterial;
  dark: THREE.MeshToonMaterial;
  ceramic: THREE.MeshToonMaterial;
  decal: THREE.MeshToonMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V47AssetOptions): MatSet {
  const rockHex = opts?.rockHex ?? 0x616974;
  const foliageHex = opts?.foliageHex ?? 0x3b5c3e;
  const metalHex = opts?.metalHex ?? 0x5c6674;
  const inkHex = opts?.inkHex ?? V47_INK_HEX;

  return {
    rock: makeToonMat(rockHex),
    rockLight: makeToonMat(0x7c8591),
    sand: makeToonMat(0xb39166),
    sandDark: makeToonMat(0x8d6c47),
    snow: makeToonMat(0xdce8f4),
    foliage: makeToonMat(foliageHex),
    foliageLight: makeToonMat(0x527a50),
    wood: makeToonMat(0x634832),
    woodDark: makeToonMat(0x413022),
    metal: makeToonMat(metalHex),
    metalRust: makeToonMat(0x6e4f3e),
    dark: makeToonMat(0x232933),
    ceramic: makeToonMat(0x7dd3fc),
    decal: makeDecalMat(0x2e2924),
    ink: makeInkMat(inkHex, 0.9),
  };
}

function buildAlpineBoulderCluster(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 2.8, 2.3, 0.5);
  const b1 = new THREE.DodecahedronGeometry(0.95, 0);
  b1.scale(1.18, 0.88, 0.95);
  addCelMesh(g, b1, m.rock, m.ink, { x: -0.25, y: 0.62, z: 0.08, rx: 0.18, ry: 0.4, rz: 0.1, edgeDeg: 20 });

  const b2 = new THREE.DodecahedronGeometry(0.62, 0);
  b2.scale(1.1, 0.78, 0.92);
  addCelMesh(g, b2, m.rockLight, m.ink, { x: 0.76, y: 0.36, z: -0.32, rx: 0.45, ry: 1.1, rz: 0.25, edgeDeg: 20 });

  const b3 = new THREE.DodecahedronGeometry(0.45, 0);
  b3.scale(1.05, 0.72, 1.15);
  addCelMesh(g, b3, m.rock, m.ink, { x: 0.42, y: 0.24, z: 0.68, rx: 0.12, ry: 0.8, rz: 0.35, edgeDeg: 20 });

  // Snow dust cap accents on top face
  addCelMesh(g, new THREE.CylinderGeometry(0.55, 0.72, 0.12, 6), m.snow, m.ink, {
    x: -0.28,
    y: 1.32,
    z: 0.05,
    rz: 0.12,
    edgeDeg: 26,
  });
  return () => {};
}

function buildDesertMesaOutcrop(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 4.9, 4.7, 0.48);
  // Stratified stepped hexagonal sandstone mesa with dark sedimentary bands
  addCelMesh(g, new THREE.CylinderGeometry(1.82, 2.34, 0.56, 7), m.sandDark, m.ink, { y: 0.28, ry: 0.2, edgeDeg: 22 });
  addCelMesh(g, new THREE.CylinderGeometry(1.56, 1.84, 0.32, 7), m.sand, m.ink, { x: -0.08, y: 0.72, z: 0.05, ry: 0.35, edgeDeg: 22 });
  addCelMesh(g, new THREE.CylinderGeometry(1.22, 1.54, 0.66, 7), m.sandDark, m.ink, { x: -0.18, y: 1.21, z: 0.12, ry: 0.6, edgeDeg: 22 });
  addCelMesh(g, new THREE.CylinderGeometry(0.84, 1.18, 0.42, 6), m.sand, m.ink, { x: 0.08, y: 1.75, z: -0.08, ry: 0.35, edgeDeg: 22 });
  // Fallen scree boulders at base
  addCelMesh(g, new THREE.DodecahedronGeometry(0.32, 0), m.sandDark, m.ink, { x: 1.9, y: 0.18, z: 0.9, ry: 0.5, edgeDeg: 20 });
  addCelMesh(g, new THREE.DodecahedronGeometry(0.24, 0), m.sand, m.ink, { x: -1.85, y: 0.14, z: -0.8, ry: 1.2, edgeDeg: 20 });
  return () => {};
}

function buildSnowDriftRidge(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 3.8, 1.8, 0.36);
  // Wind-sculpted extruded snowbank silhouette (zero flat box)
  const mainGeo = createSideExtrudeProfile(
    [
      [-1.78, 0],
      [-1.15, 0.58],
      [-0.25, 0.86],
      [0.65, 0.72],
      [1.35, 0.42],
      [1.82, 0],
    ],
    1.35,
    true,
  );
  addCelMesh(g, mainGeo, m.snow, m.ink, { edgeDeg: 28 });
  const crestGeo = createSideExtrudeProfile(
    [
      [-1.05, 0],
      [-0.3, 0.46],
      [0.45, 0.38],
      [1.1, 0],
    ],
    0.72,
    true,
  );
  addCelMesh(g, crestGeo, m.snow, m.ink, { x: 0.25, y: 0.38, z: 0.26, ry: 0.16, edgeDeg: 28 });
  // Exposed slate rock poke-through
  addCelMesh(g, new THREE.DodecahedronGeometry(0.36, 0), m.rock, m.ink, { x: -0.78, y: 0.26, z: 0.48, edgeDeg: 20 });
  return () => {};
}

function buildMudCraterBerm(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 3.2, 3.2, 0x2a251f, m.ink);
  // Recessed dark water/mud puddle inside shell crater
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.86, 12), makeDecalMat(0x283844, 0.92));
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.y = 0.032;
  puddle.userData.excludeFromBounds = true;
  g.add(puddle);

  // Raised jagged earthen berm wedges ringing the crater rim
  const wedgeGeo = createSideExtrudeProfile(
    [
      [-0.44, 0],
      [-0.22, 0.42],
      [0.18, 0.38],
      [0.46, 0],
    ],
    0.46,
    true,
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const scaleY = 0.72 + ((i * 7) % 4) * 0.18;
    const msh = addCelMesh(g, wedgeGeo, i % 2 === 0 ? m.woodDark : m.wood, m.ink, {
      x: Math.cos(a) * 1.16,
      y: 0,
      z: Math.sin(a) * 1.16,
      ry: -a + Math.PI / 2,
      edgeDeg: 24,
    });
    msh.scale.set(1, scaleY, 1);
  }
  return () => {};
}

function buildJaggedCliffSlab(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 3.2, 1.8, 0.52);
  // Layered faceted cliff spires instead of plain rectangles
  const slabA = createSideExtrudeProfile(
    [
      [-1.15, 0],
      [-0.92, 1.85],
      [-0.38, 2.55],
      [0.24, 2.22],
      [0.52, 0.95],
      [0.65, 0],
    ],
    0.96,
    true,
  );
  addCelMesh(g, slabA, m.rock, m.ink, { x: -0.32, y: 0, z: -0.05, ry: 0.12, edgeDeg: 22 });

  const slabB = createSideExtrudeProfile(
    [
      [-0.78, 0],
      [-0.55, 1.38],
      [0.12, 1.72],
      [0.68, 1.1],
      [0.86, 0],
    ],
    0.82,
    true,
  );
  addCelMesh(g, slabB, m.rockLight, m.ink, { x: 0.68, y: 0, z: 0.22, ry: -0.22, edgeDeg: 22 });
  return () => {};
}

function buildAlpinePineCel(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 2.3, 2.3, 0.48);
  // Root flare + bark trunk
  addCelMesh(g, new THREE.CylinderGeometry(0.14, 0.26, 0.36, 7), m.woodDark, m.ink, { y: 0.18, edgeDeg: 28 });
  addCelMesh(g, new THREE.CylinderGeometry(0.13, 0.2, 1.05, 7), m.wood, m.ink, { y: 0.72, edgeDeg: 28 });

  const crown = new THREE.Group();
  crown.position.set(0, 1.02, 0);
  addCelMesh(crown, new THREE.ConeGeometry(1.12, 1.48, 7), m.foliage, m.ink, { y: 0.62, edgeDeg: 24 });
  addCelMesh(crown, new THREE.ConeGeometry(0.88, 1.28, 7), m.foliageLight, m.ink, { y: 1.38, ry: 0.48, edgeDeg: 24 });
  addCelMesh(crown, new THREE.ConeGeometry(0.6, 1.06, 7), m.foliage, m.ink, { y: 2.12, ry: 0.2, edgeDeg: 24 });
  addCelMesh(crown, new THREE.ConeGeometry(0.32, 0.62, 6), m.foliageLight, m.ink, { y: 2.74, ry: 0.6, edgeDeg: 24 });
  g.add(crown);
  return (t: number) => {
    crown.rotation.z = Math.sin(t * 1.4) * 0.032;
    crown.rotation.x = Math.cos(t * 1.1) * 0.018;
  };
}

function buildShatteredTrunkSnag(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 1.6, 1.6, 0.45);
  addCelMesh(g, new THREE.CylinderGeometry(0.24, 0.38, 0.34, 7), m.woodDark, m.ink, { y: 0.17, edgeDeg: 26 });
  addCelMesh(g, new THREE.CylinderGeometry(0.14, 0.27, 2.02, 7), m.wood, m.ink, { y: 1.05, rz: -0.09, edgeDeg: 26 });
  // Splintered crown spikes
  addCelMesh(g, new THREE.ConeGeometry(0.08, 0.48, 4), m.woodDark, m.ink, { x: 0.04, y: 2.2, z: 0.05, rz: -0.14, edgeDeg: 22 });
  addCelMesh(g, new THREE.ConeGeometry(0.06, 0.4, 4), m.wood, m.ink, { x: 0.12, y: 2.12, z: -0.07, rz: 0.16, edgeDeg: 22 });
  // Broken limb stubs
  addCelMesh(g, new THREE.CylinderGeometry(0.05, 0.09, 0.86, 5), m.wood, m.ink, { x: 0.28, y: 1.68, z: 0.12, rx: 0.3, rz: -0.68, edgeDeg: 24 });
  addCelMesh(g, new THREE.CylinderGeometry(0.04, 0.08, 0.68, 5), m.woodDark, m.ink, { x: -0.24, y: 1.38, z: -0.14, rx: -0.35, rz: 0.74, edgeDeg: 24 });
  return () => {};
}

function buildScrubHedgeRow(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 1.4, 3.6, 0.46);
  const clumps: Array<[number, number, number, number, boolean]> = [
    [0.06, 0.36, -1.15, 0.56, false],
    [-0.08, 0.44, -0.45, 0.62, true],
    [0.08, 0.48, 0.28, 0.66, false],
    [-0.04, 0.4, 1.05, 0.58, true],
    [0.02, 0.32, 1.45, 0.42, false],
  ];
  for (const [x, y, z, r, light] of clumps) {
    const dGeo = new THREE.DodecahedronGeometry(r, 0);
    dGeo.scale(0.95, 0.82, 1.08);
    addCelMesh(g, dGeo, light ? m.foliageLight : m.foliage, m.ink, { x, y, z, ry: z * 0.9, edgeDeg: 22 });
  }
  return () => {};
}

function buildReedBankMarsh(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.2, 1.8, 0x26383e, m.ink);
  const stalks: THREE.Group[] = [];
  const specs: Array<[number, number, number, boolean]> = [
    [-0.62, 0.78, -0.25, true],
    [-0.3, 0.98, 0.22, false],
    [0.04, 0.84, -0.38, true],
    [0.32, 1.04, 0.14, true],
    [0.62, 0.72, -0.18, false],
    [-0.12, 0.92, 0.46, false],
    [0.44, 0.88, -0.42, false],
  ];
  for (const [x, h, z, cattail] of specs) {
    const sg = new THREE.Group();
    sg.position.set(x, 0.02, z);
    addCelMesh(sg, new THREE.CylinderGeometry(0.022, 0.036, h, 5), m.foliageLight, m.ink, { y: h * 0.5, edgeDeg: 30 });
    if (cattail) {
      addCelMesh(sg, new THREE.CapsuleGeometry(0.042, 0.14, 3, 6), m.woodDark, m.ink, { y: h - 0.1, edgeDeg: 34 });
    }
    g.add(sg);
    stalks.push(sg);
  }
  return (t: number) => {
    for (let i = 0; i < stalks.length; i++) {
      stalks[i].rotation.z = Math.sin(t * 1.9 + i * 0.75) * 0.095;
      stalks[i].rotation.x = Math.cos(t * 1.35 + i * 0.55) * 0.04;
    }
  };
}

function buildBlastedBranchPile(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 2.5, 1.4, 0.44);
  addCelMesh(g, new THREE.CylinderGeometry(0.085, 0.13, 2.25, 6), m.woodDark, m.ink, { x: 0, y: 0.12, z: 0.12, ry: 0.24, rz: Math.PI / 2, edgeDeg: 26 });
  addCelMesh(g, new THREE.CylinderGeometry(0.065, 0.095, 1.85, 6), m.wood, m.ink, { x: -0.18, y: 0.2, z: -0.14, rx: 0.18, ry: -0.45, rz: Math.PI / 2, edgeDeg: 26 });
  addCelMesh(g, new THREE.CylinderGeometry(0.055, 0.08, 1.55, 6), m.woodDark, m.ink, { x: 0.24, y: 0.29, z: 0.04, rx: -0.24, ry: 0.9, rz: Math.PI / 2, edgeDeg: 26 });
  addCelMesh(g, new THREE.CylinderGeometry(0.035, 0.055, 0.92, 5), m.wood, m.ink, { x: -0.52, y: 0.32, z: 0.26, rx: 0.22, ry: 0.55, rz: 1.15, edgeDeg: 26 });
  return () => {};
}

function buildDownedPowerPylon(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 4.4, 2.4, 0x2a2926, m.ink);
  // Concrete anchor pads torn at base
  addCelMesh(g, createBeveledBoxGeo(0.75, 0.34, 0.75, 0.05), m.rockLight, m.ink, { x: -1.65, y: 0.17, z: -0.55 });
  addCelMesh(g, createBeveledBoxGeo(0.75, 0.34, 0.75, 0.05), m.rockLight, m.ink, { x: -1.65, y: 0.17, z: 0.55 });

  // Collapsed lattice steel tower body resting cleanly on y = 0
  const frame = new THREE.Group();
  frame.position.set(0.1, 0.38, 0);
  frame.rotation.z = 1.44;
  addCelMesh(frame, new THREE.CylinderGeometry(0.24, 0.64, 3.8, 4), m.metal, m.ink, { ry: Math.PI / 4, edgeDeg: 22 });
  // Cross arms + ceramic insulators
  addCelMesh(frame, createBeveledBoxGeo(0.16, 0.16, 2.45, 0.025), m.dark, m.ink, { y: 1.1 });
  addCelMesh(frame, createBeveledBoxGeo(0.14, 0.14, 1.78, 0.025), m.dark, m.ink, { y: 1.72 });
  for (const z of [-1.1, 1.1]) {
    addCelMesh(frame, new THREE.CylinderGeometry(0.05, 0.05, 0.24, 6), m.ceramic, m.ink, { x: 0.16, y: 1.1, z, rz: Math.PI / 2, edgeDeg: 28 });
  }
  g.add(frame);

  // Subtle sagging wire coil on ground
  const wire = addCelMesh(g, new THREE.TorusGeometry(0.38, 0.026, 6, 14), m.dark, m.ink, { x: 1.65, y: 0.04, z: 0.62, rx: Math.PI / 2, edgeDeg: 36 });
  return (t: number) => {
    wire.rotation.z = Math.sin(t * 0.8) * 0.02;
  };
}

function buildTwistedRebarSlab(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.8, 2.1, 0x2a2926, m.ink);
  addCelMesh(g, createBeveledBoxGeo(2.15, 0.34, 1.48, 0.04), m.rockLight, m.ink, { x: -0.22, y: 0.26, rx: 0.06, ry: 0.12, rz: -0.15 });
  addCelMesh(g, createBeveledBoxGeo(0.86, 0.22, 0.72, 0.04), m.rock, m.ink, { x: 0.72, y: 0.12, z: -0.45, ry: -0.35 });
  // Bent rusty rebar rods protruding from fractured concrete face (+X)
  for (let i = -2; i <= 2; i++) {
    addCelMesh(g, new THREE.CylinderGeometry(0.024, 0.024, 1.05, 5), m.metalRust, m.ink, {
      x: 1.02,
      y: 0.28 + (i % 2) * 0.06,
      z: i * 0.26,
      ry: 0.12 * i,
      rz: Math.PI / 2 - 0.18 - i * 0.04,
      edgeDeg: 34,
    });
  }
  return () => {};
}

function buildSteelIBeamPile(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 3.6, 1.4, 0.5);
  const beamGeo = createIBeamGeo(3.25, 0.28, 0.28, 0.05, 0.055);
  addCelMesh(g, beamGeo, m.metal, m.ink, { y: 0.14, z: -0.36, ry: 0.06, edgeDeg: 24 });
  addCelMesh(g, beamGeo, m.metalRust, m.ink, { y: 0.14, z: 0.34, ry: -0.05, edgeDeg: 24 });
  addCelMesh(g, beamGeo, m.metal, m.ink, { y: 0.42, z: 0, ry: 0.14, edgeDeg: 24 });
  // Timber dunnage skids under lower beams
  addCelMesh(g, createBeveledBoxGeo(0.24, 0.08, 1.24, 0.02), m.woodDark, m.ink, { x: -1.1, y: 0.04 });
  addCelMesh(g, createBeveledBoxGeo(0.24, 0.08, 1.24, 0.02), m.woodDark, m.ink, { x: 1.1, y: 0.04 });
  return () => {};
}

function buildHangingUtilityPole(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.6, 1.6, 0x2c2924, m.ink);
  const pole = new THREE.Group();
  pole.rotation.z = -0.22;
  addCelMesh(pole, new THREE.CylinderGeometry(0.11, 0.15, 3.65, 8), m.wood, m.ink, { y: 1.82, edgeDeg: 28 });
  // Transformer can strapped below crossarm
  addCelMesh(pole, new THREE.CylinderGeometry(0.24, 0.24, 0.62, 10), m.metal, m.ink, { x: 0.28, y: 2.58, edgeDeg: 26 });
  addCelMesh(pole, createBeveledBoxGeo(0.16, 0.16, 1.72, 0.025), m.woodDark, m.ink, { y: 3.16 });
  // Ceramic insulators
  for (const z of [-0.68, 0, 0.68]) {
    addCelMesh(pole, new THREE.CylinderGeometry(0.055, 0.065, 0.2, 6), m.ceramic, m.ink, { y: 3.32, z, edgeDeg: 26 });
  }
  // Swaying snapped power line pivot
  const wirePivot = new THREE.Group();
  wirePivot.position.set(0, 3.24, 0.68);
  addCelMesh(wirePivot, new THREE.CylinderGeometry(0.022, 0.022, 1.62, 5), m.dark, m.ink, { x: 0.34, y: -0.72, rz: 0.44, edgeDeg: 34 });
  pole.add(wirePivot);
  g.add(pole);

  return (t: number) => {
    wirePivot.rotation.z = Math.sin(t * 2.2) * 0.095;
    wirePivot.rotation.x = Math.cos(t * 1.55) * 0.04;
  };
}

function buildCoiledFiberDrum(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.8, 1.7, 0x2a2d33, m.ink, 0xf59e0b);
  // Heavy wooden cable flanges with steel hub plates
  for (const z of [-0.38, 0.38]) {
    addCelMesh(g, new THREE.CylinderGeometry(0.7, 0.7, 0.11, 16), m.wood, m.ink, { y: 0.7, z, rx: Math.PI / 2, edgeDeg: 26 });
    addCelMesh(g, new THREE.CylinderGeometry(0.18, 0.18, 0.14, 8), m.metal, m.ink, { y: 0.7, z, rx: Math.PI / 2, edgeDeg: 26 });
  }
  // Ribbed wound fiber cable rings
  for (let i = -3; i <= 3; i++) {
    addCelMesh(g, new THREE.TorusGeometry(0.5, 0.06, 6, 16), i % 2 === 0 ? m.dark : m.ceramic, m.ink, {
      y: 0.7,
      z: i * 0.09,
      edgeDeg: 38,
    });
  }
  // Chamfered steel wheel chocks
  addCelMesh(g, createBeveledBoxGeo(0.24, 0.16, 0.92, 0.03), m.metalRust, m.ink, { x: -0.46, y: 0.08 });
  addCelMesh(g, createBeveledBoxGeo(0.24, 0.16, 0.92, 0.03), m.metalRust, m.ink, { x: 0.46, y: 0.08 });
  return () => {};
}

export function createTerrainPropAsset(
  kind: TerrainPropAssetKind,
  opts?: V47AssetOptions,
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
    dispose: () => disposePolishedGroup(group),
  };
}
