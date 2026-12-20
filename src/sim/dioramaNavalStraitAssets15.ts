import * as THREE from 'three';

/**
 * Compute & Iron — Director v49 Additive Asset Pack (15 Naval, Harbor & Strait Chokepoint Assets)
 *
 * Categories (5 each):
 *  - Harbor & Port Infrastructure:
 *      sts_gantry_crane, iso_shipping_container_stack, concrete_quay_bollard,
 *      floating_drydock_caisson, port_lighthouse_tower
 *  - Strait & Maritime Chokepoints:
 *      offshore_oil_platform_leg, navigation_channel_buoy, lng_terminal_sphere,
 *      sea_wall_tetrapod_row, radar_vts_coastal_mast
 *  - Naval Fittings & Amphibious Craft:
 *      sub_sail_periscope_prop, carrier_jet_blast_deflector, phalanx_ciws_mount,
 *      rigid_inflatable_rhib, harbor_tug_silhouette
 *
 * Guardrails:
 *  - Pure f(t) deterministic animation (zero Math dot random)
 *  - +X forward, y = 0 flush
 *  - #0b1117 cel-ink outlines via EdgesGeometry
 *  - polygonOffset on ground pads/decals
 *  - Monumental low-angle flag ONLY on gantry cranes, drydocks, LNG spheres, and offshore rigs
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
  hull: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  emissive: THREE.MeshStandardMaterial;
  decal: THREE.MeshStandardMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V49AssetOptions): MatSet {
  const hullHex = opts?.hullHex ?? 0x4b5c6b; // maritime steel blue-grey
  const accentHex = opts?.accentHex ?? 0xc26d38; // industrial port orange-rust
  const emissiveHex = opts?.emissiveHex ?? 0x22d3ee;
  const inkHex = opts?.inkHex ?? V49_INK_HEX;

  return {
    hull: new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.68, metalness: 0.36 }),
    accent: new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.62, metalness: 0.38 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1c222b, roughness: 0.82, metalness: 0.3 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x7b8085, roughness: 0.92, metalness: 0.05 }),
    emissive: new THREE.MeshStandardMaterial({
      color: emissiveHex,
      emissive: emissiveHex,
      emissiveIntensity: 1.45,
      roughness: 0.3,
      metalness: 0.1,
    }),
    decal: new THREE.MeshStandardMaterial({
      color: 0x242c36,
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

function buildStsGantryCrane(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 3.8, 3.0, m.decal, m.ink);
  // Four portal legs + upper cross-beams
  for (const lx of [-1.0, 1.0]) {
    for (const lz of [-1.05, 1.05]) {
      addPart(g, new THREE.BoxGeometry(0.28, 3.6, 0.28), m.accent, m.ink, lx, 1.8, lz);
    }
  }
  addPart(g, new THREE.BoxGeometry(2.3, 0.34, 2.4), m.dark, m.ink, 0, 1.35, 0);
  addPart(g, new THREE.BoxGeometry(2.3, 0.36, 2.4), m.accent, m.ink, 0, 3.6, 0);
  // Long seaward boom (+X)
  addPart(g, new THREE.BoxGeometry(5.6, 0.28, 0.85), m.accent, m.ink, 1.25, 3.92, 0);
  // A-frame apex
  addPart(g, new THREE.BoxGeometry(0.22, 1.65, 1.15), m.dark, m.ink, 0, 4.55, 0);
  const trolley = addPart(g, new THREE.BoxGeometry(0.65, 0.38, 0.72), m.dark, m.ink, 1.8, 3.62, 0);
  return (t: number) => {
    trolley.position.x = 1.1 + Math.sin(t * 0.55) * 1.4;
  };
}

function buildContainerStack(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 3.8, 2.6, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(3.2, 0.96, 1.1), m.hull, m.ink, 0, 0.48, -0.62);
  addPart(g, new THREE.BoxGeometry(3.2, 0.96, 1.1), m.accent, m.ink, 0, 0.48, 0.62);
  addPart(g, new THREE.BoxGeometry(3.2, 0.96, 1.1), m.dark, m.ink, 0, 1.44, -0.62);
  addPart(g, new THREE.BoxGeometry(3.2, 0.96, 1.1), m.hull, m.ink, 0.12, 1.44, 0.62);
  return () => {};
}

function buildConcreteQuayBollard(g: THREE.Group, m: MatSet): (t: number) => void {
  addPart(g, new THREE.BoxGeometry(1.8, 0.38, 1.4), m.concrete, m.ink, 0, 0.19, 0);
  addPart(g, new THREE.CylinderGeometry(0.18, 0.24, 0.48, 8), m.dark, m.ink, 0, 0.62, 0);
  addPart(g, new THREE.CylinderGeometry(0.28, 0.26, 0.14, 8), m.accent, m.ink, 0, 0.88, 0);
  return () => {};
}

function buildFloatingDrydockCaisson(g: THREE.Group, m: MatSet): (t: number) => void {
  // U-shaped steel floating drydock wing walls
  addPart(g, new THREE.BoxGeometry(4.8, 0.46, 3.1), m.dark, m.ink, 0, 0.23, 0);
  addPart(g, new THREE.BoxGeometry(4.6, 1.85, 0.48), m.hull, m.ink, 0, 1.15, -1.32);
  addPart(g, new THREE.BoxGeometry(4.6, 1.85, 0.48), m.hull, m.ink, 0, 1.15, 1.32);
  addPart(g, new THREE.BoxGeometry(1.2, 0.28, 0.54), m.accent, m.ink, 1.5, 2.2, -1.32);
  addPart(g, new THREE.BoxGeometry(1.2, 0.28, 0.54), m.accent, m.ink, -1.5, 2.2, 1.32);
  return () => {};
}

function buildPortLighthouse(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.0, 2.0, m.decal, m.ink);
  addPart(g, new THREE.CylinderGeometry(0.55, 0.85, 3.4, 10), m.concrete, m.ink, 0, 1.7, 0);
  addPart(g, new THREE.CylinderGeometry(0.68, 0.68, 0.16, 10), m.dark, m.ink, 0, 3.46, 0);
  addPart(g, new THREE.CylinderGeometry(0.45, 0.45, 0.68, 10), m.emissive, m.ink, 0, 3.88, 0, 0, 0, 0, 60);
  addPart(g, new THREE.ConeGeometry(0.56, 0.52, 10), m.accent, m.ink, 0, 4.46, 0);
  return () => {};
}

function buildOffshoreOilLeg(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 3.4, 3.4, m.decal, m.ink);
  for (const lx of [-1.0, 1.0]) {
    for (const lz of [-1.0, 1.0]) {
      addPart(g, new THREE.CylinderGeometry(0.24, 0.28, 3.0, 8), m.accent, m.ink, lx, 1.5, lz);
    }
  }
  addPart(g, new THREE.BoxGeometry(3.2, 0.52, 3.2), m.hull, m.ink, 0, 3.2, 0);
  addPart(g, new THREE.BoxGeometry(1.4, 1.05, 1.4), m.dark, m.ink, -0.5, 3.98, 0);
  // Helipad disc overhang (+X)
  addPart(g, new THREE.CylinderGeometry(0.88, 0.88, 0.12, 10), m.concrete, m.ink, 1.25, 3.55, 0.72);
  return () => {};
}

function buildNavChannelBuoy(g: THREE.Group, m: MatSet): (t: number) => void {
  const buoy = new THREE.Group();
  buoy.position.set(0, 0.2, 0);
  addPart(buoy, new THREE.CylinderGeometry(0.52, 0.62, 0.4, 8), m.accent, m.ink, 0, 0.2, 0);
  addPart(buoy, new THREE.CylinderGeometry(0.14, 0.34, 1.25, 4), m.accent, m.ink, 0, 1.02, 0, 0, Math.PI / 4, 0);
  const lamp = addPart(buoy, new THREE.SphereGeometry(0.11, 8, 6), m.emissive, m.ink, 0, 1.72, 0, 0, 0, 0, 60);
  g.add(buoy);
  return (t: number) => {
    buoy.rotation.z = Math.sin(t * 2.1) * 0.08;
    lamp.visible = Math.sin(t * 3.8) > -0.2;
  };
}

function buildLngTerminalSphere(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 3.4, 3.4, m.decal, m.ink);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addPart(g, new THREE.CylinderGeometry(0.14, 0.18, 1.35, 8), m.dark, m.ink, Math.cos(a) * 0.96, 0.675, Math.sin(a) * 0.96);
  }
  addPart(g, new THREE.IcosahedronGeometry(1.38, 1), m.concrete, m.ink, 0, 1.78, 0, 0, 0, 0, 22);
  addPart(g, new THREE.TorusGeometry(1.4, 0.06, 6, 18), m.accent, m.ink, 0, 1.78, 0, Math.PI / 2, 0, 0, 50);
  return () => {};
}

function buildSeaWallTetrapods(g: THREE.Group, m: MatSet): (t: number) => void {
  for (let i = -1; i <= 1; i++) {
    const pod = new THREE.Group();
    pod.position.set(i * 1.15, 0.45, (i % 2) * 0.22);
    pod.rotation.y = i * 0.65;
    addPart(pod, new THREE.CylinderGeometry(0.16, 0.24, 0.85, 6), m.concrete, m.ink, 0, 0.32, 0);
    addPart(pod, new THREE.CylinderGeometry(0.16, 0.24, 0.85, 6), m.concrete, m.ink, 0.32, -0.18, 0, 0, 0, -1.9);
    addPart(pod, new THREE.CylinderGeometry(0.16, 0.24, 0.85, 6), m.concrete, m.ink, -0.22, -0.18, 0.26, 1.2, 0, 0.9);
    addPart(pod, new THREE.CylinderGeometry(0.16, 0.24, 0.85, 6), m.concrete, m.ink, -0.22, -0.18, -0.26, -1.2, 0, 0.9);
    g.add(pod);
  }
  return () => {};
}

function buildRadarVtsMast(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.6, 1.6, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(1.1, 0.52, 1.1), m.dark, m.ink, 0, 0.26, 0);
  addPart(g, new THREE.CylinderGeometry(0.14, 0.32, 3.6, 6), m.hull, m.ink, 0, 2.32, 0);
  const scanner = addPart(g, new THREE.BoxGeometry(0.24, 0.28, 1.75), m.emissive, m.ink, 0, 4.24, 0, 0, 0, 0, 60);
  return (t: number) => {
    scanner.rotation.y = t * 2.8;
  };
}

function buildSubSailProp(g: THREE.Group, m: MatSet): (t: number) => void {
  // Emerging submarine conning sail + hydroplanes + masts
  addPad(g, 3.2, 1.6, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(2.35, 1.55, 0.72), m.dark, m.ink, 0, 0.775, 0);
  // Fairwater diving planes
  addPart(g, new THREE.BoxGeometry(0.55, 0.1, 1.65), m.hull, m.ink, 0.35, 1.05, 0);
  const peri = addPart(g, new THREE.CylinderGeometry(0.055, 0.06, 0.95, 6), m.accent, m.ink, 0.25, 1.98, 0);
  addPart(g, new THREE.CylinderGeometry(0.08, 0.09, 0.68, 6), m.hull, m.ink, -0.35, 1.88, 0);
  return (t: number) => {
    peri.rotation.y = Math.sin(t * 0.7) * 0.9;
  };
}

function buildJetBlastDeflector(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.2, 3.2, m.decal, m.ink);
  const panel = addPart(g, new THREE.BoxGeometry(0.18, 1.38, 2.8), m.hull, m.ink, 0, 0.68, 0, 0, 0, 0.68);
  addPart(g, new THREE.BoxGeometry(0.12, 0.78, 0.12), m.dark, m.ink, -0.46, 0.35, -0.95, 0, 0, -0.45);
  addPart(g, new THREE.BoxGeometry(0.12, 0.78, 0.12), m.dark, m.ink, -0.46, 0.35, 0.95, 0, 0, -0.45);
  return (t: number) => {
    const raise = Math.max(0, Math.min(1, Math.sin(t * 0.5) * 0.5 + 0.5));
    panel.rotation.z = 0.28 + raise * 0.58;
  };
}

function buildPhalanxCiws(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.8, 1.8, m.decal, m.ink);
  addPart(g, new THREE.CylinderGeometry(0.56, 0.66, 0.45, 10), m.dark, m.ink, 0, 0.225, 0);
  const mount = new THREE.Group();
  mount.position.set(0, 0.45, 0);
  addPart(mount, new THREE.BoxGeometry(0.85, 0.72, 0.78), m.hull, m.ink, -0.1, 0.36, 0);
  // Iconic white/grey radome cylinder ("R2-D2")
  addPart(mount, new THREE.CapsuleGeometry(0.32, 0.68, 6, 10), m.concrete, m.ink, -0.05, 1.05, 0);
  // Gatling barrel cluster (+X)
  addPart(mount, new THREE.CylinderGeometry(0.08, 0.1, 1.15, 8), m.dark, m.ink, 0.68, 0.42, 0, 0, 0, Math.PI / 2);
  g.add(mount);
  return (t: number) => {
    mount.rotation.y = Math.sin(t * 1.45) * 0.9;
  };
}

function buildRigidInflatableRhib(g: THREE.Group, m: MatSet): (t: number) => void {
  // High-speed boarding RHIB (+X forward)
  addPart(g, new THREE.BoxGeometry(2.6, 0.38, 1.15), m.hull, m.ink, 0, 0.22, 0);
  // Inflated sponson tubes
  addPart(g, new THREE.CapsuleGeometry(0.22, 2.25, 6, 8), m.dark, m.ink, 0, 0.3, 0.62, 0, 0, Math.PI / 2);
  addPart(g, new THREE.CapsuleGeometry(0.22, 2.25, 6, 8), m.dark, m.ink, 0, 0.3, -0.62, 0, 0, Math.PI / 2);
  // Console & twin outboards
  addPart(g, new THREE.BoxGeometry(0.55, 0.56, 0.52), m.accent, m.ink, -0.1, 0.58, 0);
  addPart(g, new THREE.BoxGeometry(0.26, 0.46, 0.22), m.dark, m.ink, -1.42, 0.34, 0.24);
  addPart(g, new THREE.BoxGeometry(0.26, 0.46, 0.22), m.dark, m.ink, -1.42, 0.34, -0.24);
  return (t: number) => {
    g.rotation.z = Math.sin(t * 2.8) * 0.03;
  };
}

function buildHarborTug(g: THREE.Group, m: MatSet): (t: number) => void {
  addPart(g, new THREE.BoxGeometry(3.4, 0.68, 1.68), m.dark, m.ink, 0, 0.34, 0);
  addPart(g, new THREE.BoxGeometry(2.9, 0.26, 1.48), m.accent, m.ink, 0, 0.78, 0);
  addPart(g, new THREE.BoxGeometry(1.18, 0.88, 1.15), m.hull, m.ink, 0.35, 1.25, 0);
  addPart(g, new THREE.CylinderGeometry(0.14, 0.16, 0.65, 8), m.accent, m.ink, -0.62, 1.18, 0);
  return (t: number) => {
    g.rotation.z = Math.sin(t * 1.9) * 0.022;
  };
}

export function createNavalStraitAsset(
  kind: NavalStraitAssetKind,
  opts?: V49AssetOptions
): V49AssetHandle {
  const group = new THREE.Group();
  group.name = `v49_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 'sts_gantry_crane':
      update = buildStsGantryCrane(group, mats);
      monumentalEligible = true;
      break;
    case 'iso_shipping_container_stack':
      update = buildContainerStack(group, mats);
      break;
    case 'concrete_quay_bollard':
      update = buildConcreteQuayBollard(group, mats);
      break;
    case 'floating_drydock_caisson':
      update = buildFloatingDrydockCaisson(group, mats);
      monumentalEligible = true;
      break;
    case 'port_lighthouse_tower':
      update = buildPortLighthouse(group, mats);
      break;
    case 'offshore_oil_platform_leg':
      update = buildOffshoreOilLeg(group, mats);
      monumentalEligible = true;
      break;
    case 'navigation_channel_buoy':
      update = buildNavChannelBuoy(group, mats);
      break;
    case 'lng_terminal_sphere':
      update = buildLngTerminalSphere(group, mats);
      monumentalEligible = true;
      break;
    case 'sea_wall_tetrapod_row':
      update = buildSeaWallTetrapods(group, mats);
      break;
    case 'radar_vts_coastal_mast':
      update = buildRadarVtsMast(group, mats);
      break;
    case 'sub_sail_periscope_prop':
      update = buildSubSailProp(group, mats);
      break;
    case 'carrier_jet_blast_deflector':
      update = buildJetBlastDeflector(group, mats);
      break;
    case 'phalanx_ciws_mount':
      update = buildPhalanxCiws(group, mats);
      break;
    case 'rigid_inflatable_rhib':
      update = buildRigidInflatableRhib(group, mats);
      break;
    case 'harbor_tug_silhouette':
      update = buildHarborTug(group, mats);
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
