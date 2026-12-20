import * as THREE from 'three';

/**
 * Compute & Iron — Director v45 Additive Asset Pack (15 Sci-Fi / Orbital / AI-Swarm Assets)
 *
 * Categories (5 each):
 *  - Orbital Craft & Defense:
 *      orbital_kinetic_rod_sat, stealth_dropship_vtol, orbital_railgun_turret,
 *      debris_shield_panel, ion_relay_beacon
 *  - Ground Mechs & Autonomous Armor:
 *      heavy_biped_walker, recon_spider_drone, ugv_swarm_carrier,
 *      emp_pylon_tower, autonomous_sentry_pod
 *  - Command Cores & Energy Infrastructure:
 *      ai_command_obelisk, plasma_capacitor_bank, laser_ciws_dome,
 *      quantum_cryo_pod, shield_generator_ring
 *
 * Guardrails:
 *  - Pure f(t) deterministic animation (zero Math dot random)
 *  - +X forward, y = 0 flush
 *  - #0b1117 cel-ink outlines via EdgesGeometry
 *  - polygonOffset on ground pads/decals
 *  - Monumental low-angle flag ONLY on capital cores, heavy walkers, and turrets
 */

export const V45_INK_HEX = 0x0b1117;

export type SciFiOrbitalAssetKind =
  | 'orbital_kinetic_rod_sat'
  | 'stealth_dropship_vtol'
  | 'orbital_railgun_turret'
  | 'debris_shield_panel'
  | 'ion_relay_beacon'
  | 'heavy_biped_walker'
  | 'recon_spider_drone'
  | 'ugv_swarm_carrier'
  | 'emp_pylon_tower'
  | 'autonomous_sentry_pod'
  | 'ai_command_obelisk'
  | 'plasma_capacitor_bank'
  | 'laser_ciws_dome'
  | 'quantum_cryo_pod'
  | 'shield_generator_ring';

export const SCIFI_ORBITAL_ASSET_KINDS: readonly SciFiOrbitalAssetKind[] = [
  'orbital_kinetic_rod_sat',
  'stealth_dropship_vtol',
  'orbital_railgun_turret',
  'debris_shield_panel',
  'ion_relay_beacon',
  'heavy_biped_walker',
  'recon_spider_drone',
  'ugv_swarm_carrier',
  'emp_pylon_tower',
  'autonomous_sentry_pod',
  'ai_command_obelisk',
  'plasma_capacitor_bank',
  'laser_ciws_dome',
  'quantum_cryo_pod',
  'shield_generator_ring',
] as const;

export interface V45AssetOptions {
  hullHex?: number;
  accentHex?: number;
  emissiveHex?: number;
  inkHex?: number;
  scale?: number;
}

export interface V45AssetHandle {
  kind: SciFiOrbitalAssetKind;
  group: THREE.Group;
  monumentalEligible: boolean;
  update: (t: number) => void;
  dispose: () => void;
}

interface MatSet {
  hull: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  emissive: THREE.MeshStandardMaterial;
  decal: THREE.MeshStandardMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V45AssetOptions): MatSet {
  const hullHex = opts?.hullHex ?? 0x3b4454;
  const accentHex = opts?.accentHex ?? 0x7c8aa0;
  const emissiveHex = opts?.emissiveHex ?? 0x22d3ee; // orbital cyan default (swappable to Blood Dragon/amber)
  const inkHex = opts?.inkHex ?? V45_INK_HEX;

  return {
    hull: new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.58, metalness: 0.45 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x151a24, roughness: 0.72, metalness: 0.42 }),
    accent: new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.48, metalness: 0.55 }),
    emissive: new THREE.MeshStandardMaterial({
      color: emissiveHex,
      emissive: emissiveHex,
      emissiveIntensity: 1.65,
      roughness: 0.25,
      metalness: 0.1,
    }),
    decal: new THREE.MeshStandardMaterial({
      color: 0x1f2733,
      roughness: 0.9,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
    ink: new THREE.LineBasicMaterial({ color: inkHex, transparent: true, opacity: 0.9 }),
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

function buildKineticRodSat(g: THREE.Group, m: MatSet): (t: number) => void {
  // Elevated orbital platform bus + tungsten rod magazine + solar wings
  const bus = new THREE.Group();
  bus.position.set(0, 2.2, 0);
  addPart(bus, new THREE.BoxGeometry(1.6, 0.85, 1.1), m.hull, m.ink);
  // Twin solar wings
  addPart(bus, new THREE.BoxGeometry(0.95, 0.06, 2.2), m.dark, m.ink, 0, 0.1, 1.72);
  addPart(bus, new THREE.BoxGeometry(0.95, 0.06, 2.2), m.dark, m.ink, 0, 0.1, -1.72);
  // Downward kinetic drop tube + tungsten rod tip
  addPart(bus, new THREE.CylinderGeometry(0.28, 0.22, 0.9, 8), m.accent, m.ink, 0, -0.82, 0);
  const rod = addPart(bus, new THREE.ConeGeometry(0.11, 0.95, 6), m.emissive, m.ink, 0, -1.45, 0, Math.PI, 0, 0, 50);
  g.add(bus);
  return (t: number) => {
    bus.position.y = 2.2 + Math.sin(t * 1.4) * 0.1;
    rod.position.y = -1.45 - ((t * 0.4) % 0.6) * 0.25;
  };
}

function buildStealthDropshipVtol(g: THREE.Group, m: MatSet): (t: number) => void {
  // Faceted VTOL assault craft (+X forward)
  const hull = new THREE.Group();
  hull.position.set(0, 1.15, 0);
  addPart(hull, new THREE.BoxGeometry(3.6, 0.82, 1.75), m.hull, m.ink);
  addPart(hull, new THREE.BoxGeometry(1.35, 0.52, 1.25), m.dark, m.ink, 1.95, -0.1, 0, 0, 0, -0.2);
  // Rear twin canted tails
  addPart(hull, new THREE.BoxGeometry(0.85, 0.72, 0.1), m.accent, m.ink, -1.65, 0.58, 0.72, 0.28, 0, 0);
  addPart(hull, new THREE.BoxGeometry(0.85, 0.72, 0.1), m.accent, m.ink, -1.65, 0.58, -0.72, -0.28, 0, 0);
  // Swiveling VTOL nacelles
  const nacL = new THREE.Group();
  nacL.position.set(-0.2, 0.08, 1.48);
  addPart(nacL, new THREE.BoxGeometry(1.35, 0.46, 0.62), m.dark, m.ink);
  addPart(nacL, new THREE.BoxGeometry(0.1, 0.28, 0.46), m.emissive, m.ink, -0.68, 0, 0, 0, 0, 0, 60);
  const nacR = nacL.clone();
  nacR.position.z = -1.48;
  hull.add(nacL, nacR);
  // Landing skids
  addPart(hull, new THREE.BoxGeometry(2.3, 0.12, 0.16), m.dark, m.ink, 0, -0.68, 0.82);
  addPart(hull, new THREE.BoxGeometry(2.3, 0.12, 0.16), m.dark, m.ink, 0, -0.68, -0.82);
  g.add(hull);
  return (t: number) => {
    hull.position.y = 1.15 + Math.sin(t * 2.0) * 0.12;
    const tilt = Math.sin(t * 0.85) * 0.45;
    nacL.rotation.z = tilt;
    nacR.rotation.z = tilt;
  };
}

function buildOrbitalRailgunTurret(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 3.8, 3.4, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(2.6, 0.62, 2.2), m.dark, m.ink, -0.2, 0.31, 0);
  const turret = new THREE.Group();
  turret.position.set(-0.2, 0.62, 0);
  addPart(turret, new THREE.BoxGeometry(1.7, 0.78, 1.5), m.hull, m.ink, 0, 0.39, 0);
  const rails = new THREE.Group();
  rails.position.set(0.3, 0.42, 0);
  rails.rotation.z = 0.42;
  // Dual parallel magnetic rail barrels (+X forward)
  addPart(rails, new THREE.BoxGeometry(3.4, 0.14, 0.18), m.accent, m.ink, 1.4, 0.12, 0.22);
  addPart(rails, new THREE.BoxGeometry(3.4, 0.14, 0.18), m.accent, m.ink, 1.4, -0.12, 0.22);
  addPart(rails, new THREE.BoxGeometry(3.4, 0.14, 0.18), m.accent, m.ink, 1.4, 0.12, -0.22);
  addPart(rails, new THREE.BoxGeometry(3.4, 0.14, 0.18), m.accent, m.ink, 1.4, -0.12, -0.22);
  const core = addPart(rails, new THREE.BoxGeometry(2.9, 0.08, 0.26), m.emissive, m.ink, 1.35, 0, 0, 0, 0, 0, 60);
  turret.add(rails);
  g.add(turret);
  return (t: number) => {
    turret.rotation.y = Math.sin(t * 0.45) * 0.38;
    core.visible = Math.sin(t * 5.0) > -0.5;
  };
}

function buildDebrisShieldPanel(g: THREE.Group, m: MatSet): (t: number) => void {
  // Whipple armor barricade panel + bracing struts
  addPad(g, 1.6, 3.2, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(0.18, 1.95, 2.8), m.hull, m.ink, 0.15, 0.975, 0, 0, 0, -0.18);
  addPart(g, new THREE.BoxGeometry(0.08, 1.75, 2.5), m.accent, m.ink, 0.34, 0.98, 0, 0, 0, -0.18);
  addPart(g, new THREE.BoxGeometry(1.1, 0.14, 0.16), m.dark, m.ink, -0.36, 0.52, 0.92, 0, 0, 0.72);
  addPart(g, new THREE.BoxGeometry(1.1, 0.14, 0.16), m.dark, m.ink, -0.36, 0.52, -0.92, 0, 0, 0.72);
  return () => {};
}

function buildIonRelayBeacon(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.5, 1.5, m.decal, m.ink);
  addPart(g, new THREE.CylinderGeometry(0.45, 0.58, 0.35, 6), m.dark, m.ink, 0, 0.175, 0);
  addPart(g, new THREE.CylinderGeometry(0.16, 0.22, 2.4, 8), m.hull, m.ink, 0, 1.5, 0);
  const ring = addPart(g, new THREE.TorusGeometry(0.48, 0.055, 8, 18), m.emissive, m.ink, 0, 2.65, 0, Math.PI / 2, 0, 0, 60);
  const orb = addPart(g, new THREE.OctahedronGeometry(0.24, 0), m.emissive, m.ink, 0, 2.65, 0, 0, 0, 0, 35);
  return (t: number) => {
    orb.rotation.y = t * 1.9;
    ring.rotation.x = Math.PI / 2 + Math.sin(t * 1.7) * 0.22;
  };
}

function buildHeavyBipedWalker(g: THREE.Group, m: MatSet): (t: number) => void {
  // Imposing heavy mech chassis (+X forward), monumental-eligible
  const legL = new THREE.Group();
  legL.position.set(0, 0, 0.78);
  addPart(legL, new THREE.BoxGeometry(0.95, 0.24, 0.58), m.dark, m.ink, 0.12, 0.12, 0);
  addPart(legL, new THREE.BoxGeometry(0.44, 1.25, 0.42), m.hull, m.ink, -0.08, 0.82, 0, 0, 0, 0.14);
  addPart(legL, new THREE.BoxGeometry(0.42, 1.0, 0.44), m.accent, m.ink, 0.06, 1.75, 0, 0, 0, -0.18);
  const legR = legL.clone();
  legR.position.z = -0.78;
  g.add(legL, legR);

  const torso = new THREE.Group();
  torso.position.set(0, 2.25, 0);
  addPart(torso, new THREE.BoxGeometry(1.75, 1.25, 1.85), m.hull, m.ink, 0, 0.62, 0);
  // Glowing visor slit (+X face)
  addPart(torso, new THREE.BoxGeometry(0.08, 0.22, 1.05), m.emissive, m.ink, 0.89, 0.72, 0, 0, 0, 0, 60);
  // Twin heavy shoulder cannons
  addPart(torso, new THREE.BoxGeometry(1.95, 0.34, 0.36), m.dark, m.ink, 0.55, 1.18, 1.05);
  addPart(torso, new THREE.BoxGeometry(1.95, 0.34, 0.36), m.dark, m.ink, 0.55, 1.18, -1.05);
  g.add(torso);
  return (t: number) => {
    torso.position.y = 2.25 + Math.sin(t * 2.2) * 0.05;
    torso.rotation.y = Math.sin(t * 0.65) * 0.22;
  };
}

function buildReconSpiderDrone(g: THREE.Group, m: MatSet): (t: number) => void {
  const body = new THREE.Group();
  body.position.set(0, 0.68, 0);
  addPart(body, new THREE.CylinderGeometry(0.56, 0.48, 0.36, 6), m.hull, m.ink);
  addPart(body, new THREE.BoxGeometry(0.28, 0.14, 0.42), m.emissive, m.ink, 0.46, 0.06, 0, 0, 0, 0, 60);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Group();
    leg.rotation.y = a;
    addPart(leg, new THREE.BoxGeometry(0.95, 0.1, 0.12), m.dark, m.ink, 0.72, -0.05, 0, 0, 0, -0.25);
    addPart(leg, new THREE.BoxGeometry(0.12, 0.68, 0.12), m.accent, m.ink, 1.12, -0.34, 0);
    body.add(leg);
  }
  g.add(body);
  return (t: number) => {
    body.position.y = 0.68 + Math.sin(t * 3.8) * 0.04;
  };
}

function buildUgvSwarmCarrier(g: THREE.Group, m: MatSet): (t: number) => void {
  // Low-slung autonomous drone-hive carrier (+X forward)
  addPart(g, new THREE.BoxGeometry(3.6, 0.56, 1.85), m.dark, m.ink, 0, 0.42, 0);
  for (const s of [-1, 1]) {
    addPart(g, new THREE.BoxGeometry(3.4, 0.42, 0.36), m.hull, m.ink, 0, 0.24, s * 1.02);
  }
  // Top launch cells (6 quad-drone bays)
  for (let ix = -1; ix <= 1; ix++) {
    for (const iz of [-0.45, 0.45]) {
      addPart(g, new THREE.BoxGeometry(0.75, 0.26, 0.68), m.accent, m.ink, ix * 0.96, 0.82, iz);
    }
  }
  addPart(g, new THREE.BoxGeometry(0.12, 0.22, 1.2), m.emissive, m.ink, 1.82, 0.48, 0, 0, 0, 0, 60);
  return () => {};
}

function buildEmpPylonTower(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.2, 2.2, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(1.5, 0.52, 1.5), m.dark, m.ink, 0, 0.26, 0);
  addPart(g, new THREE.CylinderGeometry(0.24, 0.4, 3.1, 8), m.hull, m.ink, 0, 2.05, 0);
  const coils: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    coils.push(addPart(g, new THREE.TorusGeometry(0.54 - i * 0.08, 0.06, 8, 16), m.emissive, m.ink, 0, 2.4 + i * 0.52, 0, Math.PI / 2, 0, 0, 60));
  }
  return (t: number) => {
    for (let i = 0; i < coils.length; i++) {
      coils[i].scale.setScalar(0.92 + Math.sin(t * 4.5 - i * 0.9) * 0.14);
    }
  };
}

function buildAutonomousSentryPod(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.4, 1.4, m.decal, m.ink);
  // Tripod legs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    addPart(g, new THREE.BoxGeometry(0.12, 0.95, 0.12), m.dark, m.ink, Math.cos(a) * 0.34, 0.45, Math.sin(a) * 0.34, 0, -a, 0.28);
  }
  const head = new THREE.Group();
  head.position.set(0, 1.0, 0);
  addPart(head, new THREE.BoxGeometry(0.68, 0.36, 0.56), m.hull, m.ink);
  addPart(head, new THREE.CylinderGeometry(0.06, 0.07, 0.85, 8), m.accent, m.ink, 0.58, 0, 0, 0, 0, Math.PI / 2);
  addPart(head, new THREE.BoxGeometry(0.08, 0.1, 0.24), m.emissive, m.ink, 0.36, 0.12, 0, 0, 0, 0, 60);
  g.add(head);
  return (t: number) => {
    head.rotation.y = Math.sin(t * 1.4) * 0.85;
  };
}

function buildAiCommandObelisk(g: THREE.Group, m: MatSet): (t: number) => void {
  // Monumental brutalist AI core monolith (Grok vs Gemini command hub!)
  addPad(g, 4.6, 4.6, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(3.4, 0.48, 3.4), m.dark, m.ink, 0, 0.24, 0);
  addPart(g, new THREE.CylinderGeometry(0.75, 1.35, 5.2, 4), m.hull, m.ink, 0, 3.05, 0, 0, Math.PI / 4, 0);
  // Glowing vertical data veins on +X / -X faces
  const vein = addPart(g, new THREE.BoxGeometry(1.52, 3.8, 0.16), m.emissive, m.ink, 0, 2.85, 0, 0, 0, 0, 60);
  const crown = addPart(g, new THREE.TorusGeometry(0.95, 0.07, 8, 20), m.accent, m.ink, 0, 5.45, 0, Math.PI / 2, 0, 0, 50);
  return (t: number) => {
    crown.rotation.z = t * 0.9;
    vein.scale.x = 0.92 + Math.sin(t * 2.8) * 0.08;
  };
}

function buildPlasmaCapacitorBank(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 3.4, 1.8, m.decal, m.ink);
  addPart(g, new THREE.BoxGeometry(3.1, 0.3, 1.45), m.dark, m.ink, 0, 0.15, 0);
  for (const cx of [-0.95, 0, 0.95]) {
    addPart(g, new THREE.CylinderGeometry(0.38, 0.38, 1.65, 10), m.hull, m.ink, cx, 1.12, 0);
    addPart(g, new THREE.CylinderGeometry(0.42, 0.42, 0.16, 10), m.emissive, m.ink, cx, 1.38, 0, 0, 0, 0, 60);
  }
  return () => {};
}

function buildLaserCiwsDome(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.4, 2.4, m.decal, m.ink);
  addPart(g, new THREE.CylinderGeometry(0.96, 1.08, 0.72, 12), m.dark, m.ink, 0, 0.36, 0);
  const turret = new THREE.Group();
  turret.position.set(0, 0.72, 0);
  addPart(turret, new THREE.SphereGeometry(0.76, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.hull, m.ink, 0, 0, 0, 0, 0, 0, 32);
  addPart(turret, new THREE.CylinderGeometry(0.14, 0.18, 0.95, 8), m.emissive, m.ink, 0.56, 0.34, 0, 0, 0, Math.PI / 2 - 0.38, 60);
  g.add(turret);
  return (t: number) => {
    turret.rotation.y = Math.sin(t * 1.1) * 0.95;
  };
}

function buildQuantumCryoPod(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.2, 2.2, m.decal, m.ink);
  // Suspended chandelier cryostat frame
  addPart(g, new THREE.BoxGeometry(1.7, 0.24, 1.7), m.dark, m.ink, 0, 0.12, 0);
  addPart(g, new THREE.CylinderGeometry(0.58, 0.62, 2.1, 12), m.accent, m.ink, 0, 1.28, 0);
  addPart(g, new THREE.CylinderGeometry(0.66, 0.66, 0.24, 12), m.dark, m.ink, 0, 2.42, 0);
  const core = addPart(g, new THREE.CylinderGeometry(0.61, 0.61, 0.18, 12), m.emissive, m.ink, 0, 1.28, 0, 0, 0, 0, 60);
  return (t: number) => {
    core.position.y = 1.28 + Math.sin(t * 2.1) * 0.32;
  };
}

function buildShieldGeneratorRing(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 3.8, 3.8, m.decal, m.ink);
  addPart(g, new THREE.CylinderGeometry(1.4, 1.65, 0.42, 8), m.dark, m.ink, 0, 0.21, 0);
  const ring = addPart(g, new THREE.TorusGeometry(1.18, 0.16, 8, 20), m.hull, m.ink, 0, 1.55, 0);
  const field = addPart(g, new THREE.TorusGeometry(0.95, 0.05, 6, 24), m.emissive, m.ink, 0, 1.55, 0, 0, 0, 0, 60);
  return (t: number) => {
    ring.rotation.y = t * 0.8;
    field.rotation.y = -t * 1.4;
  };
}

export function createSciFiOrbitalAsset(
  kind: SciFiOrbitalAssetKind,
  opts?: V45AssetOptions
): V45AssetHandle {
  const group = new THREE.Group();
  group.name = `v45_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 'orbital_kinetic_rod_sat':
      update = buildKineticRodSat(group, mats);
      break;
    case 'stealth_dropship_vtol':
      update = buildStealthDropshipVtol(group, mats);
      break;
    case 'orbital_railgun_turret':
      update = buildOrbitalRailgunTurret(group, mats);
      monumentalEligible = true;
      break;
    case 'debris_shield_panel':
      update = buildDebrisShieldPanel(group, mats);
      break;
    case 'ion_relay_beacon':
      update = buildIonRelayBeacon(group, mats);
      break;
    case 'heavy_biped_walker':
      update = buildHeavyBipedWalker(group, mats);
      monumentalEligible = true;
      break;
    case 'recon_spider_drone':
      update = buildReconSpiderDrone(group, mats);
      break;
    case 'ugv_swarm_carrier':
      update = buildUgvSwarmCarrier(group, mats);
      break;
    case 'emp_pylon_tower':
      update = buildEmpPylonTower(group, mats);
      break;
    case 'autonomous_sentry_pod':
      update = buildAutonomousSentryPod(group, mats);
      break;
    case 'ai_command_obelisk':
      update = buildAiCommandObelisk(group, mats);
      monumentalEligible = true;
      break;
    case 'plasma_capacitor_bank':
      update = buildPlasmaCapacitorBank(group, mats);
      break;
    case 'laser_ciws_dome':
      update = buildLaserCiwsDome(group, mats);
      break;
    case 'quantum_cryo_pod':
      update = buildQuantumCryoPod(group, mats);
      break;
    case 'shield_generator_ring':
      update = buildShieldGeneratorRing(group, mats);
      monumentalEligible = true;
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
