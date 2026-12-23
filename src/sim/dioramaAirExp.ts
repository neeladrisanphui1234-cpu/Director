import * as THREE from 'three';
import {
  CamoPalette,
  CamoPresetId,
  DIORAMA_AMBER_HEX,
  DIORAMA_INK_HEX,
  disposeSeaAssetGroup,
  resolveCamoPalette,
  Vec3Tuple,
} from './dioramaSeaAssets';
import type { AirRotorNodes } from './dioramaAirAssets';

export type AirExpKind =
  | 'stealth_bomber'
  | 'stealth_fighter'
  | 'recon_drone'
  | 'awacs_plane'
  | 'fpv_quadcopter';

export interface AirExpResult {
  kind: AirExpKind;
  group: THREE.Group;
  noseAnchor: Vec3Tuple;
  tailAnchor: Vec3Tuple;
  weaponAnchor: Vec3Tuple;
  rotorNodes?: AirRotorNodes;
  dishNode?: THREE.Group;
  gimbalNode?: THREE.Group;
  exhaustNodes?: THREE.Mesh[];
  propNodes?: THREE.Object3D[];
}

export const disposeAirExpGroup = disposeSeaAssetGroup;

interface AirExpMats {
  hull: THREE.MeshStandardMaterial;
  hullLight: THREE.MeshStandardMaterial;
  deck: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  canopy: THREE.MeshStandardMaterial;
  flag: THREE.MeshStandardMaterial;
  inkEdges: THREE.LineBasicMaterial;
  navRed: THREE.MeshBasicMaterial;
  navGreen: THREE.MeshBasicMaterial;
}

function createMaterials(
  camoInput: CamoPresetId | CamoPalette,
  flagColor: THREE.ColorRepresentation,
): AirExpMats {
  const palette = resolveCamoPalette(camoInput);
  const hullColor = new THREE.Color(palette.hull);
  const hullLightColor = hullColor.clone().lerp(new THREE.Color(0xffffff), 0.14);
  const deckColor = new THREE.Color(palette.deck);
  const accentColor = new THREE.Color(palette.accent);

  return {
    hull: new THREE.MeshStandardMaterial({
      color: hullColor,
      roughness: 0.78,
      metalness: 0.16,
      flatShading: true,
    }),
    hullLight: new THREE.MeshStandardMaterial({
      color: hullLightColor,
      roughness: 0.74,
      metalness: 0.16,
      flatShading: true,
    }),
    deck: new THREE.MeshStandardMaterial({
      color: deckColor,
      roughness: 0.84,
      metalness: 0.12,
      flatShading: true,
    }),
    accent: new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.16,
      roughness: 0.58,
      metalness: 0.14,
      flatShading: true,
    }),
    canopy: new THREE.MeshStandardMaterial({
      color: 0x0d1b28,
      emissive: 0x10283c,
      emissiveIntensity: 0.3,
      roughness: 0.25,
      metalness: 0.45,
      flatShading: true,
    }),
    flag: new THREE.MeshStandardMaterial({
      color: new THREE.Color(flagColor),
      emissive: new THREE.Color(flagColor),
      emissiveIntensity: 0.16,
      roughness: 0.65,
      metalness: 0.08,
      side: THREE.DoubleSide,
      flatShading: true,
    }),
    inkEdges: new THREE.LineBasicMaterial({
      color: DIORAMA_INK_HEX,
      transparent: true,
      opacity: 0.9,
    }),
    navRed: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    navGreen: new THREE.MeshBasicMaterial({ color: 0x22c55e }),
  };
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

function createPlanformExtrude(
  pointsXZ: readonly [number, number][],
  thicknessY: number,
  bevel = true,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  pointsXZ.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thicknessY,
    bevelEnabled: bevel,
    bevelThickness: bevel ? 0.025 : 0,
    bevelSize: bevel ? 0.02 : 0,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -thicknessY * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

function createAfterburnerCone(length: number, radius: number): THREE.Mesh {
  const geo = new THREE.ConeGeometry(radius, length, 10);
  geo.rotateZ(Math.PI / 2);
  geo.translate(-length * 0.5, 0, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: DIORAMA_AMBER_HEX,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.excludeFromBounds = true;
  return mesh;
}

/** Deterministic animation for Expansion Air assets (rotodome spin, gimbal pan, prop, exhaust pulse) */
export function updateAirExpAnimation(
  asset: AirExpResult,
  timeSec: number,
  active = true,
  phaseOffset = 0,
): void {
  if (!active) {
    if (asset.dishNode) asset.dishNode.rotation.y = 0;
    if (asset.gimbalNode) asset.gimbalNode.rotation.y = 0;
    if (asset.rotorNodes?.tailRotor) asset.rotorNodes.tailRotor.rotation.x = 0;
    if (asset.exhaustNodes) {
      asset.exhaustNodes.forEach((cone) => cone.scale.set(1, 1, 1));
    }
    return;
  }
  if (asset.dishNode) {
    asset.dishNode.rotation.y = timeSec * 4.2 + phaseOffset;
  }
  if (asset.gimbalNode) {
    asset.gimbalNode.rotation.y = Math.sin(timeSec * 1.4 + phaseOffset) * 0.65;
  }
  if (asset.rotorNodes?.tailRotor) {
    asset.rotorNodes.tailRotor.rotation.x = timeSec * 32.0;
  }
  if (asset.propNodes) {
    asset.propNodes.forEach((p, idx) => {
      p.rotation.y = timeSec * 42.0 * (idx % 2 === 0 ? 1 : -1) + phaseOffset;
    });
  }
  if (asset.exhaustNodes) {
    asset.exhaustNodes.forEach((cone, idx) => {
      const pulse = 0.88 + 0.24 * Math.sin(timeSec * 28.0 + idx * 1.4 + phaseOffset);
      const radial = 0.94 + 0.08 * Math.cos(timeSec * 22.0 + idx);
      cone.scale.set(pulse, radial, radial);
    });
  }
}

/**
 * 1. createStealthBomber(camo, flagColor)
 * Flying-wing B-2 / B-21 stealth bomber with serrated W-shaped trailing edge,
 * blended dorsal fuselage spine, recessed cockpit glass, and buried exhaust troughs.
 */
export function createStealthBomber(
  camo: CamoPresetId | CamoPalette = 'night_stealth',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): AirExpResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Wide chevron flying-wing planform with serrated W trailing edge (+X nose forward)
  const wingGeo = createPlanformExtrude(
    [
      [2.1, 0.0],
      [-0.4, 3.65],
      [-1.55, 3.65],
      [-1.1, 2.3],
      [-1.65, 1.25],
      [-0.95, 0.0],
      [-1.65, -1.25],
      [-1.1, -2.3],
      [-1.55, -3.65],
      [-0.4, -3.65],
    ],
    0.16,
    true,
  );
  addOutlinedMesh(group, wingGeo, mats.hull, mats.inkEdges, 22);

  // Blended dorsal fuselage spine
  const spineGeo = createPlanformExtrude(
    [
      [1.92, 0.0],
      [0.65, 0.62],
      [-1.12, 0.56],
      [-0.92, 0.0],
      [-1.12, -0.56],
      [0.65, -0.62],
    ],
    0.34,
    true,
  );
  const spine = addOutlinedMesh(group, spineGeo, mats.hullLight, mats.inkEdges, 22);
  spine.position.set(0, 0.14, 0);

  // Recessed angular cockpit windows
  for (const sz of [-0.22, 0.22]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.18), mats.canopy);
    win.position.set(1.18, 0.31, sz);
    win.rotation.y = sz > 0 ? -0.25 : 0.25;
    group.add(win);
  }

  // Twin dorsal flush air intakes & buried exhaust troughs
  const exhaustNodes: THREE.Mesh[] = [];
  for (const sz of [-0.52, 0.52]) {
    const intake = addOutlinedMesh(
      group,
      new THREE.BoxGeometry(0.78, 0.16, 0.34),
      mats.deck,
      mats.inkEdges,
    );
    intake.position.set(0.18, 0.24, sz);

    const trough = addOutlinedMesh(
      group,
      new THREE.BoxGeometry(0.32, 0.1, 0.42),
      mats.deck,
      mats.inkEdges,
    );
    trough.position.set(-0.98, 0.14, sz);

    const flame = createAfterburnerCone(0.65, 0.09);
    flame.position.set(-1.14, 0.14, sz);
    group.add(flame);
    exhaustNodes.push(flame);
  }

  // Nav lights
  const navGeo = new THREE.SphereGeometry(0.055, 6, 6);
  const navPort = new THREE.Mesh(navGeo, mats.navRed);
  navPort.position.set(-0.9, 0.04, -3.65);
  const navStbd = new THREE.Mesh(navGeo, mats.navGreen);
  navStbd.position.set(-0.9, 0.04, 3.65);
  group.add(navPort, navStbd);

  return {
    kind: 'stealth_bomber',
    group,
    noseAnchor: [2.1, 0.05, 0],
    tailAnchor: [-1.1, 0.05, 0],
    weaponAnchor: [0.1, -0.14, 0],
    exhaustNodes,
  };
}

/**
 * 2. createStealthFighter(camo, flagColor)
 * 5th-gen chined fighter (F-22 / F-35 / AMCA silhouette) with diamond nosecone,
 * bubble canopy, swept trapezoid wings, twin canted tails, and twin afterburners.
 */
export function createStealthFighter(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): AirExpResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Chined fuselage
  const fuseGeo = createPlanformExtrude(
    [
      [2.65, 0.0],
      [1.35, 0.34],
      [-1.75, 0.44],
      [-2.18, 0.34],
      [-2.18, -0.34],
      [-1.75, -0.44],
      [1.35, -0.34],
    ],
    0.34,
    true,
  );
  addOutlinedMesh(group, fuseGeo, mats.hull, mats.inkEdges, 22);

  // Sharp nosecone
  const noseGeo = new THREE.ConeGeometry(0.18, 0.72, 6);
  noseGeo.rotateZ(-Math.PI / 2);
  const nose = addOutlinedMesh(group, noseGeo, mats.deck, mats.inkEdges, 24);
  nose.position.set(2.58, 0, 0);

  // Bubble tinted canopy
  const canopyGeo = new THREE.SphereGeometry(0.32, 10, 6);
  canopyGeo.scale(2.4, 0.78, 0.84);
  const canopy = addOutlinedMesh(group, canopyGeo, mats.canopy, mats.inkEdges, 26);
  canopy.position.set(1.02, 0.28, 0);

  // Swept trapezoidal main wings + horizontal stabs
  const wingGeo = createPlanformExtrude(
    [
      [0.65, 0.38],
      [-0.65, 2.02],
      [-1.25, 2.02],
      [-1.08, 0.38],
      [-1.08, -0.38],
      [-1.25, -2.02],
      [-0.65, -2.02],
      [0.65, -0.38],
    ],
    0.07,
    true,
  );
  addOutlinedMesh(group, wingGeo, mats.hullLight, mats.inkEdges, 22);

  const stabGeo = createPlanformExtrude(
    [
      [-1.32, 0.32],
      [-1.92, 1.05],
      [-2.25, 1.05],
      [-2.08, 0.32],
      [-2.08, -0.32],
      [-2.25, -1.05],
      [-1.92, -1.05],
      [-1.32, -0.32],
    ],
    0.055,
    true,
  );
  addOutlinedMesh(group, stabGeo, mats.hull, mats.inkEdges, 22);

  // Twin canted vertical stabilizers
  const finShape = new THREE.Shape();
  finShape.moveTo(0.45, 0);
  finShape.lineTo(-0.32, 0);
  finShape.lineTo(-0.56, 0.78);
  finShape.lineTo(-0.18, 0.78);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.05, bevelEnabled: false });
  finGeo.translate(0, 0, -0.025);
  finGeo.computeVertexNormals();

  for (const sz of [-0.36, 0.36]) {
    const fin = addOutlinedMesh(group, finGeo, mats.hullLight, mats.inkEdges, 22);
    fin.position.set(-1.58, 0.16, sz);
    fin.rotation.x = sz > 0 ? 0.34 : -0.34;
  }

  // Flag accent trim on tails + twin rectangular stealth exhaust nozzles
  const exhaustNodes: THREE.Mesh[] = [];
  for (const sz of [-0.2, 0.2]) {
    const noz = addOutlinedMesh(
      group,
      new THREE.BoxGeometry(0.28, 0.18, 0.22),
      mats.deck,
      mats.inkEdges,
    );
    noz.position.set(-2.24, 0, sz);

    const flame = createAfterburnerCone(0.88, 0.1);
    flame.position.set(-2.36, 0, sz);
    group.add(flame);
    exhaustNodes.push(flame);
  }

  const navGeo = new THREE.SphereGeometry(0.045, 6, 6);
  const navPort = new THREE.Mesh(navGeo, mats.navRed);
  navPort.position.set(-0.95, 0, -2.02);
  const navStbd = new THREE.Mesh(navGeo, mats.navGreen);
  navStbd.position.set(-0.95, 0, 2.02);
  group.add(navPort, navStbd);

  return {
    kind: 'stealth_fighter',
    group,
    noseAnchor: [2.95, 0, 0],
    tailAnchor: [-2.35, 0, 0],
    weaponAnchor: [0.35, -0.22, 0],
    exhaustNodes,
  };
}

/**
 * 3. createReconDrone(camo, flagColor)
 * High-altitude long-endurance UAV (Reaper / Predator silhouette) with bulbous avionics nose,
 * panning under-nose EO/IR sensor gimbal ball (`gimbalNode`), ultra-long wings, V-tail,
 * and spinning rear pusher propeller (`rotorNodes.tailRotor`).
 */
export function createReconDrone(
  camo: CamoPresetId | CamoPalette = 'urban_grey',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): AirExpResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Slender fuselage + bulbous satcom nose
  const bodyGeo = new THREE.CylinderGeometry(0.14, 0.18, 2.85, 8);
  bodyGeo.rotateZ(-Math.PI / 2);
  addOutlinedMesh(group, bodyGeo, mats.hull, mats.inkEdges, 24);

  const satDomeGeo = new THREE.SphereGeometry(0.24, 10, 8);
  satDomeGeo.scale(2.1, 0.85, 0.92);
  const satDome = addOutlinedMesh(group, satDomeGeo, mats.hullLight, mats.inkEdges, 24);
  satDome.position.set(1.18, 0.08, 0);

  // Under-nose rotating sensor gimbal ball (`gimbalNode`)
  const gimbalNode = new THREE.Group();
  gimbalNode.position.set(1.38, -0.2, 0);
  group.add(gimbalNode);

  const ball = addOutlinedMesh(
    gimbalNode,
    new THREE.SphereGeometry(0.14, 10, 8),
    mats.deck,
    mats.inkEdges,
    26,
  );
  ball.scale.setScalar(1);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 8), mats.canopy);
  lens.rotation.z = -Math.PI / 2;
  lens.position.set(0.12, -0.02, 0);
  gimbalNode.add(lens);

  // Ultra-high-aspect-ratio straight glider wings
  const longWingGeo = createPlanformExtrude(
    [
      [0.36, 0.12],
      [0.06, 3.65],
      [-0.28, 3.65],
      [-0.24, 0.12],
      [-0.24, -0.12],
      [-0.28, -3.65],
      [0.06, -3.65],
      [0.36, -0.12],
    ],
    0.06,
    true,
  );
  addOutlinedMesh(group, longWingGeo, mats.hullLight, mats.inkEdges, 22);

  // Upward V-tail stabilizers
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0.24, 0);
  tailShape.lineTo(-0.22, 0);
  tailShape.lineTo(-0.4, 0.68);
  tailShape.lineTo(-0.14, 0.68);
  tailShape.closePath();
  const vTailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.04, bevelEnabled: false });
  vTailGeo.translate(0, 0, -0.02);

  for (const sz of [-0.08, 0.08]) {
    const fin = addOutlinedMesh(group, vTailGeo, mats.hull, mats.inkEdges, 22);
    fin.position.set(-1.12, 0.06, sz);
    fin.rotation.x = sz > 0 ? 0.64 : -0.64;
  }

  // Spinning rear pusher propeller (`rotorNodes.tailRotor`)
  const tailRotor = new THREE.Group();
  tailRotor.position.set(-1.48, 0, 0);
  group.add(tailRotor);

  const hub = addOutlinedMesh(
    tailRotor,
    new THREE.ConeGeometry(0.08, 0.22, 8),
    mats.deck,
    mats.inkEdges,
  );
  hub.rotation.z = Math.PI / 2;

  const bladeGeo = new THREE.BoxGeometry(0.03, 0.92, 0.09);
  addOutlinedMesh(tailRotor, bladeGeo, mats.accent, mats.inkEdges, 24);
  const blade2 = addOutlinedMesh(tailRotor, bladeGeo, mats.accent, mats.inkEdges, 24);
  blade2.rotation.x = Math.PI / 2;
  blade2.position.x = -0.006;

  const navGeo = new THREE.SphereGeometry(0.04, 6, 6);
  const navPort = new THREE.Mesh(navGeo, mats.navRed);
  navPort.position.set(-0.12, 0, -3.65);
  const navStbd = new THREE.Mesh(navGeo, mats.navGreen);
  navStbd.position.set(-0.12, 0, 3.65);
  group.add(navPort, navStbd);

  return {
    kind: 'recon_drone',
    group,
    noseAnchor: [1.68, 0.04, 0],
    tailAnchor: [-1.52, 0, 0],
    weaponAnchor: [0.1, -0.18, 0.85],
    rotorNodes: { tailRotor },
    gimbalNode,
  };
}

/**
 * 4. createAwacsPlane(camo, flagColor)
 * Airborne Early Warning & Control Jet (E-3 / Netra / A-50 silhouette) with swept wings,
 * twin under-wing turbofan pods, dark cockpit glass, and spinning dorsal rotodome (`dishNode`).
 */
export function createAwacsPlane(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): AirExpResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Main cylindrical fuselage + tapered nose & tailcone
  const fuseGeo = new THREE.CylinderGeometry(0.38, 0.38, 3.4, 12);
  fuseGeo.rotateZ(-Math.PI / 2);
  addOutlinedMesh(group, fuseGeo, mats.hull, mats.inkEdges, 24);

  const noseGeo = new THREE.ConeGeometry(0.38, 0.95, 12);
  noseGeo.rotateZ(-Math.PI / 2);
  const nose = addOutlinedMesh(group, noseGeo, mats.hullLight, mats.inkEdges, 24);
  nose.position.set(2.16, 0, 0);

  const cockpitGlass = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.44), mats.canopy);
  cockpitGlass.position.set(1.86, 0.18, 0);
  cockpitGlass.rotation.z = -0.35;
  group.add(cockpitGlass);

  const tailConeGeo = new THREE.ConeGeometry(0.38, 1.05, 12);
  tailConeGeo.rotateZ(Math.PI / 2);
  const tailCone = addOutlinedMesh(group, tailConeGeo, mats.hull, mats.inkEdges, 24);
  tailCone.position.set(-2.22, 0.06, 0);

  // Swept low/mid wings
  const wingGeo = createPlanformExtrude(
    [
      [0.65, 0.34],
      [-0.78, 2.75],
      [-1.32, 2.75],
      [-0.48, 0.34],
      [-0.48, -0.34],
      [-1.32, -2.75],
      [-0.78, -2.75],
      [0.65, -0.34],
    ],
    0.09,
    true,
  );
  const wing = addOutlinedMesh(group, wingGeo, mats.hullLight, mats.inkEdges, 22);
  wing.position.set(0, -0.1, 0);

  // Under-wing twin engine pods
  const podGeo = new THREE.CylinderGeometry(0.18, 0.16, 0.95, 10);
  podGeo.rotateZ(-Math.PI / 2);
  for (const sz of [-1.25, 1.25]) {
    const pod = addOutlinedMesh(group, podGeo, mats.deck, mats.inkEdges, 24);
    pod.position.set(0.15, -0.28, sz);
  }

  // Swept vertical stabilizer + horizontal tailplanes
  const vTailShape = new THREE.Shape();
  vTailShape.moveTo(0.4, 0);
  vTailShape.lineTo(-0.35, 0);
  vTailShape.lineTo(-0.78, 1.15);
  vTailShape.lineTo(-0.32, 1.15);
  vTailShape.closePath();
  const vTailGeo = new THREE.ExtrudeGeometry(vTailShape, { depth: 0.07, bevelEnabled: false });
  vTailGeo.translate(0, 0, -0.035);
  const vTail = addOutlinedMesh(group, vTailGeo, mats.hullLight, mats.inkEdges, 22);
  vTail.position.set(-1.95, 0.28, 0);

  const hTailGeo = createPlanformExtrude(
    [
      [-1.92, 0.16],
      [-2.42, 1.05],
      [-2.74, 1.05],
      [-2.48, 0.16],
      [-2.48, -0.16],
      [-2.74, -1.05],
      [-2.42, -1.05],
      [-1.92, -0.16],
    ],
    0.06,
    true,
  );
  addOutlinedMesh(group, hTailGeo, mats.hull, mats.inkEdges, 22);

  // Pylon struts + Spinning Dorsal Radar Rotodome (`dishNode`)
  for (const sz of [-0.18, 0.18]) {
    const strut = addOutlinedMesh(
      group,
      new THREE.BoxGeometry(0.48, 0.56, 0.08),
      mats.deck,
      mats.inkEdges,
    );
    strut.position.set(-0.48, 0.56, sz);
  }

  const dishNode = new THREE.Group();
  dishNode.position.set(-0.48, 0.92, 0);
  group.add(dishNode);

  const domeGeo = new THREE.CylinderGeometry(0.98, 0.98, 0.2, 16);
  addOutlinedMesh(dishNode, domeGeo, mats.hullLight, mats.inkEdges, 24);

  const domeBand = addOutlinedMesh(
    dishNode,
    new THREE.BoxGeometry(1.94, 0.23, 0.28),
    mats.accent,
    mats.inkEdges,
    24,
  );
  domeBand.position.set(0, 0, 0);

  const navGeo = new THREE.SphereGeometry(0.05, 6, 6);
  const navPort = new THREE.Mesh(navGeo, mats.navRed);
  navPort.position.set(-1.05, -0.1, -2.75);
  const navStbd = new THREE.Mesh(navGeo, mats.navGreen);
  navStbd.position.set(-1.05, -0.1, 2.75);
  group.add(navPort, navStbd);

  return {
    kind: 'awacs_plane',
    group,
    noseAnchor: [2.64, 0, 0],
    tailAnchor: [-2.75, 0.06, 0],
    weaponAnchor: [0, -0.35, 0],
    dishNode,
  };
}

/**
 * 5. createFpvQuadcopter(camo, flagColor)
 * Compact X-frame tactical FPV drone with 4 spinning rotor discs, underslung payload warhead,
 * and front optical seeker lens (+X strictly forward).
 */
export function createFpvQuadcopter(
  camo: CamoPresetId | CamoPalette = 'night_stealth',
  flagColor: THREE.ColorRepresentation = '#ef4444',
): AirExpResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Central carbon/slate fuselage frame + battery pack
  const body = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(1.06, 0.26, 0.52),
    mats.deck,
    mats.inkEdges,
  );
  body.position.set(0, 0.08, 0);

  const battery = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(0.68, 0.18, 0.34),
    mats.hullLight,
    mats.inkEdges,
  );
  battery.position.set(-0.08, 0.29, 0);

  // Rear VTX whip antenna
  const vtxWhip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.54, 5), mats.deck);
  vtxWhip.position.set(-0.56, 0.34, 0);
  vtxWhip.rotation.z = 0.36;
  group.add(vtxWhip);

  // Front optical seeker camera housing & lens (+X)
  const camPod = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(0.24, 0.22, 0.24),
    mats.hull,
    mats.inkEdges,
  );
  camPod.position.set(0.6, 0.1, 0);

  const lensGeo = new THREE.CylinderGeometry(0.078, 0.078, 0.08, 10);
  lensGeo.rotateZ(Math.PI / 2);
  const lens = new THREE.Mesh(lensGeo, mats.canopy);
  lens.position.set(0.74, 0.1, 0);
  group.add(lens);

  // 4 X-frame arms, motor bells & spinning rotor discs
  const armGeo = new THREE.BoxGeometry(1.22, 0.07, 0.09);
  const motorGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.14, 8);
  const hubGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.08, 6);
  const bladeGeo = new THREE.BoxGeometry(0.92, 0.018, 0.08);
  const discMat = new THREE.MeshBasicMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const discGeo = new THREE.RingGeometry(0.1, 0.48, 18);
  discGeo.rotateX(-Math.PI / 2);

  const armPositions: Array<[number, number, number]> = [
    [0.74, 0.1, 0.74],
    [0.74, 0.1, -0.74],
    [-0.74, 0.1, 0.74],
    [-0.74, 0.1, -0.74],
  ];
  const propNodes: THREE.Object3D[] = [];

  for (const [mx, my, mz] of armPositions) {
    const arm = addOutlinedMesh(group, armGeo, mats.hull, mats.inkEdges);
    arm.position.set(mx * 0.52, my - 0.02, mz * 0.52);
    arm.rotation.y = Math.atan2(-mz, mx);

    const motor = addOutlinedMesh(group, motorGeo, mats.deck, mats.inkEdges);
    motor.position.set(mx, my + 0.06, mz);

    const rotor = new THREE.Group();
    rotor.position.set(mx, my + 0.16, mz);
    const hub = addOutlinedMesh(rotor, hubGeo, mats.accent, mats.inkEdges);
    hub.position.y = 0.02;
    const b1 = new THREE.Mesh(bladeGeo, mats.deck);
    const b2 = new THREE.Mesh(bladeGeo, mats.deck);
    b2.rotation.y = Math.PI / 2;
    const disc = new THREE.Mesh(discGeo, discMat);
    rotor.add(b1, b2, disc);
    group.add(rotor);
    propNodes.push(rotor);
  }

  // Underslung finned payload warhead pointing strictly +X
  const warheadBodyGeo = new THREE.CylinderGeometry(0.12, 0.11, 0.72, 8);
  warheadBodyGeo.rotateZ(-Math.PI / 2);
  const warhead = addOutlinedMesh(group, warheadBodyGeo, mats.hullLight, mats.inkEdges, 24);
  warhead.position.set(0.08, -0.18, 0);

  const warheadNoseGeo = new THREE.ConeGeometry(0.12, 0.34, 8);
  warheadNoseGeo.rotateZ(-Math.PI / 2);
  const warheadNose = addOutlinedMesh(group, warheadNoseGeo, mats.accent, mats.inkEdges, 24);
  warheadNose.position.set(0.61, -0.18, 0);

  // Subtle front red/green nav LEDs
  const navGeo = new THREE.SphereGeometry(0.04, 6, 6);
  const navPort = new THREE.Mesh(navGeo, mats.navRed);
  navPort.position.set(0.76, 0.06, -0.78);
  const navStbd = new THREE.Mesh(navGeo, mats.navGreen);
  navStbd.position.set(0.76, 0.06, 0.78);
  group.add(navPort, navStbd);

  return {
    kind: 'fpv_quadcopter',
    group,
    noseAnchor: [0.78, 0.08, 0],
    tailAnchor: [-0.78, 0.08, 0],
    weaponAnchor: [0.78, -0.18, 0],
    propNodes,
  };
}

