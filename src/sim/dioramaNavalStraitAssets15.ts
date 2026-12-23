import * as THREE from 'three';
import {
  addCelMesh,
  addCelPad,
  addContactShadow,
  applyVesselWave,
  createBarrelFxRig,
  createBeveledBoxGeo,
  createShipHullGeo,
  createSideExtrudeProfile,
  disposePolishedGroup,
  evalBeaconPulse,
  evalFiringCycle,
  makeDecalMat,
  makeInkMat,
  makeToonMat,
} from './dioramaPolishKit';

/**
 * Compute & Iron — Director v49 Additive Asset Pack (15 Naval, Harbor & Strait Chokepoint Assets — Polished Cel-Ink)
 */

export const V49_INK_HEX = 0x0b1117;

export type NavalStraitAssetKind =
  | 'sts_gantry_crane'
  | 'iso_shipping_container_stack'
  | 'concrete_quay_bollard'
  | 'floating_drydock_caisson'
  | 'port_lighthouse_tower'
  | 'offshore_oil_platform_leg'
  | 'navigation_channel_buoy'
  | 'lng_terminal_sphere'
  | 'sea_wall_tetrapod_row'
  | 'radar_vts_coastal_mast'
  | 'sub_sail_periscope_prop'
  | 'carrier_jet_blast_deflector'
  | 'phalanx_ciws_mount'
  | 'rigid_inflatable_rhib'
  | 'harbor_tug_silhouette';

export const NAVAL_STRAIT_ASSET_KINDS: readonly NavalStraitAssetKind[] = [
  'sts_gantry_crane',
  'iso_shipping_container_stack',
  'concrete_quay_bollard',
  'floating_drydock_caisson',
  'port_lighthouse_tower',
  'offshore_oil_platform_leg',
  'navigation_channel_buoy',
  'lng_terminal_sphere',
  'sea_wall_tetrapod_row',
  'radar_vts_coastal_mast',
  'sub_sail_periscope_prop',
  'carrier_jet_blast_deflector',
  'phalanx_ciws_mount',
  'rigid_inflatable_rhib',
  'harbor_tug_silhouette',
] as const;

export interface V49AssetOptions {
  hullHex?: number;
  accentHex?: number;
  emissiveHex?: number;
  inkHex?: number;
  scale?: number;
}

export interface V49AssetHandle {
  kind: NavalStraitAssetKind;
  group: THREE.Group;
  monumentalEligible: boolean;
  update: (t: number) => void;
  dispose: () => void;
}

interface MatSet {
  hull: THREE.MeshToonMaterial;
  accent: THREE.MeshToonMaterial;
  dark: THREE.MeshToonMaterial;
  concrete: THREE.MeshToonMaterial;
  emissive: THREE.MeshToonMaterial;
  decal: THREE.MeshToonMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V49AssetOptions): MatSet {
  const hullHex = opts?.hullHex ?? 0x4b5c6b;
  const accentHex = opts?.accentHex ?? 0xc86d36;
  const emissiveHex = opts?.emissiveHex ?? 0x22d3ee;
  const inkHex = opts?.inkHex ?? V49_INK_HEX;
  return {
    hull: makeToonMat(hullHex),
    accent: makeToonMat(accentHex),
    dark: makeToonMat(0x1c222b),
    concrete: makeToonMat(0x83888e),
    emissive: makeToonMat(emissiveHex, { emissive: emissiveHex, emissiveIntensity: 1.25 }),
    decal: makeDecalMat(0x242c36),
    ink: makeInkMat(inkHex, 0.94),
  };
}

function buildStsGantryCrane(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 4.2, 3.4, 0x242c36, m.ink, 0xf59e0b);
  for (const lx of [-1.0, 1.0]) {
    for (const lz of [-1.05, 1.05]) {
      addCelMesh(g, createBeveledBoxGeo(0.3, 3.65, 0.3, 0.03), m.accent, m.ink, { x: lx, y: 1.825, z: lz });
    }
  }
  addCelMesh(g, createBeveledBoxGeo(2.35, 0.34, 2.45, 0.03), m.dark, m.ink, { y: 1.36 });
  addCelMesh(g, createBeveledBoxGeo(2.35, 0.38, 2.45, 0.04), m.accent, m.ink, { y: 3.62 });
  addCelMesh(g, createBeveledBoxGeo(5.75, 0.3, 0.88, 0.03), m.accent, m.ink, { x: 1.25, y: 3.94 });
  addCelMesh(g, createBeveledBoxGeo(0.26, 1.72, 1.2, 0.03), m.dark, m.ink, { y: 4.58 });
  // Stay cables
  addCelMesh(g, new THREE.CylinderGeometry(0.03, 0.03, 4.1, 5), m.dark, m.ink, { x: 1.9, y: 4.65, rz: 1.22 });
  const trolley = addCelMesh(g, createBeveledBoxGeo(0.68, 0.4, 0.76, 0.04), m.dark, m.ink, { x: 1.8, y: 3.62 });
  return (t: number) => {
    trolley.position.x = 1.1 + Math.sin(t * 0.55) * 1.45;
  };
}

function buildContainerStack(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 4.1, 2.9, 0x242c36, m.ink);
  const items: Array<[number, number, number, THREE.Material]> = [
    [0, 0.48, -0.62, m.hull],
    [0, 0.48, 0.62, m.accent],
    [0, 1.44, -0.62, m.dark],
    [0.12, 1.44, 0.62, m.hull],
  ];
  for (const [x, y, z, mat] of items) {
    addCelMesh(g, createBeveledBoxGeo(3.25, 0.96, 1.12, 0.03), mat, m.ink, { x, y, z });
    for (const rx of [-1.2, -0.6, 0, 0.6, 1.2]) {
      addCelMesh(g, new THREE.BoxGeometry(0.08, 0.82, 1.16), mat, m.ink, { x: x + rx, y, z, edgeDeg: 35 });
    }
  }
  return () => {};
}

function buildConcreteQuayBollard(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 2.2, 1.8, 0.44);
  addCelMesh(g, createBeveledBoxGeo(1.85, 0.4, 1.44, 0.05), m.concrete, m.ink, { y: 0.2 });
  addCelMesh(g, new THREE.CylinderGeometry(0.18, 0.26, 0.5, 10), m.dark, m.ink, { y: 0.64 });
  addCelMesh(g, new THREE.CylinderGeometry(0.3, 0.28, 0.16, 10), m.accent, m.ink, { y: 0.92 });
  return () => {};
}

function buildFloatingDrydockCaisson(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 5.4, 3.6, 0.48);
  addCelMesh(g, createBeveledBoxGeo(4.9, 0.48, 3.15, 0.05), m.dark, m.ink, { y: 0.24 });
  for (const sz of [-1.34, 1.34]) {
    const wallGeo = createSideExtrudeProfile(
      [
        [-2.35, 0.44],
        [2.35, 0.44],
        [2.15, 2.1],
        [-2.15, 2.1],
      ],
      0.48,
      true,
    );
    addCelMesh(g, wallGeo, m.hull, m.ink, { z: sz, edgeDeg: 24 });
  }
  addCelMesh(g, createBeveledBoxGeo(1.22, 0.3, 0.56, 0.04), m.accent, m.ink, { x: 1.5, y: 2.24, z: -1.34 });
  addCelMesh(g, createBeveledBoxGeo(1.22, 0.3, 0.56, 0.04), m.accent, m.ink, { x: -1.5, y: 2.24, z: 1.34 });
  return () => {};
}

function buildPortLighthouse(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.3, 2.3, 0x242c36, m.ink);
  addCelMesh(g, new THREE.CylinderGeometry(0.56, 0.88, 3.45, 10), m.concrete, m.ink, { y: 1.725 });
  addCelMesh(g, new THREE.CylinderGeometry(0.7, 0.7, 0.18, 10), m.dark, m.ink, { y: 3.48 });
  addCelMesh(g, new THREE.CylinderGeometry(0.46, 0.46, 0.7, 10), m.emissive, m.ink, { y: 3.9, edgeDeg: 45 });
  addCelMesh(g, new THREE.ConeGeometry(0.6, 0.56, 10), m.accent, m.ink, { y: 4.5 });
  const beam = new THREE.Group();
  beam.position.set(0, 3.9, 0);
  addCelMesh(beam, new THREE.ConeGeometry(0.28, 1.35, 6), m.emissive, m.ink, { x: 0.9, rz: -Math.PI / 2, edgeDeg: 60 });
  g.add(beam);
  return (t: number) => {
    beam.rotation.y = t * 1.9;
  };
}

function buildOffshoreOilLeg(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 3.8, 3.8, 0x1e2c38, m.ink);
  for (const lx of [-1.02, 1.02]) {
    for (const lz of [-1.02, 1.02]) {
      addCelMesh(g, new THREE.CylinderGeometry(0.24, 0.3, 3.05, 8), m.accent, m.ink, { x: lx, y: 1.525, z: lz });
    }
  }
  addCelMesh(g, createBeveledBoxGeo(3.28, 0.54, 3.28, 0.06), m.hull, m.ink, { y: 3.22 });
  addCelMesh(g, createBeveledBoxGeo(1.44, 1.08, 1.44, 0.06), m.dark, m.ink, { x: -0.5, y: 4.0 });
  addCelMesh(g, new THREE.CylinderGeometry(0.9, 0.9, 0.14, 12), m.concrete, m.ink, { x: 1.28, y: 3.56, z: 0.72 });
  const flare = addCelMesh(g, new THREE.ConeGeometry(0.18, 0.58, 6), makeToonMat(0xff9b32, { emissive: 0xff9b32, emissiveIntensity: 1.4 }), m.ink, { x: -1.65, y: 4.6, z: -1.2, edgeDeg: 55 });
  return (t: number) => {
    const p = 0.8 + evalBeaconPulse(t, 7.2) * 0.45;
    flare.scale.set(1, p, 1);
  };
}

function buildNavChannelBuoy(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 1.8, 1.8, 0.36);
  const buoy = new THREE.Group();
  buoy.position.set(0, 0.2, 0);
  addCelMesh(buoy, new THREE.CylinderGeometry(0.54, 0.64, 0.42, 8), m.accent, m.ink, { y: 0.21 });
  addCelMesh(buoy, new THREE.CylinderGeometry(0.15, 0.36, 1.28, 4), m.accent, m.ink, { y: 1.04, ry: Math.PI / 4 });
  const lamp = addCelMesh(buoy, new THREE.SphereGeometry(0.12, 8, 6), m.emissive, m.ink, { y: 1.76, edgeDeg: 50 });
  g.add(buoy);
  return (t: number) => {
    applyVesselWave(buoy, t, 1.1, 1.4);
    lamp.scale.setScalar(0.8 + evalBeaconPulse(t, 4.2) * 0.35);
  };
}

function buildLngTerminalSphere(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 3.7, 3.7, 0x242c36, m.ink, 0xc86d36);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addCelMesh(g, new THREE.CylinderGeometry(0.15, 0.19, 1.38, 8), m.dark, m.ink, {
      x: Math.cos(a) * 0.96,
      y: 0.69,
      z: Math.sin(a) * 0.96,
    });
  }
  addCelMesh(g, new THREE.IcosahedronGeometry(1.4, 1), m.concrete, m.ink, { y: 1.8, edgeDeg: 24 });
  addCelMesh(g, new THREE.TorusGeometry(1.42, 0.065, 6, 20), m.accent, m.ink, { y: 1.8, rx: Math.PI / 2, edgeDeg: 45 });
  return () => {};
}

function buildSeaWallTetrapods(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 4.2, 2.2, 0.44);
  for (let i = -1; i <= 1; i++) {
    const pod = new THREE.Group();
    pod.position.set(i * 1.15, 0.46, (i % 2) * 0.22);
    pod.rotation.y = i * 0.65;
    addCelMesh(pod, new THREE.CylinderGeometry(0.16, 0.25, 0.88, 6), m.concrete, m.ink, { y: 0.32 });
    addCelMesh(pod, new THREE.CylinderGeometry(0.16, 0.25, 0.88, 6), m.concrete, m.ink, { x: 0.32, y: -0.18, rz: -1.9 });
    addCelMesh(pod, new THREE.CylinderGeometry(0.16, 0.25, 0.88, 6), m.concrete, m.ink, { x: -0.22, y: -0.18, z: 0.26, rx: 1.2, rz: 0.9 });
    addCelMesh(pod, new THREE.CylinderGeometry(0.16, 0.25, 0.88, 6), m.concrete, m.ink, { x: -0.22, y: -0.18, z: -0.26, rx: -1.2, rz: 0.9 });
    g.add(pod);
  }
  return () => {};
}

function buildRadarVtsMast(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.9, 1.9, 0x242c36, m.ink);
  addCelMesh(g, createBeveledBoxGeo(1.16, 0.56, 1.16, 0.05), m.dark, m.ink, { y: 0.28 });
  addCelMesh(g, new THREE.CylinderGeometry(0.15, 0.34, 3.65, 6), m.hull, m.ink, { y: 2.36 });
  const scanner = addCelMesh(g, createBeveledBoxGeo(0.24, 0.28, 1.82, 0.03), m.emissive, m.ink, { y: 4.28, edgeDeg: 45 });
  return (t: number) => {
    scanner.rotation.y = t * 2.9;
  };
}

function buildSubSailProp(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 3.4, 1.8, 0x1b2d3b, m.ink);
  const sailGeo = createSideExtrudeProfile(
    [
      [-1.18, 0],
      [1.12, 0],
      [1.32, 0.65],
      [0.92, 1.56],
      [-0.95, 1.56],
    ],
    0.72,
    true,
    0.06,
    0.04,
  );
  addCelMesh(g, sailGeo, m.dark, m.ink, { edgeDeg: 24 });
  addCelMesh(g, createBeveledBoxGeo(0.58, 0.12, 1.72, 0.025), m.hull, m.ink, { x: 0.36, y: 1.06 });
  const peri = addCelMesh(g, new THREE.CylinderGeometry(0.058, 0.065, 0.98, 6), m.accent, m.ink, { x: 0.25, y: 2.0 });
  addCelMesh(g, new THREE.CylinderGeometry(0.085, 0.095, 0.72, 6), m.hull, m.ink, { x: -0.35, y: 1.9 });
  return (t: number) => {
    peri.rotation.y = Math.sin(t * 0.7) * 0.95;
  };
}

function buildJetBlastDeflector(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.5, 3.4, 0x242c36, m.ink, 0xf59e0b);
  const panel = addCelMesh(g, createBeveledBoxGeo(0.2, 1.42, 2.86, 0.03), m.hull, m.ink, { y: 0.68, rz: 0.68 });
  for (const pz of [-0.95, 0, 0.95]) {
    addCelMesh(g, createBeveledBoxGeo(0.14, 0.8, 0.14, 0.02), m.dark, m.ink, { x: -0.46, y: 0.35, z: pz, rz: -0.45 });
  }
  return (t: number) => {
    const raise = Math.max(0, Math.min(1, Math.sin(t * 0.5) * 0.5 + 0.5));
    panel.rotation.z = 0.28 + raise * 0.58;
  };
}

function buildPhalanxCiws(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.1, 2.1, 0x242c36, m.ink);
  addCelMesh(g, new THREE.CylinderGeometry(0.58, 0.68, 0.46, 10), m.dark, m.ink, { y: 0.23 });
  const mount = new THREE.Group();
  mount.position.set(0, 0.46, 0);
  addCelMesh(mount, createBeveledBoxGeo(0.88, 0.74, 0.82, 0.05), m.hull, m.ink, { x: -0.1, y: 0.37 });
  addCelMesh(mount, new THREE.CapsuleGeometry(0.33, 0.7, 6, 12), m.concrete, m.ink, { x: -0.05, y: 1.06, edgeDeg: 38 });
  const gun = addCelMesh(mount, new THREE.CylinderGeometry(0.085, 0.105, 1.18, 8), m.dark, m.ink, { x: 0.68, y: 0.42, rz: Math.PI / 2 });
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, -0.62, 0); gun.add(muzzle);
  const fx = createBarrelFxRig(muzzle, 0.45, 0xffd166);
  g.add(mount);
  return (t: number) => {
    mount.rotation.y = Math.sin(t * 1.45) * 0.92;
    fx.update(evalFiringCycle(t, 0.22, 0.0, 0.02, 0.09));
  };
}

function buildRigidInflatableRhib(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 3.2, 2.0, 0.44);
  const boat = new THREE.Group();
  g.add(boat);
  addCelMesh(boat, createShipHullGeo(2.75, 1.16, 0.38, 0.34, 0.06, 0.025), m.hull, m.ink, { edgeDeg: 24 });
  addCelMesh(boat, new THREE.CapsuleGeometry(0.22, 2.25, 6, 8), m.dark, m.ink, { y: 0.3, z: 0.62, rz: Math.PI / 2, edgeDeg: 38 });
  addCelMesh(boat, new THREE.CapsuleGeometry(0.22, 2.25, 6, 8), m.dark, m.ink, { y: 0.3, z: -0.62, rz: Math.PI / 2, edgeDeg: 38 });
  addCelMesh(boat, createBeveledBoxGeo(0.58, 0.58, 0.56, 0.04), m.accent, m.ink, { x: -0.1, y: 0.6 });
  addCelMesh(boat, createBeveledBoxGeo(0.26, 0.48, 0.22, 0.025), m.dark, m.ink, { x: -1.44, y: 0.34, z: 0.24 });
  addCelMesh(boat, createBeveledBoxGeo(0.26, 0.48, 0.22, 0.025), m.dark, m.ink, { x: -1.44, y: 0.34, z: -0.24 });
  return (t: number) => applyVesselWave(boat, t, 2.2, 1.25);
}

function buildHarborTug(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 4.1, 2.4, 0.48);
  const boat = new THREE.Group();
  g.add(boat);
  addCelMesh(boat, createShipHullGeo(3.6, 1.72, 0.72, 0.26, 0.14, 0.04), m.dark, m.ink, { edgeDeg: 22 });
  addCelMesh(boat, createBeveledBoxGeo(2.95, 0.26, 1.5, 0.04), m.accent, m.ink, { y: 0.8 });
  addCelMesh(boat, createBeveledBoxGeo(1.22, 0.9, 1.18, 0.06), m.hull, m.ink, { x: 0.35, y: 1.28 });
  addCelMesh(boat, new THREE.BoxGeometry(0.12, 0.24, 0.96), m.emissive, m.ink, { x: 0.96, y: 1.52, edgeDeg: 50 });
  addCelMesh(boat, new THREE.CylinderGeometry(0.14, 0.17, 0.68, 8), m.accent, m.ink, { x: -0.64, y: 1.22 });
  return (t: number) => applyVesselWave(boat, t, 0.6, 0.95);
}

export function createNavalStraitAsset(
  kind: NavalStraitAssetKind,
  opts?: V49AssetOptions,
): V49AssetHandle {
  const group = new THREE.Group();
  group.name = `v49_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 'sts_gantry_crane': update = buildStsGantryCrane(group, mats); monumentalEligible = true; break;
    case 'iso_shipping_container_stack': update = buildContainerStack(group, mats); break;
    case 'concrete_quay_bollard': update = buildConcreteQuayBollard(group, mats); break;
    case 'floating_drydock_caisson': update = buildFloatingDrydockCaisson(group, mats); monumentalEligible = true; break;
    case 'port_lighthouse_tower': update = buildPortLighthouse(group, mats); break;
    case 'offshore_oil_platform_leg': update = buildOffshoreOilLeg(group, mats); monumentalEligible = true; break;
    case 'navigation_channel_buoy': update = buildNavChannelBuoy(group, mats); break;
    case 'lng_terminal_sphere': update = buildLngTerminalSphere(group, mats); monumentalEligible = true; break;
    case 'sea_wall_tetrapod_row': update = buildSeaWallTetrapods(group, mats); break;
    case 'radar_vts_coastal_mast': update = buildRadarVtsMast(group, mats); break;
    case 'sub_sail_periscope_prop': update = buildSubSailProp(group, mats); break;
    case 'carrier_jet_blast_deflector': update = buildJetBlastDeflector(group, mats); break;
    case 'phalanx_ciws_mount': update = buildPhalanxCiws(group, mats); break;
    case 'rigid_inflatable_rhib': update = buildRigidInflatableRhib(group, mats); break;
    case 'harbor_tug_silhouette': update = buildHarborTug(group, mats); break;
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
