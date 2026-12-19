import * as THREE from 'three';
import {
  CAMO_PRESETS,
  CamoPalette,
  CamoPresetId,
  DIORAMA_AMBER_HEX,
  DIORAMA_INK_HEX,
  disposeSeaAssetGroup,
  resolveCamoPalette,
  Vec3Tuple,
} from './dioramaSeaAssets';

export { CAMO_PRESETS };
export type { CamoPalette, CamoPresetId, Vec3Tuple };

export type AirAssetKind =
  | 'cargo_plane'
  | 'fighter_jet'
  | 'helicopter'
  | 'cruise_missile';

export interface AirRotorNodes {
  mainRotor?: THREE.Group;
  tailRotor?: THREE.Group;
}

export interface AirAssetResult {
  kind: AirAssetKind;
  group: THREE.Group;
  noseAnchor: Vec3Tuple;
  tailAnchor: Vec3Tuple;
  weaponAnchor: Vec3Tuple;
  rotorNodes?: AirRotorNodes;
  exhaustNodes?: THREE.Mesh[];
}

export const disposeAirAssetGroup = disposeSeaAssetGroup;

const BASIS_LOCAL_X_TO_LOOKAT_Z = new THREE.Matrix4().makeBasis(
  new THREE.Vector3(0, 0, 1), // local +X -> lookAt +Z (forward)
  new THREE.Vector3(0, 1, 0), // local +Y -> +Y (up)
  new THREE.Vector3(-1, 0, 0), // local +Z -> -X (right-handed, det = +1)
);
const QUAT_LOCAL_X_TO_LOOKAT_Z = new THREE.Quaternion().setFromRotationMatrix(
  BASIS_LOCAL_X_TO_LOOKAT_Z,
);
const TMP_UP = new THREE.Vector3(0, 1, 0);
const TMP_DIR = new THREE.Vector3();

/**
 * Canonical velocity alignment helper:
 * Places `object` at `pos` and orients its local +X nose strictly along `(nextPos - pos)`
 * using Three.js `lookAt` + canonical +X->+Z basis transform (so missiles and planes
 * never fly backward). Optional `bankRad` rolls smoothly around the forward +X axis.
 */
export function orientAlongVelocity(
  object: THREE.Object3D,
  pos: THREE.Vector3,
  nextPos: THREE.Vector3,
  bankRad = 0,
): void {
  object.position.copy(pos);
  TMP_DIR.subVectors(nextPos, pos);
  if (TMP_DIR.lengthSq() < 1e-10) {
    TMP_DIR.set(1, 0, 0);
  }
  // Guard near-vertical climb/dive against gimbal degeneracy with world +Y up
  if (Math.abs(TMP_DIR.y) > 0.98 * TMP_DIR.length()) {
    object.up.set(0, 0, 1);
  } else {
    object.up.copy(TMP_UP);
  }
  object.lookAt(pos.x + TMP_DIR.x, pos.y + TMP_DIR.y, pos.z + TMP_DIR.z);
  object.quaternion.multiply(QUAT_LOCAL_X_TO_LOOKAT_Z);
  if (bankRad !== 0) {
    object.rotateX(bankRad);
  }
}

/**
 * Pure deterministic animation driver for air assets (no Math.random()).
 * Spins helicopter main/tail rotors, pulses jet & missile exhaust cones,
 * and applies subtle aerodynamic pitch/bank sway if enabled.
 */
export function updateAirAssetAnimation(
  asset: AirAssetResult,
  timeSec: number,
  animateExhaustAndRotors = true,
  phaseOffset = 0,
): void {
  const t = timeSec;
  if (animateExhaustAndRotors) {
    if (asset.rotorNodes?.mainRotor) {
      asset.rotorNodes.mainRotor.rotation.y = t * 18.5;
    }
    if (asset.rotorNodes?.tailRotor) {
      asset.rotorNodes.tailRotor.rotation.z = t * 28.0;
    }
    if (asset.exhaustNodes) {
      asset.exhaustNodes.forEach((cone, idx) => {
        const pulse = 0.88 + 0.24 * Math.sin(t * 28.0 + idx * 1.4 + phaseOffset);
        const radial = 0.94 + 0.08 * Math.cos(t * 22.0 + idx);
        cone.scale.set(pulse, radial, radial);
        const mat = cone.material;
        if (mat instanceof THREE.MeshBasicMaterial) {
          mat.opacity = 0.78 + 0.18 * Math.sin(t * 24.0 + idx);
        }
      });
    }
  } else {
    if (asset.rotorNodes?.mainRotor) {
      asset.rotorNodes.mainRotor.rotation.y = 0;
    }
    if (asset.rotorNodes?.tailRotor) {
      asset.rotorNodes.tailRotor.rotation.z = 0;
    }
    if (asset.exhaustNodes) {
      asset.exhaustNodes.forEach((cone) => {
        cone.scale.set(1, 1, 1);
        const mat = cone.material;
        if (mat instanceof THREE.MeshBasicMaterial) {
          mat.opacity = 0.88;
        }
      });
    }
  }
}

interface SharedAirMaterials {
  hull: THREE.MeshStandardMaterial;
  hullLight: THREE.MeshStandardMaterial;
  deck: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  canopy: THREE.MeshStandardMaterial;
  flag: THREE.MeshStandardMaterial;
  inkEdges: THREE.LineBasicMaterial;
  navRed: THREE.MeshBasicMaterial;
  navGreen: THREE.MeshBasicMaterial;
  seamMat: THREE.MeshBasicMaterial;
}

function createAirMaterials(
  camoInput: CamoPresetId | CamoPalette,
  flagColor: THREE.ColorRepresentation,
): SharedAirMaterials {
  const palette = resolveCamoPalette(camoInput);

  const hullColor = new THREE.Color(palette.hull);
  const hullLightColor = hullColor.clone().lerp(new THREE.Color(0xffffff), 0.14);
  const deckColor = new THREE.Color(palette.deck);
  const accentColor = new THREE.Color(palette.accent);

  const hull = new THREE.MeshStandardMaterial({
    color: hullColor,
    roughness: 0.78,
    metalness: 0.16,
    flatShading: true,
  });

  const hullLight = new THREE.MeshStandardMaterial({
    color: hullLightColor,
    roughness: 0.74,
    metalness: 0.16,
    flatShading: true,
  });

  const deck = new THREE.MeshStandardMaterial({
    color: deckColor,
    roughness: 0.84,
    metalness: 0.12,
    flatShading: true,
  });

  const accent = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.16,
    roughness: 0.58,
    metalness: 0.14,
    flatShading: true,
  });

  const canopy = new THREE.MeshStandardMaterial({
    color: 0x0d1b28,
    emissive: 0x10283c,
    emissiveIntensity: 0.3,
    roughness: 0.25,
    metalness: 0.45,
    flatShading: true,
  });

  const flag = new THREE.MeshStandardMaterial({
    color: new THREE.Color(flagColor),
    emissive: new THREE.Color(flagColor),
    emissiveIntensity: 0.16,
    roughness: 0.65,
    metalness: 0.08,
    side: THREE.DoubleSide,
    flatShading: true,
  });

  const inkEdges = new THREE.LineBasicMaterial({
    color: DIORAMA_INK_HEX,
    transparent: true,
    opacity: 0.9,
  });

  const navRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const navGreen = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const seamMat = new THREE.MeshBasicMaterial({ color: DIORAMA_INK_HEX });

  return {
    hull,
    hullLight,
    deck,
    accent,
    canopy,
    flag,
    inkEdges,
    navRed,
    navGreen,
    seamMat,
  };
}

/** Add a flat-shaded mesh with thin dark-ink EdgesGeometry overlay (#0b1117) */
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

/** Extrude a planar silhouette cleanly in the X-Z plane (symmetric wing / stabilizer) */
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

/** Extrude a vertical side-profile fin in the X-Y plane */
function createVerticalFinExtrude(
  pointsXY: readonly [number, number][],
  thicknessZ: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  pointsXY.forEach(([x, y], idx) => {
    if (idx === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thicknessZ,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -thicknessZ * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Create warm amber / bright-core exhaust plume cone pointing strictly -X from its apex */
function createAfterburnerCone(
  radius: number,
  length: number,
  colorHex: number,
): THREE.Mesh {
  // ConeGeometry has apex at +h/2 and base at -h/2 along +Y.
  // rotateZ(Math.PI / 2) moves apex (+h/2) to -X and base (-h/2) to +X;
  // Wait: let's keep apex at (0,0,0) and cone opening toward -X!
  // rotateZ(-Math.PI / 2) maps +Y -> +X (so apex is at +X = +h/2, base at -X = -h/2)!
  // Translating by (-h/2, 0, 0) puts apex strictly at (0, 0, 0) and tail opening at -X = -h!
  const geo = new THREE.ConeGeometry(radius, length, 10, 1, false);
  geo.rotateZ(-Math.PI / 2);
  geo.translate(-length * 0.5, 0, 0);

  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const cone = new THREE.Mesh(geo, mat);
  cone.renderOrder = 10;
  return cone;
}

/**
 * 1. createCargoPlane(camo, flagColor)
 * Heavy high-wing military airlifter (IL-76 / C-17 silhouette):
 * - Rounded fuselage centered at (0,0,0), nose +X (+4.25), tail -X (-4.2)
 * - T-tail, high swept wings, 4 under-wing turbine pods
 * - Dark cockpit glass strip, rear ramp seam, port red / starboard green wingtip nav lights
 */
export function createCargoPlane(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): AirAssetResult {
  const mats = createAirMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Main rounded fuselage along +X
  const fuselageProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -4.15),
    new THREE.Vector2(0.16, -3.75),
    new THREE.Vector2(0.4, -2.55),
    new THREE.Vector2(0.62, -1.25),
    new THREE.Vector2(0.66, 1.85),
    new THREE.Vector2(0.58, 2.95),
    new THREE.Vector2(0.36, 3.72),
    new THREE.Vector2(0.14, 4.12),
    new THREE.Vector2(0.0, 4.25),
  ];
  const fuselageGeo = new THREE.LatheGeometry(fuselageProfile, 12);
  fuselageGeo.rotateZ(-Math.PI / 2); // +Y lathe axis -> strictly +X
  fuselageGeo.scale(1, 0.96, 0.96);
  fuselageGeo.computeVertexNormals();
  addOutlinedMesh(group, fuselageGeo, mats.hull, mats.inkEdges, 24);

  // Dorsal wing-root fairing spine seated cleanly atop fuselage
  const spineGeo = new THREE.BoxGeometry(2.85, 0.34, 0.92);
  const spine = addOutlinedMesh(group, spineGeo, mats.hullLight, mats.inkEdges);
  spine.position.set(0.15, 0.56, 0);

  // Main landing gear sponson blisters seated flush along lower flanks
  const sponsonGeo = new THREE.BoxGeometry(1.85, 0.34, 1.38);
  const sponson = addOutlinedMesh(group, sponsonGeo, mats.deck, mats.inkEdges);
  sponson.position.set(-0.25, -0.44, 0);

  // Dark cockpit glass strip wrapping forward nose brow (+X)
  const cockpitCenterGeo = new THREE.BoxGeometry(0.44, 0.22, 0.52);
  const cockpitCenter = addOutlinedMesh(group, cockpitCenterGeo, mats.canopy, mats.inkEdges);
  cockpitCenter.position.set(3.26, 0.24, 0);
  cockpitCenter.rotation.z = -0.34;

  const cockpitSideGeo = new THREE.BoxGeometry(0.42, 0.18, 0.72);
  const cockpitSide = addOutlinedMesh(group, cockpitSideGeo, mats.canopy, mats.inkEdges);
  cockpitSide.position.set(3.08, 0.18, 0);

  // Subtle rear cargo ramp seam under upswept aft fuselage
  const rampFrameGeo = new THREE.BoxGeometry(1.38, 0.08, 0.62);
  const rampFrame = addOutlinedMesh(group, rampFrameGeo, mats.deck, mats.inkEdges);
  rampFrame.position.set(-2.55, -0.24, 0);
  rampFrame.rotation.z = 0.24;

  const rampSeamGeo = new THREE.BoxGeometry(1.26, 0.03, 0.04);
  const rampSeamLeft = new THREE.Mesh(rampSeamGeo, mats.seamMat);
  rampSeamLeft.position.set(-2.55, -0.27, -0.22);
  rampSeamLeft.rotation.z = 0.24;
  const rampSeamRight = new THREE.Mesh(rampSeamGeo, mats.seamMat);
  rampSeamRight.position.set(-2.55, -0.27, 0.22);
  rampSeamRight.rotation.z = 0.24;
  group.add(rampSeamLeft, rampSeamRight);

  // High swept wings (+Z starboard, -Z port)
  const buildHalfWing = (signZ: 1 | -1) => {
    const pts: [number, number][] = [
      [1.22, 0.24 * signZ],
      [0.12, 3.85 * signZ],
      [-0.78, 3.85 * signZ],
      [-0.55, 0.24 * signZ],
    ];
    if (signZ < 0) pts.reverse();
    const wingGeo = createPlanformExtrude(pts, 0.11, true);
    const wingMesh = addOutlinedMesh(group, wingGeo, mats.hullLight, mats.inkEdges, 24);
    wingMesh.position.set(0, 0.64, 0);
    // Subtle high-wing anhedral (-0.05 rad)
    wingMesh.rotation.x = -0.045 * signZ;

    // Wingtip nav light (red port -Z, green starboard +Z)
    const navGeo = new THREE.SphereGeometry(0.085, 8, 8);
    const navMesh = new THREE.Mesh(navGeo, signZ < 0 ? mats.navRed : mats.navGreen);
    navMesh.position.set(-0.34, 0.48, 3.88 * signZ);
    group.add(navMesh);

    // Flag accent patch on outer wing
    const wingPatchGeo = new THREE.BoxGeometry(0.46, 0.02, 0.56);
    const wingPatch = new THREE.Mesh(wingPatchGeo, mats.flag);
    wingPatch.position.set(-0.02, 0.59, 2.75 * signZ);
    wingPatch.rotation.x = -0.045 * signZ;
    group.add(wingPatch);
  };
  buildHalfWing(1);
  buildHalfWing(-1);

  // 4 Under-wing turbine pods (inboard & outboard per wing, intake facing +X)
  const nacelleGeo = new THREE.CylinderGeometry(0.19, 0.16, 1.05, 10);
  nacelleGeo.rotateZ(-Math.PI / 2);
  const intakeRingGeo = new THREE.CylinderGeometry(0.195, 0.195, 0.12, 10);
  intakeRingGeo.rotateZ(-Math.PI / 2);
  const pylonGeo = new THREE.BoxGeometry(0.62, 0.34, 0.09);

  const engineSpecs: Array<{ x: number; y: number; z: number }> = [
    { x: 0.72, y: 0.25, z: -1.45 },
    { x: 0.34, y: 0.17, z: -2.55 },
    { x: 0.72, y: 0.25, z: 1.45 },
    { x: 0.34, y: 0.17, z: 2.55 },
  ];
  for (const spec of engineSpecs) {
    const pylon = addOutlinedMesh(group, pylonGeo, mats.deck, mats.inkEdges);
    pylon.position.set(spec.x - 0.06, spec.y + 0.22, spec.z);

    const pod = addOutlinedMesh(group, nacelleGeo, mats.hull, mats.inkEdges, 26);
    pod.position.set(spec.x, spec.y, spec.z);

    const ring = addOutlinedMesh(group, intakeRingGeo, mats.deck, mats.inkEdges, 26);
    ring.position.set(spec.x + 0.52, spec.y, spec.z);
  }

  // Tall swept T-tail vertical fin + high horizontal stabilizer
  const finGeo = createVerticalFinExtrude(
    [
      [-2.45, 0.25],
      [-3.75, 2.02],
      [-4.22, 2.02],
      [-3.75, 0.18],
    ],
    0.13,
  );
  addOutlinedMesh(group, finGeo, mats.hull, mats.inkEdges, 22);

  // Tail flag flash
  const tailFlagGeo = new THREE.BoxGeometry(0.66, 0.34, 0.155);
  const tailFlag = addOutlinedMesh(group, tailFlagGeo, mats.flag, mats.inkEdges);
  tailFlag.position.set(-3.75, 1.56, 0);

  // T-tail horizontal stabilizer mounted cleanly atop vertical fin
  const tStabPts: [number, number][] = [
    [-3.52, 0.0],
    [-4.12, 1.48],
    [-4.48, 1.48],
    [-4.22, 0.0],
    [-4.48, -1.48],
    [-4.12, -1.48],
  ];
  const tStabGeo = createPlanformExtrude(tStabPts, 0.09, true);
  const tStab = addOutlinedMesh(group, tStabGeo, mats.hullLight, mats.inkEdges, 24);
  tStab.position.set(0, 2.02, 0);

  return {
    kind: 'cargo_plane',
    group,
    noseAnchor: [4.25, -0.04, 0],
    tailAnchor: [-4.15, 0.22, 0],
    weaponAnchor: [-2.6, -0.34, 0],
  };
}

/**
 * 2. createFighterJet(camo, flagColor)
 * Sleek delta/swept fighter: sharp nosecone (+X), tinted angled canopy,
 * twin canted vertical stabilizers, side intakes, twin -X exhaust nozzles,
 * and warm amber afterburner glow cones scaled by timeSec.
 */
export function createFighterJet(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): AirAssetResult {
  const mats = createAirMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Sharp nosecone pointing strictly +X (tip at x = +3.75)
  const noseGeo = new THREE.ConeGeometry(0.32, 1.55, 10);
  noseGeo.rotateZ(-Math.PI / 2);
  noseGeo.translate(2.98, -0.02, 0);
  addOutlinedMesh(group, noseGeo, mats.deck, mats.inkEdges, 26);

  // Forward cockpit fuselage section
  const fwdBodyGeo = new THREE.BoxGeometry(2.15, 0.56, 0.72);
  const fwdBody = addOutlinedMesh(group, fwdBodyGeo, mats.hull, mats.inkEdges);
  fwdBody.position.set(1.18, -0.02, 0);

  // Center-aft twin-engine spine fuselage
  const aftBodyGeo = new THREE.BoxGeometry(3.25, 0.58, 1.02);
  const aftBody = addOutlinedMesh(group, aftBodyGeo, mats.hull, mats.inkEdges);
  aftBody.position.set(-1.32, 0.0, 0);

  // Dorsal spine ridge blending canopy into aft deck
  const spineGeo = new THREE.BoxGeometry(2.95, 0.22, 0.52);
  const spine = addOutlinedMesh(group, spineGeo, mats.hullLight, mats.inkEdges);
  spine.position.set(-0.62, 0.36, 0);

  // Tinted angled bubble canopy seated atop forward cockpit
  const canopyGeo = createVerticalFinExtrude(
    [
      [0.65, 0.24],
      [1.22, 0.62],
      [1.82, 0.56],
      [2.28, 0.24],
    ],
    0.44,
  );
  addOutlinedMesh(group, canopyGeo, mats.canopy, mats.inkEdges, 22);

  // Side air intakes (flanking cockpit, facing +X)
  const intakeGeo = new THREE.BoxGeometry(1.48, 0.42, 0.28);
  const intakeFaceGeo = new THREE.BoxGeometry(0.06, 0.32, 0.22);
  for (const signZ of [-1, 1] as const) {
    const intake = addOutlinedMesh(group, intakeGeo, mats.hullLight, mats.inkEdges);
    intake.position.set(0.35, -0.08, 0.58 * signZ);

    const intakeFace = new THREE.Mesh(intakeFaceGeo, mats.seamMat);
    intakeFace.position.set(1.1, -0.08, 0.58 * signZ);
    group.add(intakeFace);
  }

  // Swept delta / cropped-delta main wings + LERX strakes
  const deltaWingPts: [number, number][] = [
    [1.45, 0.38],
    [0.55, 0.72],
    [-1.42, 2.48],
    [-2.25, 2.48],
    [-2.35, 0.48],
    [-2.35, -0.48],
    [-2.25, -2.48],
    [-1.42, -2.48],
    [0.55, -0.72],
    [1.45, -0.38],
  ];
  const mainWingGeo = createPlanformExtrude(deltaWingPts, 0.08, true);
  addOutlinedMesh(group, mainWingGeo, mats.hullLight, mats.inkEdges, 24);

  // Horizontal stabilators at tail
  const hStabPts: [number, number][] = [
    [-2.22, 0.48],
    [-2.82, 1.38],
    [-3.25, 1.38],
    [-3.05, 0.48],
  ];
  for (const signZ of [-1, 1] as const) {
    const pts: [number, number][] = hStabPts.map(([x, z]) => [x, z * signZ]);
    if (signZ < 0) pts.reverse();
    const stabGeo = createPlanformExtrude(pts, 0.06, true);
    addOutlinedMesh(group, stabGeo, mats.hull, mats.inkEdges, 24);
  }

  // Twin canted vertical stabilizers at -X tail + flag insignia strip
  const vFinGeo = createVerticalFinExtrude(
    [
      [-1.78, 0.18],
      [-2.68, 1.24],
      [-3.18, 1.24],
      [-3.02, 0.18],
    ],
    0.075,
  );
  const finStripeGeo = new THREE.BoxGeometry(0.45, 0.18, 0.095);
  for (const signZ of [-1, 1] as const) {
    const vFin = addOutlinedMesh(group, vFinGeo, mats.hull, mats.inkEdges, 22);
    vFin.position.set(0, 0.12, 0.44 * signZ);
    vFin.rotation.x = 0.24 * signZ; // outward canted twin tails

    const stripe = new THREE.Mesh(finStripeGeo, mats.flag);
    stripe.position.set(-2.78, 1.02, 0.63 * signZ);
    stripe.rotation.x = 0.24 * signZ;
    group.add(stripe);
  }

  // Twin exhaust nozzles strictly at -X tail + warm amber afterburner glow cones
  const nozzleGeo = new THREE.CylinderGeometry(0.2, 0.23, 0.42, 10);
  nozzleGeo.rotateZ(-Math.PI / 2);
  const exhaustNodes: THREE.Mesh[] = [];

  for (const sideZ of [-0.26, 0.26]) {
    const nozzle = addOutlinedMesh(group, nozzleGeo, mats.deck, mats.inkEdges, 26);
    nozzle.position.set(-3.12, 0.0, sideZ);

    const outerCone = createAfterburnerCone(0.18, 1.48, DIORAMA_AMBER_HEX);
    outerCone.position.set(-3.32, 0.0, sideZ);
    group.add(outerCone);

    const coreCone = createAfterburnerCone(0.1, 0.88, 0xfff3c4);
    coreCone.position.set(-3.32, 0.0, sideZ);
    group.add(coreCone);

    exhaustNodes.push(outerCone, coreCone);
  }

  // Under-belly centerline ordnance pylon (weaponAnchor)
  const pylonGeo = new THREE.BoxGeometry(0.82, 0.14, 0.14);
  const pylon = addOutlinedMesh(group, pylonGeo, mats.deck, mats.inkEdges);
  pylon.position.set(0.15, -0.34, 0);

  return {
    kind: 'fighter_jet',
    group,
    noseAnchor: [3.75, -0.02, 0],
    tailAnchor: [-3.34, 0.0, 0],
    weaponAnchor: [0.15, -0.44, 0],
    exhaustNodes,
  };
}

/**
 * 3. createHelicopter(camo, flagColor)
 * Angular utility/attack chopper: sloped cockpit glass, tapered tail boom,
 * landing skids, side stub wings, separate `mainRotor` and `tailRotor` group refs
 * returned in `rotorNodes` so they spin smoothly from `timeSec`.
 */
export function createHelicopter(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): AirAssetResult {
  const mats = createAirMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Angular faceted cabin body centered around origin
  const cabinGeo = createVerticalFinExtrude(
    [
      [-1.05, -0.42],
      [1.05, -0.42],
      [2.12, -0.14],
      [2.12, 0.12],
      [1.25, 0.62],
      [0.45, 0.88],
      [-0.85, 0.84],
      [-1.25, 0.42],
    ],
    1.04,
  );
  addOutlinedMesh(group, cabinGeo, mats.hull, mats.inkEdges, 22);

  // Sloped tinted cockpit glass canopy facing +X
  const cockpitGeo = createVerticalFinExtrude(
    [
      [0.72, 0.14],
      [1.92, 0.14],
      [1.22, 0.64],
      [0.62, 0.64],
    ],
    0.92,
  );
  addOutlinedMesh(group, cockpitGeo, mats.canopy, mats.inkEdges, 22);

  // Nose EO/FLIR sensor turret strictly at +X nose
  const turretGeo = new THREE.SphereGeometry(0.18, 10, 8);
  const turret = addOutlinedMesh(group, turretGeo, mats.deck, mats.inkEdges, 30);
  turret.position.set(2.2, -0.12, 0);

  // Twin engine cowling fairing atop cabin
  const cowlGeo = new THREE.BoxGeometry(1.55, 0.34, 0.72);
  const cowl = addOutlinedMesh(group, cowlGeo, mats.hullLight, mats.inkEdges);
  cowl.position.set(-0.22, 0.92, 0);

  // Tapered tail boom extending strictly aft (-X)
  const boomGeo = new THREE.CylinderGeometry(0.11, 0.24, 2.55, 6);
  boomGeo.rotateZ(-Math.PI / 2);
  const boom = addOutlinedMesh(group, boomGeo, mats.hull, mats.inkEdges, 22);
  boom.position.set(-2.35, 0.36, 0);

  // Swept vertical tail fin + flag stripe
  const tailFinGeo = createVerticalFinExtrude(
    [
      [-3.15, 0.28],
      [-3.68, 1.05],
      [-4.02, 1.05],
      [-3.72, 0.26],
    ],
    0.1,
  );
  addOutlinedMesh(group, tailFinGeo, mats.hullLight, mats.inkEdges, 22);

  const tailFlagGeo = new THREE.BoxGeometry(0.36, 0.22, 0.12);
  const tailFlag = addOutlinedMesh(group, tailFlagGeo, mats.flag, mats.inkEdges);
  tailFlag.position.set(-3.66, 0.78, 0);

  // Small horizontal tailplane on boom
  const hTailGeo = new THREE.BoxGeometry(0.34, 0.06, 0.98);
  const hTail = addOutlinedMesh(group, hTailGeo, mats.deck, mats.inkEdges);
  hTail.position.set(-2.98, 0.36, 0);

  // Tubular landing skids cleanly strutted into fuselage belly (zero floating)
  const skidGeo = new THREE.CylinderGeometry(0.045, 0.045, 2.65, 8);
  skidGeo.rotateZ(-Math.PI / 2);
  const skidStrutGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.52, 6);

  for (const sideZ of [-0.66, 0.66]) {
    const skid = addOutlinedMesh(group, skidGeo, mats.deck, mats.inkEdges, 28);
    skid.position.set(0.18, -0.82, sideZ);

    for (const strutX of [-0.55, 0.85]) {
      const strut = addOutlinedMesh(group, skidStrutGeo, mats.deck, mats.inkEdges, 28);
      strut.position.set(strutX, -0.6, sideZ * 0.8);
      strut.rotation.x = sideZ > 0 ? -0.42 : 0.42;
    }
  }

  // Side stub wings + rocket pod ordnance pointing strictly +X
  const stubWingGeo = new THREE.BoxGeometry(0.62, 0.09, 2.38);
  const stubWing = addOutlinedMesh(group, stubWingGeo, mats.hullLight, mats.inkEdges);
  stubWing.position.set(0.18, 0.02, 0);

  const podGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.92, 8);
  podGeo.rotateZ(-Math.PI / 2);
  for (const sideZ of [-1.02, 1.02]) {
    const pod = addOutlinedMesh(group, podGeo, mats.deck, mats.inkEdges, 26);
    pod.position.set(0.24, -0.14, sideZ);
  }

  // Separate `mainRotor` group ref spinning around Y
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0.08, 1.24, 0);

  const mastGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.28, 8);
  const mast = addOutlinedMesh(mainRotor, mastGeo, mats.deck, mats.inkEdges);
  mast.position.set(0, -0.1, 0);

  const hubGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.12, 8);
  addOutlinedMesh(mainRotor, hubGeo, mats.accent, mats.inkEdges);

  const mainBladeGeo = new THREE.BoxGeometry(2.65, 0.035, 0.18);
  for (let i = 0; i < 4; i++) {
    const bladeWrap = new THREE.Group();
    bladeWrap.rotation.y = (i * Math.PI) / 2;
    const blade = addOutlinedMesh(bladeWrap, mainBladeGeo, mats.deck, mats.inkEdges);
    blade.position.set(1.38, 0.02, 0);
    mainRotor.add(bladeWrap);
  }
  group.add(mainRotor);

  // Separate `tailRotor` group ref spinning around Z
  const tailRotor = new THREE.Group();
  tailRotor.position.set(-3.76, 0.86, -0.14);

  const tailHubGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.1, 8);
  tailHubGeo.rotateX(Math.PI / 2);
  addOutlinedMesh(tailRotor, tailHubGeo, mats.accent, mats.inkEdges);

  const tailBladeGeo = new THREE.BoxGeometry(0.42, 0.07, 0.025);
  for (let i = 0; i < 4; i++) {
    const tWrap = new THREE.Group();
    tWrap.rotation.z = (i * Math.PI) / 2;
    const tBlade = addOutlinedMesh(tWrap, tailBladeGeo, mats.deck, mats.inkEdges);
    tBlade.position.set(0.24, 0, -0.02);
    tailRotor.add(tWrap);
  }
  group.add(tailRotor);

  return {
    kind: 'helicopter',
    group,
    noseAnchor: [2.38, -0.12, 0],
    tailAnchor: [-3.95, 0.65, 0],
    weaponAnchor: [0.72, -0.14, 1.02],
    rotorNodes: { mainRotor, tailRotor },
  };
}

/**
 * 4. createCruiseMissile(camo, flagColor)
 * Sleek anti-ship missile (Styx / BrahMos silhouette):
 * - Cylindrical body centered at (0,0,0), pointed nosecone strictly at +X (+2.25)
 * - Mid-body delta stub wings, rear cruciform fins
 * - Bright amber/white exhaust cone anchored strictly at tailAnchor (-X)
 */
export function createCruiseMissile(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): AirAssetResult {
  const mats = createAirMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Main cylindrical fuselage along +X (-1.55 to +1.45)
  const bodyGeo = new THREE.CylinderGeometry(0.24, 0.24, 3.0, 12);
  bodyGeo.rotateZ(-Math.PI / 2);
  addOutlinedMesh(group, bodyGeo, mats.hullLight, mats.inkEdges, 26);

  // Flag identification band near forward section
  const bandGeo = new THREE.CylinderGeometry(0.248, 0.248, 0.34, 12);
  bandGeo.rotateZ(-Math.PI / 2);
  const band = addOutlinedMesh(group, bandGeo, mats.flag, mats.inkEdges, 35);
  band.position.set(0.92, 0, 0);

  // Pointed ogive seeker nosecone strictly at +X (tip at +2.25)
  const noseGeo = new THREE.ConeGeometry(0.24, 0.82, 12);
  noseGeo.rotateZ(-Math.PI / 2);
  noseGeo.translate(1.86, 0, 0);
  addOutlinedMesh(group, noseGeo, mats.accent, mats.inkEdges, 28);

  // Ventral ramjet / intake scoop fairing along underside
  const scoopGeo = new THREE.BoxGeometry(1.55, 0.16, 0.24);
  const scoop = addOutlinedMesh(group, scoopGeo, mats.deck, mats.inkEdges);
  scoop.position.set(-0.05, -0.24, 0);

  // Mid-body delta stub wings (port & starboard)
  const deltaPts: [number, number][] = [
    [0.52, 0.2],
    [-0.58, 1.18],
    [-0.95, 1.18],
    [-0.82, 0.2],
  ];
  for (const signZ of [-1, 1] as const) {
    const pts: [number, number][] = deltaPts.map(([x, z]) => [x, z * signZ]);
    if (signZ < 0) pts.reverse();
    const wingGeo = createPlanformExtrude(pts, 0.055, true);
    addOutlinedMesh(group, wingGeo, mats.hull, mats.inkEdges, 24);
  }

  // Rear cruciform control fins at -X
  const finHGeo = new THREE.BoxGeometry(0.46, 0.045, 0.98);
  const finH = addOutlinedMesh(group, finHGeo, mats.deck, mats.inkEdges);
  finH.position.set(-1.32, 0, 0);

  const finVGeo = new THREE.BoxGeometry(0.46, 0.98, 0.045);
  const finV = addOutlinedMesh(group, finVGeo, mats.deck, mats.inkEdges);
  finV.position.set(-1.32, 0, 0);

  // Tapered nozzle ring at tail (-X = -1.66)
  const nozzleGeo = new THREE.CylinderGeometry(0.18, 0.23, 0.24, 10);
  nozzleGeo.rotateZ(-Math.PI / 2);
  const nozzle = addOutlinedMesh(group, nozzleGeo, mats.deck, mats.inkEdges, 26);
  nozzle.position.set(-1.62, 0, 0);

  // Bright amber + white-hot exhaust cones strictly anchored at tailAnchor (-1.74, 0, 0) opening -X
  const outerExhaust = createAfterburnerCone(0.22, 1.68, DIORAMA_AMBER_HEX);
  outerExhaust.position.set(-1.74, 0, 0);
  group.add(outerExhaust);

  const coreExhaust = createAfterburnerCone(0.12, 1.02, 0xffffff);
  coreExhaust.position.set(-1.74, 0, 0);
  group.add(coreExhaust);

  return {
    kind: 'cruise_missile',
    group,
    noseAnchor: [2.27, 0, 0],
    tailAnchor: [-1.74, 0, 0],
    weaponAnchor: [2.27, 0, 0],
    exhaustNodes: [outerExhaust, coreExhaust],
  };
}
