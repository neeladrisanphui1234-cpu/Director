import * as THREE from 'three';
import {
  addCelMesh,
  addCelPad,
  createArchShellGeo,
  createBeveledBoxGeo,
  disposePolishedGroup,
  evalBeaconPulse,
  makeDecalMat,
  makeInkMat,
  makeToonMat,
} from './dioramaPolishKit';

/**
 * Compute & Iron — Director v46 Additive Asset Pack (15 Bunker Interior & Subterranean Assets — Polished Cel-Ink)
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
  concrete: THREE.MeshToonMaterial;
  steel: THREE.MeshToonMaterial;
  dark: THREE.MeshToonMaterial;
  accent: THREE.MeshToonMaterial;
  emissive: THREE.MeshToonMaterial;
  decal: THREE.MeshToonMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V46AssetOptions): MatSet {
  const hullHex = opts?.hullHex ?? 0x4f5662;
  const accentHex = opts?.accentHex ?? 0x828c9c;
  const emissiveHex = opts?.emissiveHex ?? 0xf59e0b;
  const inkHex = opts?.inkHex ?? V46_INK_HEX;
  return {
    concrete: makeToonMat(hullHex),
    steel: makeToonMat(accentHex),
    dark: makeToonMat(0x1a1f27),
    accent: makeToonMat(0x626b78),
    emissive: makeToonMat(emissiveHex, { emissive: emissiveHex, emissiveIntensity: 1.25 }),
    decal: makeDecalMat(0x262c36),
    ink: makeInkMat(inkHex, 0.94),
  };
}

function buildHoloWarTable(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 3.9, 3.1, 0x222831, m.ink, 0xf59e0b);
  addCelMesh(g, new THREE.CylinderGeometry(0.92, 1.18, 0.56, 8), m.dark, m.ink, { y: 0.28 });
  addCelMesh(g, createBeveledBoxGeo(2.85, 0.28, 2.06, 0.05), m.concrete, m.ink, { y: 0.7 });
  addCelMesh(g, new THREE.BoxGeometry(2.44, 0.06, 1.66), m.emissive, m.ink, { y: 0.86, edgeDeg: 55 });
  const holo = new THREE.Group();
  holo.position.set(0, 1.26, 0);
  addCelMesh(holo, new THREE.OctahedronGeometry(0.18, 0), m.emissive, m.ink, { x: -0.56, z: 0.2, edgeDeg: 35 });
  addCelMesh(holo, new THREE.OctahedronGeometry(0.22, 0), m.emissive, m.ink, { x: 0.56, y: 0.1, z: -0.15, edgeDeg: 35 });
  addCelMesh(holo, new THREE.TorusGeometry(0.46, 0.028, 6, 20), m.emissive, m.ink, { y: -0.12, rx: Math.PI / 2, edgeDeg: 55 });
  g.add(holo);
  return (t: number) => {
    holo.rotation.y = t * 0.72;
    holo.position.y = 1.26 + Math.sin(t * 2.2) * 0.055;
  };
}

function buildCurvedOpsConsole(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 3.1, 1.7, 0x222831, m.ink);
  for (const i of [-1, 0, 1]) {
    const seg = new THREE.Group();
    seg.position.set(i === 0 ? 0.14 : -0.02, 0, i * 0.82);
    seg.rotation.y = -i * 0.22;
    addCelMesh(seg, createBeveledBoxGeo(0.78, 0.84, 0.8, 0.04), m.dark, m.ink, { y: 0.42 });
    addCelMesh(seg, createBeveledBoxGeo(0.44, 0.08, 0.7, 0.02), m.accent, m.ink, { x: 0.18, y: 0.88, rz: -0.18 });
    addCelMesh(seg, createBeveledBoxGeo(0.12, 0.46, 0.68, 0.025), m.steel, m.ink, { x: -0.18, y: 1.15, rz: 0.18 });
    addCelMesh(seg, new THREE.BoxGeometry(0.06, 0.34, 0.56), m.emissive, m.ink, { x: -0.12, y: 1.16, rz: 0.18, edgeDeg: 55 });
    g.add(seg);
  }
  return () => {};
}

function buildCeilingStatusBanner(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelMesh(g, new THREE.CylinderGeometry(0.042, 0.042, 1.1, 6), m.steel, m.ink, { y: 3.05, z: -0.9 });
  addCelMesh(g, new THREE.CylinderGeometry(0.042, 0.042, 1.1, 6), m.steel, m.ink, { y: 3.05, z: 0.9 });
  addCelMesh(g, createBeveledBoxGeo(0.34, 0.7, 2.4, 0.04), m.dark, m.ink, { y: 2.36 });
  const face = addCelMesh(g, new THREE.BoxGeometry(0.38, 0.44, 2.14), m.emissive, m.ink, { y: 2.36, edgeDeg: 55 });
  return (t: number) => {
    face.scale.y = 0.82 + evalBeaconPulse(t, 3.4) * 0.2;
  };
}

function buildTacticalWallMapBoard(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.4, 3.6, 0x222831, m.ink);
  addCelMesh(g, createBeveledBoxGeo(0.2, 2.45, 0.2, 0.025), m.steel, m.ink, { y: 1.225, z: -1.35 });
  addCelMesh(g, createBeveledBoxGeo(0.2, 2.45, 0.2, 0.025), m.steel, m.ink, { y: 1.225, z: 1.35 });
  addCelMesh(g, createBeveledBoxGeo(0.24, 1.78, 3.15, 0.04), m.dark, m.ink, { y: 1.56 });
  addCelMesh(g, new THREE.BoxGeometry(0.08, 1.46, 2.78), m.emissive, m.ink, { x: 0.12, y: 1.56, edgeDeg: 55 });
  addCelMesh(g, new THREE.BoxGeometry(0.1, 1.46, 0.045), m.dark, m.ink, { x: 0.14, y: 1.56 });
  addCelMesh(g, new THREE.BoxGeometry(0.1, 0.045, 2.78), m.dark, m.ink, { x: 0.14, y: 1.56 });
  return () => {};
}

function buildRadioCipherTerminal(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.5, 1.5, 0x222831, m.ink);
  addCelMesh(g, createBeveledBoxGeo(0.78, 1.68, 0.88, 0.04), m.dark, m.ink, { y: 0.84 });
  addCelMesh(g, createBeveledBoxGeo(0.3, 0.13, 0.74, 0.02), m.steel, m.ink, { x: 0.42, y: 0.86, rz: -0.22 });
  const reelL = addCelMesh(g, new THREE.CylinderGeometry(0.19, 0.19, 0.09, 10), m.steel, m.ink, { x: 0.4, y: 1.34, z: -0.22, rz: Math.PI / 2 });
  const reelR = addCelMesh(g, new THREE.CylinderGeometry(0.19, 0.19, 0.09, 10), m.steel, m.ink, { x: 0.4, y: 1.34, z: 0.22, rz: Math.PI / 2 });
  addCelMesh(g, new THREE.BoxGeometry(0.08, 0.1, 0.42), m.emissive, m.ink, { x: 0.4, y: 1.06, edgeDeg: 55 });
  return (t: number) => {
    reelL.rotation.x = t * 2.4;
    reelR.rotation.x = t * 2.4;
  };
}

function buildHydraulicBlastDoor(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.0, 4.1, 0x222831, m.ink, 0xf59e0b);
  addCelMesh(g, createBeveledBoxGeo(1.0, 3.12, 0.68, 0.06), m.concrete, m.ink, { y: 1.56, z: -1.56 });
  addCelMesh(g, createBeveledBoxGeo(1.0, 3.12, 0.68, 0.06), m.concrete, m.ink, { y: 1.56, z: 1.56 });
  addCelMesh(g, createBeveledBoxGeo(1.1, 0.66, 3.82, 0.06), m.concrete, m.ink, { y: 3.12 });
  const leafL = new THREE.Group();
  const leafR = new THREE.Group();
  leafL.position.set(0, 1.375, -0.62);
  leafR.position.set(0, 1.375, 0.62);
  for (const [leaf, s] of [[leafL, -1], [leafR, 1]] as const) {
    addCelMesh(leaf, createBeveledBoxGeo(0.4, 2.75, 1.24, 0.04), m.dark, m.ink);
    // Steel blast ribs
    for (const ry of [-0.72, 0, 0.72]) {
      addCelMesh(leaf, createBeveledBoxGeo(0.48, 0.14, 1.12, 0.02), m.steel, m.ink, { y: ry });
    }
    addCelMesh(leaf, new THREE.BoxGeometry(0.5, 0.18, 0.56), m.emissive, m.ink, { y: 0.06, z: -s * 0.18, edgeDeg: 55 });
  }
  g.add(leafL, leafR);
  const strobe = addCelMesh(g, new THREE.SphereGeometry(0.11, 8, 6), m.emissive, m.ink, { y: 3.55, edgeDeg: 50 });
  return (t: number) => {
    const p = Math.max(0, Math.min(1, Math.sin(t * 0.6) * 0.5 + 0.5));
    const slide = p > 0.55 ? ((p - 0.55) / 0.45) * 0.88 : 0;
    leafL.position.z = -0.62 - slide;
    leafR.position.z = 0.62 + slide;
    strobe.scale.setScalar(0.8 + evalBeaconPulse(t, 4.8) * 0.35);
  };
}

function buildRibbedTunnelArch(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.8, 4.6, 0x222831, m.ink);
  // Real extruded curved arch shell!
  addCelMesh(g, createArchShellGeo(1.16, 2.1, 0.46, 12), m.concrete, m.ink, { y: 0.85, edgeDeg: 24 });
  addCelMesh(g, createBeveledBoxGeo(1.18, 0.9, 0.46, 0.04), m.concrete, m.ink, { y: 0.45, z: -1.87 });
  addCelMesh(g, createBeveledBoxGeo(1.18, 0.9, 0.46, 0.04), m.concrete, m.ink, { y: 0.45, z: 1.87 });
  addCelMesh(g, new THREE.BoxGeometry(0.46, 0.08, 1.25), m.emissive, m.ink, { y: 2.52, edgeDeg: 55 });
  return () => {};
}

function buildAirlockDeconFrame(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.7, 2.7, 0x222831, m.ink, 0x38bdf8);
  addCelMesh(g, createBeveledBoxGeo(0.78, 2.48, 0.36, 0.04), m.steel, m.ink, { y: 1.24, z: -0.96 });
  addCelMesh(g, createBeveledBoxGeo(0.78, 2.48, 0.36, 0.04), m.steel, m.ink, { y: 1.24, z: 0.96 });
  addCelMesh(g, createBeveledBoxGeo(0.84, 0.4, 2.3, 0.04), m.dark, m.ink, { y: 2.48 });
  const nozzle = addCelMesh(g, new THREE.BoxGeometry(0.18, 0.1, 1.56), m.emissive, m.ink, { y: 2.26, edgeDeg: 55 });
  return (t: number) => {
    nozzle.scale.z = 0.88 + evalBeaconPulse(t, 3.0) * 0.14;
  };
}

function buildReinforcedFloorGrate(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.8, 2.8, 0x1e242c, m.ink);
  addCelMesh(g, createBeveledBoxGeo(2.36, 0.14, 2.36, 0.03), m.dark, m.ink, { y: 0.07 });
  for (let i = -2; i <= 2; i++) {
    addCelMesh(g, createBeveledBoxGeo(2.18, 0.06, 0.18, 0.015), m.steel, m.ink, { y: 0.15, z: i * 0.42 });
  }
  return () => {};
}

function buildBlastShutterWindow(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.3, 3.1, 0x222831, m.ink);
  addCelMesh(g, createBeveledBoxGeo(0.58, 1.12, 2.56, 0.05), m.concrete, m.ink, { y: 0.56 });
  addCelMesh(g, createBeveledBoxGeo(0.58, 0.58, 2.56, 0.05), m.concrete, m.ink, { y: 2.12 });
  addCelMesh(g, createBeveledBoxGeo(0.58, 0.74, 0.36, 0.04), m.concrete, m.ink, { y: 1.47, z: -1.1 });
  addCelMesh(g, createBeveledBoxGeo(0.58, 0.74, 0.36, 0.04), m.concrete, m.ink, { y: 1.47, z: 1.1 });
  const shutter = addCelMesh(g, createBeveledBoxGeo(0.24, 0.68, 1.84, 0.03), m.steel, m.ink, { y: 1.47 });
  return (t: number) => {
    const raise = Math.max(0, Math.min(1, Math.sin(t * 0.5) * 0.5 + 0.5));
    shutter.position.y = 1.47 + raise * 0.34;
  };
}

function buildOverheadCableTray(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelMesh(g, new THREE.CylinderGeometry(0.035, 0.035, 1.05, 6), m.steel, m.ink, { x: -1.4, y: 2.95 });
  addCelMesh(g, new THREE.CylinderGeometry(0.035, 0.035, 1.05, 6), m.steel, m.ink, { x: 1.4, y: 2.95 });
  addCelMesh(g, createBeveledBoxGeo(3.85, 0.14, 0.76, 0.025), m.dark, m.ink, { y: 2.42 });
  addCelMesh(g, new THREE.CylinderGeometry(0.08, 0.08, 3.74, 8), m.accent, m.ink, { y: 2.54, z: -0.16, rz: Math.PI / 2 });
  addCelMesh(g, new THREE.CylinderGeometry(0.065, 0.065, 3.74, 8), m.emissive, m.ink, { y: 2.52, z: 0.16, rz: Math.PI / 2, edgeDeg: 55 });
  return () => {};
}

function buildVentDuctElbow(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.7, 1.7, 0x222831, m.ink);
  addCelMesh(g, createBeveledBoxGeo(0.78, 2.12, 0.78, 0.04), m.steel, m.ink, { y: 1.06 });
  addCelMesh(g, createBeveledBoxGeo(1.58, 0.78, 0.78, 0.04), m.steel, m.ink, { x: 0.42, y: 2.12 });
  addCelMesh(g, createBeveledBoxGeo(0.16, 0.92, 0.92, 0.025), m.dark, m.ink, { x: 1.18, y: 2.12 });
  // Spinning exhaust fan inside duct mouth
  const fan = new THREE.Group();
  fan.position.set(1.27, 2.12, 0);
  addCelMesh(fan, createBeveledBoxGeo(0.05, 0.62, 0.12, 0.01), m.accent, m.ink);
  addCelMesh(fan, createBeveledBoxGeo(0.05, 0.12, 0.62, 0.01), m.accent, m.ink);
  g.add(fan);
  return (t: number) => {
    fan.rotation.x = t * 5.2;
  };
}

function buildWallWeaponRack(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.2, 2.4, 0x222831, m.ink);
  addCelMesh(g, createBeveledBoxGeo(0.36, 1.78, 1.8, 0.04), m.dark, m.ink, { y: 0.89 });
  for (let i = -2; i <= 2; i++) {
    addCelMesh(g, createBeveledBoxGeo(0.1, 1.2, 0.12, 0.015), m.steel, m.ink, { x: 0.22, y: 0.92, z: i * 0.28 });
  }
  addCelMesh(g, createBeveledBoxGeo(0.24, 0.12, 1.68, 0.02), m.accent, m.ink, { x: 0.16, y: 0.36 });
  return () => {};
}

function buildEmergencyFloodlightRig(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.4, 1.4, 0x222831, m.ink);
  addCelMesh(g, new THREE.CylinderGeometry(0.05, 0.065, 2.08, 6), m.dark, m.ink, { y: 1.04 });
  addCelMesh(g, createBeveledBoxGeo(0.24, 0.3, 0.82, 0.03), m.steel, m.ink, { x: 0.06, y: 2.1 });
  const bulbL = addCelMesh(g, new THREE.BoxGeometry(0.12, 0.2, 0.26), m.emissive, m.ink, { x: 0.17, y: 2.1, z: -0.2, edgeDeg: 55 });
  const bulbR = addCelMesh(g, new THREE.BoxGeometry(0.12, 0.2, 0.26), m.emissive, m.ink, { x: 0.17, y: 2.1, z: 0.2, edgeDeg: 55 });
  return (t: number) => {
    const s = 0.85 + evalBeaconPulse(t, 3.8) * 0.25;
    bulbL.scale.setScalar(s);
    bulbR.scale.setScalar(s);
  };
}

function buildPipeManifold(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 3.1, 1.7, 0x222831, m.ink);
  addCelMesh(g, createBeveledBoxGeo(2.45, 0.28, 0.96, 0.04), m.dark, m.ink, { y: 0.14 });
  for (const pz of [-0.24, 0.24]) {
    addCelMesh(g, new THREE.CylinderGeometry(0.14, 0.14, 2.6, 10), m.steel, m.ink, { y: 0.85, z: pz, rz: Math.PI / 2 });
  }
  const wheel = addCelMesh(g, new THREE.TorusGeometry(0.22, 0.042, 6, 14), m.emissive, m.ink, { y: 1.24, z: 0.24, edgeDeg: 45 });
  return (t: number) => {
    wheel.rotation.z = Math.sin(t * 0.9) * 1.15;
  };
}

export function createBunkerInteriorAsset(
  kind: BunkerInteriorAssetKind,
  opts?: V46AssetOptions,
): V46AssetHandle {
  const group = new THREE.Group();
  group.name = `v46_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 'holo_war_table': update = buildHoloWarTable(group, mats); monumentalEligible = true; break;
    case 'curved_ops_console': update = buildCurvedOpsConsole(group, mats); break;
    case 'ceiling_status_banner': update = buildCeilingStatusBanner(group, mats); break;
    case 'tactical_wall_map_board': update = buildTacticalWallMapBoard(group, mats); break;
    case 'radio_cipher_terminal': update = buildRadioCipherTerminal(group, mats); break;
    case 'hydraulic_blast_door': update = buildHydraulicBlastDoor(group, mats); monumentalEligible = true; break;
    case 'ribbed_tunnel_arch': update = buildRibbedTunnelArch(group, mats); break;
    case 'airlock_decon_frame': update = buildAirlockDeconFrame(group, mats); break;
    case 'reinforced_floor_grate': update = buildReinforcedFloorGrate(group, mats); break;
    case 'blast_shutter_window': update = buildBlastShutterWindow(group, mats); break;
    case 'overhead_cable_tray': update = buildOverheadCableTray(group, mats); break;
    case 'bunker_vent_duct_elbow': update = buildVentDuctElbow(group, mats); break;
    case 'wall_weapon_rack': update = buildWallWeaponRack(group, mats); break;
    case 'emergency_floodlight_rig': update = buildEmergencyFloodlightRig(group, mats); break;
    case 'subterranean_pipe_manifold': update = buildPipeManifold(group, mats); break;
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
