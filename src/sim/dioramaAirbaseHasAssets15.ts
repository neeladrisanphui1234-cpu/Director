import * as THREE from 'three';

/**
 * Compute & Iron — Director v50 Additive Asset Pack (15 Airbase, Runway & HAS Assets)
 *
 * Categories (5 each):
 *  - Shelters & Flightline:
 *      hardened_aircraft_shelter, quick_reaction_hangar, runway_threshold_bar,
 *      arrestor_cable_unit, blast_deflection_revetment
 *  - Ground Support & Munitions:
 *      bomb_loader_dolly, jet_starter_cart, aviation_fuel_tank_farm,
 *      airbase_fire_crash_truck, weapon_munitions_igloo
 *  - Tower, Nav & Perimeter:
 *      atc_control_tower, ils_localizer_array, papi_glide_slope_bar,
 *      runway_edge_strobe, airbase_windsock_mast
 *
 * Guardrails:
 *  - Pure f(t) deterministic animation (zero Math dot random)
 *  - +X forward, y = 0 flush
 *  - #0b1117 cel-ink outlines via EdgesGeometry
 *  - polygonOffset on ground pads/markings
 *  - Monumental low-angle flag ONLY on HAS, ATC tower, fuel farm, munitions igloo
 */

export const V50_INK_HEX = 0x0b1117;

export type AirbaseHasAssetKind =
  | 'hardened_aircraft_shelter'
  | 'quick_reaction_hangar'
  | 'runway_threshold_bar'
  | 'arrestor_cable_unit'
  | 'blast_deflection_revetment'
  | 'bomb_loader_dolly'
  | 'jet_starter_cart'
  | 'aviation_fuel_tank_farm'
  | 'airbase_fire_crash_truck'
  | 'weapon_munitions_igloo'
  | 'atc_control_tower'
  | 'ils_localizer_array'
  | 'papi_glide_slope_bar'
  | 'runway_edge_strobe'
  | 'airbase_windsock_mast';

export const AIRBASE_HAS_ASSET_KINDS: readonly AirbaseHasAssetKind[] = [
  'hardened_aircraft_shelter',
  'quick_reaction_hangar',
  'runway_threshold_bar',
  'arrestor_cable_unit',
  'blast_deflection_revetment',
  'bomb_loader_dolly',
  'jet_starter_cart',
  'aviation_fuel_tank_farm',
  'airbase_fire_crash_truck',
  'weapon_munitions_igloo',
  'atc_control_tower',
  'ils_localizer_array',
  'papi_glide_slope_bar',
  'runway_edge_strobe',
  'airbase_windsock_mast',
] as const;

export interface V50AssetOptions {
  hullHex?: number;
  accentHex?: number;
  emissiveHex?: number;
  inkHex?: number;
  scale?: number;
}

export interface V50AssetHandle {
  kind: AirbaseHasAssetKind;
  group: THREE.Group;
  monumentalEligible: boolean;
  update: (t: number) => void;
  dispose: () => void;
}

interface MatSet {
  concrete: THREE.MeshStandardMaterial;
  hull: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  emissive: THREE.MeshStandardMaterial;
  decal: THREE.MeshStandardMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V50AssetOptions): MatSet {
  const hullHex = opts?.hullHex ?? 0x5d646d;
  const accentHex = opts?.accentHex ?? 0xd97706; // high-vis airfield amber/orange
  const emissiveHex = opts?.emissiveHex ?? 0xfbbf24;
  const inkHex = opts?.inkHex ?? V50_INK_HEX;

  return {
    concrete: new THREE.MeshStandardMaterial({ color: 0x7a7e82, roughness: 0.92, metalness: 0.05 }),
    hull: new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.72, metalness: 0.3 }),
    accent: new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.58, metalness: 0.28 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.84, metalness: 0.28 }),
    emissive: new THREE.MeshStandardMaterial({
      color: emissiveHex,
      emissive: emissiveHex,
      emissiveIntensity: 1.5,
      roughness: 0.3,
      metalness: 0.1,
    }),
    decal: new THREE.MeshStandardMaterial({
      color: 0x262c34,
      roughness: 0.95,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
    ink: new THREE.LineBasicMaterial({ color: inkHex, transparent: true, opacity: 0.88 }),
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
  edgeDeg = 28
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

function buildHas(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 5.4, 4.4, m.decal, m.ink);
  // Concrete arched Hardened Aircraft Shelter (+X front doors)
  addPart(g, new THREE.CylinderGeometry(1.9, 1.9, 4.4, 12, 1, false, 0, Math.PI), m.concrete, m.ink, 0, 0, 0, 0, 0, Math.PI / 2);
  // Heavy blast door leaves
  const doorL = addPart(g, new THREE.BoxGeometry(0.28, 1.55, 1.45), m.dark, m.ink, 2.24, 0.775, -0.74);
  const doorR = addPart(g, new THREE.BoxGeometry(0.28, 1.55, 1.45), m.dark, m.ink, 2.24, 0.775, 0.74);
  addPart(g, new THREE.BoxGeometry(0.24, 0.34, 1.4), m.accent, m.ink, 2.38, 1.45, 0);
  return (t: number) => {
    const open = Math.max(0, Math.min(1, Math.sin(t * 0.45) * 0.5 + 0.5));
    doorL.position.z = -0.74 - open * 0.9;
    doorR.position.z = 0.74 + open * 0.9;
  };
}

function buildQraHangar(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 4.6, 3.8, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(3.8, 1.75, 3.2), m.hull, m.ink, 0, 0.875, 0);
  addPart(g, new THREE.BoxGeometry(4.0, 0.24, 3.4), m.dark, m.ink, 0, 1.86, 0);
  addPart(g, new THREE.BoxGeometry(0.16, 1.35, 2.25), m.dark, m.ink, 1.92, 0.675, 0);
  addPart(g, new THREE.BoxGeometry(0.18, 0.16, 2.3), m.emissive, m.ink, 1.96, 1.42, 0, 0, 0, 0, 60);
  return () => {};
}

function buildRunwayThresholdBar(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 4.0, 4.8, m.decal, m.ink);
  // Crisp white/amber threshold piano keys with polygonOffset
  for (let i = -2; i <= 2; i++) {
    addPart(g, new THREE.BoxGeometry(2.6, 0.04, 0.48), m.concrete, m.ink, 0, 0.04, i * 0.85, 0, 0, 0, 45);
  }
  return () => {};
}

function buildArrestorCable(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.2, 4.2, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(0.75, 0.28, 0.68), m.accent, m.ink, 0, 0.14, -1.85);
  addPart(g, new THREE.BoxGeometry(0.75, 0.28, 0.68), m.accent, m.ink, 0, 0.14, 1.85);
  addPart(g, new THREE.CylinderGeometry(0.035, 0.035, 3.5, 6), m.dark, m.ink, 0, 0.1, 0, Math.PI / 2, 0, 0);
  return () => {};
}

function buildBlastRevetment(g: THREE.Group, m: MatSet): (t: number) => void {
  // U-shaped earthen/concrete aircraft parking bay wall
  addPad(g, 4.2, 4.2, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(0.55, 1.45, 3.6), m.concrete, m.ink, -1.65, 0.725, 0);
  addPart(g, new THREE.BoxGeometry(3.4, 1.45, 0.55), m.concrete, m.ink, -0.1, 0.725, -1.65);
  addPart(g, new THREE.BoxGeometry(3.4, 1.45, 0.55), m.concrete, m.ink, -0.1, 0.725, 1.65);
  return () => {};
}

function buildBombLoaderDolly(g: THREE.Group, m: MatSet): (t: number) => void {
  addPart(g, new THREE.BoxGeometry(2.1, 0.28, 0.96), m.accent, m.ink, 0, 0.34, 0);
  for (const x of [-0.72, 0.72]) {
    addPart(g, new THREE.CylinderGeometry(0.2, 0.2, 0.14, 8), m.dark, m.ink, x, 0.2, 0.52, Math.PI / 2, 0, 0);
    addPart(g, new THREE.CylinderGeometry(0.2, 0.2, 0.14, 8), m.dark, m.ink, x, 0.2, -0.52, Math.PI / 2, 0, 0);
  }
  // Perched guided munition silhouette
  addPart(g, new THREE.CapsuleGeometry(0.18, 1.25, 6, 8), m.hull, m.ink, 0, 0.68, 0, 0, 0, Math.PI / 2);
  return () => {};
}

function buildJetStarterCart(g: THREE.Group, m: MatSet): (t: number) => void {
  addPart(g, new THREE.BoxGeometry(1.45, 0.78, 0.92), m.accent, m.ink, 0, 0.56, 0);
  addPart(g, new THREE.CylinderGeometry(0.18, 0.18, 0.12, 8), m.dark, m.ink, -0.45, 0.18, 0.48, Math.PI / 2, 0, 0);
  addPart(g, new THREE.CylinderGeometry(0.18, 0.18, 0.12, 8), m.dark, m.ink, 0.45, 0.18, 0.48, Math.PI / 2, 0, 0);
  addPart(g, new THREE.CylinderGeometry(0.18, 0.18, 0.12, 8), m.dark, m.ink, -0.45, 0.18, -0.48, Math.PI / 2, 0, 0);
  addPart(g, new THREE.CylinderGeometry(0.18, 0.18, 0.12, 8), m.dark, m.ink, 0.45, 0.18, -0.48, Math.PI / 2, 0, 0);
  addPart(g, new THREE.BoxGeometry(0.75, 0.1, 0.1), m.dark, m.ink, 1.02, 0.28, 0, 0, 0, -0.22);
  return () => {};
}

function buildFuelTankFarm(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 4.4, 3.6, m.decal, m.ink);
  // Twin vertical JP-8 aviation fuel tanks + pipe bridge
  addPart(g, new THREE.CylinderGeometry(1.05, 1.05, 2.2, 12), m.concrete, m.ink, -1.05, 1.1, 0);
  addPart(g, new THREE.CylinderGeometry(1.05, 1.05, 2.2, 12), m.concrete, m.ink, 1.05, 1.1, 0);
  addPart(g, new THREE.BoxGeometry(2.1, 0.16, 0.34), m.accent, m.ink, 0, 2.28, 0);
  addPart(g, new THREE.BoxGeometry(4.2, 0.32, 0.22), m.dark, m.ink, 0, 0.16, 1.65);
  addPart(g, new THREE.BoxGeometry(4.2, 0.32, 0.22), m.dark, m.ink, 0, 0.16, -1.65);
  return () => {};
}

function buildFireCrashTruck(g: THREE.Group, m: MatSet): (t: number) => void {
  for (const x of [-1.45, -0.5, 1.25]) {
    addPart(g, new THREE.CylinderGeometry(0.38, 0.38, 0.26, 10), m.dark, m.ink, x, 0.38, 0.9, Math.PI / 2, 0, 0);
    addPart(g, new THREE.CylinderGeometry(0.38, 0.38, 0.26, 10), m.dark, m.ink, x, 0.38, -0.9, Math.PI / 2, 0, 0);
  }
  addPart(g, new THREE.BoxGeometry(4.0, 0.44, 1.68), m.dark, m.ink, 0, 0.6, 0);
  addPart(g, new THREE.BoxGeometry(3.85, 1.08, 1.72), m.accent, m.ink, 0, 1.32, 0);
  // Roof foam cannon turret
  const cannon = addPart(g, new THREE.CylinderGeometry(0.08, 0.1, 0.95, 8), m.dark, m.ink, 1.25, 1.98, 0, 0, 0, Math.PI / 2 - 0.25);
  const strobe = addPart(g, new THREE.BoxGeometry(0.24, 0.14, 0.85), m.emissive, m.ink, 1.15, 1.92, 0, 0, 0, 0, 60);
  return (t: number) => {
    cannon.rotation.y = Math.sin(t * 0.9) * 0.4;
    strobe.visible = Math.sin(t * 6.5) > 0;
  };
}

function buildMunitionsIgloo(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 4.8, 3.8, m.decal, m.ink);
  // Earth-covered munitions bunker facade
  addPart(g, new THREE.CylinderGeometry(1.75, 1.9, 3.6, 10, 1, false, 0, Math.PI), m.concrete, m.ink, -0.2, 0, 0, 0, 0, Math.PI / 2);
  addPart(g, new THREE.BoxGeometry(0.45, 1.65, 3.1), m.concrete, m.ink, 1.72, 0.825, 0);
  addPart(g, new THREE.BoxGeometry(0.24, 1.15, 1.45), m.dark, m.ink, 1.96, 0.575, 0);
  return () => {};
}

function buildAtcTower(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.8, 2.8, m.decal, m.ink);
  // Concrete control shaft + octagonal glass cab
  addPart(g, new THREE.CylinderGeometry(0.68, 0.92, 3.8, 8), m.concrete, m.ink, 0, 1.9, 0);
  addPart(g, new THREE.CylinderGeometry(1.38, 1.02, 1.15, 8), m.emissive, m.ink, 0, 4.25, 0, 0, 0, 0, 45);
  addPart(g, new THREE.CylinderGeometry(1.52, 1.52, 0.24, 8), m.dark, m.ink, 0, 4.94, 0);
  const radar = addPart(g, new THREE.BoxGeometry(0.18, 0.24, 1.35), m.accent, m.ink, 0, 5.28, 0);
  return (t: number) => {
    radar.rotation.y = t * 2.2;
  };
}

function buildIlsLocalizer(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.4, 4.2, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(0.22, 0.16, 3.8), m.accent, m.ink, 0, 0.28, 0);
  for (let i = -3; i <= 3; i++) {
    addPart(g, new THREE.CylinderGeometry(0.05, 0.06, 1.15, 6), m.hull, m.ink, 0, 0.68, i * 0.54);
  }
  return () => {};
}

function buildPapiBar(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.2, 2.8, m.decal, m.ink);
  for (let i = 0; i < 4; i++) {
    addPart(g, new THREE.BoxGeometry(0.42, 0.34, 0.44), m.dark, m.ink, 0, 0.24, -0.96 + i * 0.64);
    addPart(g, new THREE.BoxGeometry(0.08, 0.2, 0.28), m.emissive, m.ink, 0.24, 0.24, -0.96 + i * 0.64, 0, 0, 0, 60);
  }
  return () => {};
}

function buildRunwayStrobe(g: THREE.Group, m: MatSet): (t: number) => void {
  addPart(g, new THREE.CylinderGeometry(0.22, 0.28, 0.18, 8), m.dark, m.ink, 0, 0.09, 0);
  const bulb = addPart(g, new THREE.SphereGeometry(0.14, 8, 6), m.emissive, m.ink, 0, 0.28, 0, 0, 0, 0, 60);
  return (t: number) => {
    bulb.visible = Math.sin(t * 7.5) > 0.25;
  };
}

function buildWindsockMast(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.0, 1.0, m.decal, m.ink);
  addPart(g, new THREE.CylinderGeometry(0.045, 0.06, 2.85, 6), m.hull, m.ink, 0, 1.425, 0);
  const sock = new THREE.Group();
  sock.position.set(0, 2.72, 0);
  addPart(sock, new THREE.CylinderGeometry(0.11, 0.22, 1.05, 8), m.accent, m.ink, 0.56, -0.06, 0, 0, 0, Math.PI / 2 - 0.12);
  g.add(sock);
  return (t: number) => {
    sock.rotation.y = Math.sin(t * 1.1) * 0.28;
  };
}

export function createAirbaseHasAsset(
  kind: AirbaseHasAssetKind,
  opts?: V50AssetOptions
): V50AssetHandle {
  const group = new THREE.Group();
  group.name = `v50_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 'hardened_aircraft_shelter':
      update = buildHas(group, mats);
      monumentalEligible = true;
      break;
    case 'quick_reaction_hangar':
      update = buildQraHangar(group, mats);
      break;
    case 'runway_threshold_bar':
      update = buildRunwayThresholdBar(group, mats);
      break;
    case 'arrestor_cable_unit':
      update = buildArrestorCable(group, mats);
      break;
    case 'blast_deflection_revetment':
      update = buildBlastRevetment(group, mats);
      break;
    case 'bomb_loader_dolly':
      update = buildBombLoaderDolly(group, mats);
      break;
    case 'jet_starter_cart':
      update = buildJetStarterCart(group, mats);
      break;
    case 'aviation_fuel_tank_farm':
      update = buildFuelTankFarm(group, mats);
      monumentalEligible = true;
      break;
    case 'airbase_fire_crash_truck':
      update = buildFireCrashTruck(group, mats);
      break;
    case 'weapon_munitions_igloo':
      update = buildMunitionsIgloo(group, mats);
      monumentalEligible = true;
      break;
    case 'atc_control_tower':
      update = buildAtcTower(group, mats);
      monumentalEligible = true;
      break;
    case 'ils_localizer_array':
      update = buildIlsLocalizer(group, mats);
      break;
    case 'papi_glide_slope_bar':
      update = buildPapiBar(group, mats);
      break;
    case 'runway_edge_strobe':
      update = buildRunwayStrobe(group, mats);
      break;
    case 'airbase_windsock_mast':
      update = buildWindsockMast(group, mats);
      break;
  }

  if (opts?.scale && opts.scale !== 1) {
    group.scale.setScalar(opts.scale);
  }

  return {
    kind,
    group,
    monumentalEligible,
    update,
    dispose: () => disposeGroup(group),
  };
}
