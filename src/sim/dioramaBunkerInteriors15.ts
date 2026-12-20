import * as THREE from 'three';

/**
 * Compute & Iron — Director v46 Additive Asset Pack (15 Bunker Interior & Subterranean Assets)
 *
 * Categories (5 each):
 *  - Command Ops Room & C2:
 *      holo_war_table, Curved_ops_console, ceiling_status_banner,
 *      tactical_wall_map_board, radio_cipher_terminal
 *  - Blast Doors, Bulkheads & Tunnels:
 *      hydraulic_blast_door, ribbed_tunnel_arch, airlock_decon_frame,
 *      reinforced_floor_grate, blast_shutter_window
 *  - Subterranean Support & Utilities:
 *      overhead_cable_tray, bunker_vent_duct_elbow, wall_weapon_rack,
 *      emergency_floodlight_rig, subterranean_pipe_manifold
 *
 * Guardrails:
 *  - Pure f(t) deterministic animation (zero Math dot random)
 *  - +X forward, y = 0 flush
 *  - #0b1117 cel-ink outlines via EdgesGeometry
 *  - polygonOffset on ground pads/decals
 *  - Monumental low-angle flag ONLY on heavy blast doors and war table cores
 */

export const V46_INK_HEX = 0x0b1117;

export type BunkerInteriorAssetKind =
  | 'holo_war_table'
  | 'curved_ops_console'
  | 'ceiling_status_banner'
  | 'tactical_wall_map_board'
  | 'radio_cipher_terminal'
  | 'hydraulic_blast_door'
  | 'ribbed_tunnel_arch'
  | 'airlock_decon_frame'
  | 'reinforced_floor_grate'
  | 'blast_shutter_window'
  | 'overhead_cable_tray'
  | 'bunker_vent_duct_elbow'
  | 'wall_weapon_rack'
  | 'emergency_floodlight_rig'
  | 'subterranean_pipe_manifold';

export const BUNKER_INTERIOR_ASSET_KINDS: readonly BunkerInteriorAssetKind[] = [
  'holo_war_table',
  'curved_ops_console',
  'ceiling_status_banner',
  'tactical_wall_map_board',
  'radio_cipher_terminal',
  'hydraulic_blast_door',
  'ribbed_tunnel_arch',
  'airlock_decon_frame',
  'reinforced_floor_grate',
  'blast_shutter_window',
  'overhead_cable_tray',
  'bunker_vent_duct_elbow',
  'wall_weapon_rack',
  'emergency_floodlight_rig',
  'subterranean_pipe_manifold',
] as const;

export interface V46AssetOptions {
  hullHex?: number;
  accentHex?: number;
  emissiveHex?: number;
  inkHex?: number;
  scale?: number;
}

export interface V46AssetHandle {
  kind: BunkerInteriorAssetKind;
  group: THREE.Group;
  monumentalEligible: boolean;
  update: (t: number) => void;
  dispose: () => void;
}

interface MatSet {
  concrete: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  emissive: THREE.MeshStandardMaterial;
  decal: THREE.MeshStandardMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V46AssetOptions): MatSet {
  const hullHex = opts?.hullHex ?? 0x4b525c;
  const accentHex = opts?.accentHex ?? 0x7e8794;
  const emissiveHex = opts?.emissiveHex ?? 0xf59e0b; // warm ops-amber default
  const inkHex = opts?.inkHex ?? V46_INK_HEX;

  return {
    concrete: new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.9, metalness: 0.08 }),
    steel: new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.56, metalness: 0.52 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1a1f27, roughness: 0.78, metalness: 0.34 }),
    accent: new THREE.MeshStandardMaterial({ color: 0x626b78, roughness: 0.65, metalness: 0.36 }),
    emissive: new THREE.MeshStandardMaterial({
      color: emissiveHex,
      emissive: emissiveHex,
      emissiveIntensity: 1.5,
      roughness: 0.3,
      metalness: 0.1,
    }),
    decal: new THREE.MeshStandardMaterial({
      color: 0x262c36,
      roughness: 0.92,
      metalness: 0.06,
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

function buildHoloWarTable(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 3.6, 2.8, m.decal, m.ink);
  // Heavy pedestal & beveled tactical tabletop
  addPart(g, new THREE.CylinderGeometry(0.9, 1.15, 0.56, 8), m.dark, m.ink, 0, 0.28, 0);
  addPart(g, new THREE.BoxGeometry(2.8, 0.26, 2.0), m.concrete, m.ink, 0, 0.69, 0);
  addPart(g, new THREE.BoxGeometry(2.4, 0.06, 1.6), m.emissive, m.ink, 0, 0.85, 0, 0, 0, 0, 60);
  // Floating tactical holo-nodes
  const holo = new THREE.Group();
  holo.position.set(0, 1.25, 0);
  addPart(holo, new THREE.OctahedronGeometry(0.18, 0), m.emissive, m.ink, -0.55, 0, 0.2);
  addPart(holo, new THREE.OctahedronGeometry(0.22, 0), m.emissive, m.ink, 0.55, 0.1, -0.15);
  addPart(holo, new THREE.TorusGeometry(0.45, 0.025, 6, 18), m.emissive, m.ink, 0, -0.12, 0, Math.PI / 2, 0, 0, 60);
  g.add(holo);
  return (t: number) => {
    holo.rotation.y = t * 0.7;
    holo.position.y = 1.25 + Math.sin(t * 2.2) * 0.05;
  };
}

function buildCurvedOpsConsole(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.8, 1.4, m.decal, m.ink);
  // 3-segment curved operator desk facing +X
  for (const i of [-1, 0, 1]) {
    const seg = new THREE.Group();
    seg.position.set(i === 0 ? 0.14 : -0.02, 0, i * 0.82);
    seg.rotation.y = -i * 0.22;
    addPart(seg, new THREE.BoxGeometry(0.76, 0.84, 0.78), m.dark, m.ink, 0, 0.42, 0);
    addPart(seg, new THREE.BoxGeometry(0.42, 0.08, 0.68), m.accent, m.ink, 0.18, 0.88, 0, 0, 0, -0.18);
    // Angled CRT / tactical display
    addPart(seg, new THREE.BoxGeometry(0.1, 0.44, 0.66), m.steel, m.ink, -0.18, 1.15, 0, 0, 0, 0.18);
    addPart(seg, new THREE.BoxGeometry(0.06, 0.34, 0.56), m.emissive, m.ink, -0.13, 1.16, 0, 0, 0, 0.18, 60);
    g.add(seg);
  }
  return () => {};
}

function buildCeilingStatusBanner(g: THREE.Group, m: MatSet): (t: number) => void {
  // Suspended overhead DEFCON / alert status lightbox
  addPart(g, new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), m.steel, m.ink, 0, 3.05, -0.9);
  addPart(g, new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), m.steel, m.ink, 0, 3.05, 0.9);
  addPart(g, new THREE.BoxGeometry(0.32, 0.68, 2.35), m.dark, m.ink, 0, 2.35, 0);
  const face = addPart(g, new THREE.BoxGeometry(0.36, 0.44, 2.1), m.emissive, m.ink, 0, 2.35, 0, 0, 0, 0, 60);
  return (t: number) => {
    face.visible = Math.sin(t * 3.1) > -0.65;
  };
}

function buildTacticalWallMapBoard(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.1, 3.4, m.decal, m.ink);
  // Twin stanchions + wide backlit theater wall board
  addPart(g, new THREE.BoxGeometry(0.18, 2.4, 0.18), m.steel, m.ink, 0, 1.2, -1.35);
  addPart(g, new THREE.BoxGeometry(0.18, 2.4, 0.18), m.steel, m.ink, 0, 1.2, 1.35);
  addPart(g, new THREE.BoxGeometry(0.22, 1.75, 3.1), m.dark, m.ink, 0, 1.55, 0);
  addPart(g, new THREE.BoxGeometry(0.08, 1.45, 2.75), m.emissive, m.ink, 0.12, 1.55, 0, 0, 0, 0, 60);
  // Tactical grid dividers
  addPart(g, new THREE.BoxGeometry(0.1, 1.45, 0.04), m.dark, m.ink, 0.14, 1.55, 0);
  addPart(g, new THREE.BoxGeometry(0.1, 0.04, 2.75), m.dark, m.ink, 0.14, 1.55, 0);
  return () => {};
}

function buildRadioCipherTerminal(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.2, 1.2, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(0.75, 1.65, 0.85), m.dark, m.ink, 0, 0.825, 0);
  addPart(g, new THREE.BoxGeometry(0.28, 0.12, 0.72), m.steel, m.ink, 0.42, 0.86, 0, 0, 0, -0.22);
  const reelL = addPart(g, new THREE.CylinderGeometry(0.18, 0.18, 0.08, 10), m.steel, m.ink, 0.38, 1.32, -0.22, 0, 0, Math.PI / 2);
  const reelR = addPart(g, new THREE.CylinderGeometry(0.18, 0.18, 0.08, 10), m.steel, m.ink, 0.38, 1.32, 0.22, 0, 0, Math.PI / 2);
  addPart(g, new THREE.BoxGeometry(0.08, 0.1, 0.42), m.emissive, m.ink, 0.38, 1.06, 0, 0, 0, 0, 60);
  return (t: number) => {
    reelL.rotation.x = t * 2.2;
    reelR.rotation.x = t * 2.2;
  };
}

function buildHydraulicBlastDoor(g: THREE.Group, m: MatSet): (t: number) => void {
  // Heavy subterranean armored blast bulkhead (monumentalEligible!)
  addPad(g, 1.6, 3.8, m.decal, m.ink);
  // Concrete frame
  addPart(g, new THREE.BoxGeometry(0.95, 3.1, 0.65), m.concrete, m.ink, 0, 1.55, -1.55);
  addPart(g, new THREE.BoxGeometry(0.95, 3.1, 0.65), m.concrete, m.ink, 0, 1.55, 1.55);
  addPart(g, new THREE.BoxGeometry(1.05, 0.62, 3.75), m.concrete, m.ink, 0, 3.1, 0);
  // Sliding armored leaves
  const leafL = addPart(g, new THREE.BoxGeometry(0.38, 2.75, 1.24), m.dark, m.ink, 0, 1.375, -0.62);
  const leafR = addPart(g, new THREE.BoxGeometry(0.38, 2.75, 1.24), m.dark, m.ink, 0, 1.375, 0.62);
  // Hazard stripe accents
  addPart(g, new THREE.BoxGeometry(0.42, 0.18, 0.55), m.emissive, m.ink, 0, 1.45, -0.45, 0, 0, 0, 60);
  addPart(g, new THREE.BoxGeometry(0.42, 0.18, 0.55), m.emissive, m.ink, 0, 1.45, 0.45, 0, 0, 0, 60);
  return (t: number) => {
    const p = Math.max(0, Math.min(1, Math.sin(t * 0.6) * 0.5 + 0.5));
    const slide = p > 0.6 ? ((p - 0.6) / 0.4) * 0.85 : 0;
    leafL.position.z = -0.62 - slide;
    leafR.position.z = 0.62 + slide;
  };
}

function buildRibbedTunnelArch(g: THREE.Group, m: MatSet): (t: number) => void {
  // Modular concrete bunker corridor arch rib spanning Z
  addPad(g, 1.5, 4.2, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(1.1, 2.2, 0.48), m.concrete, m.ink, 0, 1.1, -1.75);
  addPart(g, new THREE.BoxGeometry(1.1, 2.2, 0.48), m.concrete, m.ink, 0, 1.1, 1.75);
  // Chamfered top crown
  addPart(g, new THREE.BoxGeometry(1.1, 0.48, 2.65), m.concrete, m.ink, 0, 2.95, 0);
  addPart(g, new THREE.BoxGeometry(1.1, 0.42, 1.2), m.accent, m.ink, 0, 2.48, -1.32, 0.72, 0, 0);
  addPart(g, new THREE.BoxGeometry(1.1, 0.42, 1.2), m.accent, m.ink, 0, 2.48, 1.32, -0.72, 0, 0);
  // Strip light embedded at crown
  addPart(g, new THREE.BoxGeometry(0.45, 0.08, 1.2), m.emissive, m.ink, 0, 2.68, 0, 0, 0, 0, 60);
  return () => {};
}

function buildAirlockDeconFrame(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.4, 2.4, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(0.75, 2.45, 0.34), m.steel, m.ink, 0, 1.225, -0.95);
  addPart(g, new THREE.BoxGeometry(0.75, 2.45, 0.34), m.steel, m.ink, 0, 1.225, 0.95);
  addPart(g, new THREE.BoxGeometry(0.82, 0.38, 2.25), m.dark, m.ink, 0, 2.45, 0);
  const nozzle = addPart(g, new THREE.BoxGeometry(0.18, 0.1, 1.55), m.emissive, m.ink, 0, 2.24, 0, 0, 0, 0, 60);
  return (t: number) => {
    nozzle.visible = Math.sin(t * 2.6) > -0.4;
  };
}

function buildReinforcedFloorGrate(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.6, 2.6, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(2.3, 0.12, 2.3), m.dark, m.ink, 0, 0.06, 0);
  for (let i = -2; i <= 2; i++) {
    addPart(g, new THREE.BoxGeometry(2.15, 0.06, 0.16), m.steel, m.ink, 0, 0.14, i * 0.42);
  }
  return () => {};
}

function buildBlastShutterWindow(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.0, 2.8, m.decal, m.ink);
  // Low concrete wall segment + armored observation slit
  addPart(g, new THREE.BoxGeometry(0.56, 1.1, 2.5), m.concrete, m.ink, 0, 0.55, 0);
  addPart(g, new THREE.BoxGeometry(0.56, 0.55, 2.5), m.concrete, m.ink, 0, 2.1, 0);
  addPart(g, new THREE.BoxGeometry(0.56, 0.72, 0.35), m.concrete, m.ink, 0, 1.46, -1.08);
  addPart(g, new THREE.BoxGeometry(0.56, 0.72, 0.35), m.concrete, m.ink, 0, 1.46, 1.08);
  // Armored glass / shutter slats
  const shutter = addPart(g, new THREE.BoxGeometry(0.24, 0.68, 1.8), m.steel, m.ink, 0, 1.46, 0);
  return (t: number) => {
    const raise = Math.max(0, Math.min(1, Math.sin(t * 0.5) * 0.5 + 0.5));
    shutter.position.y = 1.46 + raise * 0.32;
  };
}

function buildOverheadCableTray(g: THREE.Group, m: MatSet): (t: number) => void {
  // Dual hanger rods + industrial steel cable ladder spanning X
  addPart(g, new THREE.CylinderGeometry(0.035, 0.035, 1.05, 6), m.steel, m.ink, -1.4, 2.95, 0);
  addPart(g, new THREE.CylinderGeometry(0.035, 0.035, 1.05, 6), m.steel, m.ink, 1.4, 2.95, 0);
  addPart(g, new THREE.BoxGeometry(3.8, 0.14, 0.72), m.dark, m.ink, 0, 2.42, 0);
  addPart(g, new THREE.CylinderGeometry(0.08, 0.08, 3.7, 6), m.accent, m.ink, 0, 2.54, -0.16, 0, 0, Math.PI / 2);
  addPart(g, new THREE.CylinderGeometry(0.06, 0.06, 3.7, 6), m.emissive, m.ink, 0, 2.52, 0.16, 0, 0, Math.PI / 2, 60);
  return () => {};
}

function buildVentDuctElbow(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.4, 1.4, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(0.75, 2.1, 0.75), m.steel, m.ink, 0, 1.05, 0);
  addPart(g, new THREE.BoxGeometry(1.55, 0.75, 0.75), m.steel, m.ink, 0.42, 2.1, 0);
  // Collar flange
  addPart(g, new THREE.BoxGeometry(0.14, 0.88, 0.88), m.dark, m.ink, 1.18, 2.1, 0);
  return () => {};
}

function buildWallWeaponRack(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 0.9, 2.1, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(0.32, 1.75, 1.75), m.dark, m.ink, 0, 0.875, 0);
  // Vertical rifle silhouettes mounted cleanly inside rack
  for (let i = -2; i <= 2; i++) {
    addPart(g, new THREE.BoxGeometry(0.1, 1.18, 0.12), m.steel, m.ink, 0.2, 0.92, i * 0.28);
  }
  addPart(g, new THREE.BoxGeometry(0.22, 0.12, 1.65), m.accent, m.ink, 0.16, 0.36, 0);
  return () => {};
}

function buildEmergencyFloodlightRig(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.1, 1.1, m.decal, m.ink);
  // Tripod stand + dual work lamps
  addPart(g, new THREE.CylinderGeometry(0.05, 0.06, 2.05, 6), m.dark, m.ink, 0, 1.025, 0);
  addPart(g, new THREE.BoxGeometry(0.22, 0.28, 0.78), m.steel, m.ink, 0.06, 2.08, 0);
  const bulbL = addPart(g, new THREE.BoxGeometry(0.12, 0.2, 0.26), m.emissive, m.ink, 0.16, 2.08, -0.2, 0, 0, 0, 60);
  const bulbR = addPart(g, new THREE.BoxGeometry(0.12, 0.2, 0.26), m.emissive, m.ink, 0.16, 2.08, 0.2, 0, 0, 0, 60);
  return (t: number) => {
    const on = Math.sin(t * 2.2) > -0.7;
    bulbL.visible = on;
    bulbR.visible = on;
  };
}

function buildPipeManifold(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.8, 1.4, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(2.4, 0.26, 0.92), m.dark, m.ink, 0, 0.13, 0);
  for (const pz of [-0.24, 0.24]) {
    addPart(g, new THREE.CylinderGeometry(0.14, 0.14, 2.55, 8), m.steel, m.ink, 0, 0.85, pz, 0, 0, Math.PI / 2);
  }
  const wheel = addPart(g, new THREE.TorusGeometry(0.22, 0.04, 6, 12), m.emissive, m.ink, 0, 1.24, 0.24, 0, 0, 0, 60);
  return (t: number) => {
    wheel.rotation.z = Math.sin(t * 0.9) * 1.1;
  };
}

export function createBunkerInteriorAsset(
  kind: BunkerInteriorAssetKind,
  opts?: V46AssetOptions
): V46AssetHandle {
  const group = new THREE.Group();
  group.name = `v46_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 'holo_war_table':
      update = buildHoloWarTable(group, mats);
      monumentalEligible = true;
      break;
    case 'curved_ops_console':
      update = buildCurvedOpsConsole(group, mats);
      break;
    case 'ceiling_status_banner':
      update = buildCeilingStatusBanner(group, mats);
      break;
    case 'tactical_wall_map_board':
      update = buildTacticalWallMapBoard(group, mats);
      break;
    case 'radio_cipher_terminal':
      update = buildRadioCipherTerminal(group, mats);
      break;
    case 'hydraulic_blast_door':
      update = buildHydraulicBlastDoor(group, mats);
      monumentalEligible = true;
      break;
    case 'ribbed_tunnel_arch':
      update = buildRibbedTunnelArch(group, mats);
      break;
    case 'airlock_decon_frame':
      update = buildAirlockDeconFrame(group, mats);
      break;
    case 'reinforced_floor_grate':
      update = buildReinforcedFloorGrate(group, mats);
      break;
    case 'blast_shutter_window':
      update = buildBlastShutterWindow(group, mats);
      break;
    case 'overhead_cable_tray':
      update = buildOverheadCableTray(group, mats);
      break;
    case 'bunker_vent_duct_elbow':
      update = buildVentDuctElbow(group, mats);
      break;
    case 'wall_weapon_rack':
      update = buildWallWeaponRack(group, mats);
      break;
    case 'emergency_floodlight_rig':
      update = buildEmergencyFloodlightRig(group, mats);
      break;
    case 'subterranean_pipe_manifold':
      update = buildPipeManifold(group, mats);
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
