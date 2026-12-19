import * as THREE from 'three';
import {
  CamoPresetId,
  DIORAMA_INK_HEX,
  disposeSeaAssetGroup,
  resolveCamoPalette,
  Vec3Tuple,
} from './dioramaSeaAssets';
import type { GroundAssetRefs } from './dioramaGroundAssets';

export type GroundExpKind =
  | 'ifv_tracked'
  | 'sam_launcher'
  | 'rocket_artillery'
  | 'air_defense_spaag';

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
  hull: THREE.MeshStandardMaterial;
  hullLight: THREE.MeshStandardMaterial;
  deck: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  viewport: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  headlight: THREE.MeshBasicMaterial;
  brakeLight: THREE.MeshBasicMaterial;
  beacon: THREE.MeshBasicMaterial;
  inkEdges: THREE.LineBasicMaterial;
}

function createMaterials(camo: CamoPresetId): GroundExpMats {
  const palette = resolveCamoPalette(camo);
  const hullColor = new THREE.Color(palette.hull);
  const hullLightColor = hullColor.clone().lerp(new THREE.Color(0xffffff), 0.14);
  const deckColor = new THREE.Color(palette.deck);
  const accentColor = new THREE.Color(palette.accent);

  return {
    hull: new THREE.MeshStandardMaterial({
      color: hullColor,
      roughness: 0.82,
      metalness: 0.12,
      flatShading: true,
    }),
    hullLight: new THREE.MeshStandardMaterial({
      color: hullLightColor,
      roughness: 0.78,
      metalness: 0.12,
      flatShading: true,
    }),
    deck: new THREE.MeshStandardMaterial({
      color: deckColor,
      roughness: 0.86,
      metalness: 0.1,
      flatShading: true,
    }),
    accent: new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.16,
      roughness: 0.6,
      metalness: 0.14,
      flatShading: true,
    }),
    viewport: new THREE.MeshStandardMaterial({
      color: 0x0c1824,
      emissive: 0x10283d,
      emissiveIntensity: 0.28,
      roughness: 0.26,
      metalness: 0.42,
      flatShading: true,
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: 0x1a2026,
      roughness: 0.92,
      metalness: 0.05,
      flatShading: true,
    }),
    headlight: new THREE.MeshBasicMaterial({ color: 0xffe8b0 }),
    brakeLight: new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    beacon: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    inkEdges: new THREE.LineBasicMaterial({
      color: DIORAMA_INK_HEX,
      transparent: true,
      opacity: 0.9,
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
  const edgesGeo = new THREE.EdgesGeometry(geometry, thresholdAngle);
  const edges = new THREE.LineSegments(edgesGeo, edgeMaterial);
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
): void {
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

  for (const signZ of [-1, 1] as const) {
    const track = addOutlinedMesh(group, trackGeo, mats.rubber, mats.inkEdges, 24);
    track.position.set(0, 0, signZ * widthOffset);

    const skirt = addOutlinedMesh(group, skirtGeo, mats.deck, mats.inkEdges, 24);
    skirt.position.set(0, 0, signZ * (widthOffset + 0.19));

    for (let w = -2; w <= 2; w++) {
      const wheel = addOutlinedMesh(group, wheelGeo, mats.hullLight, mats.inkEdges, 28);
      wheel.position.set(w * 0.64 * lengthScale, 0.23, signZ * widthOffset);
    }
  }
}

/**
 * 1. createIfvTracked(camo)
 * Tracked Infantry Fighting Vehicle (BMP / Bradley silhouette) resting flush at y = 0,
 * +X strictly forward, rotating turret + autocannon + side ATGM twin pod + weaponAnchor.
 */
export function createIfvTracked(camo: CamoPresetId = 'olive_drab'): GroundExpResult {
  const mats = createMaterials(camo);
  const group = new THREE.Group();

  addTrackedChassis(group, mats, 0.96, 0.74);

  // Segmented hull side-skirt armor panels along port & starboard tracks
  const ifvSkirtGeo = new THREE.BoxGeometry(0.62, 0.28, 0.07);
  for (const signZ of [-1, 1] as const) {
    for (let s = 0; s < 5; s++) {
      const panel = addOutlinedMesh(group, ifvSkirtGeo, mats.deck, mats.inkEdges, 22);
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
  addOutlinedMesh(group, hullGeo, mats.hull, mats.inkEdges, 22);

  // Driver periscope bay + trim vane
  const driverHoodGeo = new THREE.BoxGeometry(0.46, 0.16, 0.44);
  const driverHood = addOutlinedMesh(group, driverHoodGeo, mats.hullLight, mats.inkEdges);
  driverHood.position.set(0.95, 1.02, 0.3);

  const visorGeo = new THREE.BoxGeometry(0.1, 0.11, 0.34);
  const visor = new THREE.Mesh(visorGeo, mats.viewport);
  visor.position.set(1.18, 1.03, 0.3);
  group.add(visor);

  // Rear troop ramp door (-X)
  const rampGeo = new THREE.BoxGeometry(0.12, 0.62, 0.88);
  const ramp = addOutlinedMesh(group, rampGeo, mats.deck, mats.inkEdges);
  ramp.position.set(-1.68, 0.68, 0);

  // Headlights + rear amber taillights
  const hlGeo = new THREE.BoxGeometry(0.08, 0.1, 0.14);
  for (const sz of [-0.46, 0.46]) {
    const hl = new THREE.Mesh(hlGeo, mats.headlight);
    hl.position.set(1.86, 0.74, sz);
    const bl = new THREE.Mesh(hlGeo, mats.brakeLight);
    bl.position.set(-1.7, 0.82, sz);
    group.add(hl, bl);
  }

  // Rotating IFV turret + autocannon + side ATGM pod
  const turret = new THREE.Group();
  turret.position.set(-0.08, 1.08, 0);
  group.add(turret);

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

  const whipGeo = new THREE.CylinderGeometry(0.012, 0.018, 1.28, 5);
  const whip = new THREE.Mesh(whipGeo, mats.deck);
  whip.position.set(-0.62, 0.96, -0.28);
  whip.rotation.z = 0.14;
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

  const update = (t: number) => {
    turret.rotation.y = Math.sin(t * 0.72) * 0.32;
    barrel.rotation.z = 0.08 + Math.sin(t * 1.15) * 0.07;
    const burst = Math.max(0, Math.sin(t * 18.0));
    recoilNode.position.x = -0.09 * Math.pow(burst, 4);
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

  addTrackedChassis(group, mats, 1.04, 0.78);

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
  addOutlinedMesh(group, hullGeo, mats.hull, mats.inkEdges, 22);

  // Forward armored crew visor
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.92), mats.viewport);
  visor.position.set(1.86, 0.84, 0);
  group.add(visor);

  const hlGeo = new THREE.BoxGeometry(0.08, 0.1, 0.14);
  for (const sz of [-0.48, 0.48]) {
    const hl = new THREE.Mesh(hlGeo, mats.headlight);
    hl.position.set(1.94, 0.64, sz);
    const bl = new THREE.Mesh(hlGeo, mats.brakeLight);
    bl.position.set(-1.84, 0.78, sz);
    group.add(hl, bl);
  }

  // Rotating SAM Launcher Turret
  const turret = new THREE.Group();
  turret.position.set(-0.22, 1.0, 0);
  group.add(turret);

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

  const update = (t: number) => {
    turret.rotation.y = Math.sin(t * 0.55) * 0.42;
    barrel.rotation.z = 0.46 + Math.sin(t * 0.85) * 0.16;
    dishNode.rotation.y = Math.sin(t * 2.2) * 0.35;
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

  addTrackedChassis(group, mats, 0.96, 0.76);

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
  addOutlinedMesh(group, hullGeo, mats.hull, mats.inkEdges, 22);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.72), mats.viewport);
  visor.position.set(1.66, 0.8, 0);
  group.add(visor);

  const hlGeo = new THREE.BoxGeometry(0.08, 0.1, 0.14);
  for (const sz of [-0.46, 0.46]) {
    const hl = new THREE.Mesh(hlGeo, mats.headlight);
    hl.position.set(1.78, 0.64, sz);
    const bl = new THREE.Mesh(hlGeo, mats.brakeLight);
    bl.position.set(-1.7, 0.76, sz);
    group.add(hl, bl);
  }

  // Wide SPAAG turret
  const turret = new THREE.Group();
  turret.position.set(-0.08, 0.96, 0);
  group.add(turret);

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

  const update = (t: number) => {
    dishNode.rotation.y = t * 3.8;
    turret.rotation.y = Math.sin(t * 0.95) * 0.55;
    barrel.rotation.z = 0.52 + Math.sin(t * 1.4) * 0.24;
    const rapid = Math.max(0, Math.sin(t * 28.0));
    recoilNode.position.x = -0.075 * rapid;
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
