import * as THREE from 'three';
import {
  addCelMesh,
  addCelPad,
  addContactShadow,
  applyAircraftHover,
  createBarrelFxRig,
  createBeveledBoxGeo,
  createSideExtrudeProfile,
  createStandardTrackPair,
  createWhipAntenna,
  disposePolishedGroup,
  evalBeaconPulse,
  evalFiringCycle,
  evalWhipAntennaSway,
  makeDecalMat,
  makeInkMat,
  makeToonMat,
} from './dioramaPolishKit';

/**
 * Compute & Iron — Director v45 Additive Asset Pack (15 Sci-Fi / Orbital / AI-Swarm Assets — Polished Cel-Ink)
 *
 * Guardrails:
 *  - Pure f(t) deterministic animation (zero Math.random())
 *  - +X forward, y = 0 flush, #0b1117 cel-ink outlines, polygonOffset decals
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
  hull: THREE.MeshToonMaterial;
  dark: THREE.MeshToonMaterial;
  trackAlt: THREE.MeshToonMaterial;
  accent: THREE.MeshToonMaterial;
  emissive: THREE.MeshToonMaterial;
  glass: THREE.MeshToonMaterial;
  decal: THREE.MeshToonMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V45AssetOptions): MatSet {
  const hullHex = opts?.hullHex ?? 0x3b485a;
  const accentHex = opts?.accentHex ?? 0x7c8ea8;
  const emissiveHex = opts?.emissiveHex ?? 0x22d3ee;
  const inkHex = opts?.inkHex ?? V45_INK_HEX;
  return {
    hull: makeToonMat(hullHex),
    dark: makeToonMat(0x161d28),
    trackAlt: makeToonMat(0x344154),
    accent: makeToonMat(accentHex),
    emissive: makeToonMat(emissiveHex, { emissive: emissiveHex, emissiveIntensity: 1.25 }),
    glass: makeToonMat(0x67e8f9, { emissive: emissiveHex, emissiveIntensity: 0.7 }),
    decal: makeDecalMat(0x1f2733),
    ink: makeInkMat(inkHex, 0.94),
  };
}

function buildKineticRodSat(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 3.2, 5.2, 0.32);
  const bus = new THREE.Group();
  bus.position.set(0, 2.25, 0);
  addCelMesh(bus, createBeveledBoxGeo(1.72, 0.88, 1.22, 0.08), m.hull, m.ink);
  // Swept solar wings with frame crossbars
  for (const sz of [-1.78, 1.78]) {
    addCelMesh(bus, createBeveledBoxGeo(1.02, 0.07, 2.28, 0.02), m.dark, m.ink, { y: 0.1, z: sz });
    addCelMesh(bus, new THREE.BoxGeometry(0.1, 0.09, 2.28), m.accent, m.ink, { y: 0.1, z: sz, edgeDeg: 40 });
  }
  addCelMesh(bus, new THREE.CylinderGeometry(0.32, 0.24, 0.95, 8), m.accent, m.ink, { y: -0.84 });
  const rod = addCelMesh(bus, new THREE.ConeGeometry(0.12, 1.05, 6), m.emissive, m.ink, { y: -1.48, rx: Math.PI, edgeDeg: 45 });
  g.add(bus);
  return (t: number) => {
    applyAircraftHover(bus, 2.25, t, 0.2, 0.9);
    rod.position.y = -1.48 - ((t * 0.45) % 0.65) * 0.32;
  };
}

function buildStealthDropshipVtol(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 5.0, 4.2, 0.4);
  const hull = new THREE.Group();
  hull.position.set(0, 1.2, 0);
  const fuseGeo = createSideExtrudeProfile(
    [
      [-1.85, -0.34],
      [1.45, -0.34],
      [2.55, -0.06],
      [1.65, 0.38],
      [-1.65, 0.46],
    ],
    1.76,
    true,
    0.05,
    0.04,
  );
  addCelMesh(hull, fuseGeo, m.hull, m.ink, { edgeDeg: 22 });
  // Glowing cockpit canopy glass
  addCelMesh(hull, createBeveledBoxGeo(0.95, 0.24, 0.96, 0.05), m.glass, m.ink, { x: 1.52, y: 0.28, rz: -0.22, edgeDeg: 36 });
  // Swept delta wing stubs
  addCelMesh(hull, createBeveledBoxGeo(1.45, 0.14, 3.2, 0.04), m.dark, m.ink, { x: -0.2, y: 0.08 });
  // Canted twin tail fins
  addCelMesh(hull, createBeveledBoxGeo(0.92, 0.78, 0.12, 0.03), m.accent, m.ink, { x: -1.68, y: 0.64, z: 0.74, rx: 0.28 });
  addCelMesh(hull, createBeveledBoxGeo(0.92, 0.78, 0.12, 0.03), m.accent, m.ink, { x: -1.68, y: 0.64, z: -0.74, rx: -0.28 });
  // Swiveling ducted VTOL thruster nacelles
  const nacL = new THREE.Group();
  nacL.position.set(-0.22, 0.12, 1.66);
  addCelMesh(nacL, createBeveledBoxGeo(1.45, 0.48, 0.66, 0.06), m.dark, m.ink);
  const jetL = addCelMesh(nacL, new THREE.CylinderGeometry(0.24, 0.2, 0.16, 10), m.emissive, m.ink, { x: -0.74, rz: Math.PI / 2, edgeDeg: 40 });
  const nacR = nacL.clone();
  nacR.position.z = -1.66;
  const jetR = nacR.children[1] as THREE.Mesh;
  hull.add(nacL, nacR);
  // Landing skids
  for (const sz of [-0.82, 0.82]) {
    addCelMesh(hull, createBeveledBoxGeo(2.35, 0.12, 0.16, 0.025), m.dark, m.ink, { y: -0.68, z: sz });
  }
  g.add(hull);
  return (t: number) => {
    applyAircraftHover(hull, 1.2, t, 1.1, 1.2);
    const tilt = Math.sin(t * 0.85) * 0.48;
    nacL.rotation.z = tilt;
    nacR.rotation.z = tilt;
    const p = 0.86 + evalBeaconPulse(t, 6.2) * 0.25;
    jetL.scale.setScalar(p);
    jetR.scale.setScalar(p);
  };
}

function buildOrbitalRailgunTurret(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 4.2, 3.8, 0x1e2632, m.ink, 0x22d3ee);
  addCelMesh(g, createBeveledBoxGeo(2.75, 0.66, 2.35, 0.07), m.dark, m.ink, { x: -0.2, y: 0.33 });
  const turret = new THREE.Group();
  turret.position.set(-0.2, 0.66, 0);
  addCelMesh(turret, createBeveledBoxGeo(1.85, 0.82, 1.62, 0.08), m.hull, m.ink, { y: 0.41 });
  const rails = new THREE.Group();
  rails.position.set(0.32, 0.44, 0);
  rails.rotation.z = 0.4;
  const barrelBlock = new THREE.Group();
  for (const [dy, dz] of [
    [0.14, 0.22],
    [-0.14, 0.22],
    [0.14, -0.22],
    [-0.14, -0.22],
  ]) {
    addCelMesh(barrelBlock, createBeveledBoxGeo(3.45, 0.14, 0.18, 0.02), m.accent, m.ink, { x: 1.4, y: dy, z: dz });
  }
  addCelMesh(barrelBlock, new THREE.BoxGeometry(2.95, 0.09, 0.26), m.emissive, m.ink, { x: 1.38, edgeDeg: 50 });
  const muzzle = new THREE.Object3D();
  muzzle.position.set(3.18, 0, 0);
  barrelBlock.add(muzzle);
  const fx = createBarrelFxRig(muzzle, 0.96, 0x22d3ee);
  rails.add(barrelBlock);
  turret.add(rails);
  g.add(turret);
  return (t: number) => {
    turret.rotation.y = Math.sin(t * 0.45) * 0.42;
    const fire = evalFiringCycle(t, 2.4, 0.3, 0.22, 0.2);
    barrelBlock.position.x = -fire.recoilOffset;
    fx.update(fire);
  };
}

function buildDebrisShieldPanel(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.9, 3.4, 0x1e2632, m.ink);
  addCelMesh(g, createBeveledBoxGeo(0.22, 2.0, 2.88, 0.03), m.hull, m.ink, { x: 0.15, y: 1.0, rz: -0.18 });
  addCelMesh(g, createBeveledBoxGeo(0.1, 1.78, 2.54, 0.02), m.accent, m.ink, { x: 0.35, y: 1.0, rz: -0.18 });
  addCelMesh(g, createBeveledBoxGeo(1.15, 0.14, 0.16, 0.02), m.dark, m.ink, { x: -0.36, y: 0.52, z: 0.92, rz: 0.72 });
  addCelMesh(g, createBeveledBoxGeo(1.15, 0.14, 0.16, 0.02), m.dark, m.ink, { x: -0.36, y: 0.52, z: -0.92, rz: 0.72 });
  return () => {};
}

function buildIonRelayBeacon(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.9, 1.9, 0x1e2632, m.ink, 0x22d3ee);
  addCelMesh(g, new THREE.CylinderGeometry(0.46, 0.62, 0.38, 6), m.dark, m.ink, { y: 0.19 });
  addCelMesh(g, new THREE.CylinderGeometry(0.16, 0.24, 2.45, 8), m.hull, m.ink, { y: 1.54 });
  const ring = addCelMesh(g, new THREE.TorusGeometry(0.5, 0.06, 8, 18), m.emissive, m.ink, { y: 2.7, rx: Math.PI / 2, edgeDeg: 45 });
  const orb = addCelMesh(g, new THREE.OctahedronGeometry(0.25, 0), m.emissive, m.ink, { y: 2.7, edgeDeg: 32 });
  return (t: number) => {
    orb.rotation.y = t * 2.0;
    ring.rotation.x = Math.PI / 2 + Math.sin(t * 1.7) * 0.24;
  };
}

function buildHeavyBipedWalker(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 3.2, 3.4, 0.56);
  const legL = new THREE.Group();
  legL.position.set(0, 0, 0.8);
  addCelMesh(legL, createBeveledBoxGeo(1.05, 0.26, 0.64, 0.04), m.dark, m.ink, { x: 0.12, y: 0.13 });
  addCelMesh(legL, createBeveledBoxGeo(0.46, 1.28, 0.44, 0.05), m.hull, m.ink, { x: -0.08, y: 0.82, rz: 0.14 });
  addCelMesh(legL, createBeveledBoxGeo(0.44, 1.04, 0.46, 0.05), m.accent, m.ink, { x: 0.06, y: 1.76, rz: -0.18 });
  const legR = legL.clone();
  legR.position.z = -0.8;
  g.add(legL, legR);

  const torso = new THREE.Group();
  torso.position.set(0, 2.26, 0);
  const torsoGeo = createSideExtrudeProfile(
    [
      [-0.9, 0.05],
      [0.86, 0.05],
      [1.08, 0.65],
      [0.64, 1.32],
      [-0.85, 1.28],
    ],
    1.88,
    true,
    0.06,
    0.05,
  );
  addCelMesh(torso, torsoGeo, m.hull, m.ink, { edgeDeg: 22 });
  addCelMesh(torso, new THREE.BoxGeometry(0.1, 0.24, 1.12), m.glass, m.ink, { x: 1.02, y: 0.72, edgeDeg: 50 });
  const whip = createWhipAntenna(1.15, m.dark, 0x22d3ee);
  whip.position.set(-0.62, 1.28, 0.68);
  torso.add(whip);
  const canL = addCelMesh(torso, createBeveledBoxGeo(2.05, 0.36, 0.38, 0.04), m.dark, m.ink, { x: 0.58, y: 1.18, z: 1.08 });
  const canR = addCelMesh(torso, createBeveledBoxGeo(2.05, 0.36, 0.38, 0.04), m.dark, m.ink, { x: 0.58, y: 1.18, z: -1.08 });
  const mL = new THREE.Object3D(); mL.position.set(1.06, 0, 0); canL.add(mL);
  const mR = new THREE.Object3D(); mR.position.set(1.06, 0, 0); canR.add(mR);
  const fxL = createBarrelFxRig(mL, 0.72, 0x22d3ee);
  const fxR = createBarrelFxRig(mR, 0.72, 0x22d3ee);
  g.add(torso);

  return (t: number) => {
    const stride = Math.sin(t * 2.1);
    legL.rotation.z = stride * 0.14;
    legR.rotation.z = -stride * 0.14;
    torso.position.y = 2.26 + Math.abs(stride) * 0.08;
    torso.rotation.y = Math.sin(t * 0.65) * 0.25;
    const fL = evalFiringCycle(t, 1.8, 0.0, 0.2, 0.16);
    const fR = evalFiringCycle(t, 1.8, 0.9, 0.2, 0.16);
    canL.position.x = 0.58 - fL.recoilOffset;
    canR.position.x = 0.58 - fR.recoilOffset;
    fxL.update(fL);
    fxR.update(fR);
    const sway = evalWhipAntennaSway(t, 0.9, 0.12);
    whip.rotation.z = sway.rotZ;
  };
}

function buildReconSpiderDrone(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 2.5, 2.5, 0.42);
  const body = new THREE.Group();
  body.position.set(0, 0.7, 0);
  addCelMesh(body, new THREE.CylinderGeometry(0.58, 0.48, 0.38, 6), m.hull, m.ink);
  addCelMesh(body, new THREE.BoxGeometry(0.28, 0.14, 0.42), m.glass, m.ink, { x: 0.46, y: 0.06, edgeDeg: 50 });
  const legs: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Group();
    leg.rotation.y = a;
    addCelMesh(leg, createBeveledBoxGeo(0.95, 0.11, 0.14, 0.02), m.dark, m.ink, { x: 0.72, y: -0.05, rz: -0.25 });
    addCelMesh(leg, createBeveledBoxGeo(0.13, 0.7, 0.13, 0.02), m.accent, m.ink, { x: 1.12, y: -0.35 });
    body.add(leg);
    legs.push(leg);
  }
  g.add(body);
  return (t: number) => {
    body.position.y = 0.7 + Math.sin(t * 3.8) * 0.05;
    for (let i = 0; i < legs.length; i++) {
      legs[i].rotation.z = Math.sin(t * 5.2 + i * 1.57) * 0.08;
    }
  };
}

function buildUgvSwarmCarrier(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 4.4, 2.8, 0.54);
  const hullGeo = createSideExtrudeProfile(
    [
      [-1.82, 0.28],
      [1.72, 0.28],
      [1.92, 0.62],
      [1.48, 0.86],
      [-1.78, 0.86],
    ],
    1.76,
    true,
    0.04,
    0.03,
  );
  addCelMesh(g, hullGeo, m.dark, m.ink, { edgeDeg: 22 });
  const tracks = createStandardTrackPair({
    lengthX: 3.65,
    heightY: 0.52,
    trackWidthZ: 0.36,
    halfTrackSpreadZ: 1.0,
    trackDarkMat: m.dark,
    trackAltMat: m.trackAlt,
    wheelMat: m.accent,
    ink: m.ink,
    linkCount: 22,
    defaultSpeed: 1.35,
    wheelCount: 5,
  });
  g.add(tracks.group);
  const leds: THREE.Mesh[] = [];
  for (let ix = -1; ix <= 1; ix++) {
    for (const iz of [-0.46, 0.46]) {
      addCelMesh(g, createBeveledBoxGeo(0.78, 0.28, 0.68, 0.04), m.accent, m.ink, { x: ix * 0.96, y: 0.94, z: iz });
      leds.push(addCelMesh(g, new THREE.BoxGeometry(0.14, 0.08, 0.42), m.emissive, m.ink, { x: ix * 0.96 + 0.34, y: 1.08, z: iz, edgeDeg: 50 }));
    }
  }
  addCelMesh(g, new THREE.BoxGeometry(0.12, 0.22, 1.24), m.glass, m.ink, { x: 1.88, y: 0.58, edgeDeg: 50 });
  const whip = createWhipAntenna(1.1, m.dark, 0x22d3ee);
  whip.position.set(-1.55, 0.86, 0.65);
  g.add(whip);
  return (t: number) => {
    tracks.update(t, 1.35);
    const sway = evalWhipAntennaSway(t, 1.3, 0.12);
    whip.rotation.z = sway.rotZ;
    for (let i = 0; i < leds.length; i++) {
      leds[i].visible = Math.sin(t * 4.5 + i * 0.9) > -0.35;
    }
  };
}

function buildEmpPylonTower(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.5, 2.5, 0x1e2632, m.ink, 0x22d3ee);
  addCelMesh(g, createBeveledBoxGeo(1.56, 0.54, 1.56, 0.06), m.dark, m.ink, { y: 0.27 });
  addCelMesh(g, new THREE.CylinderGeometry(0.24, 0.42, 3.15, 8), m.hull, m.ink, { y: 2.08 });
  const coils: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    coils.push(addCelMesh(g, new THREE.TorusGeometry(0.56 - i * 0.08, 0.065, 8, 16), m.emissive, m.ink, { y: 2.42 + i * 0.52, rx: Math.PI / 2, edgeDeg: 45 }));
  }
  return (t: number) => {
    for (let i = 0; i < coils.length; i++) {
      coils[i].scale.setScalar(0.92 + Math.sin(t * 4.5 - i * 0.9) * 0.15);
    }
  };
}

function buildAutonomousSentryPod(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.7, 1.7, 0x1e2632, m.ink);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    addCelMesh(g, createBeveledBoxGeo(0.14, 0.96, 0.14, 0.02), m.dark, m.ink, {
      x: Math.cos(a) * 0.34,
      y: 0.46,
      z: Math.sin(a) * 0.34,
      ry: -a,
      rz: 0.28,
    });
  }
  const head = new THREE.Group();
  head.position.set(0, 1.0, 0);
  addCelMesh(head, createBeveledBoxGeo(0.72, 0.38, 0.6, 0.05), m.hull, m.ink);
  const barrel = addCelMesh(head, new THREE.CylinderGeometry(0.055, 0.075, 0.92, 8), m.accent, m.ink, { x: 0.58, rz: -Math.PI / 2 });
  addCelMesh(head, new THREE.BoxGeometry(0.08, 0.12, 0.28), m.glass, m.ink, { x: 0.36, y: 0.12, edgeDeg: 50 });
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.48, 0); barrel.add(muzzle);
  g.add(head);
  return (t: number) => {
    head.rotation.y = Math.sin(t * 1.4) * 0.9;
  };
}

function buildAiCommandObelisk(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 4.9, 4.9, 0x1c232d, m.ink, 0x22d3ee);
  addCelMesh(g, createBeveledBoxGeo(3.48, 0.52, 3.48, 0.08), m.dark, m.ink, { y: 0.26 });
  addCelMesh(g, new THREE.CylinderGeometry(0.78, 1.42, 5.25, 4), m.hull, m.ink, { y: 3.1, ry: Math.PI / 4 });
  const vein = addCelMesh(g, new THREE.BoxGeometry(1.56, 3.85, 0.18), m.emissive, m.ink, { y: 2.9, edgeDeg: 50 });
  const crown = addCelMesh(g, new THREE.TorusGeometry(0.98, 0.075, 8, 20), m.accent, m.ink, { y: 5.5, rx: Math.PI / 2, edgeDeg: 40 });
  return (t: number) => {
    crown.rotation.z = t * 0.95;
    vein.scale.x = 0.92 + Math.sin(t * 2.8) * 0.08;
  };
}

function buildPlasmaCapacitorBank(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 3.7, 2.1, 0x1e2632, m.ink, 0x22d3ee);
  addCelMesh(g, createBeveledBoxGeo(3.15, 0.34, 1.5, 0.05), m.dark, m.ink, { y: 0.17 });
  const rings: THREE.Mesh[] = [];
  for (const cx of [-0.95, 0, 0.95]) {
    addCelMesh(g, new THREE.CylinderGeometry(0.4, 0.4, 1.68, 10), m.hull, m.ink, { x: cx, y: 1.14 });
    rings.push(addCelMesh(g, new THREE.CylinderGeometry(0.44, 0.44, 0.18, 10), m.emissive, m.ink, { x: cx, y: 1.4, edgeDeg: 40 }));
  }
  return (t: number) => {
    for (let i = 0; i < rings.length; i++) {
      rings[i].position.y = 1.2 + Math.sin(t * 2.5 + i * 1.1) * 0.25;
    }
  };
}

function buildLaserCiwsDome(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.7, 2.7, 0x1e2632, m.ink);
  addCelMesh(g, new THREE.CylinderGeometry(0.98, 1.12, 0.72, 12), m.dark, m.ink, { y: 0.36 });
  const turret = new THREE.Group();
  turret.position.set(0, 0.72, 0);
  addCelMesh(turret, new THREE.SphereGeometry(0.78, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.hull, m.ink, { edgeDeg: 32 });
  addCelMesh(turret, new THREE.CylinderGeometry(0.14, 0.19, 0.98, 8), m.emissive, m.ink, { x: 0.58, y: 0.36, rz: Math.PI / 2 - 0.38, edgeDeg: 45 });
  g.add(turret);
  return (t: number) => {
    turret.rotation.y = Math.sin(t * 1.1) * 0.98;
  };
}

function buildQuantumCryoPod(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.5, 2.5, 0x1e2632, m.ink, 0x22d3ee);
  addCelMesh(g, createBeveledBoxGeo(1.78, 0.28, 1.78, 0.05), m.dark, m.ink, { y: 0.14 });
  addCelMesh(g, new THREE.CylinderGeometry(0.6, 0.64, 2.15, 12), m.accent, m.ink, { y: 1.32 });
  addCelMesh(g, new THREE.CylinderGeometry(0.68, 0.68, 0.26, 12), m.dark, m.ink, { y: 2.46 });
  const core = addCelMesh(g, new THREE.CylinderGeometry(0.63, 0.63, 0.2, 12), m.emissive, m.ink, { y: 1.32, edgeDeg: 45 });
  return (t: number) => {
    core.position.y = 1.32 + Math.sin(t * 2.1) * 0.34;
  };
}

function buildShieldGeneratorRing(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 4.1, 4.1, 0x1e2632, m.ink, 0x22d3ee);
  addCelMesh(g, new THREE.CylinderGeometry(1.44, 1.68, 0.44, 8), m.dark, m.ink, { y: 0.22 });
  const ring = addCelMesh(g, new THREE.TorusGeometry(1.2, 0.17, 8, 20), m.hull, m.ink, { y: 1.58 });
  const field = addCelMesh(g, new THREE.TorusGeometry(0.96, 0.055, 6, 24), m.emissive, m.ink, { y: 1.58, edgeDeg: 45 });
  return (t: number) => {
    ring.rotation.y = t * 0.85;
    field.rotation.y = -t * 1.45;
  };
}

export function createSciFiOrbitalAsset(
  kind: SciFiOrbitalAssetKind,
  opts?: V45AssetOptions,
): V45AssetHandle {
  const group = new THREE.Group();
  group.name = `v45_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 'orbital_kinetic_rod_sat': update = buildKineticRodSat(group, mats); break;
    case 'stealth_dropship_vtol': update = buildStealthDropshipVtol(group, mats); break;
    case 'orbital_railgun_turret': update = buildOrbitalRailgunTurret(group, mats); monumentalEligible = true; break;
    case 'debris_shield_panel': update = buildDebrisShieldPanel(group, mats); break;
    case 'ion_relay_beacon': update = buildIonRelayBeacon(group, mats); break;
    case 'heavy_biped_walker': update = buildHeavyBipedWalker(group, mats); monumentalEligible = true; break;
    case 'recon_spider_drone': update = buildReconSpiderDrone(group, mats); break;
    case 'ugv_swarm_carrier': update = buildUgvSwarmCarrier(group, mats); break;
    case 'emp_pylon_tower': update = buildEmpPylonTower(group, mats); break;
    case 'autonomous_sentry_pod': update = buildAutonomousSentryPod(group, mats); break;
    case 'ai_command_obelisk': update = buildAiCommandObelisk(group, mats); monumentalEligible = true; break;
    case 'plasma_capacitor_bank': update = buildPlasmaCapacitorBank(group, mats); break;
    case 'laser_ciws_dome': update = buildLaserCiwsDome(group, mats); break;
    case 'quantum_cryo_pod': update = buildQuantumCryoPod(group, mats); break;
    case 'shield_generator_ring': update = buildShieldGeneratorRing(group, mats); monumentalEligible = true; break;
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
