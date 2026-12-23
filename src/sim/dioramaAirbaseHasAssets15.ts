import * as THREE from 'three';
import {
  addCelMesh,
  addCelPad,
  addContactShadow,
  addPolishedWheels,
  createArchShellGeo,
  createBeveledBoxGeo,
  createSideExtrudeProfile,
  disposePolishedGroup,
  evalBeaconPulse,
  makeDecalMat,
  makeInkMat,
  makeToonMat,
} from './dioramaPolishKit';

/**
 * Compute & Iron — Director v50 Additive Asset Pack (15 Airbase, Runway & HAS Assets — Polished Cel-Ink)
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
  concrete: THREE.MeshToonMaterial;
  hull: THREE.MeshToonMaterial;
  accent: THREE.MeshToonMaterial;
  dark: THREE.MeshToonMaterial;
  emissive: THREE.MeshToonMaterial;
  decal: THREE.MeshToonMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V50AssetOptions): MatSet {
  const hullHex = opts?.hullHex ?? 0x5d646d;
  const accentHex = opts?.accentHex ?? 0xd97706;
  const emissiveHex = opts?.emissiveHex ?? 0xfbbf24;
  const inkHex = opts?.inkHex ?? V50_INK_HEX;
  return {
    concrete: makeToonMat(0x80858a),
    hull: makeToonMat(hullHex),
    accent: makeToonMat(accentHex),
    dark: makeToonMat(0x1e242c),
    emissive: makeToonMat(emissiveHex, { emissive: emissiveHex, emissiveIntensity: 1.25 }),
    decal: makeDecalMat(0x262c34),
    ink: makeInkMat(inkHex, 0.94),
  };
}

function buildHas(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 5.8, 4.8, 0x262c34, m.ink, 0xd97706);
  // Real extruded thick concrete arch shelter shell + buttress ribs
  addCelMesh(g, createArchShellGeo(4.45, 2.02, 0.36, 14), m.concrete, m.ink, { edgeDeg: 24 });
  for (const bx of [-1.45, 0, 1.45]) {
    addCelMesh(g, createArchShellGeo(0.28, 2.12, 0.14, 12), m.dark, m.ink, { x: bx, edgeDeg: 28 });
  }
  const doorL = addCelMesh(g, createBeveledBoxGeo(0.3, 1.56, 1.52, 0.04), m.dark, m.ink, { x: 2.26, y: 0.78, z: -0.76 });
  const doorR = addCelMesh(g, createBeveledBoxGeo(0.3, 1.56, 1.52, 0.04), m.dark, m.ink, { x: 2.26, y: 0.78, z: 0.76 });
  addCelMesh(doorL, new THREE.BoxGeometry(0.34, 0.14, 1.38), m.accent, m.ink, { y: 0.3, edgeDeg: 40 });
  addCelMesh(doorR, new THREE.BoxGeometry(0.34, 0.14, 1.38), m.accent, m.ink, { y: 0.3, edgeDeg: 40 });
  addCelMesh(g, createBeveledBoxGeo(0.28, 0.36, 1.52, 0.03), m.accent, m.ink, { x: 2.38, y: 1.48 });
  return (t: number) => {
    const open = Math.max(0, Math.min(1, Math.sin(t * 0.45) * 0.5 + 0.5));
    doorL.position.z = -0.76 - open * 0.92;
    doorR.position.z = 0.76 + open * 0.92;
  };
}

function buildQraHangar(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 5.0, 4.2, 0x262c34, m.ink, 0xd97706);
  addCelMesh(g, createBeveledBoxGeo(3.85, 1.78, 3.25, 0.06), m.hull, m.ink, { y: 0.89 });
  addCelMesh(g, createBeveledBoxGeo(4.1, 0.28, 3.5, 0.05), m.dark, m.ink, { y: 1.9 });
  addCelMesh(g, createBeveledBoxGeo(0.18, 1.38, 2.3, 0.03), m.dark, m.ink, { x: 1.94, y: 0.69 });
  addCelMesh(g, new THREE.BoxGeometry(0.2, 0.16, 2.36), m.emissive, m.ink, { x: 1.98, y: 1.44, edgeDeg: 55 });
  return () => {};
}

function buildRunwayThresholdBar(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 4.2, 5.0, 0x262c34, m.ink);
  for (let i = -2; i <= 2; i++) {
    addCelMesh(g, createBeveledBoxGeo(2.65, 0.045, 0.48, 0.01), m.concrete, m.ink, { y: 0.04, z: i * 0.86, edgeDeg: 45 });
  }
  return () => {};
}

function buildArrestorCable(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.5, 4.5, 0x262c34, m.ink, 0xfbbf24);
  addCelMesh(g, createBeveledBoxGeo(0.78, 0.3, 0.72, 0.04), m.accent, m.ink, { y: 0.15, z: -1.85 });
  addCelMesh(g, createBeveledBoxGeo(0.78, 0.3, 0.72, 0.04), m.accent, m.ink, { y: 0.15, z: 1.85 });
  addCelMesh(g, new THREE.CylinderGeometry(0.038, 0.038, 3.56, 6), m.dark, m.ink, { y: 0.11, rx: Math.PI / 2 });
  return () => {};
}

function buildBlastRevetment(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 4.6, 4.6, 0x262c34, m.ink);
  addCelMesh(g, createBeveledBoxGeo(0.58, 1.48, 3.68, 0.05), m.concrete, m.ink, { x: -1.66, y: 0.74 });
  addCelMesh(g, createBeveledBoxGeo(3.45, 1.48, 0.58, 0.05), m.concrete, m.ink, { x: -0.1, y: 0.74, z: -1.66 });
  addCelMesh(g, createBeveledBoxGeo(3.45, 1.48, 0.58, 0.05), m.concrete, m.ink, { x: -0.1, y: 0.74, z: 1.66 });
  return () => {};
}

function buildBombLoaderDolly(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 2.7, 1.6, 0.44);
  const wheelRig = addPolishedWheels(g, [-0.72, 0.72], 0.54, 0.2, 0.14, m.dark, m.accent, m.ink);
  addCelMesh(g, createBeveledBoxGeo(2.15, 0.28, 0.98, 0.03), m.accent, m.ink, { y: 0.34 });
  addCelMesh(g, new THREE.CapsuleGeometry(0.19, 1.28, 6, 10), m.hull, m.ink, { y: 0.7, rz: Math.PI / 2, edgeDeg: 38 });
  addCelMesh(g, createBeveledBoxGeo(0.32, 0.38, 0.46, 0.02), m.dark, m.ink, { x: -0.78, y: 0.7 });
  return (t: number) => wheelRig.update(t, 0.7);
}

function buildJetStarterCart(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 2.4, 1.5, 0.42);
  const wheelRig = addPolishedWheels(g, [-0.45, 0.45], 0.5, 0.18, 0.12, m.dark, m.accent, m.ink);
  addCelMesh(g, createBeveledBoxGeo(1.48, 0.8, 0.94, 0.05), m.accent, m.ink, { y: 0.56 });
  addCelMesh(g, createBeveledBoxGeo(0.76, 0.1, 0.12, 0.015), m.dark, m.ink, { x: 1.02, y: 0.28, rz: -0.22 });
  return (t: number) => wheelRig.update(t, 0.5);
}

function buildFuelTankFarm(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 4.8, 4.0, 0x262c34, m.ink, 0xd97706);
  for (const tx of [-1.06, 1.06]) {
    addCelMesh(g, new THREE.CylinderGeometry(1.06, 1.06, 2.24, 14), m.concrete, m.ink, { x: tx, y: 1.12 });
    addCelMesh(g, new THREE.CylinderGeometry(1.1, 1.1, 0.14, 14), m.accent, m.ink, { x: tx, y: 1.72, edgeDeg: 38 });
  }
  addCelMesh(g, createBeveledBoxGeo(2.15, 0.18, 0.36, 0.025), m.accent, m.ink, { y: 2.3 });
  addCelMesh(g, createBeveledBoxGeo(4.3, 0.34, 0.24, 0.03), m.dark, m.ink, { y: 0.17, z: 1.66 });
  addCelMesh(g, createBeveledBoxGeo(4.3, 0.34, 0.24, 0.03), m.dark, m.ink, { y: 0.17, z: -1.66 });
  return () => {};
}

function buildFireCrashTruck(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 4.8, 2.5, 0.52);
  const wheelRig = addPolishedWheels(g, [-1.45, -0.5, 1.25], 0.9, 0.38, 0.26, m.dark, m.accent, m.ink);
  addCelMesh(g, createBeveledBoxGeo(4.05, 0.44, 1.68, 0.04), m.dark, m.ink, { y: 0.6 });
  const bodyGeo = createSideExtrudeProfile(
    [
      [-1.92, 0.78],
      [1.92, 0.78],
      [2.02, 1.22],
      [1.62, 1.84],
      [-1.92, 1.84],
    ],
    1.72,
    true,
  );
  addCelMesh(g, bodyGeo, m.accent, m.ink, { edgeDeg: 22 });
  addCelMesh(g, new THREE.BoxGeometry(0.1, 0.34, 1.38), m.dark, m.ink, { x: 1.82, y: 1.48, rz: 0.46 });
  const cannon = addCelMesh(g, new THREE.CylinderGeometry(0.08, 0.11, 0.98, 8), m.dark, m.ink, { x: 1.25, y: 1.98, rz: Math.PI / 2 - 0.25 });
  const strobe = addCelMesh(g, new THREE.BoxGeometry(0.24, 0.14, 0.88), m.emissive, m.ink, { x: 1.15, y: 1.92, edgeDeg: 55 });
  return (t: number) => {
    cannon.rotation.y = Math.sin(t * 0.9) * 0.42;
    strobe.scale.y = 0.8 + evalBeaconPulse(t, 6.5) * 0.35;
    wheelRig.update(t, 1.4);
  };
}

function buildMunitionsIgloo(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 5.2, 4.2, 0x2a2f34, m.ink, 0xd97706);
  addCelMesh(g, createArchShellGeo(3.68, 1.86, 0.34, 12), m.concrete, m.ink, { x: -0.2, edgeDeg: 24 });
  addCelMesh(g, createBeveledBoxGeo(0.48, 1.68, 3.16, 0.05), m.concrete, m.ink, { x: 1.72, y: 0.84 });
  addCelMesh(g, createBeveledBoxGeo(0.26, 1.18, 1.48, 0.03), m.dark, m.ink, { x: 1.96, y: 0.59 });
  return () => {};
}

function buildAtcTower(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 3.1, 3.1, 0x262c34, m.ink, 0xd97706);
  addCelMesh(g, new THREE.CylinderGeometry(0.7, 0.94, 3.85, 8), m.concrete, m.ink, { y: 1.925 });
  addCelMesh(g, new THREE.CylinderGeometry(1.42, 1.04, 1.18, 8), m.emissive, m.ink, { y: 4.28, edgeDeg: 45 });
  addCelMesh(g, new THREE.CylinderGeometry(1.56, 1.56, 0.26, 8), m.dark, m.ink, { y: 4.98 });
  const radar = addCelMesh(g, createBeveledBoxGeo(0.2, 0.26, 1.42, 0.025), m.accent, m.ink, { y: 5.32 });
  return (t: number) => {
    radar.rotation.y = t * 2.4;
  };
}

function buildIlsLocalizer(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.7, 4.5, 0x262c34, m.ink);
  addCelMesh(g, createBeveledBoxGeo(0.24, 0.18, 3.86, 0.025), m.accent, m.ink, { y: 0.28 });
  for (let i = -3; i <= 3; i++) {
    addCelMesh(g, new THREE.CylinderGeometry(0.055, 0.065, 1.18, 6), m.hull, m.ink, { y: 0.68, z: i * 0.54 });
  }
  return () => {};
}

function buildPapiBar(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.5, 3.1, 0x262c34, m.ink);
  for (let i = 0; i < 4; i++) {
    addCelMesh(g, createBeveledBoxGeo(0.44, 0.36, 0.46, 0.03), m.dark, m.ink, { y: 0.24, z: -0.96 + i * 0.64 });
    addCelMesh(g, new THREE.BoxGeometry(0.08, 0.2, 0.28), m.emissive, m.ink, { x: 0.25, y: 0.24, z: -0.96 + i * 0.64, edgeDeg: 55 });
  }
  return () => {};
}

function buildRunwayStrobe(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 1.0, 1.0, 0.34);
  addCelMesh(g, new THREE.CylinderGeometry(0.24, 0.3, 0.18, 8), m.dark, m.ink, { y: 0.09 });
  const bulb = addCelMesh(g, new THREE.SphereGeometry(0.15, 8, 6), m.emissive, m.ink, { y: 0.28, edgeDeg: 50 });
  return (t: number) => {
    bulb.scale.setScalar(0.8 + evalBeaconPulse(t, 7.5) * 0.35);
  };
}

function buildWindsockMast(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.2, 1.2, 0x262c34, m.ink);
  addCelMesh(g, new THREE.CylinderGeometry(0.048, 0.064, 2.88, 6), m.hull, m.ink, { y: 1.44 });
  const sock = new THREE.Group();
  sock.position.set(0, 2.74, 0);
  addCelMesh(sock, new THREE.CylinderGeometry(0.11, 0.23, 1.08, 8), m.accent, m.ink, { x: 0.56, y: -0.06, rz: Math.PI / 2 - 0.12 });
  g.add(sock);
  return (t: number) => {
    sock.rotation.y = Math.sin(t * 1.1) * 0.3;
    sock.rotation.z = Math.sin(t * 3.1) * 0.06;
  };
}

export function createAirbaseHasAsset(
  kind: AirbaseHasAssetKind,
  opts?: V50AssetOptions,
): V50AssetHandle {
  const group = new THREE.Group();
  group.name = `v50_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 'hardened_aircraft_shelter': update = buildHas(group, mats); monumentalEligible = true; break;
    case 'quick_reaction_hangar': update = buildQraHangar(group, mats); break;
    case 'runway_threshold_bar': update = buildRunwayThresholdBar(group, mats); break;
    case 'arrestor_cable_unit': update = buildArrestorCable(group, mats); break;
    case 'blast_deflection_revetment': update = buildBlastRevetment(group, mats); break;
    case 'bomb_loader_dolly': update = buildBombLoaderDolly(group, mats); break;
    case 'jet_starter_cart': update = buildJetStarterCart(group, mats); break;
    case 'aviation_fuel_tank_farm': update = buildFuelTankFarm(group, mats); monumentalEligible = true; break;
    case 'airbase_fire_crash_truck': update = buildFireCrashTruck(group, mats); break;
    case 'weapon_munitions_igloo': update = buildMunitionsIgloo(group, mats); monumentalEligible = true; break;
    case 'atc_control_tower': update = buildAtcTower(group, mats); monumentalEligible = true; break;
    case 'ils_localizer_array': update = buildIlsLocalizer(group, mats); break;
    case 'papi_glide_slope_bar': update = buildPapiBar(group, mats); break;
    case 'runway_edge_strobe': update = buildRunwayStrobe(group, mats); break;
    case 'airbase_windsock_mast': update = buildWindsockMast(group, mats); break;
  }

  if (opts?.scale && opts.scale !== 1) group.scale.setScalar(opts.scale);

  return {
    kind,
    group,
    monumentalEligible,
    update,
    dispose: () => disposePolishedGroup(group),
  };
}
