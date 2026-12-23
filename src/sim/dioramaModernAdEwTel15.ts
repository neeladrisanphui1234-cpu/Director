import * as THREE from 'three';
import { createS400ColdLaunchRig } from './dioramaS400LaunchFX';
import {
  addCelMesh,
  addCelPad,
  addContactShadow,
  addPolishedWheels,
  applyAntennaSway,
  applyBarrelRecoil,
  applyChassisSuspension,
  createBarrelFxRig,
  createBeveledBoxGeo,
  createSideExtrudeProfile,
  createStandardTrackPair,
  createWhipAntenna,
  disposePolishedGroup,
  evalBeaconPulse,
  evalChassisSuspension,
  evalFiringCycle,
  evalWhipAntennaSway,
  makeDecalMat,
  makeInkMat,
  makeToonMat,
} from './dioramaPolishKit';

/**
 * Compute & Iron — Director v48 Additive Asset Pack (15 Modern Heavy AD, EW, TEL & Logistics Assets — Polished Cel-Ink)
 *
 * Guardrails:
 *  - Pure f(t) deterministic animation (zero Math.random())
 *  - +X forward, y = 0 flush, #0b1117 cel-ink outlines, polygonOffset decals
 *  - Sloped armored cabs, spinning lugged wheels, crawling ARV tracks, suspension bob, recoil/launch FX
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
  hull: THREE.MeshToonMaterial;
  accent: THREE.MeshToonMaterial;
  dark: THREE.MeshToonMaterial;
  trackAlt: THREE.MeshToonMaterial;
  emissive: THREE.MeshToonMaterial;
  lamp: THREE.MeshBasicMaterial;
  decal: THREE.MeshToonMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V48AssetOptions): MatSet {
  const hullHex = opts?.hullHex ?? 0x4e5a4d;
  const accentHex = opts?.accentHex ?? 0x7b8578;
  const emissiveHex = opts?.emissiveHex ?? 0x38bdf8;
  const inkHex = opts?.inkHex ?? V48_INK_HEX;
  return {
    hull: makeToonMat(hullHex),
    accent: makeToonMat(accentHex),
    dark: makeToonMat(0x1d2228),
    trackAlt: makeToonMat(0x3a4249),
    emissive: makeToonMat(emissiveHex, { emissive: emissiveHex, emissiveIntensity: 1.2 }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xffe8b0 }),
    decal: makeDecalMat(0x252b31),
    ink: makeInkMat(inkHex, 0.94),
  };
}

function addSlopedTruckCab(
  parent: THREE.Object3D,
  x0: number,
  x1: number,
  yBot: number,
  yTop: number,
  widthZ: number,
  m: MatSet,
): void {
  const cabGeo = createSideExtrudeProfile(
    [
      [x0, yBot],
      [x1, yBot],
      [x1 + 0.08, yBot + (yTop - yBot) * 0.44],
      [x1 - 0.22, yTop],
      [x0, yTop],
    ],
    widthZ,
    true,
  );
  addCelMesh(parent, cabGeo, m.hull, m.ink, { edgeDeg: 22 });
  // Recessed dark windshield
  addCelMesh(parent, new THREE.BoxGeometry(0.08, (yTop - yBot) * 0.3, widthZ * 0.8), m.dark, m.ink, {
    x: x1 - 0.1,
    y: yBot + (yTop - yBot) * 0.72,
    rz: 0.42,
    edgeDeg: 36,
  });
  // Headlamps
  for (const sz of [-widthZ * 0.34, widthZ * 0.34]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.17), m.lamp);
    hl.position.set(x1 + 0.07, yBot + 0.18, sz);
    parent.add(hl);
  }
}

function buildS400Tel(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 6.2, 2.95, 0.56);
  const wheelRig = addPolishedWheels(g, [-1.95, -0.95, 0.65, 1.75], 0.96, 0.44, 0.28, m.dark, m.accent, m.ink);
  for (const sz of [-1.22, 1.22]) {
    addCelMesh(g, createBeveledBoxGeo(0.24, 0.64, 0.24, 0.02), m.dark, m.ink, { x: -2.28, y: 0.34, z: sz });
    addCelMesh(g, createBeveledBoxGeo(0.44, 0.08, 0.44, 0.015), m.accent, m.ink, { x: -2.28, y: 0.04, z: sz });
  }
  const chassis = new THREE.Group();
  chassis.name = 'hull';
  g.add(chassis);
  addCelMesh(chassis, createBeveledBoxGeo(4.95, 0.42, 1.66, 0.04), m.dark, m.ink, { y: 0.66 });
  for (const sz of [-0.94, 0.94]) {
    addCelMesh(chassis, createBeveledBoxGeo(1.12, 0.38, 0.24, 0.03), m.hull, m.ink, { x: -0.15, y: 0.68, z: sz });
  }
  const cabGeo = createSideExtrudeProfile(
    [
      [1.1, 0.78],
      [2.44, 0.78],
      [2.52, 1.18],
      [2.24, 1.72],
      [1.1, 1.72],
    ],
    0.66,
    true,
  );
  for (const sz of [-0.52, 0.52]) {
    addCelMesh(chassis, cabGeo, m.hull, m.ink, { z: sz, edgeDeg: 22 });
    addCelMesh(chassis, new THREE.BoxGeometry(0.08, 0.28, 0.5), m.dark, m.ink, { x: 2.34, y: 1.44, z: sz, rz: 0.42 });
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.18), m.lamp);
    hl.position.set(2.52, 0.98, sz);
    chassis.add(hl);
  }
  addCelMesh(chassis, createBeveledBoxGeo(0.68, 0.62, 1.32, 0.04), m.dark, m.ink, { x: -2.02, y: 1.02 });
  const whip = createWhipAntenna(1.38, m.dark, 0xf5b041);
  whip.position.set(1.26, 1.72, 0.52);
  chassis.add(whip);

  const tubes = new THREE.Group();
  tubes.name = 'canisterPod';
  tubes.position.set(-2.0, 0.92, 0);
  const canisterRack = new THREE.Group();
  tubes.add(canisterRack);
  const bandGeo = new THREE.CylinderGeometry(0.275, 0.275, 0.12, 10);
  bandGeo.rotateZ(Math.PI / 2);
  const capGeo = new THREE.ConeGeometry(0.25, 0.44, 10);
  capGeo.rotateZ(-Math.PI / 2);
  const launchTubeAnchors: THREE.Object3D[] = [];
  const backblastAnchors: THREE.Object3D[] = [];
  for (const [dy, dz] of [
    [0.32, 0.42], [0.32, -0.42],
    [0.92, 0.42], [0.92, -0.42],
  ] as const) {
    addCelMesh(canisterRack, new THREE.CylinderGeometry(0.24, 0.24, 3.65, 10), m.accent, m.ink, { x: 1.7, y: dy, z: dz, rz: Math.PI / 2 });
    for (const bx of [0.35, 1.7, 3.05]) {
      addCelMesh(canisterRack, bandGeo, m.dark, m.ink, { x: bx, y: dy, z: dz, edgeDeg: 26 });
    }
    addCelMesh(canisterRack, capGeo, m.hull, m.ink, { x: 3.74, y: dy, z: dz, edgeDeg: 24 });
    const tAnchor = new THREE.Object3D();
    tAnchor.position.set(3.98, dy, dz);
    canisterRack.add(tAnchor);
    launchTubeAnchors.push(tAnchor);
    const bAnchor = new THREE.Object3D();
    bAnchor.position.set(-0.22, dy, dz);
    canisterRack.add(bAnchor);
    backblastAnchors.push(bAnchor);
  }
  // Mechanical elevation trunnion pivot collar + toothed gear ring + hydraulic jack struts
  const gearGeo = new THREE.TorusGeometry(0.36, 0.06, 6, 12);
  addCelMesh(chassis, gearGeo, m.dark, m.ink, { x: -2.0, y: 0.92, z: 0.72, edgeDeg: 32 });
  addCelMesh(chassis, gearGeo, m.dark, m.ink, { x: -2.0, y: 0.92, z: -0.72, edgeDeg: 32 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addCelMesh(chassis, createBeveledBoxGeo(0.08, 0.12, 0.08, 0.01), m.accent, m.ink, {
      x: -2.0 + Math.cos(a) * 0.39,
      y: 0.92 + Math.sin(a) * 0.39,
      z: 0.72,
      rz: a,
    });
  }
  // Hydraulic elevation piston cylinder
  addCelMesh(chassis, new THREE.CylinderGeometry(0.07, 0.09, 1.15, 8), m.accent, m.ink, {
    x: -0.75,
    y: 1.08,
    z: 0,
    rz: -0.58,
  });

  // Detachable canister muzzle hatch cap on active launch tube #2
  const hatchCap = addCelMesh(
    canisterRack,
    new THREE.CylinderGeometry(0.255, 0.255, 0.08, 10),
    m.accent,
    m.ink,
    { x: 3.92, y: 0.92, z: 0.42, rz: Math.PI / 2 },
  );

  // Signature 3-stage S-400 Cold-Launch plume rig mounted to canister exit
  const coldLaunchRig = createS400ColdLaunchRig({
    tubeExitLocal: new THREE.Vector3(3.98, 0.92, 0.42),
    inkHex: V48_INK_HEX,
  });
  coldLaunchRig.group.rotation.z = -Math.PI / 2;
  canisterRack.add(coldLaunchRig.group);

  const muzzleAnchor = launchTubeAnchors[2];
  const launchFx = createBarrelFxRig(muzzleAnchor, 1.15, 0xffaa33);
  chassis.add(tubes);
  g.userData.weaponAnchors = {
    combatClass: 'sam_tel',
    muzzleAnchor,
    launchTubeAnchors,
    backblastAnchors,
  };

  return (t: number) => {
    const cyclePeriod = 4.2;
    const cycleT = ((t % cyclePeriod) + cyclePeriod) % cyclePeriod;
    const fire = evalFiringCycle(t, 6.0, -1.35, 0.04, 0.34);
    applyChassisSuspension(chassis, t, 0.55, 1.0);
    // Raise launch rack near-vertical for authentic S-400 cold launch
    const lift = cycleT < 0.7 ? Math.min(1, cycleT / 0.7) : cycleT < 3.4 ? 1 : Math.max(0, 1 - (cycleT - 3.4) / 0.8);
    tubes.rotation.z = 0.28 + lift * 1.18;
    // Hatch pops off cleanly when cold launch triggers at t=0.85
    const hatchT = cycleT - 0.85;
    if (hatchT > 0 && hatchT < 2.2) {
      hatchCap.position.set(3.92 + hatchT * 1.4, 0.92 + hatchT * 0.9 - 1.2 * hatchT * hatchT, 0.42 + hatchT * 0.6);
      hatchCap.rotation.set(hatchT * 5.0, hatchT * 3.0, Math.PI / 2 + hatchT * 4.0);
    } else {
      hatchCap.position.set(3.92, 0.92, 0.42);
      hatchCap.rotation.set(0, 0, Math.PI / 2);
    }
    coldLaunchRig.update(cycleT - 0.85);
    applyBarrelRecoil(canisterRack, t, [1.35], 0.14);
    launchFx.update(fire);
    applyAntennaSway(whip, t, 0.12, 1.0);
    wheelRig.update(t, 0.55);
  };
}

function buildPatriotQuadLauncher(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 4.2, 2.8, 0x252b31, m.ink, 0xf59e0b);
  const wheelRig = addPolishedWheels(g, [-0.85, 0.45], 0.92, 0.38, 0.26, m.dark, m.accent, m.ink);
  for (const [ox, oz] of [[-1.35, -1.1], [-1.35, 1.1], [1.25, -1.1], [1.25, 1.1]]) {
    addCelMesh(g, createBeveledBoxGeo(0.24, 0.46, 0.24, 0.02), m.dark, m.ink, { x: ox, y: 0.23, z: oz });
  }
  const chassis = new THREE.Group();
  chassis.name = 'hull';
  g.add(chassis);
  addCelMesh(chassis, createBeveledBoxGeo(3.25, 0.32, 1.68, 0.04), m.dark, m.ink, { y: 0.52 });
  const pack = new THREE.Group();
  pack.name = 'canisterPod';
  pack.position.set(-0.2, 0.72, 0);
  pack.rotation.z = 0.62;
  const launchTubeAnchors: THREE.Object3D[] = [];
  const backblastAnchors: THREE.Object3D[] = [];
  for (const [dy, dz] of [
    [0.42, 0.44], [0.42, -0.44],
    [0.98, 0.44], [0.98, -0.44],
  ] as const) {
    addCelMesh(pack, createBeveledBoxGeo(2.85, 0.46, 0.58, 0.04), m.hull, m.ink, { x: 0.35, y: dy, z: dz });
    addCelMesh(pack, new THREE.BoxGeometry(0.1, 0.38, 0.48), m.accent, m.ink, { x: 1.78, y: dy, z: dz, edgeDeg: 40 });
    const ta = new THREE.Object3D(); ta.position.set(1.9, dy, dz); pack.add(ta); launchTubeAnchors.push(ta);
    const ba = new THREE.Object3D(); ba.position.set(-1.12, dy, dz); pack.add(ba); backblastAnchors.push(ba);
  }
  const muzzle = launchTubeAnchors[2];
  const fx = createBarrelFxRig(muzzle, 0.95, 0xffaa33);
  chassis.add(pack);
  g.userData.weaponAnchors = {
    combatClass: 'sam_tel',
    muzzleAnchor: muzzle,
    launchTubeAnchors,
    backblastAnchors,
  };
  return (t: number) => {
    pack.rotation.y = Math.sin(t * 0.38) * 0.28;
    fx.update(evalFiringCycle(t, 3.6, 0.4, 0.03, 0.28));
    wheelRig.update(t, 0.3);
  };
}

function buildPantsirSpaag(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 5.7, 2.8, 0.55);
  const wheelRig = addPolishedWheels(g, [-1.75, -0.75, 0.75, 1.75], 0.92, 0.42, 0.28, m.dark, m.accent, m.ink);
  const chassis = new THREE.Group();
  chassis.name = 'hull';
  g.add(chassis);
  addCelMesh(chassis, createBeveledBoxGeo(4.5, 0.46, 1.68, 0.04), m.dark, m.ink, { y: 0.64 });
  addSlopedTruckCab(chassis, 1.04, 2.16, 0.76, 1.72, 1.62, m);

  const turret = new THREE.Group();
  turret.name = 'turret';
  turret.position.set(-0.55, 0.9, 0);
  addCelMesh(turret, createBeveledBoxGeo(1.58, 0.88, 1.46, 0.06), m.hull, m.ink, { y: 0.44 });
  const barrelGrp = new THREE.Group();
  barrelGrp.name = 'barrel';
  barrelGrp.position.set(0.32, 0.48, 0);
  const gunGeo = new THREE.CylinderGeometry(0.04, 0.068, 1.85, 8);
  gunGeo.rotateZ(-Math.PI / 2);
  addCelMesh(barrelGrp, gunGeo, m.dark, m.ink, { x: 0.92, z: 0.48 });
  addCelMesh(barrelGrp, gunGeo, m.dark, m.ink, { x: 0.92, z: -0.48 });
  const muzzleL = new THREE.Object3D(); muzzleL.position.set(1.88, 0, -0.48); barrelGrp.add(muzzleL);
  const muzzleR = new THREE.Object3D(); muzzleR.position.set(1.88, 0, 0.48); barrelGrp.add(muzzleR);
  const fxL = createBarrelFxRig(muzzleL, 0.62, 0xffd166);
  const fxR = createBarrelFxRig(muzzleR, 0.62, 0xffd166);
  turret.add(barrelGrp);

  addCelMesh(turret, createBeveledBoxGeo(1.38, 0.72, 0.38, 0.03), m.accent, m.ink, { x: 0.05, y: 0.56, z: 0.96, rz: 0.2 });
  addCelMesh(turret, createBeveledBoxGeo(1.38, 0.72, 0.38, 0.03), m.accent, m.ink, { x: 0.05, y: 0.56, z: -0.96, rz: 0.2 });
  const radar = addCelMesh(turret, createBeveledBoxGeo(0.18, 0.55, 0.88, 0.025), m.emissive, m.ink, { x: -0.45, y: 1.28, edgeDeg: 45 });
  const whip = createWhipAntenna(1.18, m.dark, 0x38bdf8);
  whip.position.set(-0.68, 0.88, -0.58);
  turret.add(whip);
  chassis.add(turret);
  g.userData.weaponAnchors = {
    combatClass: 'ifv',
    muzzleAnchor: muzzleR,
    launchTubeAnchors: [muzzleL, muzzleR],
  };
  return (t: number) => {
    const susp = evalChassisSuspension(t, 2.2, 0.8);
    const fireL = evalFiringCycle(t, 0.24, 0.0, 0.08, 0.08);
    const fireR = evalFiringCycle(t, 0.24, 0.12, 0.08, 0.08);
    const sway = evalWhipAntennaSway(t, 2.2, 0.12);
    chassis.position.y = susp.bounceY;
    chassis.rotation.z = susp.pitchZ;
    turret.rotation.y = Math.sin(t * 0.65) * 0.48;
    barrelGrp.rotation.z = 0.34 + Math.sin(t * 1.1) * 0.18;
    barrelGrp.position.x = 0.32 - Math.max(fireL.recoilOffset, fireR.recoilOffset);
    fxL.update(fireL);
    fxR.update(fireR);
    radar.rotation.y = t * 4.2;
    whip.rotation.z = sway.rotZ;
    whip.rotation.x = sway.rotX;
    wheelRig.update(t, 1.8);
  };
}

function buildCoastalAshmBattery(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 5.8, 2.9, 0.55);
  const wheelRig = addPolishedWheels(g, [-1.8, -0.8, 0.8, 1.8], 0.96, 0.44, 0.28, m.dark, m.accent, m.ink);
  const chassis = new THREE.Group();
  chassis.name = 'hull';
  g.add(chassis);
  addCelMesh(chassis, createBeveledBoxGeo(4.65, 0.48, 1.78, 0.04), m.dark, m.ink, { y: 0.66 });
  addSlopedTruckCab(chassis, 1.08, 2.28, 0.78, 1.74, 1.74, m);
  const pod = new THREE.Group();
  pod.name = 'canisterPod';
  pod.position.set(-1.35, 0.94, 0);
  pod.rotation.z = 0.44;
  const launchTubeAnchors: THREE.Object3D[] = [];
  const backblastAnchors: THREE.Object3D[] = [];
  for (const dz of [-0.42, 0.42]) {
    addCelMesh(pod, createBeveledBoxGeo(2.8, 0.66, 0.68, 0.05), m.accent, m.ink, { x: 1.05, y: 0.48, z: dz });
    addCelMesh(pod, new THREE.BoxGeometry(0.12, 0.5, 0.54), m.dark, m.ink, { x: 2.46, y: 0.48, z: dz, edgeDeg: 40 });
    const ta = new THREE.Object3D(); ta.position.set(2.58, 0.48, dz); pod.add(ta); launchTubeAnchors.push(ta);
    const ba = new THREE.Object3D(); ba.position.set(-0.4, 0.48, dz); pod.add(ba); backblastAnchors.push(ba);
  }
  const muzzle = launchTubeAnchors[0];
  const fx = createBarrelFxRig(muzzle, 0.95, 0xffa62b);
  chassis.add(pod);
  g.userData.weaponAnchors = {
    combatClass: 'sam_tel',
    muzzleAnchor: muzzle,
    launchTubeAnchors,
    backblastAnchors,
  };
  const whip = createWhipAntenna(1.25, m.dark, 0xf5b041);
  whip.position.set(1.2, 1.74, -0.62);
  chassis.add(whip);
  return (t: number) => {
    applyChassisSuspension(chassis, t, 0.55, 0.9);
    pod.rotation.z = 0.35 + Math.sin(t * 0.5) * 0.16;
    fx.update(evalFiringCycle(t, 4.5, 0.8, 0.03, 0.3));
    applyAntennaSway(whip, t, 0.12);
    wheelRig.update(t, 0.6);
  };
}

function buildCounterBatteryRadar(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 5.0, 2.8, 0.52);
  const wheelRig = addPolishedWheels(g, [-1.45, 0.95], 0.92, 0.42, 0.28, m.dark, m.accent, m.ink);
  const chassis = new THREE.Group();
  g.add(chassis);
  addCelMesh(chassis, createBeveledBoxGeo(3.95, 0.44, 1.68, 0.04), m.dark, m.ink, { y: 0.62 });
  addSlopedTruckCab(chassis, 0.84, 1.94, 0.74, 1.68, 1.64, m);
  const array = new THREE.Group();
  array.position.set(-0.65, 1.12, 0);
  addCelMesh(array, createBeveledBoxGeo(0.3, 1.88, 1.82, 0.04), m.accent, m.ink, { y: 0.74, rz: -0.34 });
  addCelMesh(array, new THREE.BoxGeometry(0.1, 1.52, 1.5), m.emissive, m.ink, { x: 0.16, y: 0.74, rz: -0.34, edgeDeg: 45 });
  chassis.add(array);
  return (t: number) => {
    applyChassisSuspension(chassis, t, 0.45, 0.9);
    array.rotation.y = Math.sin(t * 0.55) * 0.58;
    wheelRig.update(t, 0.45);
  };
}

function buildEwJammerVan(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 4.6, 2.6, 0.5);
  const wheelRig = addPolishedWheels(g, [-1.35, 1.15], 0.88, 0.38, 0.26, m.dark, m.accent, m.ink);
  const chassis = new THREE.Group();
  g.add(chassis);
  addCelMesh(chassis, createBeveledBoxGeo(3.65, 0.42, 1.64, 0.04), m.dark, m.ink, { y: 0.56 });
  addCelMesh(chassis, createBeveledBoxGeo(2.35, 1.24, 1.68, 0.05), m.hull, m.ink, { x: -0.58, y: 1.32 });
  addSlopedTruckCab(chassis, 0.58, 1.72, 0.72, 1.68, 1.62, m);
  // Side louver vents
  addCelMesh(chassis, createBeveledBoxGeo(0.85, 0.38, 0.1, 0.015), m.dark, m.ink, { x: -0.6, y: 1.35, z: 0.86 });
  addCelMesh(chassis, new THREE.CylinderGeometry(0.055, 0.065, 1.65, 6), m.dark, m.ink, { x: -0.65, y: 2.75 });
  const dish = addCelMesh(chassis, new THREE.CylinderGeometry(0.46, 0.14, 0.26, 10), m.emissive, m.ink, { x: -0.65, y: 3.6, rz: 0.4, edgeDeg: 40 });
  const whip = createWhipAntenna(1.3, m.dark, 0x38bdf8);
  whip.position.set(-1.55, 1.94, 0.65);
  chassis.add(whip);
  return (t: number) => {
    applyChassisSuspension(chassis, t, 0.45, 1.0);
    dish.rotation.y = t * 2.2;
    applyAntennaSway(whip, t, 0.14);
    wheelRig.update(t, 0.75);
  };
}

function buildSatcomDishTrailer(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 3.0, 2.4, 0x252b31, m.ink);
  const wheelRig = addPolishedWheels(g, [0], 0.88, 0.34, 0.24, m.dark, m.accent, m.ink);
  addCelMesh(g, createBeveledBoxGeo(2.25, 0.28, 1.5, 0.04), m.dark, m.ink, { y: 0.46 });
  const dish = new THREE.Group();
  dish.position.set(0, 1.16, 0);
  addCelMesh(dish, new THREE.CylinderGeometry(0.98, 0.26, 0.5, 14), m.accent, m.ink, { y: 0.15, rz: -0.68 });
  addCelMesh(dish, new THREE.CylinderGeometry(0.04, 0.04, 0.74, 6), m.dark, m.ink, { x: 0.48, y: 0.5, rz: -0.68 });
  addCelMesh(dish, new THREE.SphereGeometry(0.08, 8, 6), m.emissive, m.ink, { x: 0.74, y: 0.74, edgeDeg: 50 });
  g.add(dish);
  return (t: number) => {
    dish.rotation.y = Math.sin(t * 0.42) * 0.65;
    wheelRig.update(t, 0.0);
  };
}

function buildTetheredAerostatWinch(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 3.0, 2.6, 0x252b31, m.ink);
  addCelMesh(g, createBeveledBoxGeo(2.35, 0.44, 1.75, 0.05), m.dark, m.ink, { y: 0.22 });
  const drum = addCelMesh(g, new THREE.CylinderGeometry(0.4, 0.4, 0.94, 12), m.accent, m.ink, { y: 0.74, rx: Math.PI / 2 });
  addCelMesh(g, new THREE.CylinderGeometry(0.02, 0.02, 2.38, 5), m.dark, m.ink, { y: 1.92 });
  const blimp = new THREE.Group();
  blimp.position.set(0, 3.38, 0);
  addCelMesh(blimp, new THREE.CapsuleGeometry(0.48, 1.25, 6, 12), m.hull, m.ink, { rz: Math.PI / 2, edgeDeg: 36 });
  addCelMesh(blimp, createBeveledBoxGeo(0.4, 0.38, 0.07, 0.02), m.accent, m.ink, { x: -0.8, y: 0.32 });
  addCelMesh(blimp, createBeveledBoxGeo(0.4, 0.07, 0.5, 0.02), m.accent, m.ink, { x: -0.8 });
  addCelMesh(blimp, new THREE.SphereGeometry(0.09, 8, 6), m.emissive, m.ink, { x: 0.75, y: -0.32, edgeDeg: 50 });
  g.add(blimp);
  return (t: number) => {
    blimp.position.y = 3.38 + Math.sin(t * 1.4) * 0.16;
    blimp.rotation.y = Math.sin(t * 0.5) * 0.22;
    drum.rotation.z = Math.sin(t * 1.4) * 0.25;
  };
}

function buildMobileCommandShelter(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 4.2, 2.8, 0x252b31, m.ink, 0x38bdf8);
  addCelMesh(g, createBeveledBoxGeo(3.35, 1.56, 1.98, 0.06), m.hull, m.ink, { y: 0.78 });
  addCelMesh(g, createBeveledBoxGeo(0.68, 0.62, 0.76, 0.04), m.accent, m.ink, { x: -1.92, y: 0.54 });
  addCelMesh(g, new THREE.BoxGeometry(0.1, 0.2, 0.98), m.emissive, m.ink, { x: 1.68, y: 0.98, edgeDeg: 50 });
  const whip = createWhipAntenna(1.85, m.dark, 0x38bdf8);
  whip.position.set(1.15, 1.56, -0.68);
  g.add(whip);
  const beacon = addCelMesh(g, new THREE.SphereGeometry(0.09, 8, 6), m.emissive, m.ink, { x: -1.35, y: 1.68, z: 0.68, edgeDeg: 50 });
  return (t: number) => {
    applyAntennaSway(whip, t, 0.11);
    beacon.scale.setScalar(0.82 + evalBeaconPulse(t, 4.2) * 0.3);
  };
}

function buildAcousticSnipingArray(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.5, 1.5, 0x252b31, m.ink);
  addCelMesh(g, new THREE.CylinderGeometry(0.055, 0.07, 1.68, 6), m.dark, m.ink, { y: 0.84 });
  const pods: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    pods.push(addCelMesh(g, new THREE.SphereGeometry(0.1, 8, 6), m.emissive, m.ink, { x: Math.cos(a) * 0.36, y: 1.7, z: Math.sin(a) * 0.36, edgeDeg: 50 }));
    addCelMesh(g, createBeveledBoxGeo(0.34, 0.05, 0.05, 0.01), m.accent, m.ink, { x: Math.cos(a) * 0.17, y: 1.7, z: Math.sin(a) * 0.17, ry: -a });
  }
  return (t: number) => {
    const s = 0.88 + evalBeaconPulse(t, 4.8) * 0.25;
    for (let i = 0; i < pods.length; i++) pods[i].scale.setScalar(s);
  };
}

function buildHeavyTankTransporter(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 6.4, 2.9, 0.56);
  const wheelRig = addPolishedWheels(g, [-2.2, -1.45, 0.85, 2.05], 0.98, 0.4, 0.28, m.dark, m.accent, m.ink);
  const chassis = new THREE.Group();
  g.add(chassis);
  addCelMesh(chassis, createBeveledBoxGeo(3.85, 0.3, 2.02, 0.04), m.dark, m.ink, { x: -0.85, y: 0.56 });
  addSlopedTruckCab(chassis, 1.15, 2.58, 0.68, 1.66, 1.84, m);
  for (const sz of [-0.58, 0.58]) {
    addCelMesh(chassis, createBeveledBoxGeo(0.88, 0.12, 0.56, 0.02), m.accent, m.ink, { x: -2.92, y: 0.68, z: sz, rz: 0.42 });
  }
  return (t: number) => {
    applyChassisSuspension(chassis, t, 0.4, 0.85);
    wheelRig.update(t, 1.1);
  };
}

function buildArmoredRecoveryVehicle(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 5.1, 3.0, 0.56);
  const hull = new THREE.Group();
  g.add(hull);
  const hullGeo = createSideExtrudeProfile(
    [
      [-1.82, 0.32],
      [1.76, 0.32],
      [1.92, 0.72],
      [1.22, 1.18],
      [-1.78, 1.18],
    ],
    1.68,
    true,
    0.05,
    0.04,
  );
  addCelMesh(hull, hullGeo, m.hull, m.ink, { edgeDeg: 22 });
  // Real visible crawling tracks on Armored Recovery Vehicle!
  const tracks = createStandardTrackPair({
    lengthX: 3.82,
    heightY: 0.62,
    trackWidthZ: 0.42,
    halfTrackSpreadZ: 0.98,
    trackDarkMat: m.dark,
    trackAltMat: m.trackAlt,
    wheelMat: m.accent,
    ink: m.ink,
    linkCount: 24,
    defaultSpeed: 1.25,
    wheelCount: 5,
  });
  g.add(tracks.group);
  // Sloped front dozer blade
  addCelMesh(hull, createBeveledBoxGeo(0.22, 0.72, 2.32, 0.03), m.accent, m.ink, { x: 2.08, y: 0.38, rz: -0.22 });
  // Pivoting recovery crane boom
  const boom = new THREE.Group();
  boom.position.set(-0.2, 1.18, 0.48);
  addCelMesh(boom, createBeveledBoxGeo(2.45, 0.24, 0.24, 0.03), m.accent, m.ink, { x: 0.96, y: 0.46, rz: 0.42 });
  hull.add(boom);
  const whip = createWhipAntenna(1.18, m.dark, 0xf5b041);
  whip.position.set(-1.55, 1.18, -0.58);
  hull.add(whip);
  return (t: number) => {
    tracks.update(t, 1.25);
    applyChassisSuspension(hull, t, 0.68, 1.0);
    boom.rotation.y = Math.sin(t * 0.45) * 0.42;
    applyAntennaSway(whip, t, 0.12);
  };
}

function buildFieldFuelBowser(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 5.1, 2.6, 0.52);
  const wheelRig = addPolishedWheels(g, [-1.65, -0.75, 1.45], 0.88, 0.38, 0.26, m.dark, m.accent, m.ink);
  const chassis = new THREE.Group();
  g.add(chassis);
  addCelMesh(chassis, createBeveledBoxGeo(4.25, 0.38, 1.62, 0.04), m.dark, m.ink, { y: 0.56 });
  addSlopedTruckCab(chassis, 0.96, 2.08, 0.72, 1.66, 1.62, m);
  addCelMesh(chassis, new THREE.CylinderGeometry(0.66, 0.66, 2.75, 14), m.accent, m.ink, { x: -0.62, y: 1.38, rz: Math.PI / 2 });
  for (const rx of [-1.45, -0.62, 0.2]) {
    addCelMesh(chassis, new THREE.CylinderGeometry(0.69, 0.69, 0.1, 14), m.dark, m.ink, { x: rx, y: 1.38, rz: Math.PI / 2, edgeDeg: 35 });
  }
  return (t: number) => {
    applyChassisSuspension(chassis, t, 0.42, 0.9);
    wheelRig.update(t, 1.25);
  };
}

function buildModularCraneTruck(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 5.1, 2.7, 0.52);
  const wheelRig = addPolishedWheels(g, [-1.8, -0.9, 1.25], 0.9, 0.4, 0.26, m.dark, m.accent, m.ink);
  const chassis = new THREE.Group();
  g.add(chassis);
  addCelMesh(chassis, createBeveledBoxGeo(4.15, 0.42, 1.66, 0.04), m.dark, m.ink, { y: 0.6 });
  addSlopedTruckCab(chassis, 0.85, 2.02, 0.76, 1.72, 1.66, m);
  const jib = new THREE.Group();
  jib.position.set(-0.95, 0.88, 0);
  addCelMesh(jib, createBeveledBoxGeo(0.98, 0.64, 0.94, 0.05), m.hull, m.ink, { y: 0.32 });
  addCelMesh(jib, createBeveledBoxGeo(3.28, 0.26, 0.26, 0.03), m.accent, m.ink, { x: 1.35, y: 0.94, rz: 0.52 });
  chassis.add(jib);
  return (t: number) => {
    applyChassisSuspension(chassis, t, 0.35, 0.9);
    jib.rotation.y = Math.sin(t * 0.42) * 0.68;
    wheelRig.update(t, 0.6);
  };
}

function buildPontoonBridgeCarrier(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 5.2, 2.8, 0.52);
  const wheelRig = addPolishedWheels(g, [-1.75, -0.8, 1.35], 0.92, 0.4, 0.26, m.dark, m.accent, m.ink);
  const chassis = new THREE.Group();
  g.add(chassis);
  addCelMesh(chassis, createBeveledBoxGeo(4.35, 0.42, 1.7, 0.04), m.dark, m.ink, { y: 0.6 });
  addSlopedTruckCab(chassis, 0.96, 2.1, 0.76, 1.7, 1.68, m);
  addCelMesh(chassis, createBeveledBoxGeo(2.68, 0.44, 1.98, 0.04), m.accent, m.ink, { x: -0.78, y: 1.04 });
  addCelMesh(chassis, createBeveledBoxGeo(2.58, 0.44, 1.98, 0.04), m.hull, m.ink, { x: -0.78, y: 1.5 });
  return (t: number) => {
    applyChassisSuspension(chassis, t, 0.42, 0.9);
    wheelRig.update(t, 1.15);
  };
}

export function createModernAdEwTelAsset(
  kind: ModernAdEwTelKind,
  opts?: V48AssetOptions,
): V48AssetHandle {
  const group = new THREE.Group();
  group.name = `v48_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 's400_erector_tel': update = buildS400Tel(group, mats); monumentalEligible = true; break;
    case 'patriot_quad_launcher': update = buildPatriotQuadLauncher(group, mats); monumentalEligible = true; break;
    case 'pantsir_spaag_truck': update = buildPantsirSpaag(group, mats); monumentalEligible = true; break;
    case 'coastal_ashm_battery': update = buildCoastalAshmBattery(group, mats); monumentalEligible = true; break;
    case 'counter_battery_radar': update = buildCounterBatteryRadar(group, mats); break;
    case 'ew_jammer_van': update = buildEwJammerVan(group, mats); break;
    case 'satcom_dish_trailer': update = buildSatcomDishTrailer(group, mats); break;
    case 'tethered_aerostat_winch': update = buildTetheredAerostatWinch(group, mats); break;
    case 'mobile_command_shelter': update = buildMobileCommandShelter(group, mats); break;
    case 'acoustic_sniping_array': update = buildAcousticSnipingArray(group, mats); break;
    case 'heavy_tank_transporter': update = buildHeavyTankTransporter(group, mats); monumentalEligible = true; break;
    case 'armored_recovery_vehicle': update = buildArmoredRecoveryVehicle(group, mats); break;
    case 'field_fuel_bowser': update = buildFieldFuelBowser(group, mats); break;
    case 'modular_crane_truck': update = buildModularCraneTruck(group, mats); break;
    case 'pontoon_bridge_carrier': update = buildPontoonBridgeCarrier(group, mats); break;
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
