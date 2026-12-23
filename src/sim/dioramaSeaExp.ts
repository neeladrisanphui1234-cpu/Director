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

export type SeaExpKind =
  | 'aircraft_carrier'
  | 'destroyer'
  | 'corvette'
  | 'patrol_boat'
  | 'oil_tanker'
  | 'sea_mine';

export interface SeaExpResult {
  kind: SeaExpKind;
  group: THREE.Group;
  bowAnchor: Vec3Tuple;
  sternAnchor: Vec3Tuple;
  deckSlots: Vec3Tuple[];
  weaponAnchor: Vec3Tuple;
}

export const disposeSeaExpGroup = disposeSeaAssetGroup;

interface SeaExpMats {
  hull: THREE.MeshStandardMaterial;
  hullLight: THREE.MeshStandardMaterial;
  deck: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  markingAccent: THREE.MeshStandardMaterial;
  stripe: THREE.MeshStandardMaterial;
  amberWindow: THREE.MeshBasicMaterial;
  flag: THREE.MeshStandardMaterial;
  inkEdges: THREE.LineBasicMaterial;
  railingLine: THREE.LineBasicMaterial;
}

function createMaterials(
  camoInput: CamoPresetId | CamoPalette,
  flagColor: THREE.ColorRepresentation,
): SeaExpMats {
  const palette = resolveCamoPalette(camoInput);
  const hullColor = new THREE.Color(palette.hull);
  const hullLightColor = hullColor.clone().lerp(new THREE.Color(0xffffff), 0.14);
  const deckColor = new THREE.Color(palette.deck);
  const accentColor = new THREE.Color(palette.accent);

  return {
    hull: new THREE.MeshStandardMaterial({
      color: hullColor,
      roughness: 0.8,
      metalness: 0.14,
      flatShading: true,
    }),
    hullLight: new THREE.MeshStandardMaterial({
      color: hullLightColor,
      roughness: 0.76,
      metalness: 0.14,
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
      emissiveIntensity: 0.18,
      roughness: 0.6,
      metalness: 0.12,
      flatShading: true,
    }),
    markingAccent: new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.18,
      roughness: 0.6,
      metalness: 0.12,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    stripe: new THREE.MeshStandardMaterial({
      color: 0xd0dce5,
      roughness: 0.7,
      metalness: 0.05,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    amberWindow: new THREE.MeshBasicMaterial({ color: DIORAMA_AMBER_HEX }),
    flag: new THREE.MeshStandardMaterial({
      color: new THREE.Color(flagColor),
      emissive: new THREE.Color(flagColor),
      emissiveIntensity: 0.16,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.DoubleSide,
      flatShading: true,
    }),
    inkEdges: new THREE.LineBasicMaterial({
      color: DIORAMA_INK_HEX,
      transparent: true,
      opacity: 0.9,
    }),
    railingLine: new THREE.LineBasicMaterial({
      color: DIORAMA_INK_HEX,
      transparent: true,
      opacity: 0.84,
    }),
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

function createHullExtrude(
  pointsXZ: readonly [number, number][],
  depthY: number,
  bottomY: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  pointsXZ.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: depthY,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.055,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bottomY, 0);
  geo.computeVertexNormals();
  return geo;
}

function createTranslucentVWake(length: number, width: number, intensity = 1.0): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(length, width, 16, 12);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xc8f2ff) },
      uIntensity: { value: intensity },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float axial = smoothstep(0.0, 0.92, vUv.x);
        float sternBoost = smoothstep(0.45, 1.0, vUv.x);
        float spread = mix(0.46, 0.14, vUv.x);
        float distCenter = abs(vUv.y - 0.5);
        float arm = exp(-pow((distCenter - spread * 0.72) / 0.068, 2.0));
        float innerArm = exp(-pow((distCenter - spread * 0.34) / 0.058, 2.0)) * 0.55;
        float coreWash = smoothstep(spread, 0.0, distCenter) * (0.16 + sternBoost * 0.22);
        float edgeFade = smoothstep(0.5, 0.38, distCenter);
        float alpha = (arm * 0.42 + innerArm * 0.30 + coreWash) * axial * edgeFade * uIntensity;
        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.58));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 3;
  return mesh;
}

function createRailings(
  runs: Array<{ x0: number; z0: number; x1: number; z1: number; yBase: number; posts: number }>,
  railingMat: THREE.LineBasicMaterial,
): THREE.LineSegments {
  const pts: number[] = [];
  for (const r of runs) {
    const yTop = r.yBase + 0.2;
    const yMid = r.yBase + 0.1;
    pts.push(r.x0, yTop, r.z0, r.x1, yTop, r.z1);
    pts.push(r.x0, yMid, r.z0, r.x1, yMid, r.z1);
    for (let i = 0; i <= r.posts; i++) {
      const f = i / r.posts;
      const px = r.x0 + (r.x1 - r.x0) * f;
      const pz = r.z0 + (r.z1 - r.z0) * f;
      pts.push(px, r.yBase, pz, px, yTop, pz);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return new THREE.LineSegments(geo, railingMat);
}

/**
 * 1. createAircraftCarrier(camo, flagColor)
 * Fleet carrier with flared angled flight deck, ski-jump bow (+X), starboard island,
 * runway centerline & catapult markings, V-shaped wake, and `deckSlots[]` for air wings.
 */
export function createAircraftCarrier(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): SeaExpResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Lower hull (bottom y = -0.58, hangar top y = 0.86)
  const hullOutline: [number, number][] = [
    [-6.6, -1.16],
    [3.8, -1.26],
    [5.8, -0.78],
    [6.9, 0.0],
    [5.8, 0.78],
    [3.8, 1.26],
    [-6.6, 1.16],
  ];
  addOutlinedMesh(group, createHullExtrude(hullOutline, 1.44, -0.58), mats.hull, mats.inkEdges, 22);

  // Dark waterline boot-top band
  const bootGeo = createHullExtrude(hullOutline, 0.26, -0.64);
  bootGeo.scale(1.006, 1, 1.012);
  addOutlinedMesh(group, bootGeo, mats.deck, mats.inkEdges, 30);

  // Cantilevered angled flight deck (y = 0.86..1.14)
  const flightDeckOutline: [number, number][] = [
    [-6.8, -1.36],
    [-2.4, -1.78],
    [1.6, -1.78],
    [4.6, -1.18],
    [6.8, -0.66],
    [6.8, 0.66],
    [4.2, 1.38],
    [-6.8, 1.38],
  ];
  addOutlinedMesh(
    group,
    createHullExtrude(flightDeckOutline, 0.28, 0.86),
    mats.deck,
    mats.inkEdges,
    22,
  );

  // Bow ski-jump ramp tip (+X)
  const rampShape = new THREE.Shape();
  rampShape.moveTo(4.8, 1.14);
  rampShape.lineTo(6.95, 1.42);
  rampShape.lineTo(6.95, 1.14);
  rampShape.closePath();
  const rampGeo = new THREE.ExtrudeGeometry(rampShape, { depth: 1.28, bevelEnabled: false });
  rampGeo.translate(0, 0, -0.64);
  rampGeo.computeVertexNormals();
  addOutlinedMesh(group, rampGeo, mats.deck, mats.inkEdges, 24);

  // Angled landing deck center dashes & edge stripes (+0.015 above flight deck top y=1.21)
  const dashGeo = new THREE.BoxGeometry(0.68, 0.02, 0.12);
  for (let i = 0; i < 6; i++) {
    const dash = new THREE.Mesh(dashGeo, mats.stripe);
    dash.position.set(-5.4 + i * 1.45, 1.225, -0.45 + i * 0.07);
    dash.rotation.y = -0.05;
    group.add(dash);
  }
  const edgeStripeGeo = new THREE.BoxGeometry(10.8, 0.02, 0.08);
  const portEdge = new THREE.Mesh(edgeStripeGeo, mats.markingAccent);
  portEdge.position.set(-0.8, 1.225, -1.28);
  portEdge.rotation.y = -0.04;
  group.add(portEdge);

  // Starboard Island Superstructure (+Z side)
  const islandBase = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(2.85, 0.92, 0.72),
    mats.hullLight,
    mats.inkEdges,
  );
  islandBase.position.set(-0.75, 1.66, 1.18);

  const islandBridge = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(1.75, 0.62, 0.66),
    mats.hull,
    mats.inkEdges,
  );
  islandBridge.position.set(-0.45, 2.38, 1.18);

  const islandWin = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 0.7), mats.amberWindow);
  islandWin.position.set(-0.4, 2.48, 1.18);
  group.add(islandWin);

  const mast = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.08, 0.22, 1.35, 4),
    mats.deck,
    mats.inkEdges,
  );
  mast.position.set(-0.2, 3.25, 1.18);

  const radarBar = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(0.14, 0.16, 0.88),
    mats.hullLight,
    mats.inkEdges,
  );
  radarBar.position.set(-0.2, 3.92, 1.18);

  const flagGeo = new THREE.PlaneGeometry(0.95, 0.46);
  flagGeo.translate(-0.47, 0, 0);
  const flagMesh = addOutlinedMesh(group, flagGeo, mats.flag, mats.inkEdges, 40);
  flagMesh.position.set(-0.2, 3.68, 1.18);

  const funnel = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(0.84, 0.76, 0.56),
    mats.deck,
    mats.inkEdges,
  );
  funnel.position.set(-1.55, 2.38, 1.18);

  // Soft translucent V-shaped sea foam wake
  const wakeMesh = createTranslucentVWake(9.5, 4.2, 1.0);
  wakeMesh.position.set(-11.4, 0.06, 0);
  group.add(wakeMesh);

  return {
    kind: 'aircraft_carrier',
    group,
    bowAnchor: [6.95, 1.0, 0],
    sternAnchor: [-6.8, 0.9, 0],
    deckSlots: [
      [3.8, 1.21, -0.35],
      [1.4, 1.21, -0.55],
      [-1.5, 1.21, -0.82],
      [-4.2, 1.21, -0.88],
      [-4.8, 1.21, 0.52],
      [2.6, 1.21, 0.58],
    ],
    weaponAnchor: [3.6, 1.32, 0],
  };
}

/**
 * 2. createDestroyer(camo, flagColor)
 * Guided-Missile Destroyer (Kolkata / Arleigh Burke silhouette):
 * forward & aft VLS grids, octagonal SPY phased-array bridge, twin angled funnels,
 * forward naval gun, aft helipad (`H`), and `weaponAnchor` over forward VLS.
 */
export function createDestroyer(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): SeaExpResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  const hullOutline: [number, number][] = [
    [-5.2, -0.86],
    [1.8, -1.04],
    [3.9, -0.7],
    [5.55, 0.0],
    [3.9, 0.7],
    [1.8, 1.04],
    [-5.2, 0.86],
  ];
  addOutlinedMesh(group, createHullExtrude(hullOutline, 1.22, -0.48), mats.hull, mats.inkEdges, 20);

  const bootGeo = createHullExtrude(hullOutline, 0.24, -0.54);
  bootGeo.scale(1.008, 1, 1.015);
  addOutlinedMesh(group, bootGeo, mats.deck, mats.inkEdges, 30);

  // Raised bow forecastle
  const forecastleOutline: [number, number][] = [
    [1.65, -0.94],
    [3.8, -0.62],
    [5.42, 0.0],
    [3.8, 0.62],
    [1.65, 0.94],
  ];
  addOutlinedMesh(
    group,
    createHullExtrude(forecastleOutline, 0.26, 0.72),
    mats.hullLight,
    mats.inkEdges,
    22,
  );

  // Forward naval gun turret
  const turret = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.32, 0.4, 0.3, 6),
    mats.hullLight,
    mats.inkEdges,
  );
  turret.position.set(3.55, 1.16, 0);

  const barrelGeo = new THREE.CylinderGeometry(0.042, 0.058, 1.18, 8);
  barrelGeo.rotateZ(-Math.PI / 2 + 0.14);
  const barrel = addOutlinedMesh(group, barrelGeo, mats.deck, mats.inkEdges);
  barrel.position.set(4.18, 1.26, 0);

  // Forward & Aft VLS grids
  const fwdVls = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(1.16, 0.16, 0.96),
    mats.deck,
    mats.inkEdges,
  );
  fwdVls.position.set(2.48, 1.08, 0);

  const vlsCellGeo = new THREE.BoxGeometry(0.2, 0.04, 0.2);
  for (let vx = -1; vx <= 1; vx++) {
    for (let vz = -1; vz <= 1; vz++) {
      const cell = addOutlinedMesh(group, vlsCellGeo, mats.hullLight, mats.inkEdges, 28);
      cell.position.set(2.48 + vx * 0.32, 1.17, vz * 0.28);
    }
  }

  // Faceted phased-array bridge superstructure
  const lowerHouse = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(2.75, 0.94, 1.56),
    mats.hull,
    mats.inkEdges,
  );
  lowerHouse.position.set(0.38, 1.22, 0);

  const spyBlock = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.84, 0.94, 0.74, 8),
    mats.hullLight,
    mats.inkEdges,
  );
  spyBlock.position.set(0.75, 2.02, 0);

  const frontWin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.98), mats.amberWindow);
  frontWin.position.set(1.56, 2.16, 0);
  group.add(frontWin);

  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.15, 1.66), mats.amberWindow);
  sideWin.position.set(0.84, 2.16, 0);
  group.add(sideWin);

  // Port & starboard RHIB lifeboat pods beside lower deckhouse
  const rhibGeo = new THREE.CylinderGeometry(0.13, 0.14, 0.78, 8);
  rhibGeo.rotateZ(Math.PI / 2);
  for (const sideZ of [-0.82, 0.82]) {
    const rhib = addOutlinedMesh(group, rhibGeo, mats.hullLight, mats.inkEdges, 26);
    rhib.position.set(-0.62, 1.04, sideZ);
  }

  // Dual stealth funnels
  for (const fx of [-0.45, -1.35]) {
    const funnel = addOutlinedMesh(
      group,
      new THREE.BoxGeometry(0.64, 0.74, 0.86),
      mats.deck,
      mats.inkEdges,
    );
    funnel.position.set(fx, 1.98, 0);
  }

  // Main stealth mast + thin whip antennas + SATCOM domes + flag
  const mast = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.12, 0.32, 1.52, 4),
    mats.hull,
    mats.inkEdges,
  );
  mast.rotation.y = Math.PI / 4;
  mast.position.set(0.58, 3.12, 0);

  const whipGeo = new THREE.CylinderGeometry(0.014, 0.02, 1.48, 5);
  for (const sideZ of [-0.48, 0.48]) {
    const whip = new THREE.Mesh(whipGeo, mats.deck);
    whip.position.set(0.58, 3.92, sideZ);
    whip.rotation.x = sideZ * 0.16;
    group.add(whip);
  }
  const satDomeGeo = new THREE.SphereGeometry(0.19, 8, 6);
  for (const sx of [0.02, -1.78]) {
    const dome = addOutlinedMesh(group, satDomeGeo, mats.hullLight, mats.inkEdges, 30);
    dome.position.set(sx, sx > 0 ? 2.46 : 1.66, sx > 0 ? 0.38 : -0.34);
  }

  const flagGeo = new THREE.PlaneGeometry(0.92, 0.44);
  flagGeo.translate(-0.46, 0, 0);
  const flagMesh = addOutlinedMesh(group, flagGeo, mats.flag, mats.inkEdges, 40);
  flagMesh.position.set(0.58, 3.68, 0);

  // Aft helicopter hangar + Aft VLS + Helipad ('H')
  const hangar = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(1.54, 0.78, 1.38),
    mats.hull,
    mats.inkEdges,
  );
  hangar.position.set(-2.35, 1.16, 0);

  const helipadBase = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(2.05, 0.05, 1.52),
    mats.deck,
    mats.inkEdges,
  );
  helipadBase.position.set(-4.12, 0.82, 0);

  const ringGeo = new THREE.RingGeometry(0.45, 0.54, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, mats.markingAccent);
  ring.position.set(-4.12, 0.862, 0);
  group.add(ring);

  const hLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.015, 0.56), mats.markingAccent);
  hLeft.position.set(-4.28, 0.862, 0);
  const hRight = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.015, 0.56), mats.markingAccent);
  hRight.position.set(-3.96, 0.862, 0);
  const hMid = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.015, 0.12), mats.markingAccent);
  hMid.position.set(-4.12, 0.862, 0);
  group.add(hLeft, hRight, hMid);

  // Painted deck safety border lines (polygonOffset via stripe)
  const deckLineGeo = new THREE.BoxGeometry(1.94, 0.014, 0.07);
  for (const sideZ of [-0.68, 0.68]) {
    const dl = new THREE.Mesh(deckLineGeo, mats.stripe);
    dl.position.set(-4.12, 0.861, sideZ);
    group.add(dl);
  }
  const centerLine = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.014, 0.08), mats.stripe);
  centerLine.position.set(-3.32, 0.861, 0);
  group.add(centerLine);

  const railings = createRailings(
    [
      { x0: -5.12, z0: -0.82, x1: -3.1, z1: -0.82, yBase: 0.82, posts: 5 },
      { x0: -5.12, z0: 0.82, x1: -3.1, z1: 0.82, yBase: 0.82, posts: 5 },
    ],
    mats.railingLine,
  );
  group.add(railings);

  const wakeMesh = createTranslucentVWake(7.8, 3.1, 1.0);
  wakeMesh.position.set(-9.1, 0.06, 0);
  group.add(wakeMesh);

  return {
    kind: 'destroyer',
    group,
    bowAnchor: [5.55, 0.62, 0],
    sternAnchor: [-5.2, 0.54, 0],
    deckSlots: [],
    weaponAnchor: [2.48, 1.24, 0],
  };
}

/**
 * 3. createCorvette(camo, flagColor)
 * Compact stealth corvette (Kamorta / Visby style), sloped tumblehome superstructure,
 * bow gun, midship angled AShM tubes, and V-shaped wake.
 */
export function createCorvette(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): SeaExpResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  const hullOutline: [number, number][] = [
    [-3.45, -0.68],
    [1.2, -0.8],
    [2.55, -0.52],
    [3.65, 0.0],
    [2.55, 0.52],
    [1.2, 0.8],
    [-3.45, 0.68],
  ];
  addOutlinedMesh(group, createHullExtrude(hullOutline, 1.02, -0.4), mats.hull, mats.inkEdges, 20);

  const stealthHouse = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.66, 0.92, 0.72, 4),
    mats.hullLight,
    mats.inkEdges,
  );
  stealthHouse.rotation.y = Math.PI / 4;
  stealthHouse.scale.set(1.9, 1, 1.05);
  stealthHouse.position.set(0.1, 0.98, 0);

  const frontWin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.78), mats.amberWindow);
  frontWin.position.set(1.06, 1.12, 0);
  group.add(frontWin);

  const bowGun = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.24, 0.28, 0.24, 6),
    mats.hullLight,
    mats.inkEdges,
  );
  bowGun.position.set(2.1, 0.78, 0);

  const barrelGeo = new THREE.CylinderGeometry(0.036, 0.045, 0.82, 8);
  barrelGeo.rotateZ(-Math.PI / 2 + 0.12);
  const barrel = addOutlinedMesh(group, barrelGeo, mats.deck, mats.inkEdges);
  barrel.position.set(2.55, 0.86, 0);

  // Midship angled anti-ship missile box launchers
  for (const sz of [-0.46, 0.46]) {
    const pod = addOutlinedMesh(
      group,
      new THREE.BoxGeometry(0.95, 0.24, 0.28),
      mats.deck,
      mats.inkEdges,
    );
    pod.position.set(-1.35, 0.84, sz);
    pod.rotation.z = 0.28;
  }

  const mast = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.1, 0.28, 1.28, 4),
    mats.hull,
    mats.inkEdges,
  );
  mast.rotation.y = Math.PI / 4;
  mast.position.set(-0.05, 1.94, 0);

  const flagGeo = new THREE.PlaneGeometry(0.68, 0.34);
  flagGeo.translate(-0.34, 0, 0);
  const flagMesh = addOutlinedMesh(group, flagGeo, mats.flag, mats.inkEdges, 40);
  flagMesh.position.set(-0.05, 2.42, 0);

  const wakeMesh = createTranslucentVWake(5.6, 2.4, 0.95);
  wakeMesh.position.set(-6.2, 0.05, 0);
  group.add(wakeMesh);

  return {
    kind: 'corvette',
    group,
    bowAnchor: [3.65, 0.48, 0],
    sternAnchor: [-3.45, 0.44, 0],
    deckSlots: [],
    weaponAnchor: [2.95, 0.92, 0],
  };
}

/**
 * 4. createPatrolBoat(camo, flagColor)
 * Fast interceptor / offshore patrol craft with raked wheelhouse,
 * forward remote turret, radar arch, and crisp high-speed V-wake.
 */
export function createPatrolBoat(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): SeaExpResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  const hullOutline: [number, number][] = [
    [-2.25, -0.52],
    [0.72, -0.6],
    [1.68, -0.38],
    [2.45, 0.0],
    [1.68, 0.38],
    [0.72, 0.6],
    [-2.25, 0.52],
  ];
  addOutlinedMesh(group, createHullExtrude(hullOutline, 0.72, -0.28), mats.hull, mats.inkEdges, 20);

  const cabin = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(1.38, 0.58, 0.84),
    mats.hullLight,
    mats.inkEdges,
  );
  cabin.position.set(-0.22, 0.74, 0);

  const win = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.72), mats.amberWindow);
  win.position.set(0.47, 0.82, 0);
  group.add(win);

  const arch = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(0.24, 0.56, 0.88),
    mats.deck,
    mats.inkEdges,
  );
  arch.position.set(-0.62, 1.28, 0);

  const radarBar = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(0.12, 0.1, 0.58),
    mats.accent,
    mats.inkEdges,
  );
  radarBar.position.set(-0.62, 1.6, 0);

  const fwdMount = addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.16, 0.2, 0.2, 6),
    mats.deck,
    mats.inkEdges,
  );
  fwdMount.position.set(1.22, 0.6, 0);

  const gunGeo = new THREE.CylinderGeometry(0.03, 0.04, 0.62, 6);
  gunGeo.rotateZ(-Math.PI / 2 + 0.1);
  const gun = addOutlinedMesh(group, gunGeo, mats.deck, mats.inkEdges);
  gun.position.set(1.52, 0.66, 0);

  const flagGeo = new THREE.PlaneGeometry(0.52, 0.28);
  flagGeo.translate(-0.26, 0, 0);
  const flagMesh = addOutlinedMesh(group, flagGeo, mats.flag, mats.inkEdges, 40);
  flagMesh.position.set(-0.62, 1.48, 0);

  const wakeMesh = createTranslucentVWake(4.6, 1.9, 1.0);
  wakeMesh.position.set(-4.5, 0.05, 0);
  group.add(wakeMesh);

  return {
    kind: 'patrol_boat',
    group,
    bowAnchor: [2.45, 0.34, 0],
    sternAnchor: [-2.25, 0.32, 0],
    deckSlots: [],
    weaponAnchor: [1.82, 0.68, 0],
  };
}

/**
 * 5. createOilTanker(camo, flagColor)
 * Long red/dark-slate VLCC supertanker for chokepoint & strait reels.
 * Aft white bridge tower, deck cargo pipelines, bulbous bow outline, bow strictly +X.
 */
export function createOilTanker(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#ef4444',
): SeaExpResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  const redHullMat = new THREE.MeshStandardMaterial({
    color: 0x8f2d2a,
    roughness: 0.84,
    metalness: 0.1,
    flatShading: true,
  });
  const whiteTowerMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ec,
    roughness: 0.72,
    metalness: 0.08,
    flatShading: true,
  });
  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0x9aa8b6,
    roughness: 0.58,
    metalness: 0.28,
    flatShading: true,
  });

  // Broad VLCC hull (bottom y = -0.62, main deck top y = 0.88, waterline y = 0)
  const hullOutline: [number, number][] = [
    [-7.1, -1.32],
    [-5.8, -1.52],
    [4.4, -1.52],
    [6.1, -1.04],
    [7.2, 0.0],
    [6.1, 1.04],
    [4.4, 1.52],
    [-5.8, 1.52],
    [-7.1, 1.32],
  ];
  addOutlinedMesh(group, createHullExtrude(hullOutline, 1.02, -0.14), mats.deck, mats.inkEdges, 22);

  // Red anti-fouling lower hull band seated around waterline (-0.64..-0.14)
  const lowerHullGeo = createHullExtrude(hullOutline, 0.5, -0.64);
  lowerHullGeo.scale(1.006, 1, 1.012);
  addOutlinedMesh(group, lowerHullGeo, redHullMat, mats.inkEdges, 24);

  // Bulbous bow projection strictly at +X below waterline
  const bulbGeo = new THREE.SphereGeometry(0.46, 10, 8);
  bulbGeo.scale(1.55, 0.72, 0.78);
  const bulb = addOutlinedMesh(group, bulbGeo, redHullMat, mats.inkEdges, 24);
  bulb.position.set(7.08, -0.34, 0);

  // Painted deck border & safety walkways (polygonOffset via stripe)
  const deckBorderGeo = new THREE.BoxGeometry(9.6, 0.02, 0.12);
  for (const sideZ of [-1.36, 1.36]) {
    const db = new THREE.Mesh(deckBorderGeo, mats.stripe);
    db.position.set(-0.2, 0.895, sideZ);
    group.add(db);
  }
  const deckCenterMat = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.018, 0.62), redHullMat);
  deckCenterMat.position.set(-0.1, 0.892, 0);
  group.add(deckCenterMat);

  // Longitudinal deck cargo pipelines + cross-over valves + midship manifold cranes
  const mainPipeGeo = new THREE.CylinderGeometry(0.085, 0.085, 8.8, 8);
  mainPipeGeo.rotateZ(Math.PI / 2);
  for (const pz of [-0.46, 0, 0.46]) {
    const pipe = addOutlinedMesh(group, mainPipeGeo, pipeMat, mats.inkEdges, 28);
    pipe.position.set(0.05, 1.02, pz);
  }

  const collarGeo = new THREE.BoxGeometry(0.24, 0.24, 1.24);
  for (const cx of [-3.4, -1.2, 1.1, 3.2]) {
    const collar = addOutlinedMesh(group, collarGeo, mats.hullLight, mats.inkEdges, 24);
    collar.position.set(cx, 1.0, 0);
  }

  // Midship manifold crane derricks
  const craneBaseGeo = new THREE.BoxGeometry(0.42, 0.56, 0.42);
  const craneArmGeo = new THREE.BoxGeometry(1.55, 0.12, 0.14);
  for (const sideZ of [-1.1, 1.1]) {
    const cb = addOutlinedMesh(group, craneBaseGeo, mats.hullLight, mats.inkEdges);
    cb.position.set(0.4, 1.16, sideZ);
    const arm = addOutlinedMesh(group, craneArmGeo, mats.markingAccent, mats.inkEdges);
    arm.position.set(0.88, 1.56, sideZ);
    arm.rotation.z = 0.28;
  }

  // Bow forecastle windlass block
  const windlass = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(1.25, 0.42, 1.56),
    mats.hullLight,
    mats.inkEdges,
  );
  windlass.position.set(5.35, 1.08, 0);

  // Aft white multi-tier bridge tower + funnel + amber window slits
  const aftBase = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(2.1, 1.18, 2.24),
    whiteTowerMat,
    mats.inkEdges,
  );
  aftBase.position.set(-5.35, 1.47, 0);

  const aftMid = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(1.55, 0.72, 1.98),
    whiteTowerMat,
    mats.inkEdges,
  );
  aftMid.position.set(-5.42, 2.42, 0);

  const bridgeWing = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(0.72, 0.36, 2.76),
    whiteTowerMat,
    mats.inkEdges,
  );
  bridgeWing.position.set(-5.18, 2.94, 0);

  const winFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 1.92), mats.amberWindow);
  winFront.position.set(-4.81, 2.96, 0);
  const winMid = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 1.32), mats.amberWindow);
  winMid.position.set(-4.63, 2.44, 0);
  group.add(winFront, winMid);

  const funnel = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(0.72, 0.92, 0.64),
    redHullMat,
    mats.inkEdges,
  );
  funnel.position.set(-6.12, 2.66, 0);
  const funnelCap = addOutlinedMesh(
    group,
    new THREE.BoxGeometry(0.78, 0.2, 0.68),
    mats.deck,
    mats.inkEdges,
  );
  funnelCap.position.set(-6.12, 3.16, 0);

  const mastGeo = new THREE.CylinderGeometry(0.04, 0.08, 1.25, 6);
  const mast = addOutlinedMesh(group, mastGeo, mats.deck, mats.inkEdges);
  mast.position.set(-5.24, 3.68, 0);

  const flagGeo = new THREE.PlaneGeometry(0.86, 0.44);
  flagGeo.translate(-0.43, 0, 0);
  const flagMesh = addOutlinedMesh(group, flagGeo, mats.flag, mats.inkEdges, 40);
  flagMesh.position.set(-5.24, 4.02, 0);

  const wakeMesh = createTranslucentVWake(9.2, 4.1, 0.95);
  wakeMesh.position.set(-11.4, 0.06, 0);
  group.add(wakeMesh);

  return {
    kind: 'oil_tanker',
    group,
    bowAnchor: [7.2, 0.56, 0],
    sternAnchor: [-7.1, 0.56, 0],
    deckSlots: [
      [2.2, 0.92, 0.85],
      [-2.2, 0.92, -0.85],
    ],
    weaponAnchor: [0.2, 1.15, 0],
  };
}

/**
 * 6. createSeaMine(camo, flagColor)
 * Moored spherical horned naval contact mine bobbing gently at y = 0 with submerged chain anchor.
 * Pure deterministic Fibonacci horn layout (zero Math.random()).
 */
export function createSeaMine(
  camo: CamoPresetId | CamoPalette = 'night_stealth',
  flagColor: THREE.ColorRepresentation = '#ef4444',
): SeaExpResult {
  const mats = createMaterials(camo, flagColor);
  const group = new THREE.Group();

  const mineBodyMat = new THREE.MeshStandardMaterial({
    color: 0x262e36,
    roughness: 0.78,
    metalness: 0.32,
    flatShading: true,
  });
  const hazardBandMat = new THREE.MeshStandardMaterial({
    color: 0x9b322e,
    roughness: 0.74,
    metalness: 0.16,
    flatShading: true,
  });

  // Primary mine casing peeking just above the y = 0 waterline
  const sphereGeo = new THREE.IcosahedronGeometry(0.64, 1);
  const sphere = addOutlinedMesh(group, sphereGeo, mineBodyMat, mats.inkEdges, 22);
  sphere.position.set(0, 0.12, 0);

  // Equatorial weld seam / hazard band ring
  const seamGeo = new THREE.TorusGeometry(0.65, 0.055, 6, 16);
  seamGeo.rotateX(Math.PI / 2);
  const seam = addOutlinedMesh(group, seamGeo, hazardBandMat, mats.inkEdges, 24);
  seam.position.set(0, 0.12, 0);

  // 10 deterministic Hertz contact horns distributed across upper & equatorial hemisphere
  const hornGeo = new THREE.CylinderGeometry(0.036, 0.068, 0.36, 6);
  const collarGeo = new THREE.CylinderGeometry(0.095, 0.11, 0.06, 6);
  const upVec = new THREE.Vector3(0, 1, 0);
  const dirVec = new THREE.Vector3();
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const hornCount = 10;

  for (let i = 0; i < hornCount; i++) {
    const yNorm = 0.92 - (i / (hornCount - 1)) * 1.15;
    const radXZ = Math.sqrt(Math.max(0.02, 1 - yNorm * yNorm));
    const theta = goldenAngle * i + 0.4;
    dirVec.set(Math.cos(theta) * radXZ, yNorm, Math.sin(theta) * radXZ).normalize();

    const hornPivot = new THREE.Group();
    hornPivot.position.copy(dirVec).multiplyScalar(0.62);
    hornPivot.position.y += 0.12;
    hornPivot.quaternion.setFromUnitVectors(upVec, dirVec);

    const collar = addOutlinedMesh(hornPivot, collarGeo, mats.deck, mats.inkEdges, 24);
    collar.position.y = 0.02;
    const horn = addOutlinedMesh(hornPivot, hornGeo, mats.accent, mats.inkEdges, 24);
    horn.position.y = 0.2;
    group.add(hornPivot);
  }

  // Mooring shackle + submerged chain links descending to concrete sinker block
  const linkGeo = new THREE.TorusGeometry(0.08, 0.024, 5, 10);
  for (let l = 0; l < 6; l++) {
    const link = addOutlinedMesh(group, linkGeo, mats.deck, mats.inkEdges, 26);
    link.position.set(0, -0.56 - l * 0.14, 0);
    link.rotation.y = (l % 2) * (Math.PI / 2);
  }

  const sinkerGeo = new THREE.BoxGeometry(0.68, 0.42, 0.68);
  const sinker = addOutlinedMesh(group, sinkerGeo, mats.deck, mats.inkEdges, 22);
  sinker.position.set(0, -1.62, 0);

  return {
    kind: 'sea_mine',
    group,
    bowAnchor: [0.85, 0.15, 0],
    sternAnchor: [-0.85, 0.15, 0],
    deckSlots: [],
    weaponAnchor: [0, 0.92, 0],
  };
}
