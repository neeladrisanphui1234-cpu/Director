import * as THREE from 'three';

export type Vec3Tuple = [number, number, number];

export type CamoPresetId =
  | 'naval_slate'
  | 'desert_tan'
  | 'olive_drab'
  | 'snow_arctic'
  | 'urban_grey'
  | 'night_stealth';

export interface CamoPalette {
  id: CamoPresetId;
  label: string;
  hull: string;
  deck: string;
  accent: string;
}

export const CAMO_PRESETS: Record<CamoPresetId, CamoPalette> = {
  naval_slate: {
    id: 'naval_slate',
    label: 'Naval Slate',
    hull: '#4c5a67',
    deck: '#2f3b45',
    accent: '#f5b041',
  },
  desert_tan: {
    id: 'desert_tan',
    label: 'Desert Tan',
    hull: '#b89f78',
    deck: '#7c674a',
    accent: '#f5b041',
  },
  olive_drab: {
    id: 'olive_drab',
    label: 'Olive Drab',
    hull: '#56634b',
    deck: '#384231',
    accent: '#e5c158',
  },
  snow_arctic: {
    id: 'snow_arctic',
    label: 'Snow Arctic',
    hull: '#cbd5e1',
    deck: '#64748b',
    accent: '#38bdf8',
  },
  urban_grey: {
    id: 'urban_grey',
    label: 'Urban Grey',
    hull: '#6b7280',
    deck: '#374151',
    accent: '#f97316',
  },
  night_stealth: {
    id: 'night_stealth',
    label: 'Night Stealth',
    hull: '#1f2937',
    deck: '#0f172a',
    accent: '#38bdf8',
  },
};

export const CAMO_PRESET_ORDER: readonly CamoPresetId[] = [
  'naval_slate',
  'desert_tan',
  'olive_drab',
  'snow_arctic',
  'urban_grey',
  'night_stealth',
];

export const DIORAMA_INK_HEX = 0x0b1117;
export const DIORAMA_FOG_HEX = 0x162938;
export const DIORAMA_OCEAN_HEX = 0x153543;
export const DIORAMA_AMBER_HEX = 0xf5b041;

export type SeaVesselKind = 'frigate' | 'missile_boat' | 'freighter' | 'submarine';

export interface SeaAssetResult {
  kind: SeaVesselKind;
  group: THREE.Group;
  bowAnchor: Vec3Tuple;
  sternAnchor: Vec3Tuple;
  deckSlots: Vec3Tuple[];
  weaponAnchor: Vec3Tuple;
}

export function resolveCamoPalette(camo: CamoPresetId | CamoPalette = 'naval_slate'): CamoPalette {
  if (typeof camo === 'string') {
    return CAMO_PRESETS[camo] ?? CAMO_PRESETS.naval_slate;
  }
  return camo;
}

/** Dispose all geometries and materials owned by a modular asset group */
export function disposeSeaAssetGroup(group: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  group.traverse((obj) => {
    const maybeMesh = obj as THREE.Mesh;
    if (maybeMesh.geometry) {
      geometries.add(maybeMesh.geometry);
    }
    const mat = maybeMesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => materials.add(m));
    } else if (mat) {
      materials.add(mat);
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

interface SharedAssetMaterials {
  hull: THREE.MeshStandardMaterial;
  hullLight: THREE.MeshStandardMaterial;
  deck: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  helipadAccent: THREE.MeshStandardMaterial;
  amberWindow: THREE.MeshBasicMaterial;
  flag: THREE.MeshStandardMaterial;
  inkEdges: THREE.LineBasicMaterial;
  railingLine: THREE.LineBasicMaterial;
  containerMats: THREE.MeshStandardMaterial[];
}

function createCamoMaterials(
  camoInput: CamoPresetId | CamoPalette,
  flagColor: THREE.ColorRepresentation,
): SharedAssetMaterials {
  const palette = resolveCamoPalette(camoInput);

  const hullColor = new THREE.Color(palette.hull);
  const hullLightColor = hullColor.clone().lerp(new THREE.Color(0xffffff), 0.14);
  const deckColor = new THREE.Color(palette.deck);
  const accentColor = new THREE.Color(palette.accent);

  const hull = new THREE.MeshStandardMaterial({
    color: hullColor,
    roughness: 0.8,
    metalness: 0.14,
    flatShading: true,
  });

  const hullLight = new THREE.MeshStandardMaterial({
    color: hullLightColor,
    roughness: 0.76,
    metalness: 0.14,
    flatShading: true,
  });

  const deck = new THREE.MeshStandardMaterial({
    color: deckColor,
    roughness: 0.86,
    metalness: 0.1,
    flatShading: true,
  });

  const accent = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.18,
    roughness: 0.6,
    metalness: 0.12,
    flatShading: true,
  });

  const helipadAccent = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.18,
    roughness: 0.6,
    metalness: 0.12,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const amberWindow = new THREE.MeshBasicMaterial({
    color: DIORAMA_AMBER_HEX,
  });

  const flag = new THREE.MeshStandardMaterial({
    color: new THREE.Color(flagColor),
    emissive: new THREE.Color(flagColor),
    emissiveIntensity: 0.15,
    roughness: 0.65,
    metalness: 0.05,
    side: THREE.DoubleSide,
    flatShading: true,
  });

  const inkEdges = new THREE.LineBasicMaterial({
    color: DIORAMA_INK_HEX,
    transparent: true,
    opacity: 0.9,
  });

  const railingLine = new THREE.LineBasicMaterial({
    color: DIORAMA_INK_HEX,
    transparent: true,
    opacity: 0.85,
  });

  // Deterministic multi-tone flat container materials harmonized to the active camo
  const containerOffsets = [
    hullColor.clone().lerp(new THREE.Color(0x284b5c), 0.45),
    hullColor.clone().lerp(new THREE.Color(0x7c4a3a), 0.48),
    hullColor.clone().lerp(new THREE.Color(0x37594f), 0.45),
    deckColor.clone().lerp(accentColor, 0.28),
    hullLightColor.clone().lerp(new THREE.Color(0x4c5a67), 0.35),
  ];
  const containerMats = containerOffsets.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.82,
        metalness: 0.12,
        flatShading: true,
      }),
  );

  return {
    hull,
    hullLight,
    deck,
    accent,
    helipadAccent,
    amberWindow,
    flag,
    inkEdges,
    railingLine,
    containerMats,
  };
}

/** Add a flat-shaded mesh with crisp dark-ink EdgesGeometry outline (#0b1117) */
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

/** Build an extruded symmetric ship hull centered at origin, bow pointing strictly +X */
function createHullExtrudeGeometry(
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

/**
 * Pure zero-texture soft translucent V-shaped sea foam wake trailing strictly -X.
 * Zero dashed lines, zero sharp edges.
 */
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
        // vUv.x = 1.0 at stern, 0.0 at far tail
        float axial = smoothstep(0.0, 0.92, vUv.x);
        float sternBoost = smoothstep(0.45, 1.0, vUv.x);

        // V-cone half-width widens smoothly toward stern tail (vUv.x -> 0)
        float spread = mix(0.46, 0.14, vUv.x);
        float distCenter = abs(vUv.y - 0.5);

        // Twin smooth V-shaped Kelvin foam ribbons (no dashes)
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

/** Add clean deck safety railings along port/starboard edges */
function createRailings(
  runs: Array<{ x0: number; z0: number; x1: number; z1: number; yBase: number; posts: number }>,
  railingMat: THREE.LineBasicMaterial,
): THREE.LineSegments {
  const pts: number[] = [];
  for (const r of runs) {
    const yTop = r.yBase + 0.22;
    const yMid = r.yBase + 0.11;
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
 * 1. createFrigate(camo, flagColor)
 * Angled stealthy hull, bridge superstructure, mast, geometric helipad ('H'),
 * rear deck railings, soft translucent V-shaped foam wake.
 * Bow strictly +X (+4.7), stern at -4.5, waterline at y = 0.
 */
export function createFrigate(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): SeaAssetResult {
  const mats = createCamoMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Main angled hull (bottom y=-0.46, deck top y=0.72, waterline y=0)
  const hullOutline: [number, number][] = [
    [-4.5, -0.82],
    [1.6, -0.96],
    [3.35, -0.66],
    [4.7, 0.0],
    [3.35, 0.66],
    [1.6, 0.96],
    [-4.5, 0.82],
  ];
  const hullGeo = createHullExtrudeGeometry(hullOutline, 1.18, -0.46);
  addOutlinedMesh(group, hullGeo, mats.hull, mats.inkEdges, 20);

  // Darkened waterline boot-top band seated flush at y = -0.52..-0.26
  const bootGeo = createHullExtrudeGeometry(hullOutline, 0.24, -0.52);
  bootGeo.scale(1.008, 1, 1.015);
  addOutlinedMesh(group, bootGeo, mats.deck, mats.inkEdges, 30);

  // Raised bow forecastle (top y = 0.96)
  const forecastleOutline: [number, number][] = [
    [1.45, -0.86],
    [3.3, -0.58],
    [4.62, 0.0],
    [3.3, 0.58],
    [1.45, 0.86],
  ];
  const forecastleGeo = createHullExtrudeGeometry(forecastleOutline, 0.24, 0.68);
  addOutlinedMesh(group, forecastleGeo, mats.hullLight, mats.inkEdges, 22);

  // Foredeck naval gun turret + VLS cell deck
  const turretBaseGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.28, 6);
  const turretBase = addOutlinedMesh(group, turretBaseGeo, mats.hullLight, mats.inkEdges);
  turretBase.position.set(2.88, 1.08, 0);

  const barrelGeo = new THREE.CylinderGeometry(0.04, 0.055, 1.08, 8);
  barrelGeo.rotateZ(-Math.PI / 2 + 0.14);
  const barrel = addOutlinedMesh(group, barrelGeo, mats.deck, mats.inkEdges);
  barrel.position.set(3.48, 1.18, 0);

  const vlsGeo = new THREE.BoxGeometry(0.88, 0.14, 0.78);
  const vls = addOutlinedMesh(group, vlsGeo, mats.deck, mats.inkEdges);
  vls.position.set(1.95, 1.01, 0);

  // Stepped bridge superstructure seated flush into hull
  const lowerHouseGeo = new THREE.BoxGeometry(2.45, 0.88, 1.44);
  const lowerHouse = addOutlinedMesh(group, lowerHouseGeo, mats.hull, mats.inkEdges);
  lowerHouse.position.set(0.15, 1.16, 0);

  const upperBridgeGeo = new THREE.BoxGeometry(1.48, 0.64, 1.24);
  const upperBridge = addOutlinedMesh(group, upperBridgeGeo, mats.hullLight, mats.inkEdges);
  upperBridge.position.set(0.45, 1.88, 0);

  const wingGeo = new THREE.BoxGeometry(0.54, 0.22, 1.86);
  const wing = addOutlinedMesh(group, wingGeo, mats.hull, mats.inkEdges);
  wing.position.set(0.68, 1.98, 0);

  // Warm amber bridge windows
  const frontWinGeo = new THREE.BoxGeometry(0.06, 0.18, 0.92);
  const frontWin = new THREE.Mesh(frontWinGeo, mats.amberWindow);
  frontWin.position.set(1.2, 1.96, 0);
  group.add(frontWin);

  const sideWinGeo = new THREE.BoxGeometry(0.68, 0.14, 1.28);
  const sideWin = new THREE.Mesh(sideWinGeo, mats.amberWindow);
  sideWin.position.set(0.55, 1.96, 0);
  group.add(sideWin);

  // Tapered stealth mast, yardarm & flag pennant
  const mastBaseGeo = new THREE.CylinderGeometry(0.14, 0.34, 1.42, 4);
  mastBaseGeo.rotateY(Math.PI / 4);
  const mastBase = addOutlinedMesh(group, mastBaseGeo, mats.hull, mats.inkEdges);
  mastBase.position.set(0.28, 2.88, 0);

  const mastSpireGeo = new THREE.CylinderGeometry(0.04, 0.1, 0.92, 6);
  const mastSpire = addOutlinedMesh(group, mastSpireGeo, mats.deck, mats.inkEdges);
  mastSpire.position.set(0.28, 3.92, 0);

  // Thin VHF/HF whip antennas + radar dome pods
  const whipGeo = new THREE.CylinderGeometry(0.014, 0.02, 1.35, 5);
  for (const sideZ of [-0.52, 0.52]) {
    const whip = new THREE.Mesh(whipGeo, mats.deck);
    whip.position.set(0.28, 4.02, sideZ);
    whip.rotation.x = sideZ * 0.16;
    group.add(whip);
  }
  const satDomeGeo = new THREE.SphereGeometry(0.18, 8, 6);
  for (const sx of [-0.28, 0.92]) {
    const dome = addOutlinedMesh(group, satDomeGeo, mats.hullLight, mats.inkEdges, 30);
    dome.position.set(sx, 2.28, sx > 0 ? 0.34 : -0.34);
  }

  // Port & starboard RHIB lifeboat pods tucked beside midship superstructure
  const rhibGeo = new THREE.CylinderGeometry(0.12, 0.13, 0.68, 8);
  rhibGeo.rotateZ(Math.PI / 2);
  for (const sideZ of [-0.76, 0.76]) {
    const rhib = addOutlinedMesh(group, rhibGeo, mats.hullLight, mats.inkEdges, 26);
    rhib.position.set(-0.52, 1.02, sideZ);
  }

  const yardarmGeo = new THREE.BoxGeometry(0.08, 0.08, 1.28);
  const yardarm = addOutlinedMesh(group, yardarmGeo, mats.hullLight, mats.inkEdges);
  yardarm.position.set(0.28, 3.44, 0);

  const flagGeo = new THREE.PlaneGeometry(0.86, 0.44);
  flagGeo.translate(-0.43, 0, 0);
  const flagMesh = addOutlinedMesh(group, flagGeo, mats.flag, mats.inkEdges, 40);
  flagMesh.position.set(0.28, 4.12, 0);

  // Funnel + aft hangar
  const funnelGeo = new THREE.BoxGeometry(0.76, 0.78, 0.82);
  const funnel = addOutlinedMesh(group, funnelGeo, mats.deck, mats.inkEdges);
  funnel.position.set(-0.72, 1.88, 0);

  const hangarGeo = new THREE.BoxGeometry(1.38, 0.72, 1.32);
  const hangar = addOutlinedMesh(group, hangarGeo, mats.hull, mats.inkEdges);
  hangar.position.set(-1.68, 1.12, 0);

  // Geometric Helipad ('H') flush on aft deck (y = 0.79, zero textures)
  const helipadBaseGeo = new THREE.BoxGeometry(1.94, 0.04, 1.44);
  const helipadBase = addOutlinedMesh(group, helipadBaseGeo, mats.deck, mats.inkEdges);
  helipadBase.position.set(-3.42, 0.78, 0);

  const ringGeo = new THREE.RingGeometry(0.42, 0.5, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMesh = new THREE.Mesh(ringGeo, mats.helipadAccent);
  ringMesh.position.set(-3.42, 0.816, 0);
  group.add(ringMesh);

  const hBarLeftGeo = new THREE.BoxGeometry(0.11, 0.015, 0.52);
  const hBarLeft = new THREE.Mesh(hBarLeftGeo, mats.helipadAccent);
  hBarLeft.position.set(-3.58, 0.816, 0);
  const hBarRight = new THREE.Mesh(hBarLeftGeo, mats.helipadAccent);
  hBarRight.position.set(-3.26, 0.816, 0);
  const hCrossGeo = new THREE.BoxGeometry(0.32, 0.015, 0.11);
  const hCross = new THREE.Mesh(hCrossGeo, mats.helipadAccent);
  hCross.position.set(-3.42, 0.816, 0);
  group.add(hBarLeft, hBarRight, hCross);

  // Painted deck edge stripes & centerline lead-in (polygonOffset via helipadAccent)
  const edgeStripeGeo = new THREE.BoxGeometry(1.86, 0.014, 0.07);
  for (const sideZ of [-0.66, 0.66]) {
    const es = new THREE.Mesh(edgeStripeGeo, mats.helipadAccent);
    es.position.set(-3.42, 0.815, sideZ);
    group.add(es);
  }
  const leadLineGeo = new THREE.BoxGeometry(0.48, 0.014, 0.08);
  const leadLine = new THREE.Mesh(leadLineGeo, mats.helipadAccent);
  leadLine.position.set(-2.65, 0.815, 0);
  group.add(leadLine);

  // Rear & foredeck safety railings
  const railings = createRailings(
    [
      { x0: -4.42, z0: -0.78, x1: -2.38, z1: -0.78, yBase: 0.79, posts: 5 },
      { x0: -4.42, z0: 0.78, x1: -2.38, z1: 0.78, yBase: 0.79, posts: 5 },
      { x0: 1.5, z0: -0.82, x1: 3.25, z1: -0.56, yBase: 0.96, posts: 4 },
      { x0: 1.5, z0: 0.82, x1: 3.25, z1: 0.56, yBase: 0.96, posts: 4 },
    ],
    mats.railingLine,
  );
  group.add(railings);

  // Soft translucent V-shaped sea foam wake behind stern (-X)
  const wakeMesh = createTranslucentVWake(7.0, 2.9, 1.0);
  wakeMesh.position.set(-7.9, 0.06, 0);
  group.add(wakeMesh);

  return {
    kind: 'frigate',
    group,
    bowAnchor: [4.7, 0.55, 0],
    sternAnchor: [-4.5, 0.5, 0],
    deckSlots: [
      [-3.95, 0.8, 0.42],
      [-2.95, 0.8, -0.42],
      [0.72, 2.09, 0.76],
      [2.32, 0.98, 0.42],
    ],
    weaponAnchor: [2.2, 1.12, 0],
  };
}

/**
 * 2. createMissileBoat(camo, flagColor)
 * Compact fast attack hull (Osa / Vidyut style for Operation Trident),
 * twin angled deck missile tubes pointing strictly +X, compact bridge, bright stern foam wake.
 * Bow strictly +X (+2.95), stern at -2.75, waterline at y = 0.
 */
export function createMissileBoat(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): SeaAssetResult {
  const mats = createCamoMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Compact wide-beam planing hull (bottom y=-0.34, main deck top y=0.58)
  const hullOutline: [number, number][] = [
    [-2.75, -0.78],
    [0.75, -0.84],
    [2.05, -0.56],
    [2.95, 0.0],
    [2.05, 0.56],
    [0.75, 0.84],
    [-2.75, 0.78],
  ];
  const hullGeo = createHullExtrudeGeometry(hullOutline, 0.92, -0.34);
  addOutlinedMesh(group, hullGeo, mats.hull, mats.inkEdges, 20);

  // Dark waterline boot-top stripe
  const bootGeo = createHullExtrudeGeometry(hullOutline, 0.18, -0.38);
  bootGeo.scale(1.01, 1, 1.016);
  addOutlinedMesh(group, bootGeo, mats.deck, mats.inkEdges, 30);

  // Flush deck plating
  const deckOutline: [number, number][] = [
    [-2.62, -0.68],
    [0.72, -0.74],
    [1.98, -0.48],
    [2.82, 0.0],
    [1.98, 0.48],
    [0.72, 0.74],
    [-2.62, 0.68],
  ];
  const deckPlateGeo = createHullExtrudeGeometry(deckOutline, 0.08, 0.56);
  addOutlinedMesh(group, deckPlateGeo, mats.deck, mats.inkEdges, 24);

  // Compact forward bridge house seated flush onto deck
  const bridgeGeo = new THREE.BoxGeometry(1.18, 0.68, 1.04);
  const bridge = addOutlinedMesh(group, bridgeGeo, mats.hullLight, mats.inkEdges);
  bridge.position.set(0.32, 0.96, 0);

  // Bridge amber slit windows (front + port/starboard)
  const winGeo = new THREE.BoxGeometry(0.05, 0.14, 0.78);
  const win = new THREE.Mesh(winGeo, mats.amberWindow);
  win.position.set(0.92, 1.08, 0);
  group.add(win);

  const sideWinGeo = new THREE.BoxGeometry(0.56, 0.12, 1.08);
  const sideWin = new THREE.Mesh(sideWinGeo, mats.amberWindow);
  sideWin.position.set(0.44, 1.08, 0);
  group.add(sideWin);

  // Compact deck-stowed liferaft/RIB pods on bridge flanks
  const podGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.42, 8);
  podGeo.rotateZ(Math.PI / 2);
  for (const sideZ of [-0.62, 0.62]) {
    const pod = addOutlinedMesh(group, podGeo, mats.hullLight, mats.inkEdges, 26);
    pod.position.set(0.18, 0.75, sideZ);
  }

  // Painted deck tactical lane stripes (polygonOffset via helipadAccent)
  const laneGeo = new THREE.BoxGeometry(1.15, 0.014, 0.08);
  for (const sideZ of [-0.62, 0.62]) {
    const lane = new THREE.Mesh(laneGeo, mats.helipadAccent);
    lane.position.set(1.52, 0.652, sideZ);
    group.add(lane);
  }
  const aftPadGeo = new THREE.RingGeometry(0.24, 0.31, 16);
  aftPadGeo.rotateX(-Math.PI / 2);
  const aftPad = new THREE.Mesh(aftPadGeo, mats.helipadAccent);
  aftPad.position.set(-1.72, 0.654, 0);
  group.add(aftPad);

  // Enclosed radar dome + lattice mast + thin whip antennas + flag pennant
  const mastGeo = new THREE.CylinderGeometry(0.06, 0.14, 1.05, 4);
  mastGeo.rotateY(Math.PI / 4);
  const mast = addOutlinedMesh(group, mastGeo, mats.deck, mats.inkEdges);
  mast.position.set(0.18, 1.78, 0);

  const whipGeo = new THREE.CylinderGeometry(0.013, 0.018, 1.08, 5);
  for (const sideZ of [-0.28, 0.28]) {
    const whip = new THREE.Mesh(whipGeo, mats.deck);
    whip.position.set(0.16, 2.24, sideZ);
    whip.rotation.z = 0.14;
    group.add(whip);
  }

  const radomeGeo = new THREE.CylinderGeometry(0.2, 0.24, 0.22, 8);
  const radome = addOutlinedMesh(group, radomeGeo, mats.hullLight, mats.inkEdges);
  radome.position.set(0.18, 2.34, 0);

  const flagGeo = new THREE.PlaneGeometry(0.68, 0.34);
  flagGeo.translate(-0.34, 0, 0);
  const flagMesh = addOutlinedMesh(group, flagGeo, mats.flag, mats.inkEdges, 40);
  flagMesh.position.set(0.18, 2.1, 0);

  // Twin angled Osa/Styx missile launch canisters on port & starboard deck cradles pointing strictly +X
  const tubeGeo = new THREE.CylinderGeometry(0.22, 0.24, 1.68, 8);
  tubeGeo.rotateZ(-Math.PI / 2 + 0.26); // tilted upward toward +X

  const capGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.1, 8);
  capGeo.rotateZ(-Math.PI / 2 + 0.26);

  const cradleGeo = new THREE.BoxGeometry(0.95, 0.28, 0.36);

  for (const sideZ of [-0.54, 0.54]) {
    const cradle = addOutlinedMesh(group, cradleGeo, mats.deck, mats.inkEdges);
    cradle.position.set(-0.78, 0.72, sideZ);

    const tube = addOutlinedMesh(group, tubeGeo, mats.hullLight, mats.inkEdges, 26);
    tube.position.set(-0.62, 1.02, sideZ);

    const cap = addOutlinedMesh(group, capGeo, mats.accent, mats.inkEdges, 26);
    cap.position.set(0.2, 1.24, sideZ);
  }

  // Forward & aft dual-barrel gun mounts pointing +X
  const foreTurretGeo = new THREE.CylinderGeometry(0.2, 0.24, 0.22, 6);
  const foreTurret = addOutlinedMesh(group, foreTurretGeo, mats.hullLight, mats.inkEdges);
  foreTurret.position.set(1.75, 0.74, 0);

  const foreBarrelGeo = new THREE.CylinderGeometry(0.03, 0.04, 0.65, 6);
  foreBarrelGeo.rotateZ(-Math.PI / 2 + 0.12);
  const foreBarrel = addOutlinedMesh(group, foreBarrelGeo, mats.deck, mats.inkEdges);
  foreBarrel.position.set(2.12, 0.8, 0);

  const aftTurret = addOutlinedMesh(group, foreTurretGeo, mats.hullLight, mats.inkEdges);
  aftTurret.position.set(-2.12, 0.74, 0);

  // Bright translucent V-shaped stern foam wake trailing behind -X
  const wakeMesh = createTranslucentVWake(6.8, 2.8, 1.25);
  wakeMesh.position.set(-6.0, 0.06, 0);
  group.add(wakeMesh);

  return {
    kind: 'missile_boat',
    group,
    bowAnchor: [2.95, 0.48, 0],
    sternAnchor: [-2.75, 0.45, 0],
    deckSlots: [
      [1.26, 0.66, 0.34],
      [-0.1, 1.3, -0.32],
      [-1.75, 0.66, 0.36],
    ],
    weaponAnchor: [0.32, 1.28, 0],
  };
}

/**
 * 3. createFreighter(camo, flagColor)
 * Long cargo hull, rear bridge tower, stacked multi-tone flat containers,
 * warm amber cabin windows, soft stern wake.
 * Bow strictly +X (+5.6), stern at -5.4, waterline at y = 0.
 */
export function createFreighter(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#ef4444',
): SeaAssetResult {
  const mats = createCamoMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Long rigid merchant hull (bottom y=-0.52, deck top y=0.80)
  const hullOutline: [number, number][] = [
    [-5.4, -1.05],
    [3.35, -1.12],
    [4.65, -0.78],
    [5.6, 0.0],
    [4.65, 0.78],
    [3.35, 1.12],
    [-5.4, 1.05],
  ];
  const hullGeo = createHullExtrudeGeometry(hullOutline, 1.32, -0.52);
  addOutlinedMesh(group, hullGeo, mats.hull, mats.inkEdges, 22);

  const bootGeo = createHullExtrudeGeometry(hullOutline, 0.28, -0.58);
  bootGeo.scale(1.006, 1, 1.012);
  addOutlinedMesh(group, bootGeo, mats.deck, mats.inkEdges, 30);

  // Raised forecastle bow deck (top y = 1.12)
  const bowDeckOutline: [number, number][] = [
    [3.55, -1.02],
    [4.62, -0.72],
    [5.52, 0.0],
    [4.62, 0.72],
    [3.55, 1.02],
  ];
  const bowDeckGeo = createHullExtrudeGeometry(bowDeckOutline, 0.36, 0.76);
  addOutlinedMesh(group, bowDeckGeo, mats.hullLight, mats.inkEdges, 22);

  // Rear bridge tower & funnel seated flush into hull
  const accomBaseGeo = new THREE.BoxGeometry(1.75, 1.38, 1.88);
  const accomBase = addOutlinedMesh(group, accomBaseGeo, mats.hullLight, mats.inkEdges);
  accomBase.position.set(-4.05, 1.52, 0);

  const bridgeTopGeo = new THREE.BoxGeometry(1.18, 0.62, 2.22);
  const bridgeTop = addOutlinedMesh(group, bridgeTopGeo, mats.hullLight, mats.inkEdges);
  bridgeTop.position.set(-3.95, 2.52, 0);

  const funnelGeo = new THREE.BoxGeometry(0.68, 0.96, 0.72);
  const funnel = addOutlinedMesh(group, funnelGeo, mats.deck, mats.inkEdges);
  funnel.position.set(-4.62, 2.68, 0);

  // Warm amber cabin windows & bridge strip
  const cabinStripGeo = new THREE.BoxGeometry(0.06, 0.14, 1.45);
  const cabinRow1 = new THREE.Mesh(cabinStripGeo, mats.amberWindow);
  cabinRow1.position.set(-3.16, 1.64, 0);
  const cabinRow2 = new THREE.Mesh(cabinStripGeo, mats.amberWindow);
  cabinRow2.position.set(-3.16, 1.98, 0);
  const bridgeWinGeo = new THREE.BoxGeometry(0.06, 0.18, 1.72);
  const bridgeWin = new THREE.Mesh(bridgeWinGeo, mats.amberWindow);
  bridgeWin.position.set(-3.35, 2.56, 0);
  group.add(cabinRow1, cabinRow2, bridgeWin);

  // Foremast & vessel flag pennant
  const foremastGeo = new THREE.CylinderGeometry(0.05, 0.08, 1.65, 6);
  const foremast = addOutlinedMesh(group, foremastGeo, mats.deck, mats.inkEdges);
  foremast.position.set(4.55, 1.94, 0);

  const flagGeo = new THREE.PlaneGeometry(0.92, 0.46);
  flagGeo.translate(-0.46, 0, 0);
  const flagMesh = addOutlinedMesh(group, flagGeo, mats.flag, mats.inkEdges, 40);
  flagMesh.position.set(4.55, 2.52, 0);

  // Stacked multi-tone flat containers flush on cargo deck (y = 0.84)
  const bayCentersX = [-2.15, -0.58, 0.98, 2.54];
  const rowOffsetsZ = [-0.46, 0.46];
  const tierHeights = [
    [2, 3],
    [3, 2],
    [2, 3],
    [2, 2],
  ];
  const containerLen = 1.44;
  const containerH = 0.44;
  const containerW = 0.82;
  const sharedContainerGeo = new THREE.BoxGeometry(containerLen, containerH, containerW);

  let colorIdx = 0;
  for (let b = 0; b < bayCentersX.length; b++) {
    for (let r = 0; r < rowOffsetsZ.length; r++) {
      const tiers = tierHeights[b][r];
      for (let tier = 0; tier < tiers; tier++) {
        const mat = mats.containerMats[colorIdx % mats.containerMats.length];
        colorIdx++;
        const box = addOutlinedMesh(group, sharedContainerGeo, mat, mats.inkEdges, 25);
        box.position.set(
          bayCentersX[b],
          0.84 + containerH * 0.5 + tier * containerH,
          rowOffsetsZ[r],
        );
      }
    }
  }

  // Soft translucent V-shaped sea foam wake behind stern (-X)
  const wakeMesh = createTranslucentVWake(8.0, 3.2, 0.95);
  wakeMesh.position.set(-9.2, 0.06, 0);
  group.add(wakeMesh);

  return {
    kind: 'freighter',
    group,
    bowAnchor: [5.6, 0.85, 0],
    sternAnchor: [-5.4, 0.72, 0],
    deckSlots: [
      [4.05, 1.18, 0.45],
      [4.05, 1.18, -0.45],
      [-3.55, 2.83, 0.68],
    ],
    weaponAnchor: [5.5, 1.15, 0],
  };
}

/**
 * 4. createSubmarine(camo, flagColor)
 * Sleek elongated hull, rounded conning tower with periscope/mast,
 * diving planes, rear prop shroud & soft surface V-wake.
 * Bow strictly +X (+4.65), stern at -4.55, waterline at y = 0.
 */
export function createSubmarine(
  camo: CamoPresetId | CamoPalette = 'naval_slate',
  flagColor: THREE.ColorRepresentation = '#38bdf8',
): SeaAssetResult {
  const mats = createCamoMaterials(camo, flagColor);
  const group = new THREE.Group();

  // Sleek sculpted pressure hull along +X (bow nose +4.65, tail cone -4.45, waterline y=0)
  const hullProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -4.45),
    new THREE.Vector2(0.16, -4.15),
    new THREE.Vector2(0.42, -3.1),
    new THREE.Vector2(0.64, -1.6),
    new THREE.Vector2(0.68, 1.4),
    new THREE.Vector2(0.64, 2.8),
    new THREE.Vector2(0.48, 3.85),
    new THREE.Vector2(0.24, 4.45),
    new THREE.Vector2(0.0, 4.65),
  ];
  const latheGeo = new THREE.LatheGeometry(hullProfile, 14);
  latheGeo.rotateZ(-Math.PI / 2); // Lathe +Y axis -> strictly +X bow
  latheGeo.scale(1, 0.92, 1.06);
  latheGeo.computeVertexNormals();
  const subHull = addOutlinedMesh(group, latheGeo, mats.hull, mats.inkEdges, 24);
  subHull.position.set(0, -0.08, 0);

  // Flat upper casing / deck saddle seated cleanly along top spine (deck top y = 0.62)
  const casingOutline: [number, number][] = [
    [-3.15, -0.26],
    [2.85, -0.32],
    [3.65, 0.0],
    [2.85, 0.32],
    [-3.15, 0.26],
  ];
  const casingGeo = createHullExtrudeGeometry(casingOutline, 0.26, 0.34);
  addOutlinedMesh(group, casingGeo, mats.deck, mats.inkEdges, 22);

  // Streamlined rounded conning tower / sail seated into casing
  const sailOutline: [number, number][] = [
    [-0.92, -0.2],
    [0.65, -0.22],
    [0.98, 0.0],
    [0.65, 0.22],
    [-0.92, 0.2],
  ];
  const sailGeo = createHullExtrudeGeometry(sailOutline, 0.92, 0.56);
  addOutlinedMesh(group, sailGeo, mats.hullLight, mats.inkEdges, 22);

  // Sail amber lookout slit
  const sailWinGeo = new THREE.BoxGeometry(0.06, 0.1, 0.28);
  const sailWin = new THREE.Mesh(sailWinGeo, mats.amberWindow);
  sailWin.position.set(0.86, 1.28, 0);
  group.add(sailWin);

  // Fairwater diving planes mounted cleanly to sail flanks
  const planeGeo = new THREE.BoxGeometry(0.54, 0.06, 1.56);
  const fairwaterPlanes = addOutlinedMesh(group, planeGeo, mats.deck, mats.inkEdges);
  fairwaterPlanes.position.set(0.18, 1.06, 0);

  // Periscope, radar snorkel mast & flag pennant atop sail
  const scopeGeo = new THREE.CylinderGeometry(0.035, 0.05, 0.72, 6);
  const scope = addOutlinedMesh(group, scopeGeo, mats.hullLight, mats.inkEdges);
  scope.position.set(0.28, 1.84, 0);

  const scopeHeadGeo = new THREE.BoxGeometry(0.14, 0.07, 0.07);
  const scopeHead = addOutlinedMesh(group, scopeHeadGeo, mats.accent, mats.inkEdges);
  scopeHead.position.set(0.32, 2.2, 0);

  const snorkelGeo = new THREE.CylinderGeometry(0.03, 0.04, 0.54, 6);
  const snorkel = addOutlinedMesh(group, snorkelGeo, mats.deck, mats.inkEdges);
  snorkel.position.set(-0.22, 1.76, 0);

  const flagGeo = new THREE.PlaneGeometry(0.62, 0.3);
  flagGeo.translate(-0.31, 0, 0);
  const flagMesh = addOutlinedMesh(group, flagGeo, mats.flag, mats.inkEdges, 40);
  flagMesh.position.set(-0.22, 1.86, 0);

  // Cruciform stern stabilizers + rear prop shroud (-X)
  const hFinGeo = new THREE.BoxGeometry(0.62, 0.05, 1.28);
  const hFin = addOutlinedMesh(group, hFinGeo, mats.deck, mats.inkEdges);
  hFin.position.set(-3.88, -0.06, 0);

  const vFinGeo = new THREE.BoxGeometry(0.62, 1.08, 0.05);
  const vFin = addOutlinedMesh(group, vFinGeo, mats.deck, mats.inkEdges);
  vFin.position.set(-3.88, -0.04, 0);

  const shroudGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.34, 12, 1, true);
  shroudGeo.rotateZ(-Math.PI / 2);
  const shroud = addOutlinedMesh(group, shroudGeo, mats.deck, mats.inkEdges, 28);
  shroud.position.set(-4.48, -0.08, 0);

  const hubGeo = new THREE.ConeGeometry(0.11, 0.36, 8);
  hubGeo.rotateZ(Math.PI / 2); // cone tip points -X aft
  const hub = addOutlinedMesh(group, hubGeo, mats.accent, mats.inkEdges);
  hub.position.set(-4.52, -0.08, 0);

  // Subtle surface wake behind sail & stern
  const wakeMesh = createTranslucentVWake(6.4, 2.2, 0.78);
  wakeMesh.position.set(-4.4, 0.05, 0);
  group.add(wakeMesh);

  return {
    kind: 'submarine',
    group,
    bowAnchor: [4.65, 0.0, 0],
    sternAnchor: [-4.65, -0.08, 0],
    deckSlots: [
      [1.85, 0.64, 0.0],
      [-0.25, 1.51, 0.0],
    ],
    weaponAnchor: [4.65, -0.05, 0],
  };
}
