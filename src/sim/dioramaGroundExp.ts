import * as THREE from 'three';
import {
  CamoPresetId,
  DIORAMA_INK_HEX,
  disposeSeaAssetGroup,
  resolveCamoPalette,
  Vec3Tuple,
} from './dioramaSeaAssets';
import type { GroundAssetRefs } from './dioramaGroundAssets';
import {
  createBarrelFxRig,
  createContactShadowPad,
  createWhipAntenna,
  evalChassisSuspension,
  evalFiringCycle,
  evalWheelSpin,
  evalWhipAntennaSway,
  makeCelToonMaterial,
} from './dioramaMotionRig';

export type GroundExpKind =
  | 'ifv_tracked'
  | 'sam_launcher'
  | 'rocket_artillery'
  | 'air_defense_spaag'
  | 'supply_convoy_truck'
  | 'ballistic_missile_tel'
  | 'bridge_span'
  | 'power_plant_cooling_tower'
  | 'airfield_hangar';

export interface GroundExpResult {
  kind: GroundExpKind;
  group: THREE.Group;
  refs: GroundAssetRefs;
  weaponAnchor: THREE.Object3D;
  forwardAnchor: Vec3Tuple;
  aftAnchor: Vec3Tuple;
  groundSlots: THREE.Vector3[];
  setCamo: (presetName: CamoPresetId) => void;
  update: (t: number) => void;
}

export const disposeGroundExpGroup = disposeSeaAssetGroup;

interface GroundExpMats {
  hull: THREE.MeshToonMaterial;
  hullLight: THREE.MeshToonMaterial;
  deck: THREE.MeshToonMaterial;
  accent: THREE.MeshToonMaterial;
  viewport: THREE.MeshToonMaterial;
  rubber: THREE.MeshToonMaterial;
  headlight: THREE.MeshBasicMaterial;
  brakeLight: THREE.MeshBasicMaterial;
  beacon: THREE.MeshBasicMaterial;
  inkEdges: THREE.LineBasicMaterial;
}

function createMaterials(camo: CamoPresetId): GroundExpMats {
  const palette = resolveCamoPalette(camo);
  const hullColor = new THREE.Color(palette.hull);
  const hullLightColor = hullColor.clone().lerp(new THREE.Color(0xffffff), 0.16);
  const deckColor = new THREE.Color(palette.deck);
  const accentColor = new THREE.Color(palette.accent);

  return {
    hull: makeCelToonMaterial(hullColor),
    hullLight: makeCelToonMaterial(hullLightColor),
    deck: makeCelToonMaterial(deckColor),
    accent: makeCelToonMaterial(accentColor, {
      emissive: accentColor,
      emissiveIntensity: 0.18,
    }),
    viewport: makeCelToonMaterial(0x0c1824, {
      emissive: 0x10283d,
      emissiveIntensity: 0.3,
    }),
    rubber: makeCelToonMaterial(0x1a2026),
    headlight: new THREE.MeshBasicMaterial({ color: 0xffe8b0 }),
    brakeLight: new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    beacon: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    inkEdges: new THREE.LineBasicMaterial({
      color: DIORAMA_INK_HEX,
      transparent: true,
      opacity: 0.94,
    }),
  };
}

function applyCamoToMats(mats: GroundExpMats, camo: CamoPresetId): void {
  const palette = resolveCamoPalette(camo);
  const hullColor = new THREE.Color(palette.hull);
  const hullLightColor = hullColor.clone().lerp(new THREE.Color(0xffffff), 0.14);
  const deckColor = new THREE.Color(palette.deck);
  const accentColor = new THREE.Color(palette.accent);

  mats.hull.color.copy(hullColor);
  mats.hullLight.color.copy(hullLightColor);
  mats.deck.color.copy(deckColor);
  mats.accent.color.copy(accentColor);
  mats.accent.emissive.copy(accentColor);
}

function addOutlinedMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  edgeMaterial: THREE.LineBasicMaterial,
  thresholdAngle = 22,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const edgesGeo = new THREE.EdgesGeometry(geometry, thresholdAngle);
  const edges = new THREE.LineSegments(edgesGeo, edgeMaterial);
  edges.userData.excludeFromBounds = true;
  mesh.add(edges);
  parent.add(mesh);
  return mesh;
}

function createSideExtrude(
  pointsXY: readonly [number, number][],
  widthZ: number,
  bevel = true,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  pointsXY.forEach(([x, y], idx) => {
    if (idx === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: widthZ,
    bevelEnabled: bevel,
    bevelThickness: bevel ? 0.03 : 0,
    bevelSize: bevel ? 0.025 : 0,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -widthZ * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function addTrackedChassis(
  group: THREE.Group,
  mats: GroundExpMats,
  lengthScale = 1.0,
  widthOffset = 0.74,
): THREE.Group[] {
  const trackProfile: [number, number][] = [
    [-1.72 * lengthScale, 0.22],
    [-1.48 * lengthScale, 0.0],
    [1.52 * lengthScale, 0.0],
    [1.82 * lengthScale, 0.28],
    [1.82 * lengthScale, 0.54],
    [1.48 * lengthScale, 0.66],
    [-1.54 * lengthScale, 0.66],
    [-1.72 * lengthScale, 0.48],
  ];
  const trackGeo = createSideExtrude(trackProfile, 0.34, false);
  const skirtGeo = createSideExtrude(
    [
      [-1.7 * lengthScale, 0.34],
      [1.72 * lengthScale, 0.34],
      [1.72 * lengthScale, 0.7],
      [-1.7 * lengthScale, 0.7],
    ],
    0.08,
    true,
  );
  const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.36, 10);
  wheelGeo.rotateX(Math.PI / 2);
  const lugGeo = new THREE.BoxGeometry(0.28, 0.06, 0.39);
  const wheels: THREE.Group[] = [];

  for (const signZ of [-1, 1] as const) {
    const track = addOutlinedMesh(group, trackGeo, mats.rubber, mats.inkEdges, 24);
    track.position.set(0, 0, signZ * widthOffset);

    const skirt = addOutlinedMesh(group, skirtGeo, mats.deck, mats.inkEdges, 24);
    skirt.position.set(0, 0, signZ * (widthOffset + 0.19));

    for (let w = -2; w <= 2; w++) {
      const wg = new THREE.Group();
      wg.position.set(w * 0.64 * lengthScale, 0.23, signZ * widthOffset);
      addOutlinedMesh(wg, wheelGeo, mats.hullLight, mats.inkEdges, 28);
      addOutlinedMesh(wg, lugGeo, mats.deck, mats.inkEdges, 28);
      group.add(wg);
      wheels.push(wg);
    }
  }
  return wheels;
}

/**
 * 1. createIfvTracked(camo)
 * Tracked Infantry Fighting Vehicle (BMP / Bradley silhouette) resting flush at y = 0,
 * +X strictly forward, rotating turret + autocannon + side ATGM twin pod + weaponAnchor.
 */
export function createIfvTracked(camo: CamoPresetId = 'olive_drab'): GroundExpResult {
  const mats = createMaterials(camo);
  const group = new THREE.Group();

  group.add(createContactShadowPad(4.45, 2.55, 0.54));

  const roadWheels = addTrackedChassis(group, mats, 0.96, 0.74);

  const chassisPivot = new THREE.Group();
  group.add(chassisPivot);

  // Segmented hull side-skirt armor panels along port & starboard tracks
  const ifvSkirtGeo = new THREE.BoxGeometry(0.62, 0.28, 0.07);
  for (const signZ of [-1, 1] as const) {
    for (let s = 0; s < 5; s++) {
      const panel = addOutlinedMesh(chassisPivot, ifvSkirtGeo, mats.deck, mats.inkEdges, 22);
      panel.position.set(-1.32 + s * 0.68, 0.56, signZ * 0.98);
    }
  }

  // Sloped IFV hull with sharp front trim vane (+X) and troop compartment rear (-X)
  const hullGeo = createSideExtrude(
    [
      [-1.68, 0.32],
      [1.46, 0.32],
      [1.92, 0.68],
      [1.56, 0.94],
      [0.42, 1.06],
      [-1.64, 1.06],
    ],
    1.16,
    true,
  );
  addOutlinedMesh(chassisPivot, hullGeo, mats.hull, mats.inkEdges, 22);

  // Driver periscope bay + trim vane
  const driverHoodGeo = new THREE.BoxGeometry(0.46, 0.16, 0.44);
  const driverHood = addOutlinedMesh(chassisPivot, driverHoodGeo, mats.hullLight, mats.inkEdges);
  driverHood.position.set(0.95, 1.02, 0.3);

  const visorGeo = new THREE.BoxGeometry(0.1, 0.11, 0.34);
  const visor = new THREE.Mesh(visorGeo, mats.viewport);
  visor.position.set(1.18, 1.03, 0.3);
  chassisPivot.add(visor);

  // Rear troop ramp door (-X)
  const rampGeo = new THREE.BoxGeometry(0.12, 0.62, 0.88);
  const ramp = addOutlinedMesh(chassisPivot, rampGeo, mats.deck, mats.inkEdges);
  ramp.position.set(-1.68, 0.68, 0);

  // Headlights + rear amber taillights
  const hlGeo = new THREE.BoxGeometry(0.08, 0.1, 0.14);
  for (const sz of [-0.46, 0.46]) {
    const hl = new THREE.Mesh(hlGeo, mats.headlight);
    hl.position.set(1.86, 0.74, sz);
    const bl = new THREE.Mesh(hlGeo, mats.brakeLight);
    bl.position.set(-1.7, 0.82, sz);
    chassisPivot.add(hl, bl);
  }

  // Rotating IFV turret + autocannon + side ATGM pod
  const turret = new THREE.Group();
  turret.position.set(-0.08, 1.08, 0);
  chassisPivot.add(turret);

  const turretBodyGeo = createSideExtrude(
    [
      [-0.64, 0.0],
      [0.62, 0.0],
      [0.72, 0.24],
      [0.42, 0.46],
      [-0.48, 0.46],
      [-0.68, 0.22],
    ],
    0.84,
    true,
  );
  addOutlinedMesh(turret, turretBodyGeo, mats.hullLight, mats.inkEdges, 22);

  // Commander optic cupola
  const opticGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.18, 8);
  const optic = addOutlinedMesh(turret, opticGeo, mats.deck, mats.inkEdges);
  optic.position.set(-0.18, 0.54, 0.22);

  const opticGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.16), mats.viewport);
  opticGlass.position.set(-0.06, 0.56, 0.22);
  turret.add(opticGlass);

  // Rear turret stowage bustle box + canted radio antenna whip
  const bustleGeo = new THREE.BoxGeometry(0.36, 0.28, 0.76);
  const bustle = addOutlinedMesh(turret, bustleGeo, mats.deck, mats.inkEdges);
  bustle.position.set(-0.82, 0.26, 0);

  const whip = createWhipAntenna(1.28, mats.deck, 0xf5b041);
  whip.position.set(-0.62, 0.46, -0.28);
  turret.add(whip);

  // Twin-tube ATGM pod mounted on turret starboard flank (+Z)
  const atgmPodGeo = new THREE.BoxGeometry(0.86, 0.24, 0.3);
  const atgmPod = addOutlinedMesh(turret, atgmPodGeo, mats.deck, mats.inkEdges);
  atgmPod.position.set(0.02, 0.34, 0.58);

  const missileCapGeo = new THREE.ConeGeometry(0.07, 0.16, 8);
  missileCapGeo.rotateZ(-Math.PI / 2);
  for (const dz of [-0.07, 0.07]) {
    const cap = addOutlinedMesh(turret, missileCapGeo, mats.accent, mats.inkEdges, 26);
    cap.position.set(0.49, 0.34, 0.58 + dz);
  }

  // Elevating autocannon + recoil node
  const barrel = new THREE.Group();
  barrel.position.set(0.64, 0.24, 0);
  turret.add(barrel);

  const recoilNode = new THREE.Group();
  barrel.add(recoilNode);

  const mantletGeo = new THREE.BoxGeometry(0.24, 0.2, 0.26);
  addOutlinedMesh(recoilNode, mantletGeo, mats.deck, mats.inkEdges);

  const gunTubeGeo = new THREE.CylinderGeometry(0.045, 0.065, 1.38, 8);
  gunTubeGeo.rotateZ(-Math.PI / 2);
  gunTubeGeo.translate(0.74, 0, 0);
  addOutlinedMesh(recoilNode, gunTubeGeo, mats.deck, mats.inkEdges, 26);

  const muzzleGeo = new THREE.BoxGeometry(0.16, 0.11, 0.11);
  muzzleGeo.translate(1.44, 0, 0);
  addOutlinedMesh(recoilNode, muzzleGeo, mats.hullLight, mats.inkEdges);

  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(1.54, 0, 0);
  recoilNode.add(weaponAnchor);

  const barrelFx = createBarrelFxRig(weaponAnchor, 0.72, 0xffd166);

  const update = (t: number) => {
    const susp = evalChassisSuspension(t, 0.9, 1.0);
    const fire = evalFiringCycle(t, 0.36, 0.0, 0.12, 0.11);
    const sway = evalWhipAntennaSway(t, 0.9, 0.15);
    const spin = evalWheelSpin(t, 2.5, 0.22);

    chassisPivot.position.y = susp.bounceY;
    chassisPivot.rotation.z = susp.pitchZ + fire.recoilOffset * 0.04;
    chassisPivot.rotation.x = susp.rollX;

    turret.rotation.y = Math.sin(t * 0.72) * 0.32;
    barrel.rotation.z = 0.08 + Math.sin(t * 1.15) * 0.07;
    recoilNode.position.x = -fire.recoilOffset;
    barrelFx.update(fire);

    whip.rotation.z = sway.rotZ;
    whip.rotation.x = sway.rotX;
    for (let i = 0; i < roadWheels.length; i++) roadWheels[i].rotation.z = spin;
  };
  update(0);

  return {
    kind: 'ifv_tracked',
    group,
    refs: { turret, barrel, recoilNode },
    weaponAnchor,
    forwardAnchor: [1.92, 0.54, 0],
    aftAnchor: [-1.72, 0.68, 0],
    groundSlots: [
      new THREE.Vector3(-2.35, 0, 0.48),
      new THREE.Vector3(-2.35, 0, -0.48),
    ],
    setCamo: (preset) => applyCamoToMats(mats, preset),
    update,
  };
}

/**
 * 2. createSamLauncher(camo)
 * Mobile Tracked SAM TELAR (Buk / Akash silhouette) with rotating turntable,
 * tilting 4-missile canister rack (`barrel`), spinning tracking radar (`dishNode`),
 * and `weaponAnchor` at the missile canister tips.
 */
export function createSamLauncher(camo: CamoPresetId = 'olive_drab'): GroundExpResult {
  const mats = createMaterials(camo);
  const group = new THREE.Group();

  group.add(createContactShadowPad(4.65, 2.65, 0.54));

  const roadWheels = addTrackedChassis(group, mats, 1.04, 0.78);

  const chassisPivot = new THREE.Group();
  group.add(chassisPivot);

  // Armored carrier chassis
  const hullGeo = createSideExtrude(
    [
      [-1.84, 0.32],
      [1.7, 0.32],
      [1.96, 0.66],
      [1.72, 0.98],
      [-1.82, 0.98],
    ],
    1.24,
    true,
  );
  addOutlinedMesh(chassisPivot, hullGeo, mats.hull, mats.inkEdges, 22);

  // Forward armored crew visor
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.92), mats.viewport);
  visor.position.set(1.86, 0.84, 0);
  chassisPivot.add(visor);

  const hlGeo = new THREE.BoxGeometry(0.08, 0.1, 0.14);
  for (const sz of [-0.48, 0.48]) {
    const hl = new THREE.Mesh(hlGeo, mats.headlight);
    hl.position.set(1.94, 0.64, sz);
    const bl = new THREE.Mesh(hlGeo, mats.brakeLight);
    bl.position.set(-1.84, 0.78, sz);
    chassisPivot.add(hl, bl);
  }

  // Rotating SAM Launcher Turret
  const turret = new THREE.Group();
  turret.position.set(-0.22, 1.0, 0);
  chassisPivot.add(turret);

  const baseRingGeo = new THREE.CylinderGeometry(0.66, 0.74, 0.24, 10);
  addOutlinedMesh(turret, baseRingGeo, mats.deck, mats.inkEdges, 24);

  const trunnionGeo = new THREE.BoxGeometry(0.95, 0.44, 0.98);
  const trunnion = addOutlinedMesh(turret, trunnionGeo, mats.hullLight, mats.inkEdges);
  trunnion.position.set(-0.08, 0.32, 0);

  // Front tracking radar dish (`dishNode`)
  const dishNode = new THREE.Group();
  dishNode.position.set(0.56, 0.44, 0);
  turret.add(dishNode);

  const radarBarGeo = new THREE.CylinderGeometry(0.28, 0.32, 0.24, 8);
  radarBarGeo.rotateZ(-Math.PI / 2);
  addOutlinedMesh(dishNode, radarBarGeo, mats.hull, mats.inkEdges, 24);

  const emitterFace = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.04, 10), mats.accent);
  emitterFace.rotation.z = -Math.PI / 2;
  emitterFace.position.set(0.13, 0, 0);
  dishNode.add(emitterFace);

  // Tilting 4-missile canister rack (`barrel`)
  const barrel = new THREE.Group();
  barrel.position.set(-0.1, 0.56, 0);
  turret.add(barrel);

  const cradleGeo = new THREE.BoxGeometry(1.75, 0.16, 1.18);
  const cradle = addOutlinedMesh(barrel, cradleGeo, mats.deck, mats.inkEdges);
  cradle.position.set(0.12, 0.06, 0);

  const canisterGeo = new THREE.CylinderGeometry(0.13, 0.13, 2.25, 10);
  canisterGeo.rotateZ(-Math.PI / 2);
  const noseGeo = new THREE.ConeGeometry(0.12, 0.34, 10);
  noseGeo.rotateZ(-Math.PI / 2);

  const offsetsZ = [-0.45, -0.15, 0.15, 0.45];
  offsetsZ.forEach((zOff) => {
    const can = addOutlinedMesh(barrel, canisterGeo, mats.hullLight, mats.inkEdges, 24);
    can.position.set(0.2, 0.26, zOff);

    const nose = addOutlinedMesh(barrel, noseGeo, mats.accent, mats.inkEdges, 26);
    nose.position.set(1.48, 0.26, zOff);
  });

  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(1.66, 0.26, 0);
  barrel.add(weaponAnchor);

  const whip = createWhipAntenna(1.15, mats.deck, 0x38bdf8);
  whip.position.set(-0.48, 0.56, -0.42);
  turret.add(whip);

  const launchFx = createBarrelFxRig(weaponAnchor, 0.95, 0xffaa33);

  const update = (t: number) => {
    const susp = evalChassisSuspension(t, 1.8, 0.72);
    const fire = evalFiringCycle(t, 3.2, 0.8, 0.08, 0.34);
    const sway = evalWhipAntennaSway(t, 1.8, 0.11);
    const spin = evalWheelSpin(t, 1.5, 0.22);

    chassisPivot.position.y = susp.bounceY;
    chassisPivot.rotation.z = susp.pitchZ;
    chassisPivot.rotation.x = susp.rollX;

    turret.rotation.y = Math.sin(t * 0.55) * 0.42;
    barrel.rotation.z = 0.46 + Math.sin(t * 0.85) * 0.16;
    dishNode.rotation.y = Math.sin(t * 2.2) * 0.35;
    launchFx.update(fire);
    whip.rotation.z = sway.rotZ;
    whip.rotation.x = sway.rotX;
    for (let i = 0; i < roadWheels.length; i++) roadWheels[i].rotation.z = spin;
  };
  update(0);

  return {
    kind: 'sam_launcher',
    group,
    refs: { turret, barrel, dishNode },
    weaponAnchor,
    forwardAnchor: [1.96, 0.58, 0],
    aftAnchor: [-1.84, 0.72, 0],
    groundSlots: [
      new THREE.Vector3(-2.45, 0, 0.55),
      new THREE.Vector3(-2.45, 0, -0.55),
    ],
    setCamo: (preset) => applyCamoToMats(mats, preset),
    update,
  };
}

/**
 * 3. createRocketArtillery(camo)
 * 6x6 MLRS Rocket Artillery Truck (Pinaka / HIMARS silhouette) resting flush at y = 0,
 * rotating launcher base (`turret`), elevating 12-tube cellular rocket pod (`barrel`),
 * and `weaponAnchor` at pod face.
 */
export function createRocketArtillery(camo: CamoPresetId = 'desert_tan'): GroundExpResult {
  const mats = createMaterials(camo);
  const group = new THREE.Group();

  // 6 chamfered heavy off-road wheels resting at y = 0
  const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12);
  tireGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.32, 8);
  hubGeo.rotateX(Math.PI / 2);

  for (const ax of [-1.42, -0.45, 1.38]) {
    for (const sz of [-0.78, 0.78]) {
      const tire = addOutlinedMesh(group, tireGeo, mats.rubber, mats.inkEdges, 26);
      tire.position.set(ax, 0.42, sz);
      const hub = addOutlinedMesh(group, hubGeo, mats.hullLight, mats.inkEdges, 26);
      hub.position.set(ax, 0.42, sz);
    }
  }

  // Ladder chassis frame + rear stabilizer jacks
  const frameGeo = new THREE.BoxGeometry(3.85, 0.22, 1.18);
  const frame = addOutlinedMesh(group, frameGeo, mats.deck, mats.inkEdges);
  frame.position.set(0, 0.56, 0);

  const bumperGeo = new THREE.BoxGeometry(0.2, 0.24, 1.56);
  const bumper = addOutlinedMesh(group, bumperGeo, mats.deck, mats.inkEdges);
  bumper.position.set(2.0, 0.54, 0);

  // Armored forward cab (+X)
  const cabGeo = createSideExtrude(
    [
      [0.64, 0.68],
      [1.98, 0.68],
      [2.02, 1.12],
      [1.76, 1.66],
      [0.64, 1.66],
    ],
    1.44,
    true,
  );
  addOutlinedMesh(group, cabGeo, mats.hull, mats.inkEdges, 22);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 1.24), mats.viewport);
  windshield.position.set(1.89, 1.34, 0);
  windshield.rotation.z = 0.24;
  group.add(windshield);

  const hlGeo = new THREE.BoxGeometry(0.08, 0.11, 0.16);
  for (const sz of [-0.54, 0.54]) {
    const hl = new THREE.Mesh(hlGeo, mats.headlight);
    hl.position.set(2.02, 0.88, sz);
    const bl = new THREE.Mesh(hlGeo, mats.brakeLight);
    bl.position.set(-1.94, 0.6, sz);
    group.add(hl, bl);
  }

  // Rotating MLRS launcher pedestal (`turret`) + elevating 12-tube pod (`barrel`)
  const turret = new THREE.Group();
  turret.position.set(-0.85, 0.7, 0);
  group.add(turret);

  const pedGeo = new THREE.CylinderGeometry(0.52, 0.6, 0.22, 10);
  addOutlinedMesh(turret, pedGeo, mats.deck, mats.inkEdges, 24);

  const barrel = new THREE.Group();
  barrel.position.set(0, 0.38, 0);
  turret.add(barrel);

  const recoilNode = new THREE.Group();
  barrel.add(recoilNode);

  // Armored rocket launcher box pod + cellular tube openings
  const podBoxGeo = new THREE.BoxGeometry(2.1, 0.72, 1.36);
  addOutlinedMesh(recoilNode, podBoxGeo, mats.hullLight, mats.inkEdges, 22);

  const podCapGeo = new THREE.BoxGeometry(0.08, 0.66, 1.28);
  const frontFace = addOutlinedMesh(recoilNode, podCapGeo, mats.deck, mats.inkEdges);
  frontFace.position.set(1.06, 0, 0);

  const tubeTipGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.14, 8);
  tubeTipGeo.rotateZ(-Math.PI / 2);
  for (let row = -1; row <= 1; row++) {
    for (let col = -1.5; col <= 1.5; col += 1) {
      const tip = addOutlinedMesh(recoilNode, tubeTipGeo, mats.accent, mats.inkEdges, 28);
      tip.position.set(1.12, row * 0.2, col * 0.32);
    }
  }

  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(1.22, 0, 0);
  recoilNode.add(weaponAnchor);

  const update = (t: number) => {
    turret.rotation.y = Math.sin(t * 0.5) * 0.28;
    barrel.rotation.z = 0.44 + Math.sin(t * 0.75) * 0.12;
    const kick = Math.max(0, Math.sin(t * 14.0));
    recoilNode.position.x = -0.05 * Math.pow(kick, 6);
  };
  update(0);

  return {
    kind: 'rocket_artillery',
    group,
    refs: { turret, barrel, recoilNode },
    weaponAnchor,
    forwardAnchor: [2.04, 0.88, 0],
    aftAnchor: [-1.96, 0.64, 0],
    groundSlots: [
      new THREE.Vector3(-2.55, 0, 0.58),
      new THREE.Vector3(-2.55, 0, -0.58),
    ],
    setCamo: (preset) => applyCamoToMats(mats, preset),
    update,
  };
}

/**
 * 4. createAirDefenseSpaag(camo)
 * Self-Propelled Anti-Aircraft Gun (Shilka / Gepard silhouette) resting at y = 0,
 * twin rapid-fire autocannons (`barrel` + `recoilNode`), spinning search radar (`dishNode`),
 * and `weaponAnchor` centered between the twin muzzles.
 */
export function createAirDefenseSpaag(camo: CamoPresetId = 'urban_grey'): GroundExpResult {
  const mats = createMaterials(camo);
  const group = new THREE.Group();

  group.add(createContactShadowPad(4.45, 2.65, 0.54));

  const roadWheels = addTrackedChassis(group, mats, 0.96, 0.76);

  const chassisPivot = new THREE.Group();
  group.add(chassisPivot);

  // Low armored SPAAG hull
  const hullGeo = createSideExtrude(
    [
      [-1.7, 0.32],
      [1.54, 0.32],
      [1.82, 0.66],
      [1.42, 0.94],
      [-1.68, 0.94],
    ],
    1.22,
    true,
  );
  addOutlinedMesh(chassisPivot, hullGeo, mats.hull, mats.inkEdges, 22);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.72), mats.viewport);
  visor.position.set(1.66, 0.8, 0);
  chassisPivot.add(visor);

  const hlGeo = new THREE.BoxGeometry(0.08, 0.1, 0.14);
  for (const sz of [-0.46, 0.46]) {
    const hl = new THREE.Mesh(hlGeo, mats.headlight);
    hl.position.set(1.78, 0.64, sz);
    const bl = new THREE.Mesh(hlGeo, mats.brakeLight);
    bl.position.set(-1.7, 0.76, sz);
    chassisPivot.add(hl, bl);
  }

  // Wide SPAAG turret
  const turret = new THREE.Group();
  turret.position.set(-0.08, 0.96, 0);
  chassisPivot.add(turret);

  const turretGeo = createSideExtrude(
    [
      [-0.74, 0.0],
      [0.64, 0.0],
      [0.72, 0.36],
      [0.32, 0.56],
      [-0.64, 0.56],
      [-0.78, 0.3],
    ],
    1.12,
    true,
  );
  addOutlinedMesh(turret, turretGeo, mats.hullLight, mats.inkEdges, 22);

  // Spinning dorsal search radar dish (`dishNode`)
  const dishNode = new THREE.Group();
  dishNode.position.set(-0.42, 0.62, 0);
  turret.add(dishNode);

  const mastGeo = new THREE.CylinderGeometry(0.1, 0.14, 0.3, 8);
  const mast = addOutlinedMesh(dishNode, mastGeo, mats.deck, mats.inkEdges);
  mast.position.set(0, 0.14, 0);

  const dishGeo = new THREE.BoxGeometry(0.16, 0.36, 0.92);
  const dish = addOutlinedMesh(dishNode, dishGeo, mats.hull, mats.inkEdges, 20);
  dish.position.set(0, 0.38, 0);

  const dishAccent = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.84), mats.accent);
  dishAccent.position.set(0.02, 0.38, 0);
  dishNode.add(dishAccent);

  // Twin side-mounted elevating autocannons (`barrel` + `recoilNode`)
  const barrel = new THREE.Group();
  barrel.position.set(0.46, 0.3, 0);
  turret.add(barrel);

  const recoilNode = new THREE.Group();
  barrel.add(recoilNode);

  const podGeo = new THREE.BoxGeometry(0.44, 0.24, 0.24);
  const gunTubeGeo = new THREE.CylinderGeometry(0.042, 0.058, 1.48, 8);
  gunTubeGeo.rotateZ(-Math.PI / 2);
  gunTubeGeo.translate(0.76, 0, 0);

  const flashConeGeo = new THREE.CylinderGeometry(0.068, 0.045, 0.16, 8);
  flashConeGeo.rotateZ(-Math.PI / 2);
  flashConeGeo.translate(1.52, 0, 0);

  for (const sz of [-0.66, 0.66]) {
    const pod = addOutlinedMesh(recoilNode, podGeo, mats.deck, mats.inkEdges);
    pod.position.set(0, 0, sz);

    const tube = addOutlinedMesh(recoilNode, gunTubeGeo, mats.deck, mats.inkEdges, 26);
    tube.position.set(0, 0, sz);

    const cone = addOutlinedMesh(recoilNode, flashConeGeo, mats.accent, mats.inkEdges, 26);
    cone.position.set(0, 0, sz);
  }

  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(1.62, 0, 0);
  recoilNode.add(weaponAnchor);

  const muzzleL = new THREE.Object3D();
  muzzleL.position.set(1.62, 0, -0.66);
  recoilNode.add(muzzleL);
  const muzzleR = new THREE.Object3D();
  muzzleR.position.set(1.62, 0, 0.66);
  recoilNode.add(muzzleR);
  const fxL = createBarrelFxRig(muzzleL, 0.62, 0xffc857);
  const fxR = createBarrelFxRig(muzzleR, 0.62, 0xffc857);

  const whip = createWhipAntenna(1.18, mats.deck, 0xf5b041);
  whip.position.set(-0.62, 0.56, -0.45);
  turret.add(whip);

  const update = (t: number) => {
    const susp = evalChassisSuspension(t, 2.7, 0.9);
    const fireL = evalFiringCycle(t, 0.24, 0.0, 0.09, 0.09);
    const fireR = evalFiringCycle(t, 0.24, 0.12, 0.09, 0.09);
    const sway = evalWhipAntennaSway(t, 2.7, 0.13);
    const spin = evalWheelSpin(t, 2.1, 0.22);

    chassisPivot.position.y = susp.bounceY;
    chassisPivot.rotation.z = susp.pitchZ + (fireL.recoilOffset + fireR.recoilOffset) * 0.02;
    chassisPivot.rotation.x = susp.rollX;

    dishNode.rotation.y = t * 3.8;
    turret.rotation.y = Math.sin(t * 0.95) * 0.55;
    barrel.rotation.z = 0.52 + Math.sin(t * 1.4) * 0.24;
    recoilNode.position.x = -Math.max(fireL.recoilOffset, fireR.recoilOffset);
    fxL.update(fireL);
    fxR.update(fireR);
    whip.rotation.z = sway.rotZ;
    whip.rotation.x = sway.rotX;
    for (let i = 0; i < roadWheels.length; i++) roadWheels[i].rotation.z = spin;
  };
  update(0);

  return {
    kind: 'air_defense_spaag',
    group,
    refs: { turret, barrel, recoilNode, dishNode },
    weaponAnchor,
    forwardAnchor: [1.82, 0.56, 0],
    aftAnchor: [-1.72, 0.64, 0],
    groundSlots: [
      new THREE.Vector3(-2.3, 0, 0.48),
      new THREE.Vector3(-2.3, 0, -0.48),
    ],
    setCamo: (preset) => applyCamoToMats(mats, preset),
    update,
  };
}

/**
 * 5. createSupplyConvoyTruck(camo)
 * 6x6 military cargo/fuel flatbed truck with canvas canopy ribs, cab windshield glow slit,
 * wheel arches, spinning wheels in update(t), strictly y = 0 and +X forward.
 */
export function createSupplyConvoyTruck(camo: CamoPresetId = 'olive_drab'): GroundExpResult {
  const mats = createMaterials(camo);
  const group = new THREE.Group();

  group.add(createContactShadowPad(5.45, 2.55, 0.5));

  // Chassis ladder rails
  const frame = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(4.5, 0.24, 1.32),
    mats.deck,
    mats.inkEdges,
  );
  frame.position.set(-0.08, 0.56, 0);

  // 6 spinning wheels resting flush at y = 0 (radius = 0.38)
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.33, 6);
  hubGeo.rotateX(Math.PI / 2);
  const archGeo = new THREE.BoxGeometry(0.92, 0.16, 0.4);
  const wheels: THREE.Group[] = [];
  const axleXs = [1.45, -0.58, -1.58];
  for (const ax of axleXs) {
    for (const sz of [-0.76, 0.76]) {
      const wGroup = new THREE.Group();
      wGroup.position.set(ax, 0.38, sz);
      addOutlinedMesh(wGroup, wheelGeo, mats.rubber, mats.inkEdges, 26);
      addOutlinedMesh(wGroup, hubGeo, mats.hullLight, mats.inkEdges, 26);
      group.add(wGroup);
      wheels.push(wGroup);

      const arch = addOutlinedMesh(group, archGeo, mats.deck, mats.inkEdges);
      arch.position.set(ax, 0.82, sz);
    }
  }

  // Forward armored cab (+X) with windshield glow slit, headlights & bumper
  const cabGeo = createSideExtrude(
    [
      [0.62, 0.68],
      [2.12, 0.68],
      [2.26, 1.18],
      [1.82, 1.88],
      [0.62, 1.88],
    ],
    1.56,
    true,
  );
  addOutlinedMesh(group, cabGeo, mats.hull, mats.inkEdges, 22);

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.34, 1.24),
    mats.headlight,
  );
  windshield.position.set(2.04, 1.48, 0);
  windshield.rotation.z = 0.56;
  group.add(windshield);

  const bumper = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(0.24, 0.28, 1.72),
    mats.deck,
    mats.inkEdges,
  );
  bumper.position.set(2.26, 0.62, 0);

  const lampGeo = new THREE.BoxGeometry(0.08, 0.12, 0.18);
  for (const sz of [-0.56, 0.56]) {
    const hl = new THREE.Mesh(lampGeo, mats.headlight);
    hl.position.set(2.28, 0.9, sz);
    const bl = new THREE.Mesh(lampGeo, mats.brakeLight);
    bl.position.set(-2.36, 0.72, sz);
    group.add(hl, bl);
  }

  // Rear flatbed cargo bay with ribbed arched canvas canopy
  const bed = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(2.92, 0.24, 1.66),
    mats.deck,
    mats.inkEdges,
  );
  bed.position.set(-0.9, 0.8, 0);

  const canopyGeo = createSideExtrude(
    [
      [-2.32, 0.92],
      [0.52, 0.92],
      [0.52, 1.68],
      [0.24, 2.02],
      [-2.04, 2.02],
      [-2.32, 1.68],
    ],
    1.58,
    true,
  );
  addOutlinedMesh(group, canopyGeo, mats.hullLight, mats.inkEdges, 22);

  // Exterior structural canopy ribs
  const ribGeo = new THREE.BoxGeometry(0.1, 1.12, 1.68);
  for (let r = 0; r < 5; r++) {
    const rib = addOutlinedMesh(group, ribGeo, mats.deck, mats.inkEdges, 24);
    rib.position.set(-2.04 + r * 0.58, 1.48, 0);
  }

  // Side fuel/supply drums
  const drumGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.52, 8);
  drumGeo.rotateZ(Math.PI / 2);
  for (const sz of [-0.88, 0.88]) {
    const drum = addOutlinedMesh(group, drumGeo, mats.accent, mats.inkEdges, 24);
    drum.position.set(0.18, 0.62, sz);
  }

  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(2.35, 1.1, 0);
  group.add(weaponAnchor);

  const update = (t: number) => {
    for (const w of wheels) {
      w.rotation.z = -t * 5.2;
    }
  };
  update(0);

  return {
    kind: 'supply_convoy_truck',
    group,
    refs: {},
    weaponAnchor,
    forwardAnchor: [2.35, 0.72, 0],
    aftAnchor: [-2.4, 0.72, 0],
    groundSlots: [
      new THREE.Vector3(-3.0, 0, 0.55),
      new THREE.Vector3(-3.0, 0, -0.55),
    ],
    setCamo: (preset) => applyCamoToMats(mats, preset),
    update,
  };
}

/**
 * 6. createBallisticMissileTel(camo)
 * Heavy 8x8 mobile transporter-erector-launcher with raising/lowering missile canister tube.
 * `weaponAnchor` sits at the elevating canister tip. Flush at y = 0, +X strictly forward.
 */
export function createBallisticMissileTel(camo: CamoPresetId = 'olive_drab'): GroundExpResult {
  const mats = createMaterials(camo);
  const group = new THREE.Group();

  // Heavy elongated contact shadow pad under 8x8 TEL
  group.add(createContactShadowPad(7.1, 3.0, 0.58));

  // 8 large spinning off-road tires flush at y = 0 (radius = 0.42)
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.37, 6);
  hubGeo.rotateX(Math.PI / 2);
  const lugGeo = new THREE.BoxGeometry(0.38, 0.06, 0.39);
  const wheels: THREE.Group[] = [];
  for (const ax of [2.15, 0.72, -0.88, -2.28]) {
    for (const sz of [-0.94, 0.94]) {
      const wg = new THREE.Group();
      wg.position.set(ax, 0.42, sz);
      addOutlinedMesh(wg, wheelGeo, mats.rubber, mats.inkEdges, 26);
      addOutlinedMesh(wg, hubGeo, mats.hullLight, mats.inkEdges, 26);
      addOutlinedMesh(wg, lugGeo, mats.deck, mats.inkEdges, 26);
      group.add(wg);
      wheels.push(wg);
    }
  }

  // Stabilizer outrigger jacks resting flush at y = 0
  const jackGeo = new THREE.BoxGeometry(0.24, 0.62, 0.24);
  const padGeo = new THREE.BoxGeometry(0.42, 0.08, 0.42);
  for (const sz of [-1.18, 1.18]) {
    const jack = addOutlinedMesh(group, jackGeo, mats.deck, mats.inkEdges);
    jack.position.set(-2.6, 0.35, sz);
    const pad = addOutlinedMesh(group, padGeo, mats.accent, mats.inkEdges);
    pad.position.set(-2.6, 0.04, sz);
  }

  // Suspended heavy 8x8 spine chassis pivot
  const chassisPivot = new THREE.Group();
  group.add(chassisPivot);

  const chassis = addOutlinedMesh(
    chassisPivot,
    new THREE.BoxGeometry(6.1, 0.34, 1.62),
    mats.deck,
    mats.inkEdges,
  );
  chassis.position.set(-0.05, 0.68, 0);

  // Side armored equipment/generator pods between axles
  const podGeo = new THREE.BoxGeometry(1.18, 0.42, 0.32);
  for (const sz of [-0.98, 0.98]) {
    const pod = addOutlinedMesh(chassisPivot, podGeo, mats.hullLight, mats.inkEdges, 22);
    pod.position.set(-0.08, 0.72, sz);
  }

  // Split twin sloped ExtrudeGeometry armored cabs (+X) framing the missile nose bay
  const slopedCabGeo = createSideExtrude(
    [
      [1.42, 0.76],
      [3.04, 0.76],
      [3.12, 1.18],
      [2.82, 1.72],
      [1.42, 1.72],
    ],
    0.66,
    true,
  );
  const winGeo = new THREE.BoxGeometry(0.08, 0.28, 0.52);
  for (const sz of [-0.56, 0.56]) {
    const cab = addOutlinedMesh(chassisPivot, slopedCabGeo, mats.hull, mats.inkEdges, 22);
    cab.position.set(0, 0, sz);
    const win = new THREE.Mesh(winGeo, mats.viewport);
    win.position.set(2.94, 1.44, sz);
    win.rotation.z = 0.42;
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.2), mats.headlight);
    hl.position.set(3.12, 0.96, sz);
    chassisPivot.add(win, hl);
  }

  // Roof beacon + swaying whip antenna
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.18), mats.beacon);
  beacon.position.set(2.15, 1.8, -0.56);
  chassisPivot.add(beacon);

  const whip = createWhipAntenna(1.36, mats.deck, 0xf5b041);
  whip.position.set(1.62, 1.72, 0.56);
  chassisPivot.add(whip);

  // Rear hinge trunnion cradle
  const trunnion = addOutlinedMesh(
    chassisPivot,
    new THREE.BoxGeometry(0.68, 0.72, 1.18),
    mats.deck,
    mats.inkEdges,
  );
  trunnion.position.set(-2.35, 1.08, 0);

  // Raising/lowering missile launch canister pivot (`barrel`)
  const barrel = new THREE.Group();
  barrel.position.set(-2.35, 1.26, 0);
  chassisPivot.add(barrel);

  const tubeGeo = new THREE.CylinderGeometry(0.38, 0.4, 5.1, 10);
  tubeGeo.rotateZ(-Math.PI / 2);
  const tube = addOutlinedMesh(barrel, tubeGeo, mats.hullLight, mats.inkEdges, 24);
  tube.position.set(2.4, 0.26, 0);

  // Ribbed reinforcement bands along canister
  const bandGeo = new THREE.CylinderGeometry(0.425, 0.425, 0.16, 10);
  bandGeo.rotateZ(-Math.PI / 2);
  for (const bx of [0.35, 1.75, 3.15, 4.45]) {
    const band = addOutlinedMesh(barrel, bandGeo, mats.deck, mats.inkEdges, 24);
    band.position.set(bx, 0.26, 0);
  }

  // Tapered nose cap + rear exhaust bell collar
  const capGeo = new THREE.ConeGeometry(0.4, 0.68, 10);
  capGeo.rotateZ(-Math.PI / 2);
  const cap = addOutlinedMesh(barrel, capGeo, mats.accent, mats.inkEdges, 24);
  cap.position.set(5.26, 0.26, 0);

  const nozzleGeo = new THREE.CylinderGeometry(0.44, 0.34, 0.32, 10);
  nozzleGeo.rotateZ(-Math.PI / 2);
  const nozzle = addOutlinedMesh(barrel, nozzleGeo, mats.deck, mats.inkEdges, 24);
  nozzle.position.set(-0.24, 0.26, 0);

  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(5.6, 0.26, 0);
  barrel.add(weaponAnchor);

  const ignitionFx = createBarrelFxRig(weaponAnchor, 1.35, 0xffaa33);

  const update = (t: number) => {
    const lift = 0.5 - 0.5 * Math.cos(t * 0.72);
    const susp = evalChassisSuspension(t, 3.1, 0.55);
    const sway = evalWhipAntennaSway(t, 3.1, 0.12);
    const spin = evalWheelSpin(t, 0.65, 0.42);
    const fire = evalFiringCycle(t, 4.3, 1.1, 0.04, 0.38);

    chassisPivot.position.y = susp.bounceY * 0.6;
    chassisPivot.rotation.z = susp.pitchZ * 0.5;
    chassisPivot.rotation.x = susp.rollX * 0.5;

    barrel.rotation.z = 0.08 + lift * 1.08;
    ignitionFx.update(lift > 0.72 ? fire : { ...fire, muzzleScale: 0, smokeAlpha: 0 });
    whip.rotation.z = sway.rotZ;
    whip.rotation.x = sway.rotX;
    for (let i = 0; i < wheels.length; i++) wheels[i].rotation.z = spin;
  };
  update(0);

  return {
    kind: 'ballistic_missile_tel',
    group,
    refs: { barrel },
    weaponAnchor,
    forwardAnchor: [3.15, 0.9, 0],
    aftAnchor: [-3.2, 0.9, 0],
    groundSlots: [
      new THREE.Vector3(-3.8, 0, 0.75),
      new THREE.Vector3(-3.8, 0, -0.75),
    ],
    setCamo: (preset) => applyCamoToMats(mats, preset),
    update,
  };
}

/**
 * 7. createBridgeSpan(camo)
 * Concrete/steel truss bridge deck with piers seated flush at y = 0 and polygonOffset lane markings.
 */
export function createBridgeSpan(camo: CamoPresetId = 'urban_grey'): GroundExpResult {
  const mats = createMaterials(camo);
  const group = new THREE.Group();

  const laneMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ec,
    roughness: 0.75,
    metalness: 0.05,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x262e36,
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
  });

  // Two heavy concrete piers + footings seated flush at y = 0
  const footingGeo = new THREE.BoxGeometry(1.45, 0.32, 4.1);
  const pierGeo = new THREE.BoxGeometry(0.95, 1.82, 3.35);
  for (const px of [-3.6, 3.6]) {
    const foot = addOutlinedMesh(group, footingGeo, mats.deck, mats.inkEdges);
    foot.position.set(px, 0.16, 0);
    const pier = addOutlinedMesh(group, pierGeo, mats.hullLight, mats.inkEdges);
    pier.position.set(px, 1.12, 0);
  }

  // Main concrete road deck + dark asphalt top surface
  const deckSlab = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(12.2, 0.42, 3.7),
    mats.hull,
    mats.inkEdges,
  );
  deckSlab.position.set(0, 2.2, 0);

  const asphalt = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(12.16, 0.04, 2.95),
    asphaltMat,
    mats.inkEdges,
    30,
  );
  asphalt.position.set(0, 2.43, 0);

  // Dashed center lane lines + side shoulder lines (polygonOffset)
  const dashGeo = new THREE.BoxGeometry(0.95, 0.014, 0.1);
  for (let i = -5; i <= 5; i++) {
    const dash = new THREE.Mesh(dashGeo, laneMat);
    dash.position.set(i * 1.12, 2.458, 0);
    group.add(dash);
  }
  const edgeLineGeo = new THREE.BoxGeometry(12.0, 0.014, 0.08);
  for (const sz of [-1.26, 1.26]) {
    const edge = new THREE.Mesh(edgeLineGeo, laneMat);
    edge.position.set(0, 2.458, sz);
    group.add(edge);
  }

  // Steel Warren truss portals on both flanks
  const chordGeo = new THREE.BoxGeometry(11.8, 0.16, 0.18);
  const postGeo = new THREE.BoxGeometry(0.16, 1.56, 0.16);
  const diagGeo = new THREE.BoxGeometry(0.12, 2.02, 0.12);
  for (const sz of [-1.72, 1.72]) {
    const topChord = addOutlinedMesh(group, chordGeo, mats.hullLight, mats.inkEdges);
    topChord.position.set(0, 3.92, sz);
    const botChord = addOutlinedMesh(group, chordGeo, mats.deck, mats.inkEdges);
    botChord.position.set(0, 2.48, sz);

    for (let i = 0; i < 6; i++) {
      const px = -5.5 + i * 2.2;
      const post = addOutlinedMesh(group, postGeo, mats.hullLight, mats.inkEdges);
      post.position.set(px, 3.2, sz);
      if (i < 5) {
        const diag = addOutlinedMesh(group, diagGeo, mats.deck, mats.inkEdges);
        diag.position.set(px + 1.1, 3.2, sz);
        diag.rotation.z = i % 2 === 0 ? 0.72 : -0.72;
      }
    }
  }

  // Overhead cross-beams tying port & starboard truss chords
  const tieGeo = new THREE.BoxGeometry(0.18, 0.16, 3.6);
  for (const tx of [-3.3, -1.1, 1.1, 3.3]) {
    const tie = addOutlinedMesh(group, tieGeo, mats.hullLight, mats.inkEdges);
    tie.position.set(tx, 3.92, 0);
  }

  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(0, 2.46, 0);
  group.add(weaponAnchor);

  return {
    kind: 'bridge_span',
    group,
    refs: {},
    weaponAnchor,
    forwardAnchor: [6.1, 2.44, 0],
    aftAnchor: [-6.1, 2.44, 0],
    groundSlots: [],
    setCamo: (preset) => applyCamoToMats(mats, preset),
    update: () => {},
  };
}

/**
 * 8. createPowerPlantCoolingTower(camo)
 * Hyperbolic concrete cooling tower pair with turbine hall block and faint rising steam ring.
 */
export function createPowerPlantCoolingTower(camo: CamoPresetId = 'urban_grey'): GroundExpResult {
  const mats = createMaterials(camo);
  const group = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xaab4be,
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const steamMatA = new THREE.MeshBasicMaterial({
    color: 0xe2eef6,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const steamMatB = steamMatA.clone();

  // Hyperbolic cooling tower Lathe profile seated flush at y = 0
  const profile: THREE.Vector2[] = [];
  const height = 4.9;
  for (let i = 0; i <= 10; i++) {
    const v = i / 10;
    const y = v * height;
    const waist = v - 0.64;
    const r = 1.02 + waist * waist * 1.48;
    profile.push(new THREE.Vector2(r, y));
  }
  const towerGeo = new THREE.LatheGeometry(profile, 14);
  const baseRingGeo = new THREE.CylinderGeometry(1.74, 1.78, 0.24, 14);

  const steamRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; cx: number }> = [];
  const steamGeo = new THREE.TorusGeometry(0.95, 0.22, 6, 14);
  steamGeo.rotateX(Math.PI / 2);

  for (let i = 0; i < 2; i++) {
    const cx = i === 0 ? -1.95 : 1.95;
    const tower = addOutlinedMesh(group, towerGeo, concreteMat, mats.inkEdges, 26);
    tower.position.set(cx, 0, 0.2);
    const base = addOutlinedMesh(group, baseRingGeo, mats.deck, mats.inkEdges, 26);
    base.position.set(cx, 0.12, 0.2);

    const sm = i === 0 ? steamMatA : steamMatB;
    const ring = new THREE.Mesh(steamGeo, sm);
    ring.userData.excludeFromBounds = true;
    ring.position.set(cx, height + 0.4, 0.2);
    group.add(ring);
    steamRings.push({ mesh: ring, mat: sm, cx });
  }

  // Turbine hall block & exhaust stack behind towers
  const hall = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(5.6, 2.05, 2.2),
    mats.hull,
    mats.inkEdges,
  );
  hall.position.set(0, 1.025, -2.35);

  const winStrip = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 0.08), mats.beacon);
  winStrip.position.set(0, 1.42, -1.24);
  group.add(winStrip);

  const stack = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.24, 0.38, 5.4, 8),
    mats.deck,
    mats.inkEdges,
  );
  stack.position.set(3.45, 2.7, -2.3);

  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(-1.95, 4.95, 0.2);
  group.add(weaponAnchor);

  const update = (t: number) => {
    for (let i = 0; i < steamRings.length; i++) {
      const sr = steamRings[i];
      const phase = ((t * 0.28) + i * 0.5) % 1;
      sr.mesh.position.set(sr.cx - phase * 0.45, height + 0.25 + phase * 2.1, 0.2);
      sr.mesh.scale.setScalar(0.85 + phase * 0.85);
      sr.mat.opacity = Math.sin(phase * Math.PI) * 0.36;
    }
  };
  update(0);

  return {
    kind: 'power_plant_cooling_tower',
    group,
    refs: {},
    weaponAnchor,
    forwardAnchor: [3.6, 1.2, 0],
    aftAnchor: [-3.6, 1.2, 0],
    groundSlots: [],
    setCamo: (preset) => applyCamoToMats(mats, preset),
    update,
  };
}

/**
 * 9. createAirfieldHangar(camo)
 * Arched corrugated hardened aircraft shelter (HAS) with open front bay apron (+X),
 * polygonOffset taxi lines, and subtle interior amber light slit.
 */
export function createAirfieldHangar(camo: CamoPresetId = 'urban_grey'): GroundExpResult {
  const mats = createMaterials(camo);
  const group = new THREE.Group();

  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x363e47,
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
  });
  const markMat = new THREE.MeshStandardMaterial({
    color: 0xf5b041,
    roughness: 0.65,
    metalness: 0.08,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x10161c,
    roughness: 0.96,
    metalness: 0.02,
    flatShading: true,
  });

  // Concrete apron slab extending forward (+X), flush at y = 0
  const apron = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(8.8, 0.1, 5.2),
    apronMat,
    mats.inkEdges,
  );
  apron.position.set(1.2, 0.05, 0);

  // Taxiway centerline + threshold chevrons (polygonOffset)
  const centerStripe = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.015, 0.14), markMat);
  centerStripe.position.set(2.9, 0.108, 0);
  group.add(centerStripe);
  for (const sz of [-1.85, 1.85]) {
    const edgeBar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.015, 0.1), markMat);
    edgeBar.position.set(3.6, 0.108, sz);
    group.add(edgeBar);
  }

  // Hollow semi-cylindrical arched shelter shell
  const outerR = 2.48;
  const innerR = 2.08;
  const archShape = new THREE.Shape();
  archShape.absarc(0, 0, outerR, 0, Math.PI, false);
  archShape.lineTo(-innerR, 0);
  archShape.absarc(0, 0, innerR, Math.PI, 0, true);
  archShape.closePath();

  const shellGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 5.4,
    bevelEnabled: false,
    curveSegments: 14,
  });
  shellGeo.rotateY(Math.PI / 2);
  shellGeo.translate(-3.1, 0.1, 0);
  addOutlinedMesh(group, shellGeo, mats.hull, mats.inkEdges, 22);

  // Corrugated reinforcement ribs over arch exterior
  const ribShape = new THREE.Shape();
  ribShape.absarc(0, 0, outerR + 0.12, 0, Math.PI, false);
  ribShape.lineTo(-outerR + 0.02, 0);
  ribShape.absarc(0, 0, outerR - 0.02, Math.PI, 0, true);
  ribShape.closePath();
  const ribGeo = new THREE.ExtrudeGeometry(ribShape, {
    depth: 0.24,
    bevelEnabled: false,
    curveSegments: 14,
  });
  ribGeo.rotateY(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const rib = addOutlinedMesh(group, ribGeo, mats.hullLight, mats.inkEdges, 22);
    rib.position.set(-2.95 + i * 1.0, 0.1, 0);
  }

  // Rear blast wall (-X) + darkened recessed interior backdrop + amber bay light slit
  const rearWallGeo = new THREE.CylinderGeometry(outerR, outerR, 0.28, 16, 1, false, 0, Math.PI);
  rearWallGeo.rotateZ(Math.PI / 2);
  const rearWall = addOutlinedMesh(group, rearWallGeo, mats.deck, mats.inkEdges, 24);
  rearWall.position.set(-3.12, 0.1, 0);

  const bayBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.95, 3.85), interiorMat);
  bayBack.position.set(-2.72, 1.08, 0);
  group.add(bayBack);

  const amberSlit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 2.55), mats.beacon);
  amberSlit.position.set(-2.55, 1.96, 0);
  group.add(amberSlit);

  // Flared front concrete portal cheek walls
  for (const sz of [-2.35, 2.35]) {
    const cheek = addOutlinedMesh(
      group,
      new THREE.BoxGeometry(1.1, 1.55, 0.42),
      mats.deck,
      mats.inkEdges,
    );
    cheek.position.set(2.2, 0.87, sz);
  }

  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(2.3, 1.25, 0);
  group.add(weaponAnchor);

  return {
    kind: 'airfield_hangar',
    group,
    refs: {},
    weaponAnchor,
    forwardAnchor: [5.2, 0.2, 0],
    aftAnchor: [-3.2, 0.8, 0],
    groundSlots: [],
    setCamo: (preset) => applyCamoToMats(mats, preset),
    update: () => {},
  };
}

