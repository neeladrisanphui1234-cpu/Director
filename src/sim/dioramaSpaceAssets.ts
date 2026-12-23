import * as THREE from 'three';
import {
  CamoPalette,
  CamoPresetId,
  DIORAMA_AMBER_HEX,
  DIORAMA_INK_HEX,
  disposeSeaAssetGroup,
  resolveCamoPalette,
  Vec3Tuple,
} from './dioramaSeaAssets';
import type {
  BackdropResult,
  TerrainResult,
  WorldAtmospherePreset,
} from './dioramaWorldAssets';

export type SpaceAssetKind =
  | 'recon_satellite'
  | 'orbital_rocket'
  | 'asat_interceptor'
  | 'space_station_module';

export interface SpaceAssetResult {
  kind: SpaceAssetKind;
  group: THREE.Group;
  noseAnchor: Vec3Tuple;
  tailAnchor: Vec3Tuple;
  weaponAnchor: Vec3Tuple;
  flameAnchor?: THREE.Object3D;
  flameAnchorPos?: Vec3Tuple;
  dishNode?: THREE.Group;
  solarWings?: THREE.Group[];
  exhaustNodes?: THREE.Mesh[];
  animateAt: (t: number, active?: boolean) => void;
}

export const disposeSpaceAssetGroup = disposeSeaAssetGroup;

export const ORBITAL_EARTH_ATMOSPHERE: WorldAtmospherePreset = {
  skyTopHex: 0x030710,
  skyMidHex: 0x06101d,
  skyHorizonHex: 0x0a1c2e,
  fogHex: 0x06101d,
  fogDensity: 0.0018,
  hemiSkyHex: 0x6ac6ff,
  hemiGroundHex: 0x0d2838,
  keyHex: 0xebf7ff,
  keyIntensity: 1.75,
};

interface SpaceMats {
  hull: THREE.MeshStandardMaterial;
  hullLight: THREE.MeshStandardMaterial;
  deck: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  goldFoil: THREE.MeshStandardMaterial;
  solarCell: THREE.MeshStandardMaterial;
  lensGlass: THREE.MeshStandardMaterial;
  amberLight: THREE.MeshBasicMaterial;
  cyanGlow: THREE.MeshBasicMaterial;
  flag: THREE.MeshStandardMaterial;
  inkEdges: THREE.LineBasicMaterial;
}

function createMaterials(
  camoInput: CamoPresetId | CamoPalette,
  flagColor: THREE.ColorRepresentation,
): SpaceMats {
  const palette = resolveCamoPalette(camoInput);
  const hullColor = new THREE.Color(palette.hull);
  const hullLightColor = hullColor.clone().lerp(new THREE.Color(0xffffff), 0.16);
  const deckColor = new THREE.Color(palette.deck);
  const accentColor = new THREE.Color(palette.accent);

  return {
    hull: new THREE.MeshStandardMaterial({
      color: hullColor,
      roughness: 0.72,
      metalness: 0.2,
      flatShading: true,
    }),
    hullLight: new THREE.MeshStandardMaterial({
      color: hullLightColor,
      roughness: 0.68,
      metalness: 0.18,
      flatShading: true,
    }),
    deck: new THREE.MeshStandardMaterial({
      color: deckColor,
      roughness: 0.82,
      metalness: 0.14,
      flatShading: true,
    }),
    accent: new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.18,
      roughness: 0.56,
      metalness: 0.16,
      flatShading: true,
    }),
    goldFoil: new THREE.MeshStandardMaterial({
      color: 0xe3a832,
      emissive: 0x3b2404,
      emissiveIntensity: 0.24,
      roughness: 0.38,
      metalness: 0.68,
      flatShading: true,
    }),
    solarCell: new THREE.MeshStandardMaterial({
      color: 0x102847,
      emissive: 0x0b2547,
      emissiveIntensity: 0.3,
      roughness: 0.34,
      metalness: 0.45,
      flatShading: true,
    }),
    lensGlass: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x1d7bb8,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.7,
      flatShading: true,
    }),
    amberLight: new THREE.MeshBasicMaterial({ color: DIORAMA_AMBER_HEX }),
    cyanGlow: new THREE.MeshBasicMaterial({ color: 0x5bc0ff }),
    flag: new THREE.MeshStandardMaterial({
      color: new THREE.Color(flagColor),
      emissive: new THREE.Color(flagColor),
      emissiveIntensity: 0.18,
      roughness: 0.6,
      metalness: 0.1,
      side: THREE.DoubleSide,
      flatShading: true,
    }),
    inkEdges: new THREE.LineBasicMaterial({
      color: DIORAMA_INK_HEX,
      transparent: true,
      opacity: 0.92,
    }),
  };
}

function addOutlinedMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  edgeMaterial: THREE.LineBasicMaterial,
  thresholdAngle = 22,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  const edgesGeo = new THREE.EdgesGeometry(geometry, thresholdAngle);
  const edges = new THREE.LineSegments(edgesGeo, edgeMaterial);
  mesh.add(edges);
  parent.add(mesh);
  return mesh;
}

function createThrusterFlameCone(length: number, radius: number, colorHex = DIORAMA_AMBER_HEX): THREE.Mesh {
  const geo = new THREE.ConeGeometry(radius, length, 10);
  geo.rotateZ(Math.PI / 2);
  geo.translate(-length * 0.5, 0, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.excludeFromBounds = true;
  return mesh;
}

function buildSolarWing(
  mats: SpaceMats,
  lengthZ: number,
  chordX: number,
  segments = 3,
): THREE.Group {
  const wing = new THREE.Group();
  const boomGeo = new THREE.CylinderGeometry(0.045, 0.045, lengthZ, 6);
  boomGeo.rotateX(Math.PI / 2);
  boomGeo.translate(0, 0, lengthZ * 0.5);
  addOutlinedMesh(wing, boomGeo, mats.hullLight, mats.inkEdges);

  const panelLen = (lengthZ - 0.35) / segments;
  const panelGeo = new THREE.BoxGeometry(chordX, 0.045, panelLen * 0.88);
  for (let i = 0; i < segments; i++) {
    const cz = 0.35 + panelLen * (i + 0.5);
    addOutlinedMesh(wing, panelGeo, mats.solarCell, mats.inkEdges, 24).position.set(0, 0, cz);
  }
  return wing;
}

/**
 * 1. createReconSatellite(camo, flagColor)
 * Optical reconnaissance satellite (+X telescope barrel & lens, octagonal gold-foil bus,
 * twin articulated solar array wings along ±Z, steerable dish antenna).
 */
export function createReconSatellite(
  camo: CamoPresetId | CamoPalette = 'snow_arctic',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): SpaceAssetResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Octagonal crinkled-look gold foil thermal bus
  const busGeo = new THREE.CylinderGeometry(0.58, 0.58, 1.35, 8);
  busGeo.rotateZ(-Math.PI / 2);
  addOutlinedMesh(group, busGeo, mats.goldFoil, mats.inkEdges, 18);

  // Rear propulsion collar (-X) + thruster nozzle
  const aftRing = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.52, 0.44, 0.42, 8),
    mats.deck,
    mats.inkEdges,
  );
  aftRing.rotation.z = -Math.PI / 2;
  aftRing.position.set(-0.88, 0, 0);

  const noz = addOutlinedMesh(
    group,
    new THREE.ConeGeometry(0.22, 0.34, 8),
    mats.hull,
    mats.inkEdges,
  );
  noz.rotation.z = -Math.PI / 2;
  noz.position.set(-1.2, 0, 0);

  // Forward optical telescope tube & sunshade baffle (+X)
  const tube = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.42, 0.48, 1.15, 10),
    mats.hullLight,
    mats.inkEdges,
  );
  tube.rotation.z = -Math.PI / 2;
  tube.position.set(1.2, 0, 0);

  const shroud = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.48, 0.44, 0.36, 10),
    mats.deck,
    mats.inkEdges,
  );
  shroud.rotation.z = -Math.PI / 2;
  shroud.position.set(1.88, 0, 0);

  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.06, 12),
    mats.lensGlass,
  );
  lens.rotation.z = -Math.PI / 2;
  lens.position.set(2.04, 0, 0);
  group.add(lens);

  // IFF transponder collar stripe + amber status beacon
  const badge = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(0.45, 0.1, 0.45),
    mats.flag,
    mats.inkEdges,
  );
  badge.position.set(0.1, 0.62, 0);

  // Twin articulated solar wings (±Z)
  const solarWings: THREE.Group[] = [];
  for (const signZ of [-1, 1] as const) {
    const wing = buildSolarWing(mats, 2.45, 0.88, 3);
    wing.position.set(-0.15, 0, signZ * 0.54);
    if (signZ < 0) wing.rotation.y = Math.PI;
    group.add(wing);
    solarWings.push(wing);
  }

  // High-gain steerable dish antenna (`dishNode`)
  const dishNode = new THREE.Group();
  dishNode.position.set(-0.35, -0.64, 0);
  group.add(dishNode);

  const dishStem = addOutlinedMesh(
    dishNode,
    new THREE.CylinderGeometry(0.05, 0.06, 0.28, 6),
    mats.hullLight,
    mats.inkEdges,
  );
  dishStem.position.set(0, -0.1, 0);

  const dishCup = addOutlinedMesh(
    dishNode,
    new THREE.CylinderGeometry(0.44, 0.12, 0.2, 10),
    mats.hull,
    mats.inkEdges,
  );
  dishCup.position.set(0, -0.28, 0);

  const animateAt = (t: number, active = true) => {
    if (!active) return;
    solarWings.forEach((w, idx) => {
      w.rotation.z = Math.sin(t * 0.55 + idx * 0.4) * 0.18;
    });
    dishNode.rotation.z = Math.sin(t * 1.1) * 0.25;
  };

  return {
    kind: 'recon_satellite',
    group,
    noseAnchor: [2.08, 0, 0],
    tailAnchor: [-1.36, 0, 0],
    weaponAnchor: [2.08, 0, 0],
    dishNode,
    solarWings,
    animateAt,
  };
}

/**
 * 2. createOrbitalRocket(camo, flagColor)
 * Multi-stage orbital launch vehicle (+X nose fairing forward, interstage ring,
 * base stabilizer fins, multi-bell thruster cluster, `flameAnchor`, exhaust plumes).
 */
export function createOrbitalRocket(
  camo: CamoPresetId | CamoPalette = 'snow_arctic',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): SpaceAssetResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  // First-stage core booster
  const stage1 = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.42, 0.44, 2.4, 12),
    mats.hullLight,
    mats.inkEdges,
    24,
  );
  stage1.rotation.z = -Math.PI / 2;
  stage1.position.set(-1.1, 0, 0);

  // Dark interstage collar
  const interstage = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.44, 0.44, 0.48, 12),
    mats.deck,
    mats.inkEdges,
    24,
  );
  interstage.rotation.z = -Math.PI / 2;
  interstage.position.set(0.32, 0, 0);

  // Second stage + payload fairing (+X)
  const stage2 = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.46, 0.43, 1.32, 12),
    mats.hull,
    mats.inkEdges,
    24,
  );
  stage2.rotation.z = -Math.PI / 2;
  stage2.position.set(1.2, 0, 0);

  const fairing = addOutlinedMesh(
    group,
    new THREE.ConeGeometry(0.46, 1.15, 12),
    mats.hullLight,
    mats.inkEdges,
    24,
  );
  fairing.rotation.z = -Math.PI / 2;
  fairing.position.set(2.42, 0, 0);

  // Faction flag stripe ring
  const stripe = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.47, 0.47, 0.16, 12),
    mats.flag,
    mats.inkEdges,
    28,
  );
  stripe.rotation.z = -Math.PI / 2;
  stripe.position.set(1.62, 0, 0);

  // 4 aerodynamic base delta fins (-X)
  const finShape = new THREE.Shape();
  finShape.moveTo(0.85, 0);
  finShape.lineTo(0, 0);
  finShape.lineTo(-0.18, 0.56);
  finShape.lineTo(0.38, 0.56);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.05, bevelEnabled: false });
  finGeo.translate(0, 0, -0.025);

  for (let i = 0; i < 4; i++) {
    const finWrap = new THREE.Group();
    finWrap.rotation.x = (i * Math.PI) / 2;
    const fin = addOutlinedMesh(finWrap, finGeo, mats.deck, mats.inkEdges, 22);
    fin.position.set(-2.22, 0.4, 0);
    group.add(finWrap);
  }

  // Multi-bell engine skirt & pulsing launch flame
  const engineBlock = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.36, 0.46, 0.34, 10),
    mats.deck,
    mats.inkEdges,
  );
  engineBlock.rotation.z = -Math.PI / 2;
  engineBlock.position.set(-2.46, 0, 0);

  const flameAnchor = new THREE.Object3D();
  flameAnchor.position.set(-2.68, 0, 0);
  group.add(flameAnchor);

  const mainFlame = createThrusterFlameCone(1.55, 0.34, DIORAMA_AMBER_HEX);
  flameAnchor.add(mainFlame);
  const innerFlame = createThrusterFlameCone(0.95, 0.18, 0xfff3c4);
  flameAnchor.add(innerFlame);
  const exhaustNodes = [mainFlame, innerFlame];

  const animateAt = (t: number, active = true) => {
    if (!active) return;
    exhaustNodes.forEach((cone, idx) => {
      const pulse = 0.88 + 0.25 * Math.sin(t * 26.0 + idx * 1.3);
      const radial = 0.92 + 0.09 * Math.cos(t * 20.0 + idx);
      cone.scale.set(pulse, radial, radial);
    });
  };

  return {
    kind: 'orbital_rocket',
    group,
    noseAnchor: [3.0, 0, 0],
    tailAnchor: [-2.68, 0, 0],
    weaponAnchor: [3.0, 0, 0],
    flameAnchor,
    flameAnchorPos: [-2.68, 0, 0],
    exhaustNodes,
    animateAt,
  };
}

/**
 * 3. createAsatInterceptor(camo, flagColor)
 * Exoatmospheric Kinetic Kill Vehicle / Anti-Satellite Interceptor (+X nose seeker),
 * mid-body DACS attitude thruster ring, rear solid booster + cruciform fins.
 */
export function createAsatInterceptor(
  camo: CamoPresetId | CamoPalette = 'night_stealth',
  flagColor: THREE.ColorRepresentation = '#f97316',
): SpaceAssetResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Booster body + kill-vehicle forward dart
  const booster = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.24, 0.28, 1.85, 8),
    mats.hull,
    mats.inkEdges,
    22,
  );
  booster.rotation.z = -Math.PI / 2;
  booster.position.set(-0.52, 0, 0);

  const kvCollar = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.28, 0.26, 0.54, 8),
    mats.deck,
    mats.inkEdges,
    22,
  );
  kvCollar.rotation.z = -Math.PI / 2;
  kvCollar.position.set(0.68, 0, 0);

  // DACS radial divert thruster nozzles around mid-body
  const dacsNozGeo = new THREE.ConeGeometry(0.065, 0.16, 6);
  for (let i = 0; i < 4; i++) {
    const holder = new THREE.Group();
    holder.rotation.x = (i * Math.PI) / 2 + Math.PI / 4;
    const noz = addOutlinedMesh(holder, dacsNozGeo, mats.hullLight, mats.inkEdges);
    noz.position.set(0.68, 0.31, 0);
    group.add(holder);
  }

  // Tapered kinetic kill nose + IR seeker window (+X)
  const nose = addOutlinedMesh(
    group,
    new THREE.ConeGeometry(0.26, 0.92, 8),
    mats.hullLight,
    mats.inkEdges,
    22,
  );
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(1.4, 0, 0);

  const seeker = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), mats.cyanGlow);
  seeker.position.set(1.86, 0, 0);
  group.add(seeker);

  const band = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.255, 0.255, 0.15, 8),
    mats.flag,
    mats.inkEdges,
  );
  band.rotation.z = -Math.PI / 2;
  band.position.set(0.2, 0, 0);

  // Cruciform rear stabilizer fins
  const finGeo = new THREE.BoxGeometry(0.42, 0.34, 0.035);
  for (let i = 0; i < 4; i++) {
    const holder = new THREE.Group();
    holder.rotation.x = (i * Math.PI) / 2;
    const fin = addOutlinedMesh(holder, finGeo, mats.accent, mats.inkEdges, 22);
    fin.position.set(-1.26, 0.35, 0);
    group.add(holder);
  }

  const flameAnchor = new THREE.Object3D();
  flameAnchor.position.set(-1.46, 0, 0);
  group.add(flameAnchor);

  const mainFlame = createThrusterFlameCone(1.15, 0.2, DIORAMA_AMBER_HEX);
  flameAnchor.add(mainFlame);
  const exhaustNodes = [mainFlame];

  const animateAt = (t: number, active = true) => {
    if (!active) return;
    group.rotation.x = t * 1.4;
    const pulse = 0.85 + 0.3 * Math.sin(t * 30.0);
    mainFlame.scale.set(pulse, 0.95, 0.95);
  };

  return {
    kind: 'asat_interceptor',
    group,
    noseAnchor: [1.9, 0, 0],
    tailAnchor: [-1.46, 0, 0],
    weaponAnchor: [1.9, 0, 0],
    flameAnchor,
    flameAnchorPos: [-1.46, 0, 0],
    exhaustNodes,
    animateAt,
  };
}

/**
 * 4. createSpaceStationModule(camo, flagColor)
 * Modular orbital habitat & science node with docked pressurized cylinders,
 * berthing collars, central structural truss spine, 4 wide solar truss wings,
 * thermal radiators, and amber porthole viewports.
 */
export function createSpaceStationModule(
  camo: CamoPresetId | CamoPalette = 'snow_arctic',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): SpaceAssetResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Main pressurized forward/aft docked habitat cylinders along +X
  const habCore = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.46, 0.46, 2.35, 10),
    mats.hullLight,
    mats.inkEdges,
    24,
  );
  habCore.rotation.z = -Math.PI / 2;
  habCore.position.set(-0.25, 0, 0);

  // Spherical/octagonal central docking hub
  const hub = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.54, 0.54, 0.78, 8),
    mats.hull,
    mats.inkEdges,
    22,
  );
  hub.rotation.z = -Math.PI / 2;
  hub.position.set(1.22, 0, 0);

  // Forward docking collar (+X) & aft lab collar (-X)
  const fwdCollar = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.32, 0.38, 0.38, 8),
    mats.deck,
    mats.inkEdges,
  );
  fwdCollar.rotation.z = -Math.PI / 2;
  fwdCollar.position.set(1.78, 0, 0);

  const aftCollar = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.34, 0.42, 0.42, 8),
    mats.deck,
    mats.inkEdges,
  );
  aftCollar.rotation.z = -Math.PI / 2;
  aftCollar.position.set(-1.62, 0, 0);

  // Dorsal & ventral science cupola pods + amber porthole viewports
  const cupola = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.24, 0.34, 0.32, 8),
    mats.hullLight,
    mats.inkEdges,
  );
  cupola.position.set(1.22, 0.62, 0);

  for (let px = -0.9; px <= 0.45; px += 0.45) {
    for (const sz of [-0.46, 0.46]) {
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.05), mats.amberLight);
      port.position.set(px, 0.08, sz);
      group.add(port);
    }
  }

  // Central structural truss spine along Z + 4 articulated solar wings
  const truss = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(0.36, 0.36, 5.4),
    mats.deck,
    mats.inkEdges,
  );
  truss.position.set(-0.35, 0.25, 0);

  const solarWings: THREE.Group[] = [];
  for (const signZ of [-1, 1] as const) {
    for (const offsetX of [-0.72, 0.02]) {
      const wing = buildSolarWing(mats, 2.55, 0.72, 3);
      wing.position.set(offsetX, 0.28, signZ * 2.55);
      if (signZ < 0) wing.rotation.y = Math.PI;
      group.add(wing);
      solarWings.push(wing);
    }
  }

  // White/light thermal radiator fins along -Z/+Z inboard
  for (const sz of [-1.25, 1.25]) {
    const rad = addOutlinedMesh(
      group,
      new THREE.BoxGeometry(0.92, 0.04, 0.68),
      mats.hullLight,
      mats.inkEdges,
    );
    rad.position.set(-1.15, 0.48, sz);
  }

  const flagBadge = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(0.55, 0.06, 0.36),
    mats.flag,
    mats.inkEdges,
  );
  flagBadge.position.set(-0.25, 0.48, 0);

  const animateAt = (t: number, active = true) => {
    if (!active) return;
    solarWings.forEach((w, idx) => {
      w.rotation.z = Math.sin(t * 0.35 + idx * 0.25) * 0.14;
    });
  };

  return {
    kind: 'space_station_module',
    group,
    noseAnchor: [1.98, 0, 0],
    tailAnchor: [-1.84, 0, 0],
    weaponAnchor: [1.98, 0, 0],
    solarWings,
    animateAt,
  };
}

// ============================================================================
// ORBITAL EARTH TERRAIN & BACKDROP (Curved teal Earth + #5bc0ff glow + stars)
// ============================================================================

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createOrbitalStarfieldPoints(
  count = 540,
  minRadius = 110,
  maxRadius = 175,
  seed = 7701,
): THREE.Points {
  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const cCool = new THREE.Color(0x9bdcff);
  const cWhite = new THREE.Color(0xeef7ff);
  const cAmber = new THREE.Color(0xfde6b8);
  const tmp = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const u = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const r = minRadius + rand() * (maxRadius - minRadius);
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    positions[i * 3] = r * s * Math.cos(phi);
    positions[i * 3 + 1] = r * u;
    positions[i * 3 + 2] = r * s * Math.sin(phi);

    const pick = rand();
    if (pick < 0.25) tmp.copy(cCool);
    else if (pick < 0.9) tmp.copy(cWhite);
    else tmp.copy(cAmber);
    const brightness = 0.55 + rand() * 0.45;
    colors[i * 3] = tmp.r * brightness;
    colors[i * 3 + 1] = tmp.g * brightness;
    colors[i * 3 + 2] = tmp.b * brightness;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    size: 0.72,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    fog: false,
    depthWrite: false,
  });

  const pts = new THREE.Points(geo, mat);
  pts.userData.excludeFromBounds = true;
  return pts;
}

function createEarthLimbGlowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uGlowColor: { value: new THREE.Color(0x5bc0ff) },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uGlowColor;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        float ndotv = clamp(dot(normalize(vNormalW), normalize(vViewDir)), 0.0, 1.0);
        float rim = pow(1.0 - ndotv, 4.2);
        float alpha = smoothstep(0.06, 0.92, rim) * 0.62;
        gl_FragColor = vec4(uGlowColor, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
    fog: false,
  });
}

function addEarthPlanetLimbMesh(
  parent: THREE.Group,
  radius: number,
  centerPos: Vec3Tuple,
  excludeFromBounds = true,
): THREE.Group {
  const planet = new THREE.Group();
  planet.position.set(centerPos[0], centerPos[1], centerPos[2]);
  if (excludeFromBounds) planet.userData.excludeFromBounds = true;

  // Dark-teal low-poly faceted planet sphere
  const sphereGeo = new THREE.IcosahedronGeometry(radius, 4);
  const posAttr = sphereGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cOcean = new THREE.Color(0x103545);
  const cDeep = new THREE.Color(0x0b2532);
  const cLand = new THREE.Color(0x1c514c);
  const cCloud = new THREE.Color(0x528294);
  const tmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const nx = vx / radius;
    const ny = vy / radius;
    const nz = vz / radius;

    const continent =
      Math.sin(nx * 4.4 + nz * 2.1) * Math.cos(ny * 3.8 - nx * 1.9) +
      0.45 * Math.sin(nz * 6.5 - ny * 4.0);
    if (continent > 0.42) {
      tmp.copy(cLand);
      const lift = 1.004;
      posAttr.setXYZ(i, vx * lift, vy * lift, vz * lift);
    } else if (continent < -0.35) {
      tmp.copy(cDeep);
    } else {
      tmp.copy(cOcean);
    }
    if (Math.sin(nx * 7.2 + ny * 9.0) * Math.cos(nz * 5.0) > 0.72) {
      tmp.lerp(cCloud, 0.42);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  sphereGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  sphereGeo.computeVertexNormals();

  const earthMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.08,
    flatShading: true,
    fog: false,
  });
  const earthMesh = new THREE.Mesh(sphereGeo, earthMat);
  if (excludeFromBounds) earthMesh.userData.excludeFromBounds = true;

  // Crisp cel-ink edge lines along prominent ridges
  const edgesGeo = new THREE.EdgesGeometry(sphereGeo, 18);
  const edgesMat = new THREE.LineBasicMaterial({
    color: DIORAMA_INK_HEX,
    transparent: true,
    opacity: 0.32,
    fog: false,
  });
  earthMesh.add(new THREE.LineSegments(edgesGeo, edgesMat));
  planet.add(earthMesh);

  // Thin #5bc0ff atmospheric limb glow halo
  const atmoGeo = new THREE.SphereGeometry(radius * 1.028, 36, 24);
  const atmoMat = createEarthLimbGlowMaterial();
  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  if (excludeFromBounds) atmoMesh.userData.excludeFromBounds = true;
  planet.add(atmoMesh);

  parent.add(planet);
  return planet;
}

export function createOrbitalEarthTerrain(): TerrainResult {
  const group = new THREE.Group();
  const planet = addEarthPlanetLimbMesh(group, 46, [0, -49.2, -6], true);

  const stars = createOrbitalStarfieldPoints(520, 115, 175, 7701);
  group.add(stars);

  // Invisible framing proxy around orbital flight corridor (y = 0..5)
  const proxyGeo = new THREE.BoxGeometry(20, 4.5, 16);
  proxyGeo.translate(0, 1.5, 0);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  group.add(new THREE.Mesh(proxyGeo, proxyMat));

  const update = (t: number) => {
    planet.rotation.y = t * 0.015;
    stars.rotation.y = t * 0.004;
  };
  update(0);

  return {
    type: 'orbital_earth' as TerrainResult['type'],
    group,
    atmosphere: ORBITAL_EARTH_ATMOSPHERE,
    update,
    dispose: () => disposeSeaAssetGroup(group),
  };
}

export function createOrbitalEarthBackdrop(): BackdropResult {
  const group = new THREE.Group();
  const stars = createOrbitalStarfieldPoints(560, 105, 170, 8803);
  group.add(stars);

  // Distant Moon / orbital arc accent at deep z < -28 (composes cleanly without intersecting terrain)
  const moonGeo = new THREE.IcosahedronGeometry(3.2, 2);
  const moonMat = new THREE.MeshStandardMaterial({
    color: 0x6b7c8f,
    roughness: 0.9,
    metalness: 0.06,
    flatShading: true,
    fog: false,
  });
  const moonInk = new THREE.LineBasicMaterial({
    color: DIORAMA_INK_HEX,
    transparent: true,
    opacity: 0.72,
    fog: false,
  });
  const moon = addOutlinedMesh(group, moonGeo, moonMat, moonInk, 22);
  moon.position.set(14, 13.5, -36);

  // Thin glowing orbital horizon ribbon at far z = -26
  const arcGeo = new THREE.TorusGeometry(28, 0.22, 8, 48, Math.PI * 0.55);
  const arcMat = new THREE.MeshBasicMaterial({
    color: 0x5bc0ff,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const arc = new THREE.Mesh(arcGeo, arcMat);
  arc.position.set(0, -18, -32);
  arc.rotation.z = Math.PI * 0.225;
  group.add(arc);

  // Framing proxy so backdrop_solo frames cleanly
  const proxyGeo = new THREE.BoxGeometry(24, 14, 12);
  proxyGeo.translate(2, 4, -28);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  group.add(new THREE.Mesh(proxyGeo, proxyMat));

  const update = (t: number) => {
    stars.rotation.y = -t * 0.004;
    moon.rotation.y = t * 0.03;
  };
  update(0);

  return {
    type: 'orbital_earth' as BackdropResult['type'],
    group,
    fireMode: false,
    setFireMode: () => {},
    update,
    dispose: () => disposeSeaAssetGroup(group),
  };
}
