import * as THREE from 'three';

/**
 * Compute & Iron — Director v43 Additive Asset Pack (15 Verified Hard-Surface Assets)
 *
 * Categories (5 each):
 *  - Maritime & Amphibious:
 *      landing_craft_lcvp, naval_mine_moored, sonar_buoy_active,
 *      subsea_repeater_pod, coastal_torpedo_tube
 *  - AI Compute & Data-Center Chokepoints:
 *      gpu_server_rack, liquid_cooling_chiller, subsea_cable_landing_hub,
 *      backup_diesel_gen, microwave_relay_mast
 *  - Modern Tactical Fine Props & Attachments:
 *      anti_tank_hedgehog, razor_wire_coil, mortar_pit_sandbag,
 *      uav_launch_rail, fuel_bladder_berm
 *
 * Guardrails:
 *  - Pure f(t) deterministic animation (ZERO Math.random())
 *  - +X forward, y = 0 flush
 *  - #0b1117 cel-ink outlines via EdgesGeometry
 *  - polygonOffset on ground pads/decals
 *  - Monumental low-angle flag tagged only on heavy/capital assets
 */

export const V43_INK_HEX = 0x0b1117;

export type MaritimeChokepointKind =
  // Maritime & Amphibious (5)
  | 'landing_craft_lcvp'
  | 'naval_mine_moored'
  | 'sonar_buoy_active'
  | 'subsea_repeater_pod'
  | 'coastal_torpedo_tube'
  // AI Compute / Data-Center Chokepoints (5)
  | 'gpu_server_rack'
  | 'liquid_cooling_chiller'
  | 'subsea_cable_landing_hub'
  | 'backup_diesel_gen'
  | 'microwave_relay_mast'
  // Modern Tactical Fine Props & Attachments (5)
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
  hull: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  emissive: THREE.MeshStandardMaterial;
  decal: THREE.MeshStandardMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V43AssetOptions): MatBundle {
  const hullHex = opts?.hullHex ?? 0x4b5563;
  const accentHex = opts?.accentHex ?? 0x9ca3af;
  const emissiveHex = opts?.emissiveHex ?? 0x38bdf8;
  const inkHex = opts?.inkHex ?? V43_INK_HEX;

  return {
    hull: new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.72, metalness: 0.28 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85, metalness: 0.22 }),
    accent: new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.55, metalness: 0.45 }),
    emissive: new THREE.MeshStandardMaterial({
      color: emissiveHex,
      emissive: emissiveHex,
      emissiveIntensity: 1.4,
      roughness: 0.35,
      metalness: 0.1,
    }),
    decal: new THREE.MeshStandardMaterial({
      color: 0x262f3b,
      roughness: 0.92,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
    ink: new THREE.LineBasicMaterial({ color: inkHex, transparent: true, opacity: 0.88 }),
  };
}

function addOutlined(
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
  const edges = new THREE.EdgesGeometry(geo, edgeDeg);
  const lines = new THREE.LineSegments(edges, ink);
  mesh.add(lines);
  parent.add(mesh);
  return mesh;
}

function addPad(
  parent: THREE.Object3D,
  w: number,
  d: number,
  mat: THREE.Material,
  ink: THREE.LineBasicMaterial,
  y = 0.015
): THREE.Mesh {
  return addOutlined(parent, new THREE.BoxGeometry(w, 0.03, d), mat, ink, 0, y, 0, 0, 0, 0, 45);
}

function disposeGroupResources(group: THREE.Group): void {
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

function buildLandingCraft(g: THREE.Group, m: MatBundle): (t: number) => void {
  // LCVP bow ramp (+X forward), flat-bottom hull flush at y = 0
  addOutlined(g, new THREE.BoxGeometry(3.8, 0.55, 1.45), m.hull, m.ink, -0.1, 0.275, 0);
  addOutlined(g, new THREE.BoxGeometry(0.14, 0.72, 1.38), m.accent, m.ink, -1.9, 0.5, 0);
  // Starboard/port gunwales
  addOutlined(g, new THREE.BoxGeometry(3.4, 0.34, 0.12), m.dark, m.ink, -0.15, 0.72, 0.66);
  addOutlined(g, new THREE.BoxGeometry(3.4, 0.34, 0.12), m.dark, m.ink, -0.15, 0.72, -0.66);
  // Coxswain shield & mast
  addOutlined(g, new THREE.BoxGeometry(0.55, 0.55, 0.52), m.accent, m.ink, -1.35, 0.85, 0.35);
  addOutlined(g, new THREE.CylinderGeometry(0.03, 0.04, 0.9, 6), m.dark, m.ink, -1.5, 1.25, 0.35);
  const rampPivot = new THREE.Group();
  rampPivot.position.set(1.8, 0.08, 0);
  addOutlined(rampPivot, new THREE.BoxGeometry(0.12, 0.95, 1.32), m.accent, m.ink, 0, 0.48, 0);
  g.add(rampPivot);
  return (t: number) => {
    const wave = Math.sin(t * 2.1) * 0.025;
    g.rotation.z = wave;
    // Slight ramp drop cycle every 6s (keeps closed-to-lowered smooth & deterministic)
    const phase = Math.max(0, Math.min(1, Math.sin(t * 0.55) * 0.5 + 0.5));
    rampPivot.rotation.z = -phase * 1.15;
  };
}

function buildNavalMine(g: THREE.Group, m: MatBundle): (t: number) => void {
  // Concrete anchor block flush at y = 0
  addOutlined(g, new THREE.BoxGeometry(0.75, 0.24, 0.75), m.dark, m.ink, 0, 0.12, 0);
  // Mooring chain
  addOutlined(g, new THREE.CylinderGeometry(0.03, 0.03, 1.35, 6), m.accent, m.ink, 0, 0.9, 0);
  const body = new THREE.Group();
  body.position.set(0, 1.75, 0);
  addOutlined(body, new THREE.IcosahedronGeometry(0.46, 0), m.dark, m.ink, 0, 0, 0, 0, 0, 0, 22);
  // Contact horns
  const dirs = [
    [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0],
    [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0], [-0.7, 0.7, 0],
  ];
  for (const [dx, dy, dz] of dirs) {
    const len = Math.hypot(dx, dy, dz);
    const nx = dx / len, ny = dy / len, nz = dz / len;
    const horn = addOutlined(body, new THREE.CylinderGeometry(0.035, 0.045, 0.22, 6), m.accent, m.ink, nx * 0.5, ny * 0.5, nz * 0.5);
    horn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, ny, nz));
  }
  const beacon = addOutlined(body, new THREE.SphereGeometry(0.07, 8, 6), m.emissive, m.ink, 0, 0.52, 0, 0, 0, 0, 60);
  g.add(body);
  return (t: number) => {
    body.position.y = 1.75 + Math.sin(t * 1.9) * 0.08;
    body.rotation.y = t * 0.35;
    beacon.visible = Math.sin(t * 4.5) > -0.25;
  };
}

function buildSonarBuoy(g: THREE.Group, m: MatBundle): (t: number) => void {
  addPad(g, 0.9, 0.9, m.decal, m.ink);
  const floatBody = new THREE.Group();
  floatBody.position.set(0, 0.45, 0);
  addOutlined(floatBody, new THREE.CylinderGeometry(0.28, 0.24, 0.9, 8), m.hull, m.ink, 0, 0, 0);
  addOutlined(floatBody, new THREE.CylinderGeometry(0.32, 0.32, 0.14, 8), m.accent, m.ink, 0, 0.22, 0);
  addOutlined(floatBody, new THREE.CylinderGeometry(0.03, 0.04, 1.05, 6), m.dark, m.ink, 0, 0.95, 0);
  const ring = addOutlined(floatBody, new THREE.TorusGeometry(0.55, 0.025, 6, 16), m.emissive, m.ink, 0, -0.35, 0, Math.PI / 2, 0, 0, 60);
  g.add(floatBody);
  return (t: number) => {
    floatBody.position.y = 0.45 + Math.sin(t * 2.6) * 0.04;
    const pulse = (t * 0.9) % 1;
    ring.scale.setScalar(0.6 + pulse * 1.9);
  };
}

function buildSubseaRepeater(g: THREE.Group, m: MatBundle): (t: number) => void {
  // Armored seabed fiber-optic repeater pod
  addPad(g, 2.4, 1.1, m.decal, m.ink);
  addOutlined(g, new THREE.CylinderGeometry(0.28, 0.28, 1.55, 10), m.hull, m.ink, 0, 0.34, 0, 0, 0, Math.PI / 2);
  // End bells & cable collars
  addOutlined(g, new THREE.CylinderGeometry(0.18, 0.28, 0.25, 8), m.accent, m.ink, 0.9, 0.34, 0, 0, 0, Math.PI / 2);
  addOutlined(g, new THREE.CylinderGeometry(0.28, 0.18, 0.25, 8), m.accent, m.ink, -0.9, 0.34, 0, 0, 0, Math.PI / 2);
  // Incoming/outgoing armored trunk cables
  addOutlined(g, new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6), m.dark, m.ink, 1.45, 0.14, 0, 0, 0, Math.PI / 2);
  addOutlined(g, new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6), m.dark, m.ink, -1.45, 0.14, 0, 0, 0, Math.PI / 2);
  // Status LED strip
  const led = addOutlined(g, new THREE.BoxGeometry(0.55, 0.06, 0.08), m.emissive, m.ink, 0, 0.63, 0, 0, 0, 0, 60);
  return (t: number) => {
    led.visible = Math.sin(t * 3.8) > -0.35;
  };
}

function buildCoastalTorpedoTube(g: THREE.Group, m: MatBundle): (t: number) => void {
  addPad(g, 2.5, 2.1, m.decal, m.ink);
  // Concrete plinth
  addOutlined(g, new THREE.BoxGeometry(1.7, 0.38, 1.5), m.dark, m.ink, -0.1, 0.19, 0);
  const turret = new THREE.Group();
  turret.position.set(-0.1, 0.38, 0);
  // Twin launch tubes (+X forward)
  addOutlined(turret, new THREE.CylinderGeometry(0.22, 0.22, 2.35, 10), m.hull, m.ink, 0.35, 0.36, 0.28, 0, 0, Math.PI / 2);
  addOutlined(turret, new THREE.CylinderGeometry(0.22, 0.22, 2.35, 10), m.hull, m.ink, 0.35, 0.36, -0.28, 0, 0, Math.PI / 2);
  // Fire-control yoke & cap
  addOutlined(turret, new THREE.BoxGeometry(0.75, 0.62, 1.05), m.accent, m.ink, -0.35, 0.34, 0);
  addOutlined(turret, new THREE.BoxGeometry(0.24, 0.22, 0.34), m.dark, m.ink, -0.35, 0.76, 0);
  g.add(turret);
  return (t: number) => {
    turret.rotation.y = Math.sin(t * 0.75) * 0.38;
  };
}

function buildGpuServerRack(g: THREE.Group, m: MatBundle): (t: number) => void {
  // 42U AI compute cabinet flush at y = 0
  addPad(g, 1.15, 1.35, m.decal, m.ink);
  addOutlined(g, new THREE.BoxGeometry(0.92, 2.2, 1.08), m.dark, m.ink, 0, 1.1, 0);
  // Blade louvers (front +X face)
  for (let i = 0; i < 6; i++) {
    addOutlined(g, new THREE.BoxGeometry(0.06, 0.22, 0.86), m.hull, m.ink, 0.47, 0.36 + i * 0.31, 0);
  }
  const leds: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    leds.push(addOutlined(g, new THREE.BoxGeometry(0.05, 0.05, 0.56), m.emissive, m.ink, 0.5, 0.36 + i * 0.36, 0, 0, 0, 0, 60));
  }
  // Overhead power/fiber tray stub
  addOutlined(g, new THREE.BoxGeometry(0.45, 0.16, 1.12), m.accent, m.ink, 0, 2.28, 0);
  return (t: number) => {
    for (let i = 0; i < leds.length; i++) {
      leds[i].visible = Math.sin(t * (3.2 + i * 0.7) + i * 1.4) > -0.2;
    }
  };
}

function buildLiquidCoolingChiller(g: THREE.Group, m: MatBundle): (t: number) => void {
  addPad(g, 3.3, 1.75, m.decal, m.ink);
  // Industrial skid chassis
  addOutlined(g, new THREE.BoxGeometry(3.0, 1.35, 1.45), m.hull, m.ink, 0, 0.675, 0);
  // Side coolant manifolds
  addOutlined(g, new THREE.CylinderGeometry(0.11, 0.11, 2.75, 8), m.accent, m.ink, 0, 0.42, 0.8, 0, 0, Math.PI / 2);
  addOutlined(g, new THREE.CylinderGeometry(0.11, 0.11, 2.75, 8), m.accent, m.ink, 0, 0.42, -0.8, 0, 0, Math.PI / 2);
  const fans: THREE.Mesh[] = [];
  for (const fx of [-0.95, 0, 0.95]) {
    addOutlined(g, new THREE.CylinderGeometry(0.44, 0.46, 0.18, 12), m.dark, m.ink, fx, 1.44, 0);
    const blade = addOutlined(g, new THREE.BoxGeometry(0.72, 0.04, 0.14), m.accent, m.ink, fx, 1.5, 0);
    fans.push(blade);
  }
  return (t: number) => {
    for (let i = 0; i < fans.length; i++) {
      fans[i].rotation.y = t * (4.2 + i * 0.35);
    }
  };
}

function buildSubseaCableLandingHub(g: THREE.Group, m: MatBundle): (t: number) => void {
  // Reinforced coastal cable landing station (monumental-eligible chokepoint!)
  addPad(g, 4.4, 3.4, m.decal, m.ink);
  addOutlined(g, new THREE.BoxGeometry(3.4, 1.9, 2.4), m.hull, m.ink, -0.2, 0.95, 0);
  addOutlined(g, new THREE.BoxGeometry(3.65, 0.28, 2.65), m.dark, m.ink, -0.2, 2.04, 0);
  // Armored beach conduit vault (+X seaward side)
  addOutlined(g, new THREE.BoxGeometry(1.1, 0.72, 1.75), m.accent, m.ink, 1.55, 0.36, 0);
  for (const cz of [-0.52, 0, 0.52]) {
    addOutlined(g, new THREE.CylinderGeometry(0.11, 0.11, 1.0, 8), m.dark, m.ink, 2.15, 0.18, cz, 0, 0, Math.PI / 2);
  }
  // Rooftop HVAC & uplink dome
  addOutlined(g, new THREE.BoxGeometry(1.0, 0.45, 0.8), m.accent, m.ink, -0.85, 2.4, -0.45);
  const dish = addOutlined(g, new THREE.CylinderGeometry(0.45, 0.12, 0.22, 10), m.accent, m.ink, 0.6, 2.45, 0.45, 0, 0, 0.4);
  addOutlined(g, new THREE.BoxGeometry(0.08, 0.26, 1.25), m.emissive, m.ink, -1.92, 1.25, 0, 0, 0, 0, 60);
  return (t: number) => {
    dish.rotation.y = Math.sin(t * 0.4) * 0.45;
  };
}

function buildBackupDieselGen(g: THREE.Group, m: MatBundle): (t: number) => void {
  addPad(g, 3.6, 1.6, m.decal, m.ink);
  // Skid base + acoustic enclosure
  addOutlined(g, new THREE.BoxGeometry(3.2, 0.22, 1.35), m.dark, m.ink, 0, 0.11, 0);
  addOutlined(g, new THREE.BoxGeometry(2.95, 1.18, 1.22), m.hull, m.ink, 0, 0.81, 0);
  // Radiator grille (+X end)
  addOutlined(g, new THREE.BoxGeometry(0.1, 0.85, 0.92), m.dark, m.ink, 1.5, 0.82, 0);
  // Dual vertical exhaust stacks
  addOutlined(g, new THREE.CylinderGeometry(0.08, 0.08, 0.72, 8), m.accent, m.ink, -0.9, 1.72, 0.26);
  addOutlined(g, new THREE.CylinderGeometry(0.08, 0.08, 0.72, 8), m.accent, m.ink, -0.9, 1.72, -0.26);
  const status = addOutlined(g, new THREE.BoxGeometry(0.18, 0.12, 0.12), m.emissive, m.ink, -1.48, 1.12, 0.35, 0, 0, 0, 60);
  return (t: number) => {
    // Subtle generator chassis hum
    g.position.y = Math.abs(Math.sin(t * 28.0)) * 0.004;
    status.visible = Math.sin(t * 2.5) > -0.6;
  };
}

function buildMicrowaveRelayMast(g: THREE.Group, m: MatBundle): (t: number) => void {
  addPad(g, 1.6, 1.6, m.decal, m.ink);
  addOutlined(g, new THREE.BoxGeometry(1.1, 0.26, 1.1), m.dark, m.ink, 0, 0.13, 0);
  // Tapered lattice core
  addOutlined(g, new THREE.CylinderGeometry(0.14, 0.42, 4.2, 4), m.hull, m.ink, 0, 2.36, 0, 0, Math.PI / 4, 0);
  // Microwave drum dishes pointing +X and -Z
  addOutlined(g, new THREE.CylinderGeometry(0.32, 0.32, 0.18, 10), m.accent, m.ink, 0.28, 3.2, 0, 0, 0, Math.PI / 2);
  addOutlined(g, new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10), m.accent, m.ink, 0, 2.65, 0.28, Math.PI / 2, 0, 0);
  const strobe = addOutlined(g, new THREE.SphereGeometry(0.08, 8, 6), m.emissive, m.ink, 0, 4.55, 0, 0, 0, 0, 60);
  return (t: number) => {
    strobe.visible = Math.sin(t * 4.2) > 0.1;
  };
}

function buildAntiTankHedgehog(g: THREE.Group, m: MatBundle): (t: number) => void {
  // Classic 3-beam welded Czech steel hedgehog
  const beamGeo = new THREE.BoxGeometry(1.65, 0.14, 0.14);
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.52, 0);
  addOutlined(pivot, beamGeo, m.accent, m.ink, 0, 0, 0, 0, 0, Math.PI / 4);
  addOutlined(pivot, beamGeo, m.accent, m.ink, 0, 0, 0, Math.PI / 4, Math.PI / 2, 0);
  addOutlined(pivot, beamGeo, m.accent, m.ink, 0, 0, 0, 0, Math.PI / 4, -Math.PI / 4);
  g.add(pivot);
  return () => {};
}

function buildRazorWireCoil(g: THREE.Group, m: MatBundle): (t: number) => void {
  // Concertina spiral along Z axis, resting flush at y = 0
  addOutlined(g, new THREE.CylinderGeometry(0.03, 0.03, 0.95, 6), m.dark, m.ink, 0, 0.475, -1.05);
  addOutlined(g, new THREE.CylinderGeometry(0.03, 0.03, 0.95, 6), m.dark, m.ink, 0, 0.475, 1.05);
  for (let i = 0; i < 6; i++) {
    const z = -0.95 + i * 0.38;
    addOutlined(g, new THREE.TorusGeometry(0.38, 0.025, 6, 12), m.accent, m.ink, 0, 0.4, z, 0, 0.25, 0, 50);
  }
  return () => {};
}

function buildMortarPitSandbag(g: THREE.Group, m: MatBundle): (t: number) => void {
  addPad(g, 2.2, 2.2, m.decal, m.ink);
  // Sandbag ring around pit
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    addOutlined(
      g,
      new THREE.BoxGeometry(0.55, 0.24, 0.32),
      m.hull,
      m.ink,
      Math.cos(a) * 0.85,
      0.12,
      Math.sin(a) * 0.85,
      0,
      -a + Math.PI / 2,
      0
    );
  }
  // Baseplate + mortar tube angled +X
  addOutlined(g, new THREE.BoxGeometry(0.45, 0.08, 0.45), m.dark, m.ink, -0.1, 0.05, 0);
  const tube = addOutlined(g, new THREE.CylinderGeometry(0.06, 0.07, 1.15, 8), m.accent, m.ink, 0.16, 0.56, 0, 0, 0, -0.58);
  // Bipod legs
  addOutlined(g, new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), m.dark, m.ink, 0.36, 0.32, 0.24, 0.35, 0, 0);
  addOutlined(g, new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), m.dark, m.ink, 0.36, 0.32, -0.24, -0.35, 0, 0);
  return (t: number) => {
    // Subtle recoil kick every 4s
    const cycle = (t % 4.0);
    const kick = cycle < 0.22 ? Math.sin((cycle / 0.22) * Math.PI) * 0.07 : 0;
    tube.position.set(0.16 - kick * 0.5, 0.56 - kick * 0.8, 0);
  };
}

function buildUavLaunchRail(g: THREE.Group, m: MatBundle): (t: number) => void {
  addPad(g, 2.8, 1.4, m.decal, m.ink);
  // Rear hydraulic frame + tilted launch rail (+X forward)
  addOutlined(g, new THREE.BoxGeometry(0.9, 0.22, 0.9), m.dark, m.ink, -0.35, 0.11, 0);
  addOutlined(g, new THREE.BoxGeometry(2.65, 0.14, 0.38), m.accent, m.ink, 0.15, 0.86, 0, 0, 0, 0.36);
  addOutlined(g, new THREE.BoxGeometry(0.16, 1.1, 0.18), m.dark, m.ink, 0.45, 0.55, 0);
  // Perched loitering munition / recon UAV silhouette
  const uav = new THREE.Group();
  uav.position.set(-0.25, 1.0, 0);
  uav.rotation.z = 0.36;
  addOutlined(uav, new THREE.BoxGeometry(1.15, 0.16, 0.18), m.hull, m.ink, 0, 0, 0);
  addOutlined(uav, new THREE.BoxGeometry(0.28, 0.04, 1.45), m.hull, m.ink, 0.08, 0.06, 0);
  addOutlined(uav, new THREE.BoxGeometry(0.14, 0.24, 0.04), m.emissive, m.ink, -0.52, 0.12, 0, 0, 0, 0, 60);
  g.add(uav);
  return (t: number) => {
    // Periodic rail launch slide demo every 5s
    const p = (t % 5.0) / 5.0;
    const launch = p > 0.72 ? (p - 0.72) / 0.28 : 0;
    uav.position.set(-0.25 + launch * 2.8, 1.0 + launch * 1.1, 0);
    uav.visible = p < 0.96;
  };
}

function buildFuelBladderBerm(g: THREE.Group, m: MatBundle): (t: number) => void {
  addPad(g, 3.6, 2.5, m.decal, m.ink);
  // Containment berm walls
  addOutlined(g, new THREE.BoxGeometry(3.4, 0.28, 0.2), m.dark, m.ink, 0, 0.14, 1.05);
  addOutlined(g, new THREE.BoxGeometry(3.4, 0.28, 0.2), m.dark, m.ink, 0, 0.14, -1.05);
  addOutlined(g, new THREE.BoxGeometry(0.2, 0.28, 2.1), m.dark, m.ink, 1.6, 0.14, 0);
  addOutlined(g, new THREE.BoxGeometry(0.2, 0.28, 2.1), m.dark, m.ink, -1.6, 0.14, 0);
  // Collapsible tactical fuel pillow
  addOutlined(g, new THREE.BoxGeometry(2.65, 0.56, 1.55), m.hull, m.ink, 0, 0.31, 0);
  addOutlined(g, new THREE.CylinderGeometry(0.14, 0.14, 0.2, 8), m.accent, m.ink, 0.95, 0.62, 0.35);
  addOutlined(g, new THREE.CylinderGeometry(0.12, 0.12, 0.95, 6), m.dark, m.ink, 1.45, 0.36, 0.35, 0, 0, Math.PI / 2);
  return () => {};
}

export function createMaritimeChokepointAsset(
  kind: MaritimeChokepointKind,
  opts?: V43AssetOptions
): V43AssetHandle {
  const group = new THREE.Group();
  group.name = `v43_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 'landing_craft_lcvp':
      update = buildLandingCraft(group, mats);
      break;
    case 'naval_mine_moored':
      update = buildNavalMine(group, mats);
      break;
    case 'sonar_buoy_active':
      update = buildSonarBuoy(group, mats);
      break;
    case 'subsea_repeater_pod':
      update = buildSubseaRepeater(group, mats);
      break;
    case 'coastal_torpedo_tube':
      update = buildCoastalTorpedoTube(group, mats);
      monumentalEligible = true;
      break;
    case 'gpu_server_rack':
      update = buildGpuServerRack(group, mats);
      break;
    case 'liquid_cooling_chiller':
      update = buildLiquidCoolingChiller(group, mats);
      break;
    case 'subsea_cable_landing_hub':
      update = buildSubseaCableLandingHub(group, mats);
      monumentalEligible = true;
      break;
    case 'backup_diesel_gen':
      update = buildBackupDieselGen(group, mats);
      break;
    case 'microwave_relay_mast':
      update = buildMicrowaveRelayMast(group, mats);
      break;
    case 'anti_tank_hedgehog':
      update = buildAntiTankHedgehog(group, mats);
      break;
    case 'razor_wire_coil':
      update = buildRazorWireCoil(group, mats);
      break;
    case 'mortar_pit_sandbag':
      update = buildMortarPitSandbag(group, mats);
      break;
    case 'uav_launch_rail':
      update = buildUavLaunchRail(group, mats);
      break;
    case 'fuel_bladder_berm':
      update = buildFuelBladderBerm(group, mats);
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
    dispose: () => disposeGroupResources(group),
  };
}
