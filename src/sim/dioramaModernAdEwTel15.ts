import * as THREE from 'three';

/**
 * Compute & Iron — Director v48 Additive Asset Pack (15 Modern Heavy AD, EW, TEL & Logistics Assets)
 *
 * Categories (5 each):
 *  - Air Defense & Missile TELs:
 *      s400_erector_tel, patriot_quad_launcher, pantsir_spaag_truck,
 *      coastal_ashm_battery, counter_battery_radar
 *  - Electronic Warfare & C4ISR:
 *      ew_jammer_van, satcom_dish_trailer, tethered_aerostat_winch,
 *      mobile_command_shelter, acoustic_sniping_array
 *  - Armored Logistics & Engineering:
 *      heavy_tank_transporter, armored_recovery_vehicle, field_fuel_bowser,
 *      modular_crane_truck, pontoon_bridge_carrier
 *
 * Guardrails:
 *  - Pure f(t) deterministic animation (zero Math dot random)
 *  - +X forward, y = 0 flush
 *  - #0b1117 cel-ink outlines via EdgesGeometry
 *  - polygonOffset on ground pads/decals
 *  - Monumental low-angle flag ONLY on heavy TELs, SAMs, and capital trucks
 */

export const V48_INK_HEX = 0x0b1117;

export type ModernAdEwTelKind =
  | 's400_erector_tel'
  | 'patriot_quad_launcher'
  | 'pantsir_spaag_truck'
  | 'coastal_ashm_battery'
  | 'counter_battery_radar'
  | 'ew_jammer_van'
  | 'satcom_dish_trailer'
  | 'tethered_aerostat_winch'
  | 'mobile_command_shelter'
  | 'acoustic_sniping_array'
  | 'heavy_tank_transporter'
  | 'armored_recovery_vehicle'
  | 'field_fuel_bowser'
  | 'modular_crane_truck'
  | 'pontoon_bridge_carrier';

export const MODERN_AD_EW_TEL_KINDS: readonly ModernAdEwTelKind[] = [
  's400_erector_tel',
  'patriot_quad_launcher',
  'pantsir_spaag_truck',
  'coastal_ashm_battery',
  'counter_battery_radar',
  'ew_jammer_van',
  'satcom_dish_trailer',
  'tethered_aerostat_winch',
  'mobile_command_shelter',
  'acoustic_sniping_array',
  'heavy_tank_transporter',
  'armored_recovery_vehicle',
  'field_fuel_bowser',
  'modular_crane_truck',
  'pontoon_bridge_carrier',
] as const;

export interface V48AssetOptions {
  hullHex?: number;
  accentHex?: number;
  emissiveHex?: number;
  inkHex?: number;
  scale?: number;
}

export interface V48AssetHandle {
  kind: ModernAdEwTelKind;
  group: THREE.Group;
  monumentalEligible: boolean;
  update: (t: number) => void;
  dispose: () => void;
}

interface MatSet {
  hull: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  emissive: THREE.MeshStandardMaterial;
  decal: THREE.MeshStandardMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V48AssetOptions): MatSet {
  const hullHex = opts?.hullHex ?? 0x4e5a4d; // modern tactical olive-slate
  const accentHex = opts?.accentHex ?? 0x7b8578;
  const emissiveHex = opts?.emissiveHex ?? 0x38bdf8;
  const inkHex = opts?.inkHex ?? V48_INK_HEX;

  return {
    hull: new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.72, metalness: 0.25 }),
    accent: new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.62, metalness: 0.36 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.84, metalness: 0.28 }),
    emissive: new THREE.MeshStandardMaterial({
      color: emissiveHex,
      emissive: emissiveHex,
      emissiveIntensity: 1.4,
      roughness: 0.35,
      metalness: 0.1,
    }),
    decal: new THREE.MeshStandardMaterial({
      color: 0x252b31,
      roughness: 0.94,
      metalness: 0.04,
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

function addWheels(g: THREE.Group, xs: number[], halfZ: number, r: number, m: MatSet): void {
  for (const x of xs) {
    addPart(g, new THREE.CylinderGeometry(r, r, 0.28, 10), m.dark, m.ink, x, r, halfZ, Math.PI / 2, 0, 0);
    addPart(g, new THREE.CylinderGeometry(r, r, 0.28, 10), m.dark, m.ink, x, r, -halfZ, Math.PI / 2, 0, 0);
  }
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

function buildS400Tel(g: THREE.Group, m: MatSet): (t: number) => void {
  addWheels(g, [-1.95, -0.95, 0.65, 1.75], 0.96, 0.44, m);
  addPart(g, new THREE.BoxGeometry(4.8, 0.48, 1.72), m.dark, m.ink, 0, 0.66, 0);
  // Twin split cab (+X forward)
  addPart(g, new THREE.BoxGeometry(1.15, 0.92, 1.74), m.hull, m.ink, 1.78, 1.24, 0);
  // Erector rack with 4 vertical SAM canisters
  const tubes = new THREE.Group();
  tubes.position.set(-2.0, 0.92, 0);
  for (const [dy, dz] of [
    [0.32, 0.42], [0.32, -0.42],
    [0.92, 0.42], [0.92, -0.42],
  ] as const) {
    addPart(tubes, new THREE.CylinderGeometry(0.24, 0.24, 3.65, 10), m.accent, m.ink, 1.7, dy, dz, 0, 0, Math.PI / 2);
  }
  g.add(tubes);
  return (t: number) => {
    const lift = Math.max(0, Math.min(1, Math.sin(t * 0.45) * 0.5 + 0.5));
    tubes.rotation.z = lift * 1.48;
  };
}

function buildPatriotQuadLauncher(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 3.8, 2.4, m.decal, m.ink);
  // Outrigger trailer chassis
  addWheels(g, [-0.85, 0.45], 0.92, 0.38, m);
  addPart(g, new THREE.BoxGeometry(3.2, 0.32, 1.65), m.dark, m.ink, 0, 0.52, 0);
  const pack = new THREE.Group();
  pack.position.set(-0.2, 0.72, 0);
  pack.rotation.z = 0.62;
  for (const [dy, dz] of [
    [0.42, 0.44], [0.42, -0.44],
    [0.98, 0.44], [0.98, -0.44],
  ] as const) {
    addPart(pack, new THREE.BoxGeometry(2.85, 0.46, 0.58), m.hull, m.ink, 0.35, dy, dz);
  }
  g.add(pack);
  return (t: number) => {
    pack.rotation.y = Math.sin(t * 0.38) * 0.28;
  };
}

function buildPantsirSpaag(g: THREE.Group, m: MatSet): (t: number) => void {
  addWheels(g, [-1.75, -0.75, 0.75, 1.75], 0.92, 0.42, m);
  addPart(g, new THREE.BoxGeometry(4.5, 0.46, 1.68), m.dark, m.ink, 0, 0.64, 0);
  addPart(g, new THREE.BoxGeometry(1.15, 0.95, 1.68), m.hull, m.ink, 1.62, 1.24, 0);
  const turret = new THREE.Group();
  turret.position.set(-0.55, 0.9, 0);
  addPart(turret, new THREE.BoxGeometry(1.55, 0.88, 1.45), m.hull, m.ink, 0, 0.44, 0);
  // Dual 30mm autocannons + 2x3 missile pods
  addPart(turret, new THREE.CylinderGeometry(0.055, 0.065, 1.75, 8), m.dark, m.ink, 1.15, 0.48, 0.48, 0, 0, Math.PI / 2);
  addPart(turret, new THREE.CylinderGeometry(0.055, 0.065, 1.75, 8), m.dark, m.ink, 1.15, 0.48, -0.48, 0, 0, Math.PI / 2);
  addPart(turret, new THREE.BoxGeometry(1.35, 0.72, 0.38), m.accent, m.ink, 0.05, 0.56, 0.96, 0, 0, 0.2);
  addPart(turret, new THREE.BoxGeometry(1.35, 0.72, 0.38), m.accent, m.ink, 0.05, 0.56, -0.96, 0, 0, 0.2);
  const radar = addPart(turret, new THREE.BoxGeometry(0.18, 0.55, 0.88), m.emissive, m.ink, -0.45, 1.28, 0, 0, 0, 0, 60);
  g.add(turret);
  return (t: number) => {
    turret.rotation.y = Math.sin(t * 0.65) * 0.48;
    radar.rotation.y = t * 4.2;
  };
}

function buildCoastalAshmBattery(g: THREE.Group, m: MatSet): (t: number) => void {
  addWheels(g, [-1.8, -0.8, 0.8, 1.8], 0.96, 0.44, m);
  addPart(g, new THREE.BoxGeometry(4.6, 0.48, 1.78), m.dark, m.ink, 0, 0.66, 0);
  addPart(g, new THREE.BoxGeometry(1.18, 0.94, 1.76), m.hull, m.ink, 1.68, 1.24, 0);
  const pod = new THREE.Group();
  pod.position.set(-1.35, 0.94, 0);
  pod.rotation.z = 0.44;
  addPart(pod, new THREE.BoxGeometry(2.75, 0.64, 1.56), m.accent, m.ink, 1.05, 0.48, 0);
  g.add(pod);
  return (t: number) => {
    pod.rotation.z = 0.35 + Math.sin(t * 0.5) * 0.16;
  };
}

function buildCounterBatteryRadar(g: THREE.Group, m: MatSet): (t: number) => void {
  addWheels(g, [-1.45, 0.95], 0.92, 0.42, m);
  addPart(g, new THREE.BoxGeometry(3.9, 0.44, 1.68), m.dark, m.ink, 0, 0.62, 0);
  addPart(g, new THREE.BoxGeometry(1.1, 0.9, 1.66), m.hull, m.ink, 1.38, 1.22, 0);
  // Slanted flat phased-array panel
  const array = new THREE.Group();
  array.position.set(-0.65, 1.12, 0);
  addPart(array, new THREE.BoxGeometry(0.28, 1.85, 1.78), m.accent, m.ink, 0, 0.72, 0, 0, 0, -0.34);
  addPart(array, new THREE.BoxGeometry(0.08, 1.5, 1.48), m.emissive, m.ink, 0.16, 0.72, 0, 0, 0, -0.34, 60);
  g.add(array);
  return (t: number) => {
    array.rotation.y = Math.sin(t * 0.55) * 0.55;
  };
}

function buildEwJammerVan(g: THREE.Group, m: MatSet): (t: number) => void {
  addWheels(g, [-1.35, 1.15], 0.88, 0.38, m);
  addPart(g, new THREE.BoxGeometry(3.6, 0.42, 1.62), m.dark, m.ink, 0, 0.56, 0);
  addPart(g, new THREE.BoxGeometry(3.45, 1.22, 1.64), m.hull, m.ink, -0.05, 1.32, 0);
  // Roof mast & log-periodic jammer antennas
  addPart(g, new THREE.CylinderGeometry(0.05, 0.06, 1.65, 6), m.dark, m.ink, -0.65, 2.75, 0);
  const dish = addPart(g, new THREE.CylinderGeometry(0.45, 0.12, 0.24, 10), m.emissive, m.ink, -0.65, 3.6, 0, 0, 0, 0.4, 60);
  return (t: number) => {
    dish.rotation.y = t * 2.1;
  };
}

function buildSatcomDishTrailer(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.8, 2.2, m.decal, m.ink);
  addWheels(g, [0], 0.88, 0.34, m);
  addPart(g, new THREE.BoxGeometry(2.2, 0.28, 1.48), m.dark, m.ink, 0, 0.46, 0);
  const dish = new THREE.Group();
  dish.position.set(0, 1.15, 0);
  addPart(dish, new THREE.CylinderGeometry(0.95, 0.24, 0.48, 12), m.accent, m.ink, 0, 0.15, 0, 0, 0, -0.68);
  addPart(dish, new THREE.CylinderGeometry(0.04, 0.04, 0.72, 6), m.dark, m.ink, 0.48, 0.5, 0, 0, 0, -0.68);
  g.add(dish);
  return (t: number) => {
    dish.rotation.y = Math.sin(t * 0.4) * 0.6;
  };
}

function buildTetheredAerostatWinch(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.8, 2.4, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(2.3, 0.42, 1.7), m.dark, m.ink, 0, 0.21, 0);
  // Winch drum + tether cable leading up to blimp silhouette
  addPart(g, new THREE.CylinderGeometry(0.38, 0.38, 0.9, 10), m.accent, m.ink, 0, 0.72, 0, Math.PI / 2, 0, 0);
  addPart(g, new THREE.CylinderGeometry(0.02, 0.02, 2.35, 5), m.dark, m.ink, 0, 1.9, 0);
  const blimp = new THREE.Group();
  blimp.position.set(0, 3.35, 0);
  addPart(blimp, new THREE.CapsuleGeometry(0.46, 1.2, 6, 12), m.hull, m.ink, 0, 0, 0, 0, 0, Math.PI / 2);
  addPart(blimp, new THREE.BoxGeometry(0.38, 0.36, 0.06), m.accent, m.ink, -0.78, 0.32, 0);
  addPart(blimp, new THREE.BoxGeometry(0.38, 0.06, 0.48), m.accent, m.ink, -0.78, 0, 0);
  g.add(blimp);
  return (t: number) => {
    blimp.position.y = 3.35 + Math.sin(t * 1.4) * 0.14;
    blimp.rotation.y = Math.sin(t * 0.5) * 0.18;
  };
}

function buildMobileCommandShelter(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 3.8, 2.4, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(3.3, 1.55, 1.95), m.hull, m.ink, 0, 0.775, 0);
  addPart(g, new THREE.BoxGeometry(0.65, 0.58, 0.72), m.accent, m.ink, -1.9, 0.52, 0);
  addPart(g, new THREE.CylinderGeometry(0.04, 0.05, 1.8, 6), m.dark, m.ink, 1.15, 2.42, -0.68);
  addPart(g, new THREE.BoxGeometry(0.08, 0.18, 0.95), m.emissive, m.ink, 1.66, 0.98, 0, 0, 0, 0, 60);
  return () => {};
}

function buildAcousticSnipingArray(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.2, 1.2, m.decal, m.ink);
  addPart(g, new THREE.CylinderGeometry(0.05, 0.06, 1.65, 6), m.dark, m.ink, 0, 0.825, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    addPart(g, new THREE.SphereGeometry(0.09, 8, 6), m.emissive, m.ink, Math.cos(a) * 0.34, 1.68, Math.sin(a) * 0.34, 0, 0, 0, 60);
    addPart(g, new THREE.BoxGeometry(0.32, 0.04, 0.04), m.accent, m.ink, Math.cos(a) * 0.16, 1.68, Math.sin(a) * 0.16, 0, -a, 0);
  }
  return () => {};
}

function buildHeavyTankTransporter(g: THREE.Group, m: MatSet): (t: number) => void {
  addWheels(g, [-2.2, -1.45, 0.85, 2.05], 0.98, 0.4, m);
  // Flatbed lowboy trailer + tractor cab (+X forward)
  addPart(g, new THREE.BoxGeometry(3.8, 0.28, 1.98), m.dark, m.ink, -0.85, 0.56, 0);
  addPart(g, new THREE.BoxGeometry(1.45, 0.98, 1.82), m.hull, m.ink, 1.85, 1.15, 0);
  // Rear loading ramps
  addPart(g, new THREE.BoxGeometry(0.85, 0.12, 0.55), m.accent, m.ink, -2.9, 0.68, 0.58, 0, 0, 0.42);
  addPart(g, new THREE.BoxGeometry(0.85, 0.12, 0.55), m.accent, m.ink, -2.9, 0.68, -0.58, 0, 0, 0.42);
  return () => {};
}

function buildArmoredRecoveryVehicle(g: THREE.Group, m: MatSet): (t: number) => void {
  addPart(g, new THREE.BoxGeometry(3.6, 0.85, 1.68), m.hull, m.ink, 0, 0.66, 0);
  for (const s of [-1, 1]) {
    addPart(g, new THREE.BoxGeometry(3.7, 0.54, 0.42), m.dark, m.ink, 0, 0.29, s * 0.98);
  }
  // Front dozer blade (+X)
  addPart(g, new THREE.BoxGeometry(0.18, 0.68, 2.25), m.accent, m.ink, 2.05, 0.36, 0, 0, 0, -0.22);
  // Pivoting crane boom
  const boom = new THREE.Group();
  boom.position.set(-0.2, 1.15, 0.48);
  addPart(boom, new THREE.BoxGeometry(2.4, 0.22, 0.22), m.accent, m.ink, 0.95, 0.45, 0, 0, 0, 0.42);
  g.add(boom);
  return (t: number) => {
    boom.rotation.y = Math.sin(t * 0.45) * 0.38;
  };
}

function buildFieldFuelBowser(g: THREE.Group, m: MatSet): (t: number) => void {
  addWheels(g, [-1.65, -0.75, 1.45], 0.88, 0.38, m);
  addPart(g, new THREE.BoxGeometry(4.2, 0.38, 1.62), m.dark, m.ink, 0, 0.56, 0);
  addPart(g, new THREE.BoxGeometry(1.1, 0.92, 1.62), m.hull, m.ink, 1.52, 1.18, 0);
  addPart(g, new THREE.CylinderGeometry(0.64, 0.64, 2.75, 12), m.accent, m.ink, -0.62, 1.38, 0, 0, 0, Math.PI / 2);
  return () => {};
}

function buildModularCraneTruck(g: THREE.Group, m: MatSet): (t: number) => void {
  addWheels(g, [-1.8, -0.9, 1.25], 0.9, 0.4, m);
  addPart(g, new THREE.BoxGeometry(4.1, 0.42, 1.66), m.dark, m.ink, 0, 0.6, 0);
  addPart(g, new THREE.BoxGeometry(1.15, 0.95, 1.66), m.hull, m.ink, 1.42, 1.24, 0);
  const jib = new THREE.Group();
  jib.position.set(-0.95, 0.88, 0);
  addPart(jib, new THREE.BoxGeometry(0.95, 0.62, 0.92), m.hull, m.ink, 0, 0.31, 0);
  addPart(jib, new THREE.BoxGeometry(3.2, 0.24, 0.24), m.accent, m.ink, 1.35, 0.92, 0, 0, 0, 0.52);
  g.add(jib);
  return (t: number) => {
    jib.rotation.y = Math.sin(t * 0.42) * 0.65;
  };
}

function buildPontoonBridgeCarrier(g: THREE.Group, m: MatSet): (t: number) => void {
  addWheels(g, [-1.75, -0.8, 1.35], 0.92, 0.4, m);
  addPart(g, new THREE.BoxGeometry(4.3, 0.42, 1.7), m.dark, m.ink, 0, 0.6, 0);
  addPart(g, new THREE.BoxGeometry(1.12, 0.92, 1.68), m.hull, m.ink, 1.52, 1.22, 0);
  // Folded floating bridge ribbon sections on flatbed
  addPart(g, new THREE.BoxGeometry(2.65, 0.42, 1.95), m.accent, m.ink, -0.78, 1.04, 0);
  addPart(g, new THREE.BoxGeometry(2.55, 0.42, 1.95), m.hull, m.ink, -0.78, 1.48, 0);
  return () => {};
}

export function createModernAdEwTelAsset(
  kind: ModernAdEwTelKind,
  opts?: V48AssetOptions
): V48AssetHandle {
  const group = new THREE.Group();
  group.name = `v48_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 's400_erector_tel':
      update = buildS400Tel(group, mats);
      monumentalEligible = true;
      break;
    case 'patriot_quad_launcher':
      update = buildPatriotQuadLauncher(group, mats);
      monumentalEligible = true;
      break;
    case 'pantsir_spaag_truck':
      update = buildPantsirSpaag(group, mats);
      monumentalEligible = true;
      break;
    case 'coastal_ashm_battery':
      update = buildCoastalAshmBattery(group, mats);
      monumentalEligible = true;
      break;
    case 'counter_battery_radar':
      update = buildCounterBatteryRadar(group, mats);
      break;
    case 'ew_jammer_van':
      update = buildEwJammerVan(group, mats);
      break;
    case 'satcom_dish_trailer':
      update = buildSatcomDishTrailer(group, mats);
      break;
    case 'tethered_aerostat_winch':
      update = buildTetheredAerostatWinch(group, mats);
      break;
    case 'mobile_command_shelter':
      update = buildMobileCommandShelter(group, mats);
      break;
    case 'acoustic_sniping_array':
      update = buildAcousticSnipingArray(group, mats);
      break;
    case 'heavy_tank_transporter':
      update = buildHeavyTankTransporter(group, mats);
      monumentalEligible = true;
      break;
    case 'armored_recovery_vehicle':
      update = buildArmoredRecoveryVehicle(group, mats);
      break;
    case 'field_fuel_bowser':
      update = buildFieldFuelBowser(group, mats);
      break;
    case 'modular_crane_truck':
      update = buildModularCraneTruck(group, mats);
      break;
    case 'pontoon_bridge_carrier':
      update = buildPontoonBridgeCarrier(group, mats);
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
