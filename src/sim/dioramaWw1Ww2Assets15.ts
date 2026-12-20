import * as THREE from 'three';
import {
  addCelMesh,
  addCelPad,
  addContactShadow,
  addPlumpSandbag,
  addPolishedWheels,
  applyAircraftHover,
  applyChassisSuspension,
  createBarrelFxRig,
  createBeveledBoxGeo,
  createChamferPyramidGeo,
  createRhomboidTrackPair,
  createSideExtrudeProfile,
  createStandardTrackPair,
  createWhipAntenna,
  disposePolishedGroup,
  evalBeaconPulse,
  evalFiringCycle,
  evalTurretScan,
  evalWhipAntennaSway,
  makeDecalMat,
  makeInkMat,
  makeToonMat,
} from './dioramaPolishKit';

/**
 * Compute & Iron — Director v44 Additive Asset Pack (15 WW1 & WW2 Assets — Polished Cel-Ink)
 *
 * Guardrails:
 *  - Pure f(t) deterministic animation (zero Math.random())
 *  - +X forward, y = 0 flush, #0b1117 cel-ink outlines, polygonOffset decals
 *  - Crawling track loops on Mark V tank, Sherman, and Halftrack
 *  - Sloped armor / concrete extrusions & plump stacked sandbags
 */

export const V44_INK_HEX = 0x0b1117;

export type Ww1Ww2AssetKind =
  | 'ww1_trench_bay_duckboard'
  | 'ww1_mark_v_rhomboid_tank'
  | 'ww1_field_howitzer_18pdr'
  | 'ww1_observation_periscope_post'
  | 'ww1_biplane_sopwith'
  | 'ww2_regelbau_612_casemate'
  | 'ww2_tobruk_mg_pit'
  | 'ww2_dragons_teeth_row'
  | 'ww2_flak_88_emplacement'
  | 'ww2_belgian_gate_obstacle'
  | 'ww2_sherman_silhouette'
  | 'ww2_halftrack_scout'
  | 'ww2_bailey_bridge_span'
  | 'ww2_ammo_crate_stack'
  | 'ww2_field_radio_tent';

export const WW1_WW2_ASSET_KINDS: readonly Ww1Ww2AssetKind[] = [
  'ww1_trench_bay_duckboard',
  'ww1_mark_v_rhomboid_tank',
  'ww1_field_howitzer_18pdr',
  'ww1_observation_periscope_post',
  'ww1_biplane_sopwith',
  'ww2_regelbau_612_casemate',
  'ww2_tobruk_mg_pit',
  'ww2_dragons_teeth_row',
  'ww2_flak_88_emplacement',
  'ww2_belgian_gate_obstacle',
  'ww2_sherman_silhouette',
  'ww2_halftrack_scout',
  'ww2_bailey_bridge_span',
  'ww2_ammo_crate_stack',
  'ww2_field_radio_tent',
] as const;

export interface V44AssetOptions {
  hullHex?: number;
  accentHex?: number;
  emissiveHex?: number;
  inkHex?: number;
  scale?: number;
}

export interface V44AssetHandle {
  kind: Ww1Ww2AssetKind;
  group: THREE.Group;
  monumentalEligible: boolean;
  update: (t: number) => void;
  dispose: () => void;
}

interface MatSet {
  hull: THREE.MeshToonMaterial;
  concrete: THREE.MeshToonMaterial;
  timber: THREE.MeshToonMaterial;
  dark: THREE.MeshToonMaterial;
  trackAlt: THREE.MeshToonMaterial;
  accent: THREE.MeshToonMaterial;
  emissive: THREE.MeshToonMaterial;
  decal: THREE.MeshToonMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V44AssetOptions): MatSet {
  const hullHex = opts?.hullHex ?? 0x5c614c;
  const accentHex = opts?.accentHex ?? 0x938a72;
  const emissiveHex = opts?.emissiveHex ?? 0xfbbf24;
  const inkHex = opts?.inkHex ?? V44_INK_HEX;
  return {
    hull: makeToonMat(hullHex),
    concrete: makeToonMat(0x7d807a),
    timber: makeToonMat(0x70543a),
    dark: makeToonMat(0x232622),
    trackAlt: makeToonMat(0x41463e),
    accent: makeToonMat(accentHex),
    emissive: makeToonMat(emissiveHex, { emissive: emissiveHex, emissiveIntensity: 1.1 }),
    decal: makeDecalMat(0x3a342b),
    ink: makeInkMat(inkHex, 0.94),
  };
}

function buildWw1TrenchBay(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.7, 4.0, 0x3b3328, m.ink);
  for (let i = -3; i <= 3; i++) {
    addCelMesh(g, createBeveledBoxGeo(0.68, 0.08, 0.42, 0.015), m.timber, m.ink, { y: 0.06, z: i * 0.48 });
  }
  addCelMesh(g, createBeveledBoxGeo(0.48, 0.46, 3.5, 0.03), m.timber, m.ink, { x: 0.54, y: 0.23 });
  addCelMesh(g, createBeveledBoxGeo(0.32, 1.34, 3.7, 0.03), m.timber, m.ink, { x: 0.95, y: 0.67 });
  addCelMesh(g, createBeveledBoxGeo(0.32, 1.24, 3.7, 0.03), m.timber, m.ink, { x: -0.7, y: 0.62 });
  // Staggered plump sandbag parapet & parados
  for (let row = 0; row < 2; row++) {
    for (let i = -3; i <= 3; i++) {
      const zOff = (row % 2) * 0.2;
      addPlumpSandbag(g, 0.56, 0.22, 0.44, m.accent, m.ink, { x: 0.96, y: 1.4 + row * 0.16, z: i * 0.49 + zOff, ry: Math.PI / 2 });
      addPlumpSandbag(g, 0.54, 0.2, 0.42, m.accent, m.ink, { x: -0.72, y: 1.3 + row * 0.15, z: i * 0.49 - zOff, ry: Math.PI / 2 });
    }
  }
  for (const z of [-1.45, 0, 1.45]) {
    addCelMesh(g, createBeveledBoxGeo(0.11, 1.42, 0.11, 0.015), m.dark, m.ink, { x: 0.78, y: 0.71, z });
    addCelMesh(g, createBeveledBoxGeo(0.11, 1.32, 0.11, 0.015), m.dark, m.ink, { x: -0.54, y: 0.66, z });
  }
  return () => {};
}

function buildWw1MarkVTank(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 5.2, 3.2, 0.58);
  const body = new THREE.Group();
  g.add(body);
  // Sloped rhomboid center hull
  const hullGeo = createSideExtrudeProfile(
    [
      [-1.72, 0.22],
      [1.72, 0.22],
      [1.86, 0.84],
      [0.98, 1.46],
      [-1.18, 1.46],
      [-1.86, 0.86],
    ],
    1.54,
    true,
  );
  addCelMesh(body, hullGeo, m.hull, m.ink, { edgeDeg: 22 });
  // Rear steering cupola + exhaust manifold + unditching beam
  addCelMesh(body, createBeveledBoxGeo(1.15, 0.42, 1.24, 0.05), m.dark, m.ink, { x: -0.1, y: 1.56 });
  addCelMesh(body, new THREE.CylinderGeometry(0.08, 0.08, 1.9, 6), m.timber, m.ink, { x: -1.16, y: 1.62, rx: Math.PI / 2 });
  addCelMesh(body, new THREE.CylinderGeometry(0.1, 0.1, 1.25, 8), m.dark, m.ink, { x: 0.68, y: 1.56, rz: Math.PI / 2 });

  const barrels: THREE.Mesh[] = [];
  const fxRigs: ReturnType<typeof createBarrelFxRig>[] = [];
  for (const s of [-1, 1]) {
    const spGeo = createSideExtrudeProfile(
      [
        [-0.46, 0.46],
        [0.54, 0.5],
        [0.62, 0.92],
        [0.24, 1.18],
        [-0.46, 1.1],
      ],
      0.54,
      true,
    );
    addCelMesh(body, spGeo, m.hull, m.ink, { x: 0.18, z: s * 1.32, edgeDeg: 24 });
    const bGeo = new THREE.CylinderGeometry(0.048, 0.082, 1.22, 8);
    bGeo.rotateZ(-Math.PI / 2);
    const barrel = addCelMesh(body, bGeo, m.dark, m.ink, { x: 1.1, y: 0.84, z: s * 1.32 });
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0.65, 0, 0);
    barrel.add(muzzle);
    fxRigs.push(createBarrelFxRig(muzzle, 0.62, 0xffbe55));
    barrels.push(barrel);
  }

  // Visible crawling rhomboid tracks
  const tracks = createRhomboidTrackPair({
    lengthX: 4.35,
    heightY: 1.48,
    trackWidthZ: 0.48,
    halfTrackSpreadZ: 0.96,
    trackDarkMat: m.dark,
    trackAltMat: m.trackAlt,
    wheelMat: m.accent,
    ink: m.ink,
    defaultSpeed: 0.85,
  });
  body.name = 'hull';
  if (tracks.group.children[0]) tracks.group.children[0].name = 'leftTrack';
  if (tracks.group.children[1]) tracks.group.children[1].name = 'rightTrack';
  g.add(tracks.group);
  g.userData.weaponAnchors = {
    combatClass: 'tank',
    muzzleAnchor: barrels[0]?.children[0] ?? barrels[0],
  };

  return (t: number) => {
    tracks.update(t, 0.85);
    applyChassisSuspension(body, t, 0.65, 1.0);
    for (let i = 0; i < barrels.length; i++) {
      const fire = evalFiringCycle(t, 3.0, i * 1.5, 0.16, 0.16);
      barrels[i].position.x = 1.1 - fire.recoilOffset;
      fxRigs[i].update(fire);
    }
  };
}

function buildWw1Howitzer18pdr(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 3.0, 2.1, 0x3b3328, m.ink);
  const wheels = addPolishedWheels(g, [0.15], 0.72, 0.56, 0.15, m.dark, m.accent, m.ink, true);
  // Trail beam + spade
  addCelMesh(g, createBeveledBoxGeo(1.9, 0.16, 0.28, 0.025), m.hull, m.ink, { x: -0.78, y: 0.3, rz: 0.28 });
  addCelMesh(g, createBeveledBoxGeo(0.28, 0.38, 0.52, 0.02), m.dark, m.ink, { x: -1.62, y: 0.16, rz: -0.35 });
  // Angled gun shield
  const shieldGeo = createSideExtrudeProfile(
    [
      [0.2, 0.32],
      [0.42, 0.32],
      [0.34, 1.24],
      [0.14, 1.2],
    ],
    1.18,
    true,
  );
  addCelMesh(g, shieldGeo, m.hull, m.ink, { edgeDeg: 24 });
  const gunPivot = new THREE.Group();
  gunPivot.position.set(0.18, 0.78, 0);
  gunPivot.rotation.z = 0.16;
  const bGeo = new THREE.CylinderGeometry(0.056, 0.095, 2.05, 8);
  bGeo.rotateZ(-Math.PI / 2);
  const barrel = addCelMesh(gunPivot, bGeo, m.dark, m.ink, { x: 0.78 });
  barrel.name = 'barrel';
  addCelMesh(gunPivot, createBeveledBoxGeo(0.85, 0.18, 0.22, 0.03), m.accent, m.ink, { x: 0.24, y: -0.14 });
  const muzzle = new THREE.Object3D();
  muzzle.position.set(1.06, 0, 0);
  barrel.add(muzzle);
  const fx = createBarrelFxRig(muzzle, 0.78, 0xffc857);
  g.add(gunPivot);
  g.userData.weaponAnchors = { combatClass: 'artillery', muzzleAnchor: muzzle };
  return (t: number) => {
    wheels.update(t, 0.0);
    const fire = evalFiringCycle(t, 3.2, 0.2, 0.28, 0.2);
    barrel.position.x = 0.78 - fire.recoilOffset;
    fx.update(fire);
  };
}

function buildWw1ObservationPost(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.1, 2.1, 0x3b3328, m.ink);
  addCelMesh(g, new THREE.CylinderGeometry(0.64, 0.74, 0.96, 8), m.concrete, m.ink, { y: 0.48 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addPlumpSandbag(g, 0.46, 0.18, 0.28, m.accent, m.ink, {
      x: Math.cos(a) * 0.78,
      y: 0.12,
      z: Math.sin(a) * 0.78,
      ry: -a + Math.PI / 2,
    });
  }
  addCelMesh(g, new THREE.CylinderGeometry(0.46, 0.52, 0.28, 8), m.dark, m.ink, { y: 1.08 });
  const peri = new THREE.Group();
  peri.position.set(0, 1.22, 0);
  addCelMesh(peri, new THREE.CylinderGeometry(0.055, 0.06, 0.98, 6), m.accent, m.ink, { y: 0.49 });
  addCelMesh(peri, createBeveledBoxGeo(0.28, 0.16, 0.18, 0.02), m.dark, m.ink, { x: 0.1, y: 0.94 });
  addCelMesh(peri, new THREE.BoxGeometry(0.06, 0.09, 0.11), m.emissive, m.ink, { x: 0.24, y: 0.94, edgeDeg: 50 });
  g.add(peri);
  return (t: number) => {
    peri.rotation.y = Math.sin(t * 0.75) * 1.05;
  };
}

function buildWw1BiplaneSopwith(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 3.8, 4.5, 0.38);
  const body = new THREE.Group();
  body.position.set(0, 1.05, 0);
  const fuseGeo = createSideExtrudeProfile(
    [
      [-1.55, -0.06],
      [0.45, -0.24],
      [1.42, -0.22],
      [1.48, 0.22],
      [0.65, 0.3],
      [-1.55, 0.12],
    ],
    0.5,
    true,
  );
  addCelMesh(body, fuseGeo, m.hull, m.ink, { edgeDeg: 24 });
  addCelMesh(body, createBeveledBoxGeo(0.78, 0.07, 4.15, 0.025), m.accent, m.ink, { x: 0.34, y: -0.16 });
  addCelMesh(body, createBeveledBoxGeo(0.84, 0.07, 4.35, 0.025), m.accent, m.ink, { x: 0.48, y: 0.68 });
  for (const sz of [-1.2, -0.45, 0.45, 1.2]) {
    addCelMesh(body, new THREE.CylinderGeometry(0.024, 0.024, 0.84, 5), m.timber, m.ink, { x: 0.42, y: 0.26, z: sz });
  }
  addCelMesh(body, createBeveledBoxGeo(0.56, 0.06, 1.4, 0.02), m.hull, m.ink, { x: -1.32, y: 0.12 });
  const rudderGeo = createSideExtrudeProfile(
    [
      [-1.6, 0.1],
      [-1.08, 0.1],
      [-1.2, 0.68],
      [-1.54, 0.6],
    ],
    0.07,
    true,
  );
  addCelMesh(body, rudderGeo, m.hull, m.ink, { edgeDeg: 24 });
  addCelMesh(body, new THREE.CylinderGeometry(0.32, 0.3, 0.34, 12), m.dark, m.ink, { x: 1.54, rz: Math.PI / 2 });
  const prop = addCelMesh(body, createBeveledBoxGeo(0.06, 1.38, 0.12, 0.02), m.timber, m.ink, { x: 1.74 });
  for (const sz of [-0.52, 0.52]) {
    addCelMesh(body, new THREE.CylinderGeometry(0.24, 0.24, 0.1, 10), m.dark, m.ink, { x: 0.65, y: -0.7, z: sz, rx: Math.PI / 2 });
    addCelMesh(body, new THREE.BoxGeometry(0.06, 0.62, 0.06), m.dark, m.ink, { x: 0.62, y: -0.38, z: sz });
  }
  g.add(body);
  return (t: number) => {
    prop.rotation.x = t * 20.0;
    applyAircraftHover(body, 1.05, t, 0.8, 0.7);
  };
}

function buildRegelbau612(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 5.8, 5.2, 0x38342d, m.ink);
  // Sloped thick reinforced concrete casemate body
  const shellGeo = createSideExtrudeProfile(
    [
      [-2.18, 0],
      [1.82, 0],
      [2.1, 0.85],
      [1.85, 2.15],
      [-2.18, 2.15],
    ],
    3.9,
    true,
    0.05,
    0.04,
  );
  addCelMesh(g, shellGeo, m.concrete, m.ink, { edgeDeg: 24 });
  // Overhanging blast roof slab
  addCelMesh(g, createBeveledBoxGeo(4.45, 0.42, 4.35, 0.06), m.concrete, m.ink, { x: -0.18, y: 2.26 });
  // Flügelmauer flanking wing wall
  addCelMesh(g, createBeveledBoxGeo(1.55, 2.18, 0.52, 0.05), m.concrete, m.ink, { x: 2.02, y: 1.09, z: -1.68 });
  // Recessed dark gun embrasure + recoiling casemate cannon
  addCelMesh(g, createBeveledBoxGeo(0.32, 0.92, 1.52, 0.04), m.dark, m.ink, { x: 1.88, y: 1.3 });
  const bGeo = new THREE.CylinderGeometry(0.068, 0.108, 1.75, 8);
  bGeo.rotateZ(-Math.PI / 2);
  const barrel = addCelMesh(g, bGeo, m.dark, m.ink, { x: 2.38, y: 1.28 });
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0.92, 0, 0);
  barrel.add(muzzle);
  const fx = createBarrelFxRig(muzzle, 0.88, 0xffc857);
  // Rear fume vent + ribbed armored double door
  addCelMesh(g, new THREE.CylinderGeometry(0.22, 0.24, 0.38, 8), m.accent, m.ink, { x: -1.65, y: 2.6, z: 1.15 });
  addCelMesh(g, createBeveledBoxGeo(0.18, 1.34, 0.98, 0.025), m.dark, m.ink, { x: -2.22, y: 0.67, z: -0.65 });
  return (t: number) => {
    const fire = evalFiringCycle(t, 2.9, 0.4, 0.24, 0.18);
    barrel.position.x = 2.38 - fire.recoilOffset;
    fx.update(fire);
  };
}

function buildTobrukMgPit(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.6, 2.6, 0x38342d, m.ink);
  addCelMesh(g, new THREE.CylinderGeometry(1.06, 1.22, 0.88, 8), m.concrete, m.ink, { y: 0.44 });
  addCelMesh(g, new THREE.CylinderGeometry(0.7, 0.72, 0.22, 10), m.dark, m.ink, { y: 0.92 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addPlumpSandbag(g, 0.56, 0.2, 0.32, m.accent, m.ink, { x: Math.cos(a) * 1.18, y: 0.12, z: Math.sin(a) * 1.18, ry: -a + Math.PI / 2 });
  }
  const mg = new THREE.Group();
  mg.position.set(0, 1.04, 0);
  addCelMesh(mg, createBeveledBoxGeo(0.95, 0.15, 0.16, 0.02), m.dark, m.ink, { x: 0.36, y: 0.08 });
  addCelMesh(mg, createBeveledBoxGeo(0.32, 0.22, 0.2, 0.025), m.accent, m.ink, { x: 0.02, y: 0.05 });
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0.88, 0.08, 0);
  mg.add(muzzle);
  const fx = createBarrelFxRig(muzzle, 0.38, 0xffd166);
  g.add(mg);
  return (t: number) => {
    mg.rotation.y = Math.sin(t * 1.1) * 0.85;
    fx.update(evalFiringCycle(t, 0.36, 0.0, 0.03, 0.1));
  };
}

function buildDragonsTeethRow(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 1.7, 4.6, 0x3b352c, m.ink);
  addCelMesh(g, createBeveledBoxGeo(1.24, 0.24, 4.25, 0.04), m.concrete, m.ink, { y: 0.12 });
  const heights = [0.76, 1.02, 1.24, 0.9, 1.15];
  for (let i = 0; i < 5; i++) {
    const h = heights[i];
    addCelMesh(g, createChamferPyramidGeo(0.68, 0.14, h, 4), m.concrete, m.ink, {
      y: 0.22,
      z: -1.6 + i * 0.8,
      edgeDeg: 24,
    });
  }
  return () => {};
}

function buildFlak88Emplacement(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 4.2, 4.2, 0x36342f, m.ink);
  addCelMesh(g, createBeveledBoxGeo(3.55, 0.22, 0.44, 0.03), m.dark, m.ink, { y: 0.11 });
  addCelMesh(g, createBeveledBoxGeo(0.44, 0.22, 3.55, 0.03), m.dark, m.ink, { y: 0.11 });
  const turret = new THREE.Group();
  turret.position.set(0, 0.22, 0);
  addCelMesh(turret, new THREE.CylinderGeometry(0.44, 0.62, 0.82, 8), m.hull, m.ink, { y: 0.41 });
  // Sloped armored gun shield
  const shieldGeo = createSideExtrudeProfile(
    [
      [0.32, 0.56],
      [0.52, 0.56],
      [0.34, 1.62],
      [0.14, 1.56],
    ],
    1.54,
    true,
  );
  addCelMesh(turret, shieldGeo, m.hull, m.ink, { edgeDeg: 24 });
  const gun = new THREE.Group();
  gun.position.set(0, 1.06, 0);
  const bGeo = new THREE.CylinderGeometry(0.068, 0.125, 3.2, 10);
  bGeo.rotateZ(-Math.PI / 2);
  const barrel = addCelMesh(gun, bGeo, m.dark, m.ink, { x: 1.38 });
  barrel.name = 'barrel';
  turret.name = 'turret';
  addCelMesh(gun, createBeveledBoxGeo(0.78, 0.36, 0.44, 0.04), m.accent, m.ink, { x: -0.28 });
  const muzzle = new THREE.Object3D();
  muzzle.position.set(1.65, 0, 0);
  barrel.add(muzzle);
  const fx = createBarrelFxRig(muzzle, 0.92, 0xffc857);
  turret.add(gun);
  g.add(turret);
  g.userData.weaponAnchors = { combatClass: 'artillery', muzzleAnchor: muzzle };
  return (t: number) => {
    turret.rotation.y = Math.sin(t * 0.45) * 0.65;
    gun.rotation.z = 0.28 + Math.sin(t * 0.8) * 0.2;
    const fire = evalFiringCycle(t, 2.3, 0.25, 0.34, 0.2);
    barrel.position.x = 1.38 - fire.recoilOffset;
    fx.update(fire);
  };
}

function buildBelgianGate(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.4, 2.6, 0x3b352c, m.ink);
  for (const z of [-0.95, 0, 0.95]) {
    addCelMesh(g, createBeveledBoxGeo(0.14, 1.66, 0.14, 0.018), m.dark, m.ink, { x: 0.56, y: 0.83, z });
    addCelMesh(g, createBeveledBoxGeo(1.72, 0.12, 0.12, 0.015), m.dark, m.ink, { x: -0.18, y: 0.62, z, rz: 0.62 });
  }
  addCelMesh(g, createBeveledBoxGeo(0.16, 0.16, 2.2, 0.02), m.accent, m.ink, { x: 0.56, y: 1.52 });
  addCelMesh(g, createBeveledBoxGeo(0.16, 0.16, 2.2, 0.02), m.accent, m.ink, { x: 0.56, y: 0.62 });
  addCelMesh(g, createBeveledBoxGeo(0.16, 0.16, 2.2, 0.02), m.accent, m.ink, { x: -0.85, y: 0.12 });
  return () => {};
}

function buildShermanSilhouette(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 4.9, 3.0, 0.58);
  const hull = new THREE.Group();
  g.add(hull);
  const hullGeo = createSideExtrudeProfile(
    [
      [-1.72, 0.34],
      [1.46, 0.34],
      [1.82, 0.62],
      [1.48, 0.94],
      [0.92, 1.18],
      [-1.68, 1.18],
    ],
    1.56,
    true,
  );
  addCelMesh(hull, hullGeo, m.hull, m.ink, { edgeDeg: 22 });
  addCelMesh(hull, createBeveledBoxGeo(0.95, 0.24, 1.44, 0.03), m.accent, m.ink, { x: -1.16, y: 1.18 });
  addCelMesh(hull, new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8), m.dark, m.ink, { x: -1.78, y: 0.7, rx: Math.PI / 2 });

  // Crawling oval tank tracks + spinning road wheels & sprockets
  const tracks = createStandardTrackPair({
    lengthX: 3.85,
    heightY: 0.68,
    trackWidthZ: 0.45,
    halfTrackSpreadZ: 0.96,
    trackDarkMat: m.dark,
    trackAltMat: m.trackAlt,
    wheelMat: m.accent,
    ink: m.ink,
    linkCount: 24,
    defaultSpeed: 1.38,
    wheelCount: 5,
  });
  if (tracks.group.children[0]) tracks.group.children[0].name = 'leftTrack';
  if (tracks.group.children[1]) tracks.group.children[1].name = 'rightTrack';
  g.add(tracks.group);

  const turret = new THREE.Group();
  turret.name = 'turret';
  turret.position.set(0.08, 1.18, 0);
  addCelMesh(turret, new THREE.CylinderGeometry(0.68, 0.78, 0.64, 12), m.hull, m.ink, { y: 0.32 });
  addCelMesh(turret, createBeveledBoxGeo(0.72, 0.42, 0.92, 0.05), m.accent, m.ink, { x: -0.58, y: 0.34 });
  addCelMesh(turret, new THREE.CylinderGeometry(0.22, 0.25, 0.16, 8), m.accent, m.ink, { x: -0.18, y: 0.7, z: 0.16 });
  const gunPivot = new THREE.Group();
  gunPivot.position.set(0.64, 0.34, 0);
  const bGeo = new THREE.CylinderGeometry(0.058, 0.088, 2.18, 8);
  bGeo.rotateZ(-Math.PI / 2);
  const barrel = addCelMesh(gunPivot, bGeo, m.dark, m.ink, { x: 1.02 });
  barrel.name = 'barrel';
  const muzzle = new THREE.Object3D();
  muzzle.position.set(1.12, 0, 0);
  barrel.add(muzzle);
  const fx = createBarrelFxRig(muzzle, 0.8, 0xffc857);
  turret.add(gunPivot);
  const whip = createWhipAntenna(1.15, m.dark, 0xf5b041);
  whip.position.set(-0.62, 0.56, -0.32);
  turret.add(whip);
  hull.name = 'hull';
  hull.add(turret);
  g.userData.weaponAnchors = { combatClass: 'tank', muzzleAnchor: muzzle };

  return (t: number) => {
    tracks.update(t, 1.38);
    applyChassisSuspension(hull, t, 0.8, 1.0);
    const scan = evalTurretScan(t, 0.5, 0.36, 0.05, 0.05);
    const fire = evalFiringCycle(t, 2.5, 0.15, 0.25, 0.18);
    const sway = evalWhipAntennaSway(t, 0.5, 0.13);
    turret.rotation.y = scan.yawY;
    gunPivot.rotation.z = scan.elevZ;
    barrel.position.x = 1.02 - fire.recoilOffset;
    fx.update(fire);
    whip.rotation.z = sway.rotZ;
    whip.rotation.x = sway.rotX;
  };
}

function buildHalftrackScout(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 4.7, 2.5, 0.52);
  const hull = new THREE.Group();
  g.add(hull);
  const bodyGeo = createSideExtrudeProfile(
    [
      [-1.78, 0.38],
      [1.76, 0.38],
      [1.82, 0.88],
      [1.1, 1.04],
      [0.65, 1.28],
      [-1.78, 1.18],
    ],
    1.52,
    true,
  );
  addCelMesh(hull, bodyGeo, m.hull, m.ink, { edgeDeg: 22 });
  addCelMesh(hull, createBeveledBoxGeo(1.88, 0.34, 0.14, 0.02), m.accent, m.ink, { x: -0.78, y: 1.24, z: 0.7 });
  addCelMesh(hull, createBeveledBoxGeo(1.88, 0.34, 0.14, 0.02), m.accent, m.ink, { x: -0.78, y: 1.24, z: -0.7 });
  // Pintle MG
  const mg = new THREE.Group();
  mg.name = 'turret';
  mg.position.set(0.32, 1.32, 0);
  const mgBarrel = addCelMesh(mg, new THREE.CylinderGeometry(0.032, 0.038, 0.9, 6), m.dark, m.ink, { x: 0.36, y: 0.14, rz: Math.PI / 2 });
  mgBarrel.name = 'barrel';
  const mgMuzzle = new THREE.Object3D();
  mgMuzzle.position.set(0.84, 0.14, 0);
  mg.add(mgMuzzle);
  hull.name = 'hull';
  hull.add(mg);

  // Spinning front wheels
  const wheels = addPolishedWheels(g, [1.38], 0.86, 0.38, 0.24, m.dark, m.accent, m.ink);
  // Real crawling rear tracks!
  const rearTracks = createStandardTrackPair({
    lengthX: 2.02,
    heightY: 0.58,
    trackWidthZ: 0.38,
    halfTrackSpreadZ: 0.86,
    trackDarkMat: m.dark,
    trackAltMat: m.trackAlt,
    wheelMat: m.accent,
    ink: m.ink,
    linkCount: 16,
    defaultSpeed: 1.45,
    wheelCount: 3,
  });
  rearTracks.group.position.x = -0.82;
  if (rearTracks.group.children[0]) rearTracks.group.children[0].name = 'leftTrack';
  if (rearTracks.group.children[1]) rearTracks.group.children[1].name = 'rightTrack';
  g.add(rearTracks.group);
  g.userData.weaponAnchors = { combatClass: 'ifv', muzzleAnchor: mgMuzzle };

  return (t: number) => {
    wheels.update(t, 1.45);
    rearTracks.update(t, 1.45);
    applyChassisSuspension(hull, t, 0.5, 1.1);
    mg.rotation.y = Math.sin(t * 1.1) * 0.65;
  };
}

function buildBaileyBridgeSpan(g: THREE.Group, m: MatSet): (t: number) => void {
  addContactShadow(g, 5.4, 2.9, 0.44);
  addCelMesh(g, createBeveledBoxGeo(4.85, 0.22, 2.25, 0.03), m.timber, m.ink, { y: 0.26 });
  addCelMesh(g, createBeveledBoxGeo(0.64, 0.3, 2.58, 0.04), m.concrete, m.ink, { x: -2.18, y: 0.15 });
  addCelMesh(g, createBeveledBoxGeo(0.64, 0.3, 2.58, 0.04), m.concrete, m.ink, { x: 2.18, y: 0.15 });
  for (const sz of [-1.08, 1.08]) {
    addCelMesh(g, createBeveledBoxGeo(4.62, 0.15, 0.16, 0.02), m.dark, m.ink, { y: 1.26, z: sz });
    addCelMesh(g, createBeveledBoxGeo(4.62, 0.15, 0.16, 0.02), m.dark, m.ink, { y: 0.36, z: sz });
    for (let i = -2; i <= 2; i++) {
      addCelMesh(g, createBeveledBoxGeo(0.12, 0.94, 0.13, 0.015), m.accent, m.ink, { x: i * 1.04, y: 0.81, z: sz });
      if (i < 2) {
        addCelMesh(g, createBeveledBoxGeo(1.36, 0.09, 0.09, 0.012), m.dark, m.ink, {
          x: i * 1.04 + 0.52,
          y: 0.81,
          z: sz,
          rz: i % 2 === 0 ? 0.72 : -0.72,
        });
      }
    }
  }
  return () => {};
}

function buildAmmoCrateStack(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 2.1, 1.8, 0x3b352c, m.ink);
  addCelMesh(g, createBeveledBoxGeo(0.96, 0.44, 0.58, 0.03), m.timber, m.ink, { x: -0.32, y: 0.22, z: 0.32 });
  addCelMesh(g, createBeveledBoxGeo(0.96, 0.44, 0.58, 0.03), m.timber, m.ink, { x: 0.32, y: 0.22, z: -0.32 });
  addCelMesh(g, createBeveledBoxGeo(0.58, 0.44, 0.96, 0.03), m.hull, m.ink, { x: -0.46, y: 0.22, z: -0.2 });
  addCelMesh(g, createBeveledBoxGeo(0.88, 0.4, 0.54, 0.03), m.hull, m.ink, { y: 0.64, z: 0.08, ry: 0.22 });
  addCelMesh(g, new THREE.BoxGeometry(0.18, 0.42, 0.56), m.emissive, m.ink, { x: 0.12, y: 0.64, z: 0.08, ry: 0.22, edgeDeg: 50 });
  return () => {};
}

function buildFieldRadioTent(g: THREE.Group, m: MatSet): (t: number) => void {
  addCelPad(g, 3.6, 3.1, 0x38342d, m.ink);
  const tentGeo = createSideExtrudeProfile(
    [
      [-1.08, 0],
      [1.08, 0],
      [1.08, 0.96],
      [0, 1.98],
      [-1.08, 0.96],
    ],
    2.55,
    true,
    0.04,
    0.03,
  );
  tentGeo.rotateY(Math.PI / 2);
  addCelMesh(g, tentGeo, m.hull, m.ink, { edgeDeg: 24 });
  addCelMesh(g, createBeveledBoxGeo(0.14, 1.05, 0.92, 0.02), m.dark, m.ink, { x: 1.3, y: 0.52 });
  const whip = createWhipAntenna(1.9, m.dark, 0xfbbf24);
  whip.position.set(1.06, 0.92, 0.92);
  g.add(whip);
  const beacon = addCelMesh(g, new THREE.SphereGeometry(0.08, 8, 6), m.emissive, m.ink, { x: 1.06, y: 2.86, z: 0.92, edgeDeg: 50 });
  return (t: number) => {
    const sway = evalWhipAntennaSway(t, 1.7, 0.1);
    whip.rotation.z = sway.rotZ;
    whip.rotation.x = sway.rotX;
    beacon.scale.setScalar(0.8 + evalBeaconPulse(t, 4.0) * 0.35);
  };
}

export function createWw1Ww2Asset(
  kind: Ww1Ww2AssetKind,
  opts?: V44AssetOptions,
): V44AssetHandle {
  const group = new THREE.Group();
  group.name = `v44_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 'ww1_trench_bay_duckboard': update = buildWw1TrenchBay(group, mats); break;
    case 'ww1_mark_v_rhomboid_tank': update = buildWw1MarkVTank(group, mats); monumentalEligible = true; break;
    case 'ww1_field_howitzer_18pdr': update = buildWw1Howitzer18pdr(group, mats); break;
    case 'ww1_observation_periscope_post': update = buildWw1ObservationPost(group, mats); break;
    case 'ww1_biplane_sopwith': update = buildWw1BiplaneSopwith(group, mats); break;
    case 'ww2_regelbau_612_casemate': update = buildRegelbau612(group, mats); monumentalEligible = true; break;
    case 'ww2_tobruk_mg_pit': update = buildTobrukMgPit(group, mats); break;
    case 'ww2_dragons_teeth_row': update = buildDragonsTeethRow(group, mats); break;
    case 'ww2_flak_88_emplacement': update = buildFlak88Emplacement(group, mats); monumentalEligible = true; break;
    case 'ww2_belgian_gate_obstacle': update = buildBelgianGate(group, mats); break;
    case 'ww2_sherman_silhouette': update = buildShermanSilhouette(group, mats); monumentalEligible = true; break;
    case 'ww2_halftrack_scout': update = buildHalftrackScout(group, mats); break;
    case 'ww2_bailey_bridge_span': update = buildBaileyBridgeSpan(group, mats); break;
    case 'ww2_ammo_crate_stack': update = buildAmmoCrateStack(group, mats); break;
    case 'ww2_field_radio_tent': update = buildFieldRadioTent(group, mats); break;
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
