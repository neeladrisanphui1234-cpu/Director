import * as THREE from 'three';
import {
  CAMO_PRESETS,
  CamoPresetId,
  DIORAMA_INK_HEX,
  disposeSeaAssetGroup,
  resolveCamoPalette,
} from './dioramaSeaAssets';
import {
  createBarrelFxRig,
  createContactShadowPad,
  createWhipAntenna,
  evalChassisSuspension,
  evalFiringCycle,
  evalTurretScan,
  evalWheelSpin,
  evalWhipAntennaSway,
  makeCelToonMaterial,
} from './dioramaMotionRig';

export { CAMO_PRESETS };
export type { CamoPresetId };

export type GroundAssetKind =
  | 'tank'
  | 'armored_truck'
  | 'artillery'
  | 'radar_dome'
  | 'bunker';

export interface GroundAssetRefs {
  turret?: THREE.Group;
  barrel?: THREE.Group;
  recoilNode?: THREE.Group;
  dishNode?: THREE.Group;
  beacon?: THREE.Mesh;
}

export interface GroundAssetResult {
  kind?: GroundAssetKind;
  group: THREE.Group;
  refs: GroundAssetRefs;
  weaponAnchor?: THREE.Object3D;
  groundSlots: THREE.Vector3[];
  setCamo: (presetName: CamoPresetId) => void;
  update: (t: number) => void;
}

export const disposeGroundAssetGroup = disposeSeaAssetGroup;

interface GroundMaterialSet {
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

function createGroundMaterials(camo: CamoPresetId): GroundMaterialSet {
  const palette = resolveCamoPalette(camo);
  const hullColor = new THREE.Color(palette.hull);
  const hullLightColor = hullColor.clone().lerp(new THREE.Color(0xffffff), 0.16);
  const deckColor = new THREE.Color(palette.deck);
  const accentColor = new THREE.Color(palette.accent);

  const hull = makeCelToonMaterial(hullColor);
  const hullLight = makeCelToonMaterial(hullLightColor);
  const deck = makeCelToonMaterial(deckColor);
  const accent = makeCelToonMaterial(accentColor, {
    emissive: accentColor,
    emissiveIntensity: 0.16,
  });
  const viewport = makeCelToonMaterial(0x0c1824, {
    emissive: 0x0d2133,
    emissiveIntensity: 0.28,
  });
  const rubber = makeCelToonMaterial(0x1b2229);

  const headlight = new THREE.MeshBasicMaterial({ color: 0xffe8b0 });
  const brakeLight = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const beacon = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const inkEdges = new THREE.LineBasicMaterial({
    color: DIORAMA_INK_HEX,
    transparent: true,
    opacity: 0.94,
  });

  return {
    hull,
    hullLight,
    deck,
    accent,
    viewport,
    rubber,
    headlight,
    brakeLight,
    beacon,
    inkEdges,
  };
}

function applyCamoToMaterialSet(mats: GroundMaterialSet, camo: CamoPresetId): void {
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

/** Add cel-shaded mesh with crisp dark-ink EdgesGeometry overlay (#0b1117) */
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

/** Extrude a vertical side profile in X-Y plane, centered cleanly on Z = 0 */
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

/** Extrude a horizontal planform in X-Z plane from bottomY upward */
function createPlanExtrude(
  pointsXZ: readonly [number, number][],
  heightY: number,
  bottomY: number,
  bevel = true,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  pointsXZ.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: heightY,
    bevelEnabled: bevel,
    bevelThickness: bevel ? 0.025 : 0,
    bevelSize: bevel ? 0.025 : 0,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bottomY, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 1. createTank(camo)
 * Sloped armored hull, angled front glacis, side skirts, chamfered tracks + road wheels at y = 0,
 * rotating `turret`, elevating `barrel` with bore evacuator, `weaponAnchor` at muzzle tip,
 * `groundSlots[]`, amber rear brake lights, and dark viewport slits.
 */
export function createTank(camo: CamoPresetId = 'naval_slate'): GroundAssetResult {
  const mats = createGroundMaterials(camo);
  const group = new THREE.Group();

  // Soft polygonOffset contact shadow pad anchored flush at y = 0.014
  group.add(createContactShadowPad(4.8, 2.75, 0.56));

  // Chamfered left/right track pods resting strictly flush at y = 0.0
  const trackProfile: [number, number][] = [
    [-1.78, 0.22],
    [-1.56, 0.0],
    [1.62, 0.0],
    [1.92, 0.26],
    [1.92, 0.58],
    [1.56, 0.7],
    [-1.62, 0.7],
    [-1.78, 0.52],
  ];
  const trackGeo = createSideExtrude(trackProfile, 0.36, false);
  const roadWheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.38, 10);
  roadWheelGeo.rotateX(Math.PI / 2);
  const wheelHubGeo = new THREE.BoxGeometry(0.32, 0.07, 0.41);
  const roadWheels: THREE.Group[] = [];

  for (const signZ of [-1, 1] as const) {
    const track = addOutlinedMesh(group, trackGeo, mats.rubber, mats.inkEdges, 24);
    track.position.set(0, 0, signZ * 0.76);

    for (let w = 0; w < 5; w++) {
      const wx = -1.32 + w * 0.66;
      const wheelGrp = new THREE.Group();
      wheelGrp.position.set(wx, 0.25, signZ * 0.77);
      addOutlinedMesh(wheelGrp, roadWheelGeo, mats.hull, mats.inkEdges, 26);
      addOutlinedMesh(wheelGrp, wheelHubGeo, mats.deck, mats.inkEdges, 26);
      group.add(wheelGrp);
      roadWheels.push(wheelGrp);
    }
  }

  // Suspended chassis pivot so hull/skirts/turret bob & kick realistically on firing
  const chassisPivot = new THREE.Group();
  group.add(chassisPivot);

  const skirtGeo = createSideExtrude(
    [
      [-1.76, 0.34],
      [1.82, 0.34],
      [1.82, 0.74],
      [-1.76, 0.74],
    ],
    0.08,
    true,
  );
  const eraGeo = new THREE.BoxGeometry(0.5, 0.28, 0.06);
  for (const signZ of [-1, 1] as const) {
    const skirt = addOutlinedMesh(chassisPivot, skirtGeo, mats.deck, mats.inkEdges, 24);
    skirt.position.set(0, 0, signZ * 0.96);

    for (let s = 0; s < 6; s++) {
      const ex = -1.42 + s * 0.56;
      const era = addOutlinedMesh(chassisPivot, eraGeo, mats.hullLight, mats.inkEdges, 22);
      era.position.set(ex, 0.54, signZ * 1.02);
    }
  }

  // Main sloped armored hull with angled front glacis (+X)
  const hullGeo = createSideExtrude(
    [
      [-1.76, 0.32],
      [1.72, 0.32],
      [2.08, 0.54], // nose beak
      [1.36, 0.94], // sloped glacis plate
      [-1.68, 0.94],
      [-1.82, 0.68],
    ],
    1.16,
    true,
  );
  addOutlinedMesh(chassisPivot, hullGeo, mats.hull, mats.inkEdges, 22);

  // Upper glacis ERA bricks + warm headlights
  const glacisEraGeo = new THREE.BoxGeometry(0.28, 0.08, 0.32);
  for (const gz of [-0.34, 0.34]) {
    const ge = addOutlinedMesh(chassisPivot, glacisEraGeo, mats.hullLight, mats.inkEdges, 22);
    ge.position.set(1.66, 0.76, gz);
    ge.rotation.z = -0.5;
  }
  const headGeo = new THREE.BoxGeometry(0.06, 0.09, 0.14);
  for (const signZ of [-0.46, 0.46]) {
    const lamp = new THREE.Mesh(headGeo, mats.headlight);
    lamp.position.set(2.04, 0.66, signZ);
    chassisPivot.add(lamp);
  }

  // Dark driver viewport slit on upper glacis
  const driverSlitGeo = new THREE.BoxGeometry(0.18, 0.08, 0.34);
  const driverSlit = addOutlinedMesh(chassisPivot, driverSlitGeo, mats.viewport, mats.inkEdges);
  driverSlit.position.set(1.36, 0.94, 0);

  // Rear engine grille + stowed external fuel drums + amber brake lights (-X)
  const grilleGeo = new THREE.BoxGeometry(0.75, 0.06, 0.92);
  const grille = addOutlinedMesh(chassisPivot, grilleGeo, mats.deck, mats.inkEdges);
  grille.position.set(-1.18, 0.96, 0);

  const drumGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.56, 8);
  drumGeo.rotateX(Math.PI / 2);
  for (const dz of [-0.34, 0.34]) {
    const drum = addOutlinedMesh(chassisPivot, drumGeo, mats.accent, mats.inkEdges, 24);
    drum.position.set(-1.92, 0.86, dz);
  }

  const brakeGeo = new THREE.BoxGeometry(0.06, 0.1, 0.16);
  for (const signZ of [-0.46, 0.46]) {
    const brake = new THREE.Mesh(brakeGeo, mats.brakeLight);
    brake.position.set(-1.82, 0.74, signZ);
    chassisPivot.add(brake);
  }

  // Rotating `turret` group
  const turret = new THREE.Group();
  turret.position.set(0.08, 0.95, 0);

  const turretRingGeo = new THREE.CylinderGeometry(0.68, 0.74, 0.12, 10);
  const turretRing = addOutlinedMesh(turret, turretRingGeo, mats.deck, mats.inkEdges);
  turretRing.position.set(0, 0.04, 0);

  // Faceted angular turret armor body (wedges forward +X)
  const turretBodyGeo = createPlanExtrude(
    [
      [-0.95, -0.58],
      [0.42, -0.68],
      [1.0, -0.24],
      [1.0, 0.24],
      [0.42, 0.68],
      [-0.95, 0.58],
    ],
    0.46,
    0.08,
    true,
  );
  addOutlinedMesh(turret, turretBodyGeo, mats.hullLight, mats.inkEdges, 22);

  // Cheek smoke grenade dischargers (left/right wedge cheeks)
  const smokeTubeGeo = new THREE.CylinderGeometry(0.045, 0.052, 0.22, 6);
  smokeTubeGeo.rotateZ(-Math.PI / 2);
  for (const signZ of [-1, 1] as const) {
    const st = addOutlinedMesh(turret, smokeTubeGeo, mats.deck, mats.inkEdges, 24);
    st.position.set(0.66, 0.34, signZ * 0.56);
    st.rotation.y = signZ * -0.35;
    st.rotation.z = 0.24;
  }

  // Commander cupola + dark periscope slits + bustle rack
  const cupolaGeo = new THREE.CylinderGeometry(0.22, 0.25, 0.16, 8);
  const cupola = addOutlinedMesh(turret, cupolaGeo, mats.deck, mats.inkEdges);
  cupola.position.set(-0.22, 0.62, -0.24);

  const opticGeo = new THREE.BoxGeometry(0.14, 0.12, 0.18);
  const optic = addOutlinedMesh(turret, opticGeo, mats.viewport, mats.inkEdges);
  optic.position.set(0.56, 0.58, 0.26);

  const bustleGeo = new THREE.BoxGeometry(0.32, 0.28, 0.92);
  const bustle = addOutlinedMesh(turret, bustleGeo, mats.deck, mats.inkEdges);
  bustle.position.set(-1.12, 0.34, 0);

  // Flanking stowage pannier boxes + swaying whip antenna
  const pannierGeo = new THREE.BoxGeometry(0.52, 0.22, 0.14);
  for (const signZ of [-0.66, 0.66]) {
    const pannier = addOutlinedMesh(turret, pannierGeo, mats.hull, mats.inkEdges);
    pannier.position.set(-0.56, 0.32, signZ);
  }
  const whip = createWhipAntenna(1.42, mats.deck, 0xf5b041);
  whip.position.set(-0.92, 0.56, -0.34);
  turret.add(whip);

  // Elevating `barrel` child ref inside turret with sliding `recoilNode`
  const barrel = new THREE.Group();
  barrel.position.set(0.88, 0.32, 0);

  const mantletGeo = new THREE.BoxGeometry(0.3, 0.28, 0.38);
  const mantlet = addOutlinedMesh(barrel, mantletGeo, mats.deck, mats.inkEdges);
  mantlet.position.set(0.05, 0, 0);

  const recoilNode = new THREE.Group();
  barrel.add(recoilNode);

  // Tapered main gun barrel (wider breech -> narrower muzzle)
  const tubeGeo = new THREE.CylinderGeometry(0.056, 0.088, 2.4, 10);
  tubeGeo.rotateZ(-Math.PI / 2);
  const tube = addOutlinedMesh(recoilNode, tubeGeo, mats.hullLight, mats.inkEdges, 28);
  tube.position.set(1.24, 0, 0);

  // Cylindrical bore evacuator sleeve mid-barrel + muzzle tip collar
  const evacGeo = new THREE.CylinderGeometry(0.118, 0.118, 0.44, 10);
  evacGeo.rotateZ(-Math.PI / 2);
  const evac = addOutlinedMesh(recoilNode, evacGeo, mats.deck, mats.inkEdges, 28);
  evac.position.set(1.06, 0, 0);

  const muzzleCollarGeo = new THREE.CylinderGeometry(0.078, 0.072, 0.16, 10);
  muzzleCollarGeo.rotateZ(-Math.PI / 2);
  const muzzleCollar = addOutlinedMesh(recoilNode, muzzleCollarGeo, mats.deck, mats.inkEdges, 28);
  muzzleCollar.position.set(2.44, 0, 0);

  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(2.54, 0, 0);
  recoilNode.add(weaponAnchor);

  const barrelFx = createBarrelFxRig(weaponAnchor, 1.05, 0xffc857);

  turret.add(barrel);
  chassisPivot.add(turret);

  const groundSlots = [
    new THREE.Vector3(-2.35, 0, 0.72),
    new THREE.Vector3(-2.35, 0, -0.72),
    new THREE.Vector3(0.75, 0, 1.52),
  ];

  const update = (t: number) => {
    const susp = evalChassisSuspension(t, 0.4, 1.0);
    const scan = evalTurretScan(t, 0.4, 0.44, 0.085, 0.08);
    const fire = evalFiringCycle(t, 2.2, 0.35, 0.34, 0.24);
    const sway = evalWhipAntennaSway(t, 0.4, 0.14);
    const spin = evalWheelSpin(t, 2.2, 0.24);

    // Recoil pitches chassis nose slightly upward/back for heavy cannon punch
    chassisPivot.position.y = susp.bounceY;
    chassisPivot.rotation.z = susp.pitchZ + fire.recoilOffset * 0.065;
    chassisPivot.rotation.x = susp.rollX;

    turret.rotation.y = scan.yawY;
    barrel.rotation.z = scan.elevZ;
    recoilNode.position.x = -fire.recoilOffset;
    barrelFx.update(fire);

    whip.rotation.z = sway.rotZ + fire.recoilOffset * 0.35;
    whip.rotation.x = sway.rotX;

    for (let i = 0; i < roadWheels.length; i++) {
      roadWheels[i].rotation.z = spin;
    }
  };
  update(0);

  return {
    kind: 'tank',
    group,
    refs: { turret, barrel, recoilNode },
    weaponAnchor,
    groundSlots,
    setCamo: (presetName) => applyCamoToMaterialSet(mats, presetName),
    update,
  };
}

/**
 * 2. createArmoredTruck(camo)
 * 6x6 tactical APC/truck: angled armored cab, recessed dark windshield, beveled cargo/troop bay
 * with structural ribs, wheel arches, 6 chunky tires flush at y = 0, warm headlights (#ffe8b0),
 * spare tire, and groundSlots[] beside/behind the tailgate.
 */
export function createArmoredTruck(camo: CamoPresetId = 'naval_slate'): GroundAssetResult {
  const mats = createGroundMaterials(camo);
  const group = new THREE.Group();

  group.add(createContactShadowPad(4.9, 2.55, 0.5));

  // 6 chunky spinning tires flush at y = 0.0 (radius = 0.38 -> center y = 0.38)
  const tireGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
  tireGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.31, 8);
  hubGeo.rotateX(Math.PI / 2);
  const lugGeo = new THREE.BoxGeometry(0.34, 0.06, 0.33);
  const wheels: THREE.Group[] = [];

  const axleXs = [1.28, -0.52, -1.38];
  for (const ax of axleXs) {
    for (const signZ of [-1, 1] as const) {
      const wg = new THREE.Group();
      wg.position.set(ax, 0.38, signZ * 0.78);
      addOutlinedMesh(wg, tireGeo, mats.rubber, mats.inkEdges, 26);
      addOutlinedMesh(wg, hubGeo, mats.hull, mats.inkEdges, 26);
      addOutlinedMesh(wg, lugGeo, mats.deck, mats.inkEdges, 26);
      group.add(wg);
      wheels.push(wg);
    }
  }

  // Suspended upper chassis/cab/cargo body
  const chassisPivot = new THREE.Group();
  group.add(chassisPivot);

  const chassisGeo = new THREE.BoxGeometry(3.85, 0.18, 0.98);
  const chassis = addOutlinedMesh(chassisPivot, chassisGeo, mats.deck, mats.inkEdges);
  chassis.position.set(-0.05, 0.44, 0);

  // Front armored cab facing +X
  const cabGeo = createSideExtrude(
    [
      [0.64, 0.52],
      [2.05, 0.52],
      [2.05, 1.04], // armored hood/grille
      [1.68, 1.16],
      [1.36, 1.72], // sloped armored windshield brow
      [0.64, 1.72],
    ],
    1.54,
    true,
  );
  addOutlinedMesh(chassisPivot, cabGeo, mats.hullLight, mats.inkEdges, 22);

  // Recessed dark windshield slit
  const windGeo = new THREE.BoxGeometry(0.12, 0.34, 1.24);
  const wind = addOutlinedMesh(chassisPivot, windGeo, mats.viewport, mats.inkEdges);
  wind.position.set(1.52, 1.42, 0);
  wind.rotation.z = 0.48;

  // Front bumper + warm emissive headlights (#ffe8b0)
  const bumperGeo = new THREE.BoxGeometry(0.18, 0.2, 1.66);
  const bumper = addOutlinedMesh(chassisPivot, bumperGeo, mats.deck, mats.inkEdges);
  bumper.position.set(2.06, 0.58, 0);

  const headGeo = new THREE.BoxGeometry(0.06, 0.12, 0.2);
  for (const signZ of [-0.56, 0.56]) {
    const lamp = new THREE.Mesh(headGeo, mats.headlight);
    lamp.position.set(2.08, 0.84, signZ);
    chassisPivot.add(lamp);
  }

  // Beveled troop/cargo bay with structural side ribs
  const bayGeo = createSideExtrude(
    [
      [-1.96, 0.54],
      [0.54, 0.54],
      [0.54, 1.82],
      [0.34, 1.94],
      [-1.76, 1.94],
      [-1.96, 1.8],
    ],
    1.62,
    true,
  );
  addOutlinedMesh(chassisPivot, bayGeo, mats.hull, mats.inkEdges, 22);

  // Vertical structural ribs along bay flanks
  const ribGeo = new THREE.BoxGeometry(0.12, 1.24, 1.7);
  for (let r = 0; r < 4; r++) {
    const rx = -1.62 + r * 0.62;
    const rib = addOutlinedMesh(chassisPivot, ribGeo, mats.deck, mats.inkEdges);
    rib.position.set(rx, 1.22, 0);
  }

  // Swaying whip antenna atop cab
  const whip = createWhipAntenna(1.18, mats.deck, 0xf5b041);
  whip.position.set(0.76, 1.72, -0.62);
  chassisPivot.add(whip);

  // Wheel arch guards cleanly mounted over front & rear bogies
  const archGeo = new THREE.BoxGeometry(0.88, 0.14, 0.34);
  for (const signZ of [-1, 1] as const) {
    const frontArch = addOutlinedMesh(chassisPivot, archGeo, mats.deck, mats.inkEdges);
    frontArch.position.set(1.28, 0.86, signZ * 0.82);

    const rearArch = addOutlinedMesh(
      chassisPivot,
      new THREE.BoxGeometry(1.78, 0.14, 0.34),
      mats.deck,
      mats.inkEdges,
    );
    rearArch.position.set(-0.95, 0.86, signZ * 0.82);
  }

  // Spare tire mounted cleanly on rear tailgate (-X) + amber tail lights
  const spareGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
  spareGeo.rotateZ(Math.PI / 2);
  const spare = addOutlinedMesh(chassisPivot, spareGeo, mats.rubber, mats.inkEdges, 26);
  spare.position.set(-2.08, 1.08, 0.38);

  const tailLampGeo = new THREE.BoxGeometry(0.06, 0.1, 0.16);
  for (const signZ of [-0.62, 0.62]) {
    const tl = new THREE.Mesh(tailLampGeo, mats.brakeLight);
    tl.position.set(-1.98, 0.72, signZ);
    chassisPivot.add(tl);
  }

  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(0.98, 1.84, 0);
  chassisPivot.add(weaponAnchor);

  const groundSlots = [
    new THREE.Vector3(-2.55, 0, 0.48),
    new THREE.Vector3(-2.55, 0, -0.48),
    new THREE.Vector3(-0.35, 0, 1.38),
  ];

  const update = (t: number) => {
    const susp = evalChassisSuspension(t, 1.3, 0.85);
    const spin = evalWheelSpin(t, 2.8, 0.38);
    const sway = evalWhipAntennaSway(t, 1.3, 0.11);
    chassisPivot.position.y = susp.bounceY;
    chassisPivot.rotation.z = susp.pitchZ;
    chassisPivot.rotation.x = susp.rollX;
    for (let i = 0; i < wheels.length; i++) wheels[i].rotation.z = spin;
    whip.rotation.z = sway.rotZ;
    whip.rotation.x = sway.rotX;
  };
  update(0);

  return {
    kind: 'armored_truck',
    group,
    refs: {},
    weaponAnchor,
    groundSlots,
    setCamo: (presetName) => applyCamoToMaterialSet(mats, presetName),
    update,
  };
}

/**
 * 3. createArtillery(camo)
 * Field howitzer: splayed rear stabilizer trails with spades flush at y = 0,
 * wheeled carriage at y = 0, armored gun shield, elevating `barrel` + sliding `recoilNode`
 * for firing kick, `weaponAnchor` at muzzle tip, and `groundSlots[]` for loader crew.
 */
export function createArtillery(camo: CamoPresetId = 'naval_slate'): GroundAssetResult {
  const mats = createGroundMaterials(camo);
  const group = new THREE.Group();

  // Two carriage wheels flush at y = 0 (radius = 0.44 -> center y = 0.44)
  const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.24, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const wheelHubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.28, 8);
  wheelHubGeo.rotateX(Math.PI / 2);

  for (const signZ of [-1, 1] as const) {
    const wheel = addOutlinedMesh(group, wheelGeo, mats.rubber, mats.inkEdges, 26);
    wheel.position.set(0.28, 0.44, signZ * 0.96);

    const hub = addOutlinedMesh(group, wheelHubGeo, mats.hull, mats.inkEdges, 26);
    hub.position.set(0.28, 0.44, signZ * 0.96);
  }

  // Main axle & carriage turntable bed
  const axleGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.92, 8);
  axleGeo.rotateX(Math.PI / 2);
  const axle = addOutlinedMesh(group, axleGeo, mats.deck, mats.inkEdges);
  axle.position.set(0.28, 0.44, 0);

  const carriageGeo = new THREE.BoxGeometry(0.76, 0.36, 0.88);
  const carriage = addOutlinedMesh(group, carriageGeo, mats.hull, mats.inkEdges);
  carriage.position.set(0.22, 0.62, 0);

  // Twin splayed stabilizer trails angling down to spade shoes resting at y = 0.0
  const trailLen = 2.45;
  const trailGeo = new THREE.BoxGeometry(trailLen, 0.14, 0.16);
  const spadeGeo = new THREE.BoxGeometry(0.32, 0.22, 0.34);

  for (const signZ of [-1, 1] as const) {
    const trailPivot = new THREE.Group();
    trailPivot.position.set(0.05, 0.56, signZ * 0.28);
    trailPivot.rotation.y = signZ * 0.36;
    trailPivot.rotation.z = 0.19; // slopes downward toward -X rear ground

    const trail = addOutlinedMesh(trailPivot, trailGeo, mats.hull, mats.inkEdges);
    trail.position.set(-trailLen * 0.5, 0, 0);
    group.add(trailPivot);

    // Grounded recoil spade pad strictly at y = 0.0..0.22
    const spade = addOutlinedMesh(group, spadeGeo, mats.deck, mats.inkEdges);
    spade.position.set(-2.12, 0.11, signZ * 1.12);
  }

  // Sloped armored gun shield mounted forward of trunnions
  const shieldGeo = createSideExtrude(
    [
      [0.42, 0.46],
      [0.64, 0.46],
      [0.48, 1.38],
      [0.32, 1.38],
    ],
    1.56,
    true,
  );
  addOutlinedMesh(group, shieldGeo, mats.hullLight, mats.inkEdges, 22);

  // Elevating `barrel` group + sliding `recoilNode` child
  const barrel = new THREE.Group();
  barrel.position.set(0.26, 0.88, 0);

  const cradleGeo = new THREE.BoxGeometry(0.95, 0.22, 0.32);
  const cradle = addOutlinedMesh(barrel, cradleGeo, mats.deck, mats.inkEdges);
  cradle.position.set(0.18, 0, 0);

  const recoilNode = new THREE.Group();

  const breechGeo = new THREE.BoxGeometry(0.46, 0.28, 0.28);
  const breech = addOutlinedMesh(recoilNode, breechGeo, mats.deck, mats.inkEdges);
  breech.position.set(-0.22, 0.06, 0);

  const tubeGeo = new THREE.CylinderGeometry(0.065, 0.092, 2.55, 10);
  tubeGeo.rotateZ(-Math.PI / 2);
  const tube = addOutlinedMesh(recoilNode, tubeGeo, mats.hullLight, mats.inkEdges, 28);
  tube.position.set(1.24, 0.08, 0);

  // Perforated muzzle brake at +X tip
  const brakeGeo = new THREE.BoxGeometry(0.28, 0.18, 0.24);
  const brake = addOutlinedMesh(recoilNode, brakeGeo, mats.deck, mats.inkEdges);
  brake.position.set(2.58, 0.08, 0);

  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(2.74, 0.08, 0);
  recoilNode.add(weaponAnchor);

  const barrelFx = createBarrelFxRig(weaponAnchor, 1.25, 0xffb347);

  barrel.add(recoilNode);
  group.add(barrel);

  // Soft polygonOffset contact shadow pad under carriage & trails
  const shadow = createContactShadowPad(4.6, 3.0, 0.48);
  shadow.position.x = -0.55;
  group.add(shadow);

  const groundSlots = [
    new THREE.Vector3(-1.35, 0, 0.64),
    new THREE.Vector3(-1.35, 0, -0.64),
    new THREE.Vector3(-2.15, 0, 0.0),
  ];

  const update = (t: number) => {
    const fire = evalFiringCycle(t, 2.0, 0.0, 0.46, 0.28);
    barrel.rotation.z = 0.28 + Math.sin(t * 0.95) * 0.14 + fire.recoilOffset * 0.08;
    recoilNode.position.x = -fire.recoilOffset;
    barrelFx.update(fire);
  };
  update(0);

  return {
    kind: 'artillery',
    group,
    refs: { barrel, recoilNode },
    weaponAnchor,
    groundSlots,
    setCamo: (presetName) => applyCamoToMaterialSet(mats, presetName),
    update,
  };
}

/**
 * 4. createRadarDome(camo, options?)
 * Reinforced octagonal base plinth at y = 0, fenced collar, upper platform with BOTH
 * a faceted geodesic dome mesh and rotating parabolic `dishNode` ref (mode: 'dome' | 'dish'),
 * blinking red aviation beacon driven deterministically by f(t), and side ladder/hatch.
 */
export function createRadarDome(
  camo: CamoPresetId = 'naval_slate',
  options: { mode?: 'dome' | 'dish' } = {},
): GroundAssetResult {
  const mats = createGroundMaterials(camo);
  const group = new THREE.Group();

  group.add(createContactShadowPad(4.1, 4.1, 0.46));

  // Reinforced octagonal concrete/armor base plinth strictly at y = 0.0..0.76
  const baseGeo = new THREE.CylinderGeometry(1.42, 1.62, 0.76, 8);
  const base = addOutlinedMesh(group, baseGeo, mats.hull, mats.inkEdges, 22);
  base.position.set(0, 0.38, 0);

  // Upper deck collar platform
  const collarGeo = new THREE.CylinderGeometry(1.48, 1.48, 0.12, 8);
  const collar = addOutlinedMesh(group, collarGeo, mats.deck, mats.inkEdges, 22);
  collar.position.set(0, 0.82, 0);

  // Octagonal perimeter safety railing on upper platform
  const railPts: number[] = [];
  const railR = 1.42;
  const railY0 = 0.88;
  const railY1 = 1.18;
  for (let i = 0; i < 8; i++) {
    const a0 = (i * Math.PI) / 4 + Math.PI / 8;
    const a1 = ((i + 1) * Math.PI) / 4 + Math.PI / 8;
    const x0 = Math.cos(a0) * railR;
    const z0 = Math.sin(a0) * railR;
    const x1 = Math.cos(a1) * railR;
    const z1 = Math.sin(a1) * railR;
    railPts.push(x0, railY1, z0, x1, railY1, z1);
    railPts.push(x0, railY0, z0, x0, railY1, z0);
  }
  const railGeo = new THREE.BufferGeometry();
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPts, 3));
  group.add(new THREE.LineSegments(railGeo, mats.inkEdges));

  // Side steel service hatch (+X/+Z flank) & ladder rungs flush from y = 0.0 to y = 0.88
  const hatchGeo = new THREE.BoxGeometry(0.14, 0.56, 0.44);
  const hatch = addOutlinedMesh(group, hatchGeo, mats.deck, mats.inkEdges);
  hatch.position.set(1.44, 0.32, 0);

  const ladderRailGeo = new THREE.BoxGeometry(0.05, 0.88, 0.05);
  for (const rz of [-0.18, 0.18]) {
    const lr = addOutlinedMesh(group, ladderRailGeo, mats.accent, mats.inkEdges);
    lr.position.set(-1.54, 0.44, rz);
  }
  const rungGeo = new THREE.BoxGeometry(0.04, 0.04, 0.36);
  for (let r = 0; r < 4; r++) {
    const rung = addOutlinedMesh(group, rungGeo, mats.accent, mats.inkEdges);
    rung.position.set(-1.54, 0.18 + r * 0.2, 0);
  }

  // Faceted geodesic dome mesh (low-poly icosahedron sitting on upper collar)
  const domePedestalGeo = new THREE.CylinderGeometry(0.92, 1.02, 0.22, 8);
  const domePedestal = addOutlinedMesh(group, domePedestalGeo, mats.deck, mats.inkEdges);
  domePedestal.position.set(0, 0.98, 0);

  const domeGeo = new THREE.IcosahedronGeometry(0.96, 1);
  const domeMesh = addOutlinedMesh(group, domeGeo, mats.hullLight, mats.inkEdges, 22);
  domeMesh.position.set(0, 1.68, 0);

  // Rotating parabolic `dishNode` ref (mounted atop pedestal/collar; visible alongside/above or as main in 'dish' mode)
  const dishNode = new THREE.Group();
  dishNode.position.set(0, 1.68, 0);

  const dishMastGeo = new THREE.CylinderGeometry(0.1, 0.14, 0.95, 8);
  const dishMast = addOutlinedMesh(dishNode, dishMastGeo, mats.deck, mats.inkEdges);
  dishMast.position.set(0, 0.2, 0);

  // Faceted parabolic radar reflector opening strictly +X
  const dishReflectorGeo = new THREE.CylinderGeometry(0.68, 0.18, 0.28, 10, 1, false);
  dishReflectorGeo.rotateZ(-Math.PI / 2);
  const dishReflector = addOutlinedMesh(dishNode, dishReflectorGeo, mats.hullLight, mats.inkEdges, 24);
  dishReflector.position.set(0.18, 0.72, 0);

  const feedHornGeo = new THREE.CylinderGeometry(0.03, 0.04, 0.44, 6);
  feedHornGeo.rotateZ(-Math.PI / 2);
  const feedHorn = addOutlinedMesh(dishNode, feedHornGeo, mats.accent, mats.inkEdges);
  feedHorn.position.set(0.45, 0.72, 0);

  group.add(dishNode);

  // Toggle dome vs dish visibility cleanly based on mode ('dome' keeps dome + upper rotating IFF/dish bar!)
  const activeMode = options.mode ?? 'dome';
  if (activeMode === 'dish') {
    domeMesh.visible = false;
    dishNode.position.set(0, 1.32, 0);
  } else {
    // In 'dome' mode: dome encloses center while compact IFF/parabolic dish spins cleanly atop dome apex
    domeMesh.visible = true;
    dishNode.position.set(0, 2.38, 0);
    dishNode.scale.setScalar(0.65);
  }

  // Blinking red aviation beacon at apex
  const beaconGeo = new THREE.SphereGeometry(0.09, 8, 8);
  const beacon = new THREE.Mesh(beaconGeo, mats.beacon);
  beacon.position.set(0, activeMode === 'dish' ? 2.48 : 3.06, 0);
  group.add(beacon);

  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(0.95, 1.75, 0);
  group.add(weaponAnchor);

  const groundSlots = [
    new THREE.Vector3(1.85, 0, 0.48),
    new THREE.Vector3(-1.85, 0, -0.48),
  ];

  return {
    kind: 'radar_dome',
    group,
    refs: { dishNode, beacon },
    weaponAnchor,
    groundSlots,
    setCamo: (presetName) => applyCamoToMaterialSet(mats, presetName),
    update: (t) => {
      dishNode.rotation.y = t * 1.45;
      // Deterministic aviation beacon blink (sharp pulse + subtle glow)
      const blink = Math.sin(t * 5.2) > 0.15 ? 1.0 : 0.25;
      mats.beacon.color.setRGB(blink, 0.12 * blink, 0.12 * blink);
    },
  };
}

/**
 * 5. createBunker(camo)
 * Low-profile reinforced concrete pillbox: battered angled walls flush at y = 0,
 * dark recessed horizontal firing slit facing +X, roof sandbag parapet rim,
 * short comms antenna, `weaponAnchor` inside firing slit, and `groundSlots[]` for defenders.
 */
export function createBunker(camo: CamoPresetId = 'naval_slate'): GroundAssetResult {
  const mats = createGroundMaterials(camo);
  const group = new THREE.Group();

  group.add(createContactShadowPad(4.2, 4.2, 0.5));

  // Battered concrete octagonal pillbox resting strictly flush at y = 0.0..1.24
  const pillboxGeo = new THREE.CylinderGeometry(1.38, 1.78, 1.24, 8);
  pillboxGeo.rotateY(Math.PI / 8); // align flat face squarely toward +X
  const pillbox = addOutlinedMesh(group, pillboxGeo, mats.hull, mats.inkEdges, 22);
  pillbox.position.set(0, 0.62, 0);

  // Thick overhang concrete roof slab
  const roofGeo = new THREE.CylinderGeometry(1.52, 1.44, 0.22, 8);
  roofGeo.rotateY(Math.PI / 8);
  const roof = addOutlinedMesh(group, roofGeo, mats.hullLight, mats.inkEdges, 22);
  roof.position.set(0, 1.32, 0);

  // Dark recessed horizontal firing slit facing strictly +X
  const embrasureFrameGeo = new THREE.BoxGeometry(0.32, 0.34, 1.18);
  const embrasureFrame = addOutlinedMesh(group, embrasureFrameGeo, mats.deck, mats.inkEdges);
  embrasureFrame.position.set(1.34, 0.84, 0);

  const firingSlitGeo = new THREE.BoxGeometry(0.18, 0.18, 0.96);
  const firingSlit = addOutlinedMesh(group, firingSlitGeo, mats.viewport, mats.inkEdges);
  firingSlit.position.set(1.44, 0.84, 0);

  // Rear armored entrance blast wall & recessed door (-X)
  const rearEntryGeo = new THREE.BoxGeometry(0.42, 0.96, 0.82);
  const rearEntry = addOutlinedMesh(group, rearEntryGeo, mats.deck, mats.inkEdges);
  rearEntry.position.set(-1.42, 0.48, 0);

  // Low-poly sandbag parapet rim seated cleanly around roof perimeter
  const bagGeo = new THREE.BoxGeometry(0.58, 0.16, 0.26);
  const bagRadius = 1.24;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const bag = addOutlinedMesh(group, bagGeo, mats.deck, mats.inkEdges, 24);
    bag.position.set(Math.cos(a) * bagRadius, 1.5, Math.sin(a) * bagRadius);
    bag.rotation.y = -a + Math.PI / 2;
  }

  // Short comms antenna mast at rear roof (-X)
  const mastBaseGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.2, 6);
  const mastBase = addOutlinedMesh(group, mastBaseGeo, mats.deck, mats.inkEdges);
  mastBase.position.set(-0.78, 1.52, -0.42);

  const whipGeo = new THREE.CylinderGeometry(0.02, 0.03, 0.98, 6);
  const whip = addOutlinedMesh(group, whipGeo, mats.accent, mats.inkEdges);
  whip.position.set(-0.78, 2.08, -0.42);

  // weaponAnchor strictly centered inside the +X firing slit
  const weaponAnchor = new THREE.Object3D();
  weaponAnchor.position.set(1.46, 0.84, 0);
  group.add(weaponAnchor);

  const groundSlots = [
    new THREE.Vector3(0.45, 0, 1.98),
    new THREE.Vector3(0.45, 0, -1.98),
    new THREE.Vector3(-2.05, 0, 0.0),
  ];

  return {
    kind: 'bunker',
    group,
    refs: {},
    weaponAnchor,
    groundSlots,
    setCamo: (presetName) => applyCamoToMaterialSet(mats, presetName),
    update: (t) => {
      // Subtle deterministic comms antenna wind sway
      whip.rotation.z = Math.sin(t * 2.4) * 0.04;
    },
  };
}
