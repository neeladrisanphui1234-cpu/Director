import * as THREE from 'three';
import {
  addCelMesh,
  addCelPad,
  addContactShadow,
  addPlumpSandbag,
  applyVesselWave,
  createBeveledBoxGeo,
  createShipHullGeo,
  disposePolishedGroup,
  evalBeaconPulse,
  makeDecalMat,
  makeInkMat,
  makeToonMat,
} from './dioramaPolishKit';

/**
 * Compute & Iron — Director v43 Additive Asset Pack (15 Verified Hard-Surface Assets — Polished Cel-Ink)
 */

export const V43_INK_HEX = 0x0b1117;

export type MaritimeChokepointKind =
  | 'landing_craft_lcvp'
  | 'naval_mine_moored'
  | 'sonar_buoy_active'
  | 'subsea_repeater_pod'
  | 'coastal_torpedo_tube'
  | 'gpu_server_rack'
  | 'liquid_cooling_chiller'
  | 'subsea_cable_landing_hub'
  | 'backup_diesel_gen'
  | 'microwave_relay_mast'
  | 'anti_tank_hedgehog'
  | 'razor_wire_coil'
  | 'mortar_pit_sandbag'
  | 'uav_launch_rail'
  | 'fuel_bladder_berm';

export const MARITIME_CHOKEPOINT_KINDS: readonly MaritimeChokepointKind[] = [
  'landing_craft_lcvp',
  'naval_mine_moored',
  'sonar_buoy_active',
  'subsea_repeater_pod',
  'coastal_torpedo_tube',
  'gpu_server_rack',
  'liquid_cooling_chiller',
  'subsea_cable_landing_hub',
  'backup_diesel_gen',
  'microwave_relay_mast',
  'anti_tank_hedgehog',
  'razor_wire_coil',
  'mortar_pit_sandbag',
  'uav_launch_rail',
  'fuel_bladder_berm',
] as const;

export interface V43AssetOptions {
  hullHex?: number;
  accentHex?: number;
  emissiveHex?: number;
  inkHex?: number;
  scale?: number;
}

export interface V43AssetHandle {
  kind: MaritimeChokepointKind;
  group: THREE.Group;
  monumentalEligible: boolean;
  update: (t: number) => void;
  dispose: () => void;
}

interface MatBundle {
  hull: THREE.MeshToonMaterial;
  dark: THREE.MeshToonMaterial;
  accent: THREE.MeshToonMaterial;
  emissive: THREE.MeshToonMaterial;
  decal: THREE.MeshToonMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V43AssetOptions): MatBundle {
  const hullHex = opts?.hullHex ?? 0x4f5c69;
  const accentHex = opts?.accentHex ?? 0x9aa6b4;
  const emissiveHex = opts?.emissiveHex ?? 0x38bdf8;
  const inkHex = opts?.inkHex ?? V43_INK_HEX;
  return {
    hull: makeToonMat(hullHex),
    dark: makeToonMat(0x1f2937),
    accent: makeToonMat(accentHex),
    emissive: makeToonMat(emissiveHex, { emissive: emissiveHex, emissiveIntensity: 1.25 }),
    decal: makeDecalMat(0x262f3b),
    ink: makeInkMat(inkHex, 0.94),
  };
}

function buildLandingCraft(g: THREE.Group, m: MatBundle): (t: number) => void {
  addContactShadow(g, 4.4, 2.2, 0.48);
  const boat = new THREE.Group();
  g.add(boat);
  addCelMesh(boat, createShipHullGeo(3.9, 1.5, 0.56, 0.08, 0.06, 0.03), m.hull, m.ink, { edgeDeg: 24 });
  addCelMesh(boat, createBeveledBoxGeo(0.16, 0.74, 1.42, 0.025), m.accent, m.ink, { x: -1.9, y: 0.52 });
  addCelMesh(boat, createBeveledBoxGeo(3.45, 0.36, 0.14, 0.02), m.dark, m.ink, { x: -0.15, y: 0.72, z: 0.66 });
  addCelMesh(boat, createBeveledBoxGeo(3.45, 0.36, 0.14, 0.02), m.dark, m.ink, { x: -0.15, y: 0.72, z: -0.66 });
  addCelMesh(boat, createBeveledBoxGeo(0.58, 0.58, 0.54, 0.04), m.accent, m.ink, { x: -1.35, y: 0.86, z: 0.35 });
  addCelMesh(boat, new THREE.CylinderGeometry(0.03, 0.04, 0.94, 6), m.dark, m.ink, { x: -1.5, y: 1.28, z: 0.35 });
  const rampPivot = new THREE.Group();
  rampPivot.position.set(1.86, 0.1, 0);
  addCelMesh(rampPivot, createBeveledBoxGeo(0.14, 0.96, 1.36, 0.025), m.accent, m.ink, { y: 0.48 });
  boat.add(rampPivot);
  return (t: number) => {
    applyVesselWave(boat, t, 0.4, 0.95);
    const phase = Math.max(0, Math.min(1, Math.sin(t * 0.55) * 0.5 + 0.5));
    rampPivot.rotation.z = -phase * 1.15;
  };
}

function buildNavalMine(g: THREE.Group, m: MatBundle): (t: number) => void {
  addContactShadow(g, 1.6, 1.6, 0.44);
  addCelMesh(g, createBeveledBoxGeo(0.8, 0.26, 0.8, 0.03), m.dark, m.ink, { y: 0.13 });
  addCelMesh(g, new THREE.CylinderGeometry(0.032, 0.032, 1.38, 6), m.accent, m.ink, { y: 0.92 });
  const body = new THREE.Group();
  body.position.set(0, 1.78, 0);
  addCelMesh(body, new THREE.IcosahedronGeometry(0.48, 0), m.dark, m.ink, { edgeDeg: 22 });
  const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],[0.7,0.7,0],[-0.7,0.7,0]];
  for (const [dx, dy, dz] of dirs) {
    const len = Math.hypot(dx, dy, dz);
    const nx = dx / len, ny = dy / len, nz = dz / len;
    const horn = addCelMesh(body, new THREE.CylinderGeometry(0.038, 0.048, 0.24, 6), m.accent, m.ink, { x: nx * 0.5, y: ny * 0.5, z: nz * 0.5 });
    horn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, ny, nz));
  }
  const beacon = addCelMesh(body, new THREE.SphereGeometry(0.08, 8, 6), m.emissive, m.ink, { y: 0.54, edgeDeg: 50 });
  g.add(body);
  return (t: number) => {
    body.position.y = 1.78 + Math.sin(t * 1.9) * 0.08;
    body.rotation.y = t * 0.35;
    beacon.scale.setScalar(0.8 + evalBeaconPulse(t, 4.5) * 0.35);
  };
}

function buildSonarBuoy(g: THREE.Group, m: MatBundle): (t: number) => void {
  addCelPad(g, 1.2, 1.2, 0x1e2c38, m.ink);
  const floatBody = new THREE.Group();
  floatBody.position.set(0, 0.46, 0);
  addCelMesh(floatBody, new THREE.CylinderGeometry(0.3, 0.25, 0.92, 8), m.hull, m.ink);
  addCelMesh(floatBody, new THREE.CylinderGeometry(0.34, 0.34, 0.16, 8), m.accent, m.ink, { y: 0.22 });
  addCelMesh(floatBody, new THREE.CylinderGeometry(0.03, 0.045, 1.08, 6), m.dark, m.ink, { y: 0.96 });
  const ring = addCelMesh(floatBody, new THREE.TorusGeometry(0.56, 0.028, 6, 18), m.emissive, m.ink, { y: -0.34, rx: Math.PI / 2, edgeDeg: 60 });
  g.add(floatBody);
  return (t: number) => {
    floatBody.position.y = 0.46 + Math.sin(t * 2.6) * 0.05;
    const pulse = (t * 0.9) % 1;
    ring.scale.setScalar(0.6 + pulse * 1.9);
  };
}

function buildSubseaRepeater(g: THREE.Group, m: MatBundle): (t: number) => void {
  addCelPad(g, 2.8, 1.3, 0x1f2b36, m.ink);
  addCelMesh(g, new THREE.CylinderGeometry(0.3, 0.3, 1.6, 12), m.hull, m.ink, { y: 0.34, rz: Math.PI / 2 });
  addCelMesh(g, new THREE.CylinderGeometry(0.18, 0.3, 0.26, 8), m.accent, m.ink, { x: 0.92, y: 0.34, rz: Math.PI / 2 });
  addCelMesh(g, new THREE.CylinderGeometry(0.3, 0.18, 0.26, 8), m.accent, m.ink, { x: -0.92, y: 0.34, rz: Math.PI / 2 });
  addCelMesh(g, new THREE.CylinderGeometry(0.065, 0.065, 0.92, 6), m.dark, m.ink, { x: 1.48, y: 0.14, rz: Math.PI / 2 });
  addCelMesh(g, new THREE.CylinderGeometry(0.065, 0.065, 0.92, 6), m.dark, m.ink, { x: -1.48, y: 0.14, rz: Math.PI / 2 });
  const led = addCelMesh(g, new THREE.BoxGeometry(0.58, 0.06, 0.08), m.emissive, m.ink, { y: 0.66, edgeDeg: 50 });
  return (t: number) => {
    led.scale.x = 0.8 + evalBeaconPulse(t, 4.0) * 0.25;
  };
}

function buildCoastalTorpedoTube(g: THREE.Group, m: MatBundle): (t: number) => void {
  addCelPad(g, 2.8, 2.4, 0x262f3b, m.ink, 0xf59e0b);
  addCelMesh(g, createBeveledBoxGeo(1.75, 0.4, 1.56, 0.05), m.dark, m.ink, { x: -0.1, y: 0.2 });
  const turret = new THREE.Group();
  turret.position.set(-0.1, 0.4, 0);
  addCelMesh(turret, new THREE.CylinderGeometry(0.22, 0.23, 2.4, 10), m.hull, m.ink, { x: 0.36, y: 0.36, z: 0.28, rz: Math.PI / 2 });
  addCelMesh(turret, new THREE.CylinderGeometry(0.22, 0.23, 2.4, 10), m.hull, m.ink, { x: 0.36, y: 0.36, z: -0.28, rz: Math.PI / 2 });
  addCelMesh(turret, createBeveledBoxGeo(0.78, 0.64, 1.08, 0.05), m.accent, m.ink, { x: -0.35, y: 0.34 });
  addCelMesh(turret, createBeveledBoxGeo(0.26, 0.24, 0.36, 0.03), m.dark, m.ink, { x: -0.35, y: 0.78 });
  g.add(turret);
  return (t: number) => {
    turret.rotation.y = Math.sin(t * 0.75) * 0.4;
  };
}

function buildGpuServerRack(g: THREE.Group, m: MatBundle): (t: number) => void {
  addCelPad(g, 1.4, 1.6, 0x1b222c, m.ink, 0x38bdf8);
  addCelMesh(g, createBeveledBoxGeo(0.96, 2.24, 1.12, 0.04), m.dark, m.ink, { y: 1.12 });
  for (let i = 0; i < 6; i++) {
    addCelMesh(g, createBeveledBoxGeo(0.08, 0.22, 0.88, 0.015), m.hull, m.ink, { x: 0.48, y: 0.36 + i * 0.31 });
  }
  const leds: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    leds.push(addCelMesh(g, new THREE.BoxGeometry(0.05, 0.055, 0.58), m.emissive, m.ink, { x: 0.52, y: 0.36 + i * 0.36, edgeDeg: 50 }));
  }
  addCelMesh(g, createBeveledBoxGeo(0.48, 0.16, 1.16, 0.025), m.accent, m.ink, { y: 2.32 });
  return (t: number) => {
    for (let i = 0; i < leds.length; i++) leds[i].visible = Math.sin(t * (3.2 + i * 0.7) + i * 1.4) > -0.25;
  };
}

function buildLiquidCoolingChiller(g: THREE.Group, m: MatBundle): (t: number) => void {
  addCelPad(g, 3.6, 2.0, 0x262f3b, m.ink, 0x38bdf8);
  addCelMesh(g, createBeveledBoxGeo(3.05, 1.38, 1.48, 0.06), m.hull, m.ink, { y: 0.69 });
  addCelMesh(g, new THREE.CylinderGeometry(0.11, 0.11, 2.8, 8), m.accent, m.ink, { y: 0.42, z: 0.82, rz: Math.PI / 2 });
  addCelMesh(g, new THREE.CylinderGeometry(0.11, 0.11, 2.8, 8), m.accent, m.ink, { y: 0.42, z: -0.82, rz: Math.PI / 2 });
  const fans: THREE.Group[] = [];
  for (const fx of [-0.96, 0, 0.96]) {
    addCelMesh(g, new THREE.CylinderGeometry(0.46, 0.48, 0.18, 12), m.dark, m.ink, { x: fx, y: 1.46 });
    const hub = new THREE.Group();
    hub.position.set(fx, 1.54, 0);
    addCelMesh(hub, createBeveledBoxGeo(0.76, 0.05, 0.15, 0.015), m.accent, m.ink);
    addCelMesh(hub, createBeveledBoxGeo(0.15, 0.05, 0.76, 0.015), m.accent, m.ink);
    g.add(hub);
    fans.push(hub);
  }
  return (t: number) => {
    for (let i = 0; i < fans.length; i++) fans[i].rotation.y = t * (4.6 + i * 0.4);
  };
}

function buildSubseaCableLandingHub(g: THREE.Group, m: MatBundle): (t: number) => void {
  addCelPad(g, 4.8, 3.8, 0x262f3b, m.ink, 0xf59e0b);
  addCelMesh(g, createBeveledBoxGeo(3.45, 1.94, 2.45, 0.06), m.hull, m.ink, { x: -0.2, y: 0.97 });
  addCelMesh(g, createBeveledBoxGeo(3.7, 0.3, 2.7, 0.05), m.dark, m.ink, { x: -0.2, y: 2.08 });
  addCelMesh(g, createBeveledBoxGeo(1.14, 0.74, 1.78, 0.05), m.accent, m.ink, { x: 1.56, y: 0.37 });
  for (const cz of [-0.52, 0, 0.52]) {
    addCelMesh(g, new THREE.CylinderGeometry(0.12, 0.12, 1.04, 8), m.dark, m.ink, { x: 2.18, y: 0.18, z: cz, rz: Math.PI / 2 });
  }
  addCelMesh(g, createBeveledBoxGeo(1.04, 0.46, 0.84, 0.04), m.accent, m.ink, { x: -0.85, y: 2.44, z: -0.45 });
  const dish = addCelMesh(g, new THREE.CylinderGeometry(0.46, 0.12, 0.24, 12), m.accent, m.ink, { x: 0.6, y: 2.48, z: 0.45, rz: 0.4 });
  addCelMesh(g, new THREE.BoxGeometry(0.08, 0.28, 1.28), m.emissive, m.ink, { x: -1.94, y: 1.25, edgeDeg: 50 });
  return (t: number) => {
    dish.rotation.y = Math.sin(t * 0.4) * 0.48;
  };
}

function buildBackupDieselGen(g: THREE.Group, m: MatBundle): (t: number) => void {
  addCelPad(g, 3.9, 1.9, 0x262f3b, m.ink, 0xf59e0b);
  const unit = new THREE.Group();
  g.add(unit);
  addCelMesh(unit, createBeveledBoxGeo(3.25, 0.24, 1.38, 0.04), m.dark, m.ink, { y: 0.12 });
  addCelMesh(unit, createBeveledBoxGeo(2.98, 1.2, 1.26, 0.06), m.hull, m.ink, { y: 0.84 });
  addCelMesh(unit, createBeveledBoxGeo(0.12, 0.88, 0.96, 0.02), m.dark, m.ink, { x: 1.52, y: 0.84 });
  addCelMesh(unit, new THREE.CylinderGeometry(0.085, 0.085, 0.74, 8), m.accent, m.ink, { x: -0.9, y: 1.76, z: 0.26 });
  addCelMesh(unit, new THREE.CylinderGeometry(0.085, 0.085, 0.74, 8), m.accent, m.ink, { x: -0.9, y: 1.76, z: -0.26 });
  const status = addCelMesh(unit, new THREE.BoxGeometry(0.18, 0.12, 0.14), m.emissive, m.ink, { x: -1.5, y: 1.14, z: 0.35, edgeDeg: 50 });
  return (t: number) => {
    unit.position.y = Math.abs(Math.sin(t * 28.0)) * 0.005;
    status.scale.setScalar(0.85 + evalBeaconPulse(t, 3.0) * 0.25);
  };
}

function buildMicrowaveRelayMast(g: THREE.Group, m: MatBundle): (t: number) => void {
  addCelPad(g, 1.9, 1.9, 0x262f3b, m.ink);
  addCelMesh(g, createBeveledBoxGeo(1.16, 0.28, 1.16, 0.04), m.dark, m.ink, { y: 0.14 });
  addCelMesh(g, new THREE.CylinderGeometry(0.15, 0.44, 4.25, 4), m.hull, m.ink, { y: 2.4, ry: Math.PI / 4 });
  addCelMesh(g, new THREE.CylinderGeometry(0.34, 0.34, 0.2, 12), m.accent, m.ink, { x: 0.28, y: 3.22, rz: Math.PI / 2 });
  addCelMesh(g, new THREE.CylinderGeometry(0.3, 0.3, 0.18, 12), m.accent, m.ink, { y: 2.68, z: 0.28, rx: Math.PI / 2 });
  const strobe = addCelMesh(g, new THREE.SphereGeometry(0.09, 8, 6), m.emissive, m.ink, { y: 4.6, edgeDeg: 50 });
  return (t: number) => {
    strobe.scale.setScalar(0.8 + evalBeaconPulse(t, 4.2) * 0.4);
  };
}

function buildAntiTankHedgehog(g: THREE.Group, m: MatBundle): (t: number) => void {
  addContactShadow(g, 2.0, 2.0, 0.42);
  const beamGeo = createBeveledBoxGeo(1.68, 0.16, 0.16, 0.02);
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.52, 0);
  addCelMesh(pivot, beamGeo, m.accent, m.ink, { rz: Math.PI / 4 });
  addCelMesh(pivot, beamGeo, m.accent, m.ink, { rx: Math.PI / 4, ry: Math.PI / 2 });
  addCelMesh(pivot, beamGeo, m.accent, m.ink, { ry: Math.PI / 4, rz: -Math.PI / 4 });
  g.add(pivot);
  return () => {};
}

function buildRazorWireCoil(g: THREE.Group, m: MatBundle): (t: number) => void {
  addContactShadow(g, 1.3, 2.6, 0.34);
  addCelMesh(g, new THREE.CylinderGeometry(0.032, 0.032, 0.96, 6), m.dark, m.ink, { y: 0.48, z: -1.05 });
  addCelMesh(g, new THREE.CylinderGeometry(0.032, 0.032, 0.96, 6), m.dark, m.ink, { y: 0.48, z: 1.05 });
  for (let i = 0; i < 6; i++) {
    addCelMesh(g, new THREE.TorusGeometry(0.39, 0.028, 6, 14), m.accent, m.ink, { y: 0.42, z: -0.95 + i * 0.38, ry: 0.28, edgeDeg: 45 });
  }
  return () => {};
}

function buildMortarPitSandbag(g: THREE.Group, m: MatBundle): (t: number) => void {
  addCelPad(g, 2.5, 2.5, 0x35312b, m.ink);
  // Two staggered rows of plump rounded sandbags
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + row * 0.31;
      addPlumpSandbag(g, 0.62, 0.24, 0.36, m.hull, m.ink, {
        x: Math.cos(a) * 0.88,
        y: 0.12 + row * 0.19,
        z: Math.sin(a) * 0.88,
        ry: -a + Math.PI / 2,
      });
    }
  }
  addCelMesh(g, createBeveledBoxGeo(0.48, 0.09, 0.48, 0.02), m.dark, m.ink, { x: -0.1, y: 0.05 });
  const tube = addCelMesh(g, new THREE.CylinderGeometry(0.06, 0.075, 1.18, 8), m.accent, m.ink, { x: 0.16, y: 0.58, rz: -0.58 });
  addCelMesh(g, new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6), m.dark, m.ink, { x: 0.36, y: 0.32, z: 0.24, rx: 0.35 });
  addCelMesh(g, new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6), m.dark, m.ink, { x: 0.36, y: 0.32, z: -0.24, rx: -0.35 });
  return (t: number) => {
    const cycle = t % 4.0;
    const kick = cycle < 0.22 ? Math.sin((cycle / 0.22) * Math.PI) * 0.08 : 0;
    tube.position.set(0.16 - kick * 0.5, 0.58 - kick * 0.8, 0);
  };
}

function buildUavLaunchRail(g: THREE.Group, m: MatBundle): (t: number) => void {
  addCelPad(g, 3.1, 1.7, 0x262f3b, m.ink, 0xf59e0b);
  addCelMesh(g, createBeveledBoxGeo(0.94, 0.24, 0.94, 0.03), m.dark, m.ink, { x: -0.35, y: 0.12 });
  addCelMesh(g, createBeveledBoxGeo(2.7, 0.15, 0.4, 0.025), m.accent, m.ink, { x: 0.15, y: 0.88, rz: 0.36 });
  addCelMesh(g, createBeveledBoxGeo(0.18, 1.12, 0.2, 0.025), m.dark, m.ink, { x: 0.45, y: 0.56 });
  const uav = new THREE.Group();
  uav.position.set(-0.25, 1.02, 0);
  uav.rotation.z = 0.36;
  addCelMesh(uav, createBeveledBoxGeo(1.18, 0.17, 0.2, 0.03), m.hull, m.ink);
  addCelMesh(uav, createBeveledBoxGeo(0.32, 0.05, 1.52, 0.015), m.hull, m.ink, { x: 0.08, y: 0.06 });
  addCelMesh(uav, new THREE.BoxGeometry(0.14, 0.24, 0.06), m.emissive, m.ink, { x: -0.54, y: 0.12, edgeDeg: 50 });
  g.add(uav);
  return (t: number) => {
    const p = (t % 5.0) / 5.0;
    const launch = p > 0.72 ? (p - 0.72) / 0.28 : 0;
    uav.position.set(-0.25 + launch * 2.8, 1.02 + launch * 1.1, 0);
    uav.visible = p < 0.96;
  };
}

function buildFuelBladderBerm(g: THREE.Group, m: MatBundle): (t: number) => void {
  addCelPad(g, 4.0, 2.9, 0x2a2f34, m.ink);
  addCelMesh(g, createBeveledBoxGeo(3.45, 0.32, 0.24, 0.04), m.dark, m.ink, { y: 0.16, z: 1.06 });
  addCelMesh(g, createBeveledBoxGeo(3.45, 0.32, 0.24, 0.04), m.dark, m.ink, { y: 0.16, z: -1.06 });
  addCelMesh(g, createBeveledBoxGeo(0.24, 0.32, 2.16, 0.04), m.dark, m.ink, { x: 1.62, y: 0.16 });
  addCelMesh(g, createBeveledBoxGeo(0.24, 0.32, 2.16, 0.04), m.dark, m.ink, { x: -1.62, y: 0.16 });
  // Rounded pillow fuel bladder
  addCelMesh(g, createBeveledBoxGeo(2.68, 0.58, 1.58, 0.12), m.hull, m.ink, { y: 0.32, edgeDeg: 32 });
  addCelMesh(g, new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8), m.accent, m.ink, { x: 0.95, y: 0.64, z: 0.35 });
  addCelMesh(g, new THREE.CylinderGeometry(0.12, 0.12, 0.96, 6), m.dark, m.ink, { x: 1.45, y: 0.36, z: 0.35, rz: Math.PI / 2 });
  return () => {};
}

export function createMaritimeChokepointAsset(
  kind: MaritimeChokepointKind,
  opts?: V43AssetOptions,
): V43AssetHandle {
  const group = new THREE.Group();
  group.name = `v43_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 'landing_craft_lcvp': update = buildLandingCraft(group, mats); break;
    case 'naval_mine_moored': update = buildNavalMine(group, mats); break;
    case 'sonar_buoy_active': update = buildSonarBuoy(group, mats); break;
    case 'subsea_repeater_pod': update = buildSubseaRepeater(group, mats); break;
    case 'coastal_torpedo_tube': update = buildCoastalTorpedoTube(group, mats); monumentalEligible = true; break;
    case 'gpu_server_rack': update = buildGpuServerRack(group, mats); break;
    case 'liquid_cooling_chiller': update = buildLiquidCoolingChiller(group, mats); break;
    case 'subsea_cable_landing_hub': update = buildSubseaCableLandingHub(group, mats); monumentalEligible = true; break;
    case 'backup_diesel_gen': update = buildBackupDieselGen(group, mats); break;
    case 'microwave_relay_mast': update = buildMicrowaveRelayMast(group, mats); break;
    case 'anti_tank_hedgehog': update = buildAntiTankHedgehog(group, mats); break;
    case 'razor_wire_coil': update = buildRazorWireCoil(group, mats); break;
    case 'mortar_pit_sandbag': update = buildMortarPitSandbag(group, mats); break;
    case 'uav_launch_rail': update = buildUavLaunchRail(group, mats); break;
    case 'fuel_bladder_berm': update = buildFuelBladderBerm(group, mats); break;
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
