import * as THREE from 'three';
import {
  DIORAMA_AMBER_HEX,
  DIORAMA_FOG_HEX,
  DIORAMA_INK_HEX,
  DIORAMA_OCEAN_HEX,
  disposeSeaAssetGroup,
} from './dioramaSeaAssets';

export type WorldTerrainType =
  | 'ocean'
  | 'desert_dunes'
  | 'snow_ridges'
  | 'runway_tarmac'
  | 'muddy_plains';

export type WorldBackdropType =
  | 'open_sea'
  | 'mountain_range'
  | 'city_blocks'
  | 'harbor_cranes'
  | 'fuel_tanks';

export const WORLD_TERRAIN_ORDER: readonly WorldTerrainType[] = [
  'ocean',
  'desert_dunes',
  'snow_ridges',
  'runway_tarmac',
  'muddy_plains',
];

export const WORLD_BACKDROP_ORDER: readonly WorldBackdropType[] = [
  'open_sea',
  'mountain_range',
  'city_blocks',
  'harbor_cranes',
  'fuel_tanks',
];

export const WORLD_TERRAIN_LABELS: Record<WorldTerrainType, string> = {
  ocean: 'Ocean',
  desert_dunes: 'Desert',
  snow_ridges: 'Snow',
  runway_tarmac: 'Runway',
  muddy_plains: 'Mud',
};

export const WORLD_BACKDROP_LABELS: Record<WorldBackdropType, string> = {
  open_sea: 'Open Sea',
  mountain_range: 'Mountains',
  city_blocks: 'City',
  harbor_cranes: 'Harbor',
  fuel_tanks: 'Fuel Tanks',
};

export interface WorldAtmospherePreset {
  skyTopHex: number;
  skyMidHex: number;
  skyHorizonHex: number;
  horizonGlowHex?: number;
  fogHex: number;
  fogDensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  keyHex: number;
  keyIntensity: number;
}

export const WORLD_TERRAIN_ATMOSPHERE: Record<WorldTerrainType, WorldAtmospherePreset> = {
  ocean: {
    skyTopHex: 0x0b1d36,
    skyMidHex: 0x1f4863,
    skyHorizonHex: 0x456b80,
    horizonGlowHex: 0xd19b63,
    fogHex: 0x204259,
    fogDensity: 0.0132,
    hemiSkyHex: 0x8bc0de,
    hemiGroundHex: 0x1b3a4d,
    keyHex: 0xe6f4ff,
    keyIntensity: 1.85,
  },
  desert_dunes: {
    skyTopHex: 0x1b2436,
    skyMidHex: 0x3b3838,
    skyHorizonHex: 0x5c4c3f,
    horizonGlowHex: 0xdca772,
    fogHex: 0x4f4338,
    fogDensity: 0.0145,
    hemiSkyHex: 0xdcb48e,
    hemiGroundHex: 0x33271b,
    keyHex: 0xffe4c4,
    keyIntensity: 1.82,
  },
  snow_ridges: {
    skyTopHex: 0x102033,
    skyMidHex: 0x223a4f,
    skyHorizonHex: 0x3d566b,
    horizonGlowHex: 0xc2d5e6,
    fogHex: 0x354b5e,
    fogDensity: 0.0145,
    hemiSkyHex: 0xbcd8ee,
    hemiGroundHex: 0x263847,
    keyHex: 0xedf6ff,
    keyIntensity: 1.75,
  },
  runway_tarmac: {
    skyTopHex: 0x0b1d36,
    skyMidHex: 0x1b3c54,
    skyHorizonHex: 0x35586e,
    horizonGlowHex: 0xc99666,
    fogHex: 0x1e394c,
    fogDensity: 0.014,
    hemiSkyHex: 0x86aec8,
    hemiGroundHex: 0x17242e,
    keyHex: 0xddf0fc,
    keyIntensity: 1.72,
  },
  muddy_plains: {
    skyTopHex: 0x101c26,
    skyMidHex: 0x203138,
    skyHorizonHex: 0x344247,
    horizonGlowHex: 0xb59b7d,
    fogHex: 0x2c383d,
    fogDensity: 0.0155,
    hemiSkyHex: 0x8ea2a8,
    hemiGroundHex: 0x23221c,
    keyHex: 0xc9d7db,
    keyIntensity: 1.5,
  },
};

export interface TerrainResult {
  type: WorldTerrainType;
  group: THREE.Group;
  atmosphere: WorldAtmospherePreset;
  update: (t: number) => void;
  dispose: () => void;
}

export interface BackdropOptions {
  fireMode?: boolean;
}

export interface BackdropResult {
  type: WorldBackdropType;
  group: THREE.Group;
  fireMode: boolean;
  setFireMode: (enabled: boolean) => void;
  update: (t: number) => void;
  dispose: () => void;
}

export interface CreateWorldOptions {
  terrain?: WorldTerrainType;
  backdrop?: WorldBackdropType;
  fireMode?: boolean;
}

export interface WorldAssetResult {
  group: THREE.Group;
  getTerrainType: () => WorldTerrainType;
  getBackdropType: () => WorldBackdropType;
  getFireMode: () => boolean;
  getAtmosphere: () => WorldAtmospherePreset;
  setTerrain: (terrainType: WorldTerrainType) => void;
  setBackdrop: (backdropType: WorldBackdropType, options?: BackdropOptions) => void;
  setFireMode: (enabled: boolean) => void;
  update: (t: number) => void;
  dispose: () => void;
}

/** Deterministic seeded pseudo-random generator (Mulberry32, zero Math.random()) */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createInkMaterial(opacity = 0.88): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    color: DIORAMA_INK_HEX,
    transparent: true,
    opacity,
  });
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

/**
 * Invisible zero-draw-cost bounding proxy so large horizon-extending terrains
 * (280x280 planes fading into fog) still auto-frame tightly around the playable
 * center zone in Solo & World views.
 */
function addHeroFramingBoundsProxy(group: THREE.Group, halfSpanXZ = 10, maxY = 2.4): void {
  const proxyGeo = new THREE.BoxGeometry(halfSpanXZ * 2, maxY, halfSpanXZ * 2);
  proxyGeo.translate(0, maxY * 0.5, 0);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const proxy = new THREE.Mesh(proxyGeo, proxyMat);
  group.add(proxy);
}

/** Smooth cubic step helper for flat playable corridor transitions */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Rectangular distance outside a flat playable corridor centered at (0,0) */
function corridorBlend(x: number, z: number, innerX: number, innerZ: number, feather = 7): number {
  const dx = Math.max(0, Math.abs(x) - innerX);
  const dz = Math.max(0, Math.abs(z) - innerZ);
  const d = Math.hypot(dx, dz);
  return smoothstep(0, feather, d);
}

// ============================================================================
// PART A — 5 SWAPPABLE TERRAIN PRESETS
// ============================================================================

function buildOceanTerrain(): TerrainResult {
  const group = new THREE.Group();
  const atmosphere = WORLD_TERRAIN_ATMOSPHERE.ocean;

  const geo = new THREE.PlaneGeometry(300, 300, 88, 88);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const baseXZ = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    baseXZ[i * 2] = posAttr.getX(i);
    baseXZ[i * 2 + 1] = posAttr.getZ(i);
  }

  const oceanColor = new THREE.Color(DIORAMA_OCEAN_HEX).lerp(new THREE.Color(0x1f5570), 0.42);
  const mat = new THREE.MeshStandardMaterial({
    color: oceanColor,
    roughness: 0.8,
    metalness: 0.14,
    flatShading: true,
  });

  const waterMesh = new THREE.Mesh(geo, mat);
  waterMesh.userData.excludeFromBounds = true;
  group.add(waterMesh);

  // Subtle moving white foam crest strips for speed & scale perception
  const foamGeo = new THREE.PlaneGeometry(3.2, 0.24);
  foamGeo.rotateX(-Math.PI / 2);
  const foamEntries: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    baseX: number;
    baseZ: number;
    phase: number;
    speed: number;
  }> = [];
  const foamSpecs: Array<[number, number, number, number]> = [
    [-22, -26, 0.0, 2.2],
    [-8, -22, 0.8, 1.9],
    [9, -28, 1.7, 2.5],
    [24, -24, 2.4, 2.0],
    [-28, -14, 3.1, 2.1],
    [26, -12, 3.8, 2.4],
    [-19, -35, 4.4, 1.7],
    [4, -36, 5.1, 1.9],
    [22, -39, 5.7, 2.0],
    [-12, 16, 1.2, 2.3],
    [14, 14, 2.9, 2.1],
    [-24, 10, 4.0, 1.8],
    [22, 9, 0.4, 2.2],
    [0, 19, 3.5, 2.0],
  ];
  for (const [fx, fz, phase, speed] of foamSpecs) {
    const fMat = new THREE.MeshBasicMaterial({
      color: 0xd8effa,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const fMesh = new THREE.Mesh(foamGeo, fMat);
    fMesh.userData.excludeFromBounds = true;
    fMesh.position.set(fx, 0.09, fz);
    group.add(fMesh);
    foamEntries.push({ mesh: fMesh, mat: fMat, baseX: fx, baseZ: fz, phase, speed });
  }

  // Dark distant horizon swell bands (strictly z < -30)
  const swellMat = new THREE.MeshBasicMaterial({
    color: 0x0f2536,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const swellBands: THREE.Mesh[] = [];
  for (const [sz, sw, sd] of [
    [-38, 150, 3.8],
    [-54, 180, 4.6],
    [-72, 210, 5.4],
    [-92, 240, 6.2],
  ] as const) {
    const sGeo = new THREE.PlaneGeometry(sw, sd);
    sGeo.rotateX(-Math.PI / 2);
    const band = new THREE.Mesh(sGeo, swellMat);
    band.userData.excludeFromBounds = true;
    band.position.set(0, 0.06, sz);
    group.add(band);
    swellBands.push(band);
  }

  addHeroFramingBoundsProxy(group, 10, 1.8);

  const update = (t: number) => {
    for (let i = 0; i < posAttr.count; i++) {
      const x = baseXZ[i * 2];
      const z = baseXZ[i * 2 + 1];
      // Dampen wave amplitude right at origin so waterline stays flush near y = 0 for hero units
      const centerAtten = 0.25 + 0.75 * smoothstep(0, 12, Math.hypot(x, z));
      const wave =
        (Math.sin(x * 0.22 + t * 1.15) * 0.16 +
          Math.cos(z * 0.19 - t * 0.92) * 0.14 +
          Math.sin(x * 0.13 + z * 0.17 + t * 1.45) * 0.08) *
        centerAtten;
      posAttr.setY(i, wave);
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();

    for (const fe of foamEntries) {
      const drift = (((fe.baseX + t * fe.speed + 36) % 72) + 72) % 72 - 36;
      fe.mesh.position.set(drift, 0.09 + Math.sin(t * 1.4 + fe.phase) * 0.04, fe.baseZ);
      fe.mat.opacity = 0.14 + 0.16 * (0.5 + 0.5 * Math.sin(t * 1.6 + fe.phase));
    }
    for (let i = 0; i < swellBands.length; i++) {
      swellBands[i].position.y = 0.06 + Math.sin(t * 0.55 + i * 1.1) * 0.05;
    }
  };

  update(0);

  return {
    type: 'ocean',
    group,
    atmosphere,
    update,
    dispose: () => disposeSeaAssetGroup(group),
  };
}

function buildDesertDunesTerrain(): TerrainResult {
  const group = new THREE.Group();
  const atmosphere = WORLD_TERRAIN_ATMOSPHERE.desert_dunes;
  const inkMat = createInkMaterial(0.82);

  const geo = new THREE.PlaneGeometry(300, 300, 84, 84);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const sandBase = new THREE.Color('#8e7652');
  const sandCrest = new THREE.Color('#a58b63');
  const sandShadow = new THREE.Color('#755f42');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    // Keep playable corridor strictly flat at y = 0.0
    const blend = corridorBlend(x, z, 9.5, 8.5, 7.5);
    const ridgeWave =
      Math.sin(x * 0.085 + z * 0.045) * 1.65 +
      Math.cos(z * 0.095 - x * 0.035 + 0.7) * 1.35 +
      Math.abs(Math.sin(x * 0.045 - z * 0.06)) * 1.4;
    const h = Math.max(0, ridgeWave * 0.85) * blend;
    posAttr.setY(i, h);

    const shadeT = Math.min(1, h / 2.8);
    if (blend < 0.05) {
      tmpColor.copy(sandBase);
    } else {
      tmpColor.copy(sandShadow).lerp(sandCrest, shadeT);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const sandMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.03,
    flatShading: true,
  });

  const terrainMesh = new THREE.Mesh(geo, sandMat);
  terrainMesh.userData.excludeFromBounds = true;
  group.add(terrainMesh);

  // Subtle faceted sandstone outcrops flanking the corridor outside playable zone
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x7b6346,
    roughness: 0.9,
    metalness: 0.05,
    flatShading: true,
  });
  const rand = createSeededRandom(102);
  const rockPlacements: [number, number, number][] = [
    [-12.8, -4.5, 1.3],
    [13.4, -3.2, 1.5],
    [-14.2, 5.8, 1.15],
    [12.6, 6.4, 1.25],
    [-16.5, -11.5, 1.8],
    [15.8, -12.2, 1.65],
  ];
  for (const [rx, rz, sc] of rockPlacements) {
    const rGeo = new THREE.DodecahedronGeometry(sc, 0);
    rGeo.scale(1.3, 0.72, 1.0);
    const rock = addOutlinedMesh(group, rGeo, rockMat, inkMat, 20);
    rock.position.set(rx, sc * 0.25, rz);
    rock.rotation.y = rand() * Math.PI * 2;
  }

  // Subtle dirt convoy road ribbon along z = 0 with faint twin tire tracks (polygonOffset)
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x6f5a3e,
    roughness: 0.96,
    metalness: 0.02,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const trackMat = new THREE.MeshStandardMaterial({
    color: 0x564530,
    roughness: 0.96,
    metalness: 0.02,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(58, 3.6).rotateX(-Math.PI / 2), roadMat);
  roadMesh.position.set(0, 0.014, 0);
  roadMesh.userData.excludeFromBounds = true;
  group.add(roadMesh);
  for (const tz of [-0.72, 0.72]) {
    const tr = new THREE.Mesh(new THREE.PlaneGeometry(58, 0.34).rotateX(-Math.PI / 2), trackMat);
    tr.position.set(0, 0.016, tz);
    tr.userData.excludeFromBounds = true;
    group.add(tr);
  }

  // Distant low-poly ridge marker silhouettes (strictly z < -18)
  for (const [mx, mz, mw, mh] of [
    [-22, -26, 2.2, 4.4],
    [-6, -32, 3.0, 5.8],
    [11, -28, 2.6, 5.0],
    [24, -34, 2.8, 6.2],
  ] as const) {
    const mGeo = new THREE.ConeGeometry(mw, mh, 5);
    const marker = addOutlinedMesh(group, mGeo, rockMat, inkMat, 22);
    marker.position.set(mx, mh * 0.48, mz);
    marker.userData.excludeFromBounds = true;
  }

  addHeroFramingBoundsProxy(group, 15, 2.8);

  return {
    type: 'desert_dunes',
    group,
    atmosphere,
    update: () => {
      // Dunes are static sculpted terrain
    },
    dispose: () => disposeSeaAssetGroup(group),
  };
}

function buildSnowRidgesTerrain(): TerrainResult {
  const group = new THREE.Group();
  const atmosphere = WORLD_TERRAIN_ATMOSPHERE.snow_ridges;
  const inkMat = createInkMaterial(0.84);

  const geo = new THREE.PlaneGeometry(300, 300, 88, 88);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const snowBright = new THREE.Color('#c9d6df');
  const snowSlate = new THREE.Color('#9fb1bd');
  const rockSlate = new THREE.Color('#5b6d7c');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);

    // Flat valley floor strictly at y = 0 around origin (corridor along Z)
    const valleyBlend = corridorBlend(x, z, 8.8, 12.0, 6.5);
    const crag =
      Math.abs(Math.sin(x * 0.11 + 0.4) * Math.cos(z * 0.08 - 0.3)) * 3.8 +
      Math.max(0, Math.sin(x * 0.055 - z * 0.07)) * 2.1;
    const h = crag * valleyBlend;
    posAttr.setY(i, h);

    if (valleyBlend < 0.05) {
      tmpColor.copy(snowBright);
    } else if (h > 2.4) {
      tmpColor.copy(snowBright);
    } else if (h > 1.0) {
      tmpColor.copy(snowSlate);
    } else {
      tmpColor.copy(rockSlate).lerp(snowSlate, 0.55);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.06,
    flatShading: true,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.userData.excludeFromBounds = true;
  group.add(terrainMesh);

  // Faceted flanking snow-capped ridge spurs with crisp ink ridgelines
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x9fb1bd,
    roughness: 0.84,
    metalness: 0.08,
    flatShading: true,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xc9d6df,
    roughness: 0.8,
    metalness: 0.05,
    flatShading: true,
  });
  const ridgeSpecs: [number, number, number, number][] = [
    [-13.5, -6.0, 2.4, 3.2],
    [-15.2, 4.2, 2.8, 3.6],
    [13.6, -5.2, 2.5, 3.4],
    [14.8, 5.4, 2.6, 3.0],
  ];
  for (const [rx, rz, rad, ht] of ridgeSpecs) {
    const baseGeo = new THREE.ConeGeometry(rad, ht, 5);
    const cone = addOutlinedMesh(group, baseGeo, ridgeMat, inkMat, 18);
    cone.position.set(rx, ht * 0.42, rz);
    cone.rotation.y = rx * 0.3;

    const snowCapGeo = new THREE.ConeGeometry(rad * 0.52, ht * 0.45, 5);
    const cap = addOutlinedMesh(group, snowCapGeo, capMat, inkMat, 22);
    cap.position.set(rx, ht * 0.72, rz);
    cap.rotation.y = rx * 0.3;
  }

  addHeroFramingBoundsProxy(group, 15, 3.4);

  return {
    type: 'snow_ridges',
    group,
    atmosphere,
    update: () => {
      // Static sculpted snow ridges
    },
    dispose: () => disposeSeaAssetGroup(group),
  };
}

function buildRunwayTarmacTerrain(): TerrainResult {
  const group = new THREE.Group();
  const atmosphere = WORLD_TERRAIN_ATMOSPHERE.runway_tarmac;
  const inkMat = createInkMaterial(0.88);

  // Surrounding flat airfield soil pad slightly below runway (y = -0.04) so zero z-fighting
  const fieldGeo = new THREE.PlaneGeometry(300, 300, 32, 32);
  fieldGeo.rotateX(-Math.PI / 2);
  const fieldMat = new THREE.MeshStandardMaterial({
    color: 0x20292d,
    roughness: 0.94,
    metalness: 0.04,
    flatShading: true,
  });
  const fieldMesh = new THREE.Mesh(fieldGeo, fieldMat);
  fieldMesh.position.y = -0.04;
  fieldMesh.userData.excludeFromBounds = true;
  group.add(fieldMesh);

  // Main dark asphalt runway strip flush at top y = 0.0 (height = 0.08, center y = -0.04)
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x2f353c,
    roughness: 0.88,
    metalness: 0.08,
    flatShading: true,
  });
  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0x252b31,
    roughness: 0.9,
    metalness: 0.06,
    flatShading: true,
  });

  const runwayLen = 46;
  const runwayW = 6.2;
  const runwayGeo = new THREE.BoxGeometry(runwayLen, 0.08, runwayW);
  const runway = addOutlinedMesh(group, runwayGeo, asphaltMat, inkMat, 25);
  runway.position.set(0, -0.04, 0);
  runway.userData.excludeFromBounds = true;

  // Paved shoulder aprons
  const shoulderGeo = new THREE.BoxGeometry(runwayLen, 0.06, 8.2);
  const shoulder = addOutlinedMesh(group, shoulderGeo, shoulderMat, inkMat, 25);
  shoulder.position.set(0, -0.045, 0);
  shoulder.userData.excludeFromBounds = true;

  // Taxiway apron abutting +Z runway shoulder (z = 3.1..10.7) without coplanar overlap
  const taxiGeo = new THREE.BoxGeometry(10.5, 0.08, 7.6);
  const taxi = addOutlinedMesh(group, taxiGeo, asphaltMat, inkMat, 25);
  taxi.position.set(-4.5, -0.042, 6.9);

  // Muted centerline & threshold piano-key markings (y = 0.015 with polygonOffset)
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xc2ccd4,
    roughness: 0.72,
    metalness: 0.05,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const dashGeo = new THREE.PlaneGeometry(1.7, 0.22);
  dashGeo.rotateX(-Math.PI / 2);
  for (let x = -16; x <= 16; x += 3.2) {
    const dash = new THREE.Mesh(dashGeo, stripeMat);
    dash.position.set(x, 0.015, 0);
    group.add(dash);
  }

  // Runway threshold bars at both ends (x = ±19.5)
  const barGeo = new THREE.PlaneGeometry(2.2, 0.28);
  barGeo.rotateX(-Math.PI / 2);
  for (const endX of [-19.6, 19.6]) {
    for (let k = -2; k <= 2; k++) {
      if (k === 0) continue;
      const bar = new THREE.Mesh(barGeo, stripeMat);
      bar.position.set(endX, 0.015, k * 0.62);
      group.add(bar);
    }
  }

  // Warm amber runway edge lights (emissive #f5b041) along both edges
  const lampHousingMat = new THREE.MeshStandardMaterial({
    color: 0x1b2229,
    roughness: 0.7,
    metalness: 0.2,
    flatShading: true,
  });
  const edgeBulbMat = new THREE.MeshBasicMaterial({ color: DIORAMA_AMBER_HEX });
  const housingGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.12, 6);
  const bulbGeo = new THREE.SphereGeometry(0.085, 8, 6);
  const bulbMeshes: THREE.Mesh[] = [];

  for (let x = -20; x <= 20; x += 4.0) {
    for (const sideZ of [-3.25, 3.25]) {
      const h = addOutlinedMesh(group, housingGeo, lampHousingMat, inkMat);
      h.position.set(x, 0.06, sideZ);
      if (Math.abs(x) > 12) h.userData.excludeFromBounds = true;
      const b = new THREE.Mesh(bulbGeo, edgeBulbMat);
      b.position.set(x, 0.15, sideZ);
      if (Math.abs(x) > 12) b.userData.excludeFromBounds = true;
      group.add(b);
      bulbMeshes.push(b);
    }
  }

  // Yellow taxiway threshold chevron stripes & edge lines (polygonOffset)
  const yellowMarkMat = new THREE.MeshStandardMaterial({
    color: 0xf5b041,
    roughness: 0.72,
    metalness: 0.05,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const taxiStripeGeo = new THREE.PlaneGeometry(0.32, 6.8);
  taxiStripeGeo.rotateX(-Math.PI / 2);
  for (const tx of [-9.4, 0.4]) {
    const ys = new THREE.Mesh(taxiStripeGeo, yellowMarkMat);
    ys.position.set(tx, 0.014, 6.9);
    group.add(ys);
  }
  const threshGeo = new THREE.PlaneGeometry(1.15, 0.26);
  threshGeo.rotateX(-Math.PI / 2);
  for (const k of [-2, -1, 0, 1, 2]) {
    const bar = new THREE.Mesh(threshGeo, yellowMarkMat);
    bar.position.set(-4.5 + k * 1.65, 0.014, 3.45);
    group.add(bar);
  }

  // Sequenced blinking approach edge lights beyond both runway ends
  const appBulbMat = new THREE.MeshBasicMaterial({ color: 0xf5b041 });
  const appBulbMeshes: THREE.Mesh[] = [];
  for (const dir of [-1, 1] as const) {
    for (let i = 0; i < 4; i++) {
      const ax = dir * (24 + i * 3.6);
      const st = addOutlinedMesh(
        group,
        new THREE.BoxGeometry(0.24, 0.22, 0.24),
        lampHousingMat,
        inkMat,
      );
      st.position.set(ax, 0.11, 0);
      st.userData.excludeFromBounds = true;
      const ab = new THREE.Mesh(bulbGeo, appBulbMat);
      ab.position.set(ax, 0.28, 0);
      ab.userData.excludeFromBounds = true;
      group.add(ab);
      appBulbMeshes.push(ab);
    }
  }

  // Compact radar / control mast silhouette far behind runway (z < -18)
  const mastGroup = new THREE.Group();
  mastGroup.userData.excludeFromBounds = true;
  mastGroup.position.set(12.5, 0, -22.5);
  const mastBase = addOutlinedMesh(
    mastGroup,
    new THREE.BoxGeometry(1.8, 3.2, 1.8),
    lampHousingMat,
    inkMat,
  );
  mastBase.position.y = 1.6;
  const cabTop = addOutlinedMesh(
    mastGroup,
    new THREE.BoxGeometry(2.25, 0.95, 2.25),
    asphaltMat,
    inkMat,
  );
  cabTop.position.y = 3.65;
  const cabWin = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.24, 1.55), edgeBulbMat);
  cabWin.position.y = 3.72;
  mastGroup.add(cabWin);
  const radarSpinner = new THREE.Group();
  radarSpinner.position.y = 4.65;
  const rMast = addOutlinedMesh(
    radarSpinner,
    new THREE.CylinderGeometry(0.08, 0.12, 0.85, 6),
    lampHousingMat,
    inkMat,
  );
  rMast.position.y = -0.15;
  const rBar = addOutlinedMesh(
    radarSpinner,
    new THREE.BoxGeometry(2.4, 0.22, 0.14),
    stripeMat,
    inkMat,
  );
  rBar.position.y = 0.25;
  mastGroup.add(radarSpinner);
  group.add(mastGroup);

  addHeroFramingBoundsProxy(group, 12, 2.0);

  return {
    type: 'runway_tarmac',
    group,
    atmosphere,
    update: (t) => {
      // Subtle deterministic airfield edge light shimmer + rotating control radar mast
      const pulse = 0.85 + 0.15 * Math.sin(t * 2.4);
      edgeBulbMat.color.setRGB(0.96 * pulse, 0.69 * pulse, 0.25 * pulse);
      const appPulse = 0.65 + 0.35 * Math.sin(t * 5.2);
      appBulbMat.color.setRGB(1.0 * appPulse, 0.72 * appPulse, 0.28 * appPulse);
      radarSpinner.rotation.y = t * 2.1;
    },
    dispose: () => disposeSeaAssetGroup(group),
  };
}

function buildMuddyPlainsTerrain(): TerrainResult {
  const group = new THREE.Group();
  const atmosphere = WORLD_TERRAIN_ATMOSPHERE.muddy_plains;
  const inkMat = createInkMaterial(0.84);

  const geo = new THREE.PlaneGeometry(300, 300, 84, 84);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const mudMain = new THREE.Color('#4a4435');
  const mudDark = new THREE.Color('#39342a');
  const mudBerm = new THREE.Color('#5a5240');
  const tmpColor = new THREE.Color();

  // Puddle basin centers outside the core vehicle footprint (still visible in corridor flanks)
  const puddleCenters: [number, number, number][] = [
    [-7.5, 4.8, 2.4],
    [7.8, -4.6, 2.2],
    [-9.2, -5.8, 2.6],
    [9.4, 5.2, 2.5],
  ];

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);

    const outerBlend = corridorBlend(x, z, 7.2, 7.2, 6.0);
    // Track ruts along Z = ±3.8 outside center, plus shallow outer berms
    const bermWave =
      (Math.sin(x * 0.22) * Math.cos(z * 0.19) * 0.42 +
        Math.sin((x - z) * 0.14) * 0.32) *
      outerBlend;

    // Shallow puddle depressions outside center (0,0)
    let puddleDip = 0;
    for (const [px, pz, pr] of puddleCenters) {
      const dist = Math.hypot(x - px, z - pz);
      if (dist < pr) {
        puddleDip = Math.min(puddleDip, -0.16 * (1 - smoothstep(0, pr, dist)));
      }
    }

    const h = bermWave + puddleDip;
    posAttr.setY(i, h);

    if (puddleDip < -0.04) {
      tmpColor.copy(mudDark);
    } else if (bermWave > 0.22) {
      tmpColor.copy(mudBerm);
    } else {
      tmpColor.copy(mudMain).lerp(mudDark, outerBlend * 0.35);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mudMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.93,
    metalness: 0.04,
    flatShading: true,
  });

  const mudMesh = new THREE.Mesh(geo, mudMat);
  mudMesh.userData.excludeFromBounds = true;
  group.add(mudMesh);

  // Matte-glossy dark tactical puddles sitting cleanly in the sunken basins
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x1d2b30,
    roughness: 0.22,
    metalness: 0.16,
    flatShading: true,
  });
  for (const [px, pz, pr] of puddleCenters) {
    const pGeo = new THREE.CircleGeometry(pr * 0.72, 10);
    pGeo.rotateX(-Math.PI / 2);
    const pMesh = addOutlinedMesh(group, pGeo, puddleMat, inkMat, 30);
    pMesh.position.set(px, -0.045, pz);
  }

  // Earth berm accents along tactical flank
  const bermMat = new THREE.MeshStandardMaterial({
    color: 0x39342a,
    roughness: 0.94,
    metalness: 0.03,
    flatShading: true,
  });
  const bermSpecs: [number, number, number, number][] = [
    [-12.2, -2.5, 4.2, 0.7],
    [12.4, 2.2, 4.4, 0.75],
    [-11.8, 7.6, 3.6, 0.6],
  ];
  for (const [bx, bz, bw, bh] of bermSpecs) {
    const bGeo = new THREE.CylinderGeometry(bw * 0.35, bw * 0.55, bh, 6);
    bGeo.scale(1.6, 1, 0.75);
    const berm = addOutlinedMesh(group, bGeo, bermMat, inkMat, 22);
    berm.position.set(bx, bh * 0.35, bz);
  }

  // Dirt supply road ribbon along z = 0 with twin dark tire-rut tracks (polygonOffset)
  const mudRoadMat = new THREE.MeshStandardMaterial({
    color: 0x3b3529,
    roughness: 0.96,
    metalness: 0.02,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mudTrackMat = new THREE.MeshStandardMaterial({
    color: 0x2a251c,
    roughness: 0.97,
    metalness: 0.02,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mudRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 3.6).rotateX(-Math.PI / 2),
    mudRoadMat,
  );
  mudRoad.position.set(0, 0.014, 0);
  mudRoad.userData.excludeFromBounds = true;
  group.add(mudRoad);
  for (const tz of [-0.72, 0.72]) {
    const rut = new THREE.Mesh(
      new THREE.PlaneGeometry(58, 0.36).rotateX(-Math.PI / 2),
      mudTrackMat,
    );
    rut.position.set(0, 0.016, tz);
    rut.userData.excludeFromBounds = true;
    group.add(rut);
  }

  // Scattered low-poly rock outcrops & distant ridge markers (outside vehicle lane / z < -18)
  const slateRockMat = new THREE.MeshStandardMaterial({
    color: 0x4b4c46,
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
  });
  const mudRand = createSeededRandom(409);
  for (const [rx, rz, sc] of [
    [-13.5, -6.2, 1.1],
    [13.2, -5.8, 1.25],
    [-14.8, 6.4, 1.0],
    [14.2, 7.1, 1.15],
  ] as const) {
    const rGeo = new THREE.DodecahedronGeometry(sc, 0);
    rGeo.scale(1.25, 0.65, 0.95);
    const r = addOutlinedMesh(group, rGeo, slateRockMat, inkMat, 22);
    r.position.set(rx, sc * 0.22, rz);
    r.rotation.y = mudRand() * Math.PI * 2;
    r.userData.excludeFromBounds = true;
  }
  for (const [mx, mz, mw, mh] of [
    [-20, -24, 2.4, 3.8],
    [-4, -29, 2.8, 4.9],
    [13, -27, 2.5, 4.4],
    [25, -31, 3.0, 5.2],
  ] as const) {
    const mGeo = new THREE.ConeGeometry(mw, mh, 5);
    const ridge = addOutlinedMesh(group, mGeo, slateRockMat, inkMat, 22);
    ridge.position.set(mx, mh * 0.48, mz);
    ridge.userData.excludeFromBounds = true;
  }

  addHeroFramingBoundsProxy(group, 14, 2.0);

  return {
    type: 'muddy_plains',
    group,
    atmosphere,
    update: () => {
      // Static mud terrain
    },
    dispose: () => disposeSeaAssetGroup(group),
  };
}

export function createTerrain(type: WorldTerrainType = 'ocean'): TerrainResult {
  switch (type) {
    case 'ocean':
      return buildOceanTerrain();
    case 'desert_dunes':
      return buildDesertDunesTerrain();
    case 'snow_ridges':
      return buildSnowRidgesTerrain();
    case 'runway_tarmac':
      return buildRunwayTarmacTerrain();
    case 'muddy_plains':
      return buildMuddyPlainsTerrain();
  }
}

// ============================================================================
// PART B — 5 SWAPPABLE BACKDROP PRESETS (z < -18 rear horizon arc)
// ============================================================================

function buildOpenSeaBackdrop(): BackdropResult {
  const group = new THREE.Group();
  const inkMat = createInkMaterial(0.86);

  const swellDarkMat = new THREE.MeshStandardMaterial({
    color: 0x102835,
    roughness: 0.88,
    metalness: 0.08,
    flatShading: true,
  });
  const swellMidMat = new THREE.MeshStandardMaterial({
    color: 0x183c4c,
    roughness: 0.86,
    metalness: 0.08,
    flatShading: true,
  });
  const hazeMat = new THREE.MeshBasicMaterial({
    color: 0x628ea6,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });

  // Layered distant horizon swell bands at z = -23 & z = -31
  const createSwellBand = (zPos: number, spanX: number, amp: number, mat: THREE.Material) => {
    const segs = 24;
    const shape = new THREE.Shape();
    shape.moveTo(-spanX * 0.5, -0.35);
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const x = -spanX * 0.5 + f * spanX;
      const y = 0.35 + Math.sin(f * Math.PI * 5 + zPos) * amp + Math.cos(f * Math.PI * 3) * (amp * 0.5);
      shape.lineTo(x, y);
    }
    shape.lineTo(spanX * 0.5, -0.35);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.9, bevelEnabled: false });
    geo.translate(0, 0, -0.45);
    geo.computeVertexNormals();
    const mesh = addOutlinedMesh(group, geo, mat, inkMat, 26);
    mesh.position.set(0, 0, zPos);
    return mesh;
  };

  const swellNear = createSwellBand(-23.5, 48, 0.28, swellMidMat);
  const swellFar = createSwellBand(-32.0, 56, 0.38, swellDarkMat);

  // Subtle horizon haze ribbon
  const hazeGeo = new THREE.PlaneGeometry(58, 2.2);
  const haze = new THREE.Mesh(hazeGeo, hazeMat);
  haze.position.set(0, 1.4, -35.5);
  group.add(haze);

  // Distant escort ship silhouette on the rear horizon arc (z = -26, x = 8.5)
  const shipGroup = new THREE.Group();
  shipGroup.position.set(8.5, 0, -26.0);
  const silMat = new THREE.MeshStandardMaterial({
    color: 0x2a3b49,
    roughness: 0.85,
    metalness: 0.1,
    flatShading: true,
  });
  const beaconMat = new THREE.MeshBasicMaterial({ color: DIORAMA_AMBER_HEX });

  const hullGeo = new THREE.BoxGeometry(6.8, 0.75, 1.1);
  const hull = addOutlinedMesh(shipGroup, hullGeo, silMat, inkMat);
  hull.position.set(0, 0.25, 0);

  const bridgeGeo = new THREE.BoxGeometry(2.1, 1.1, 0.9);
  const bridge = addOutlinedMesh(shipGroup, bridgeGeo, silMat, inkMat);
  bridge.position.set(-0.6, 1.1, 0);

  const mastGeo = new THREE.CylinderGeometry(0.05, 0.1, 1.4, 6);
  const mast = addOutlinedMesh(shipGroup, mastGeo, silMat, inkMat);
  mast.position.set(-0.5, 2.3, 0);

  const beaconGeo = new THREE.SphereGeometry(0.14, 8, 8);
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.set(-0.5, 3.05, 0);
  shipGroup.add(beacon);

  group.add(shipGroup);

  return {
    type: 'open_sea',
    group,
    fireMode: false,
    setFireMode: () => {},
    update: (t) => {
      swellNear.position.y = Math.sin(t * 1.1) * 0.08;
      swellFar.position.y = Math.cos(t * 0.85) * 0.09;
      shipGroup.position.y = Math.sin(t * 1.2 + 0.8) * 0.12;
      shipGroup.rotation.z = Math.sin(t * 0.9) * 0.025;
      const blink = Math.sin(t * 3.8) > 0.1 ? 1.0 : 0.3;
      beaconMat.color.setRGB(0.96 * blink, 0.69 * blink, 0.25 * blink);
    },
    dispose: () => disposeSeaAssetGroup(group),
  };
}

function buildMountainRangeBackdrop(): BackdropResult {
  const group = new THREE.Group();
  const inkMat = createInkMaterial(0.9);

  const nearMat = new THREE.MeshStandardMaterial({
    color: 0x3b4a57,
    roughness: 0.9,
    metalness: 0.06,
    flatShading: true,
  });
  const farMat = new THREE.MeshStandardMaterial({
    color: 0x4f6170,
    roughness: 0.88,
    metalness: 0.06,
    flatShading: true,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xb7c8d6,
    roughness: 0.82,
    metalness: 0.05,
    flatShading: true,
  });

  // Band 1: Foreground jagged ridge spurs (strictly z < -18)
  const frontPeaks: [number, number, number, number, number][] = [
    [-19, -24.5, 5.0, 5.4, 5],
    [-11, -24.0, 4.4, 6.4, 6],
    [-3.5, -25.0, 4.8, 4.9, 5],
    [4.5, -24.2, 4.6, 6.8, 6],
    [13.0, -25.2, 5.0, 5.6, 5],
    [20.5, -24.4, 4.5, 5.0, 5],
  ];
  for (const [px, pz, rad, ht, segs] of frontPeaks) {
    const geo = new THREE.ConeGeometry(rad, ht, segs);
    const peak = addOutlinedMesh(group, geo, nearMat, inkMat, 18);
    peak.position.set(px, ht * 0.45, pz);
    peak.rotation.y = px * 0.25;
  }

  // Band 2: Higher distant snow-capped mountain peaks (z = -31..-36)
  const rearPeaks: [number, number, number, number, number][] = [
    [-22, -32.5, 7.0, 10.6, 6],
    [-12.5, -34.0, 7.6, 12.4, 5],
    [-2.0, -31.5, 6.6, 11.2, 6],
    [8.0, -34.5, 8.0, 13.0, 5],
    [18.5, -32.0, 7.2, 10.8, 6],
  ];
  for (const [px, pz, rad, ht, segs] of rearPeaks) {
    const geo = new THREE.ConeGeometry(rad, ht, segs);
    const peak = addOutlinedMesh(group, geo, farMat, inkMat, 18);
    peak.position.set(px, ht * 0.46, pz);
    peak.rotation.y = px * 0.19;

    const capGeo = new THREE.ConeGeometry(rad * 0.42, ht * 0.36, segs);
    const cap = addOutlinedMesh(group, capGeo, snowMat, inkMat, 22);
    cap.position.set(px, ht * 0.78, pz);
    cap.rotation.y = px * 0.19;
  }

  return {
    type: 'mountain_range',
    group,
    fireMode: false,
    setFireMode: () => {},
    update: () => {},
    dispose: () => disposeSeaAssetGroup(group),
  };
}

function buildCityBlocksBackdrop(): BackdropResult {
  const group = new THREE.Group();
  const inkMat = createInkMaterial(0.9);
  const rand = createSeededRandom(7331);

  const concreteMats = [
    new THREE.MeshStandardMaterial({ color: 0x33404d, roughness: 0.86, metalness: 0.1, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x41505e, roughness: 0.84, metalness: 0.12, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x28333d, roughness: 0.88, metalness: 0.08, flatShading: true }),
  ];
  const detailMat = new THREE.MeshStandardMaterial({
    color: 0x1e2730,
    roughness: 0.85,
    metalness: 0.15,
    flatShading: true,
  });
  const windowAmberMat = new THREE.MeshBasicMaterial({ color: DIORAMA_AMBER_HEX });
  const windowWarmMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const beacons: THREE.Mesh[] = [];

  // 18 clustered brutalist blocks across two rear rows (z = -21..-32)
  const blockCount = 18;
  for (let i = 0; i < blockCount; i++) {
    const lane = i % 2;
    const x = -21 + (i / (blockCount - 1)) * 42 + (rand() - 0.5) * 1.4;
    const z = lane === 0 ? -21.5 - rand() * 3.0 : -26.5 - rand() * 5.0;
    const w = 2.2 + rand() * 2.1;
    const d = 2.0 + rand() * 1.8;
    const h = (lane === 0 ? 3.2 : 5.0) + rand() * 5.8;

    const bGeo = new THREE.BoxGeometry(w, h, d);
    const mat = concreteMats[i % concreteMats.length];
    const bMesh = addOutlinedMesh(group, bGeo, mat, inkMat, 22);
    bMesh.position.set(x, h * 0.5, z);

    // Subtle horizontal warm amber window slits facing +Z camera
    const rows = Math.max(2, Math.floor(h / 1.55));
    for (let r = 0; r < rows; r++) {
      if (rand() < 0.28) continue; // deterministic dark floors for lived-in variety
      const wy = 1.0 + r * 1.35;
      if (wy > h - 0.65) break;
      const winW = w * (0.55 + rand() * 0.25);
      const winGeo = new THREE.BoxGeometry(winW, 0.16, 0.06);
      const winMesh = new THREE.Mesh(winGeo, r % 2 === 0 ? windowAmberMat : windowWarmMat);
      winMesh.position.set(x + (rand() - 0.5) * 0.25, wy, z + d * 0.5 + 0.02);
      group.add(winMesh);
    }

    // Rooftop water towers / HVAC / comms antennas
    if (i % 3 === 0) {
      const tankGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.72, 8);
      const tank = addOutlinedMesh(group, tankGeo, detailMat, inkMat);
      tank.position.set(x - w * 0.2, h + 0.36, z);
    }
    if (h > 6.8) {
      const mastGeo = new THREE.CylinderGeometry(0.03, 0.05, 1.8, 6);
      const mast = addOutlinedMesh(group, mastGeo, detailMat, inkMat);
      mast.position.set(x + w * 0.18, h + 0.9, z);

      const bDotGeo = new THREE.SphereGeometry(0.09, 6, 6);
      const bDot = new THREE.Mesh(bDotGeo, beaconMat);
      bDot.position.set(x + w * 0.18, h + 1.82, z);
      group.add(bDot);
      beacons.push(bDot);
    }
  }

  return {
    type: 'city_blocks',
    group,
    fireMode: false,
    setFireMode: () => {},
    update: (t) => {
      const blink = Math.sin(t * 4.2) > 0.2 ? 1.0 : 0.25;
      beaconMat.color.setRGB(0.95 * blink, 0.22 * blink, 0.22 * blink);
    },
    dispose: () => disposeSeaAssetGroup(group),
  };
}

function buildCoastalShorelineAndSkyline(
  group: THREE.Group,
  inkMat: THREE.LineBasicMaterial,
  options: {
    frontZ: number;
    slabHeight: number;
    seed: number;
  },
): { update: (t: number) => void } {
  const { frontZ, slabHeight, seed } = options;
  const rand = createSeededRandom(seed);

  const coastMat = new THREE.MeshStandardMaterial({
    color: 0x23303c,
    roughness: 0.92,
    metalness: 0.06,
    flatShading: true,
  });
  const copingMat = new THREE.MeshStandardMaterial({
    color: 0x3f4e5c,
    roughness: 0.86,
    metalness: 0.08,
    flatShading: true,
  });
  const stripeMat = new THREE.MeshBasicMaterial({
    color: 0xc29048,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x3a4a58,
    roughness: 0.72,
    metalness: 0.22,
    flatShading: true,
  });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffc66e });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf4604a });
  const windowAmberMat = new THREE.MeshBasicMaterial({ color: 0xf6c268 });
  const windowCoolMat = new THREE.MeshBasicMaterial({ color: 0xaad4ec });

  const skylineMats = [
    new THREE.MeshStandardMaterial({ color: 0x162433, roughness: 0.9, metalness: 0.08, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x1d2e40, roughness: 0.88, metalness: 0.1, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x25384b, roughness: 0.86, metalness: 0.12, flatShading: true }),
  ];

  // Tag wide background environment so solo/world auto-framing stays locked on hero cranes/tanks
  const coastGroup = new THREE.Group();
  coastGroup.traverse(() => {});
  group.add(coastGroup);

  const markBg = (obj: THREE.Object3D) => {
    obj.userData.excludeFromBounds = true;
    obj.traverse((child) => {
      child.userData.excludeFromBounds = true;
    });
  };

  // Wide dark shoreline / concrete seawall slab flush at y = 0 behind the entire port
  const slabDepth = 54;
  const slabWidth = 172;
  const slabGeo = new THREE.BoxGeometry(slabWidth, slabHeight, slabDepth);
  const slab = addOutlinedMesh(coastGroup, slabGeo, coastMat, inkMat, 22);
  slab.position.set(0, slabHeight * 0.5, frontZ - slabDepth * 0.5);
  markBg(slab);

  // Raised concrete seawall coping lip & subtle amber safety edge (+0.02 Y-offset to avoid Z-fighting)
  const copingGeo = new THREE.BoxGeometry(slabWidth, 0.2, 0.85);
  const coping = addOutlinedMesh(coastGroup, copingGeo, copingMat, inkMat, 22);
  coping.position.set(0, slabHeight + 0.1, frontZ - 0.42);
  markBg(coping);

  const stripeGeo = new THREE.BoxGeometry(slabWidth * 0.92, 0.04, 0.22);
  const stripe = new THREE.Mesh(stripeGeo, stripeMat);
  stripe.position.set(0, slabHeight + 0.22, frontZ - 0.25);
  coastGroup.add(stripe);
  markBg(stripe);

  // Waterline concrete caisson pilings along the seawall face
  const pilingGeo = new THREE.BoxGeometry(1.1, slabHeight + 0.18, 0.65);
  for (let px = -56; px <= 56; px += 8) {
    const piling = addOutlinedMesh(coastGroup, pilingGeo, copingMat, inkMat, 24);
    piling.position.set(px, (slabHeight + 0.18) * 0.5, frontZ + 0.18);
    markBg(piling);
  }

  // Harbor light posts lining the quay edge
  const postMastGeo = new THREE.CylinderGeometry(0.06, 0.09, 3.3, 6);
  const postArmGeo = new THREE.BoxGeometry(0.12, 0.1, 0.95);
  const lampHeadGeo = new THREE.BoxGeometry(0.32, 0.12, 0.26);
  for (let lx = -48; lx <= 48; lx += 8) {
    const pole = new THREE.Group();
    pole.position.set(lx, slabHeight, frontZ - 1.15);
    const mast = addOutlinedMesh(pole, postMastGeo, poleMat, inkMat, 24);
    mast.position.y = 1.65;
    const arm = addOutlinedMesh(pole, postArmGeo, poleMat, inkMat, 24);
    arm.position.set(0, 3.25, 0.38);
    const bulb = new THREE.Mesh(lampHeadGeo, lampGlowMat);
    bulb.position.set(0, 3.18, 0.72);
    pole.add(bulb);
    coastGroup.add(pole);
    markBg(pole);
  }

  // Stylized dark cel-ink city skyline silhouette (3 staggered lanes behind the port)
  const lanes = [
    { zBase: frontZ - 12.5, zJitter: 2.5, count: 14, minH: 3.4, maxH: 7.4, span: 108 },
    { zBase: frontZ - 20.5, zJitter: 3.5, count: 14, minH: 5.8, maxH: 13.8, span: 124 },
    { zBase: frontZ - 30.0, zJitter: 4.5, count: 12, minH: 7.2, maxH: 17.5, span: 138 },
  ];

  const beaconMeshes: THREE.Mesh[] = [];
  for (let li = 0; li < lanes.length; li++) {
    const lane = lanes[li];
    for (let bi = 0; bi < lane.count; bi++) {
      const frac = lane.count > 1 ? bi / (lane.count - 1) - 0.5 : 0;
      const x = frac * lane.span + (rand() - 0.5) * 3.8;
      const z = lane.zBase - rand() * lane.zJitter;
      const w = 3.2 + rand() * 4.2;
      const d = 2.8 + rand() * 3.2;
      const h = lane.minH + rand() * (lane.maxH - lane.minH);
      const mat = skylineMats[(bi + li) % skylineMats.length];

      const bGeo = new THREE.BoxGeometry(w, h, d);
      const bMesh = addOutlinedMesh(coastGroup, bGeo, mat, inkMat, 22);
      bMesh.position.set(x, slabHeight + h * 0.5, z);
      markBg(bMesh);

      // Subtle rooftop setback penthouse on taller blocks
      if (h > 8.2 && rand() > 0.35) {
        const capW = w * 0.56;
        const capD = d * 0.58;
        const capH = 1.2 + rand() * 1.4;
        const capGeo = new THREE.BoxGeometry(capW, capH, capD);
        const cap = addOutlinedMesh(coastGroup, capGeo, mat, inkMat, 22);
        cap.position.set(x + (rand() - 0.5) * 0.6, slabHeight + h + capH * 0.5, z);
        markBg(cap);
      }

      // Sparse warm amber & cool steel horizontal window bands facing +Z
      const rows = Math.max(2, Math.floor(h / 2.1));
      for (let r = 0; r < rows; r++) {
        if (rand() < 0.42) continue;
        const wy = slabHeight + 1.4 + r * 1.85;
        if (wy > slabHeight + h - 0.8) break;
        const winW = w * (0.42 + rand() * 0.34);
        const winGeo = new THREE.BoxGeometry(winW, 0.19, 0.08);
        const winMesh = new THREE.Mesh(winGeo, (bi + r) % 4 === 0 ? windowCoolMat : windowAmberMat);
        winMesh.position.set(x + (rand() - 0.5) * (w * 0.18), wy, z + d * 0.5 + 0.03);
        coastGroup.add(winMesh);
        markBg(winMesh);
      }

      // Rooftop aviation beacon masts on tallest towers
      if (h > 11.2) {
        const mastH = 2.1 + rand() * 1.4;
        const spireGeo = new THREE.CylinderGeometry(0.04, 0.07, mastH, 5);
        const spire = addOutlinedMesh(coastGroup, spireGeo, poleMat, inkMat, 24);
        spire.position.set(x + w * 0.15, slabHeight + h + mastH * 0.5, z);
        markBg(spire);

        const dotGeo = new THREE.SphereGeometry(0.14, 6, 6);
        const dot = new THREE.Mesh(dotGeo, beaconMat);
        dot.position.set(x + w * 0.15, slabHeight + h + mastH + 0.06, z);
        coastGroup.add(dot);
        markBg(dot);
        beaconMeshes.push(dot);
      }
    }
  }

  return {
    update: (t: number) => {
      const pulse = 0.78 + 0.22 * Math.sin(t * 2.8);
      lampGlowMat.color.setRGB(1.0 * pulse, 0.78 * pulse, 0.43 * pulse);
      const blink = Math.sin(t * 3.6) > 0.15 ? 1.0 : 0.3;
      beaconMat.color.setRGB(0.96 * blink, 0.38 * blink, 0.29 * blink);
    },
  };
}

function buildHarborCranesBackdrop(): BackdropResult {
  const group = new THREE.Group();
  const inkMat = createInkMaterial(0.88);
  const rand = createSeededRandom(9012);

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x3b4752,
    roughness: 0.9,
    metalness: 0.06,
    flatShading: true,
  });
  const craneMat = new THREE.MeshStandardMaterial({
    color: 0x627380,
    roughness: 0.75,
    metalness: 0.18,
    flatShading: true,
  });
  const boomAccentMat = new THREE.MeshStandardMaterial({
    color: 0xc27c38,
    roughness: 0.72,
    metalness: 0.16,
    flatShading: true,
  });
  const amberLightMat = new THREE.MeshBasicMaterial({ color: DIORAMA_AMBER_HEX });

  // Wide coastal shoreline seawall, light posts & cel-ink city skyline behind the harbor
  const coast = buildCoastalShorelineAndSkyline(group, inkMat, {
    frontZ: -21.0,
    slabHeight: 1.05,
    seed: 9104,
  });

  // Concrete harbor pier wall sitting flush at y = 0 along z = -24.5
  const pierGeo = new THREE.BoxGeometry(52, 1.35, 7.6);
  const pier = addOutlinedMesh(group, pierGeo, concreteMat, inkMat, 22);
  pier.position.set(0, 0.675, -24.5);

  // Stacked shipping containers in muted teal/rust/slate along the quay
  const containerMats = [
    new THREE.MeshStandardMaterial({ color: 0x2b4c5b, roughness: 0.82, metalness: 0.12, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x7a4b3c, roughness: 0.82, metalness: 0.12, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x455764, roughness: 0.82, metalness: 0.12, flatShading: true }),
  ];
  const boxGeo = new THREE.BoxGeometry(2.4, 0.82, 1.05);
  const stackPositionsX = [-17.5, -14.2, -5.0, -1.8, 7.5, 11.0, 15.8];
  stackPositionsX.forEach((sx, idx) => {
    const tiers = 1 + (idx % 3);
    for (let tier = 0; tier < tiers; tier++) {
      const c = addOutlinedMesh(group, boxGeo, containerMats[(idx + tier) % containerMats.length], inkMat);
      c.position.set(sx, 1.35 + 0.41 + tier * 0.82, -22.5 - (idx % 2) * 1.4);
    }
  });

  // 3 tall gantry cranes with lattice booms + mast beacons
  const craneXs = [-11.5, 1.5, 13.5];
  const craneBooms: THREE.Group[] = [];
  for (let i = 0; i < craneXs.length; i++) {
    const cx = craneXs[i];
    const cz = -25.1;

    // 4 portal legs
    const legGeo = new THREE.BoxGeometry(0.38, 6.4, 0.38);
    for (const lx of [-1.2, 1.2]) {
      for (const lz of [-1.1, 1.1]) {
        const leg = addOutlinedMesh(group, legGeo, craneMat, inkMat);
        leg.position.set(cx + lx, 1.35 + 3.2, cz + lz);
      }
    }

    // Upper gantry deck + machinery house
    const beamDeckGeo = new THREE.BoxGeometry(3.2, 0.65, 2.9);
    const deck = addOutlinedMesh(group, beamDeckGeo, craneMat, inkMat);
    deck.position.set(cx, 7.9, cz);

    const houseGeo = new THREE.BoxGeometry(2.0, 1.2, 1.8);
    const house = addOutlinedMesh(group, houseGeo, boomAccentMat, inkMat);
    house.position.set(cx - 0.3, 8.8, cz);

    // Lattice boom extending forward toward harbor edge (+Z)
    const boomGroup = new THREE.Group();
    boomGroup.position.set(cx, 8.5, cz);
    const boomGeo = new THREE.BoxGeometry(0.75, 0.55, 8.6);
    const boom = addOutlinedMesh(boomGroup, boomGeo, boomAccentMat, inkMat);
    boom.position.set(0, 0.4, 2.1);
    boom.rotation.x = -0.14;

    // Mast A-frame spire + beacon
    const apexGeo = new THREE.ConeGeometry(0.55, 2.2, 4);
    apexGeo.rotateY(Math.PI / 4);
    const apex = addOutlinedMesh(boomGroup, apexGeo, craneMat, inkMat);
    apex.position.set(0, 1.5, 0);

    const beaconGeo = new THREE.SphereGeometry(0.14, 8, 8);
    const bMesh = new THREE.Mesh(beaconGeo, amberLightMat);
    bMesh.position.set(0, 2.75, 0);
    boomGroup.add(bMesh);

    boomGroup.rotation.y = (rand() - 0.5) * 0.25;
    group.add(boomGroup);
    craneBooms.push(boomGroup);
  }

  return {
    type: 'harbor_cranes',
    group,
    fireMode: false,
    setFireMode: () => {},
    update: (t) => {
      // Subtle deterministic gantry boom micro-sway + harbor beacon pulse + shoreline lights
      craneBooms.forEach((b, idx) => {
        b.rotation.y = Math.sin(t * 0.45 + idx * 1.6) * 0.08;
      });
      const pulse = 0.72 + 0.28 * Math.sin(t * 3.1);
      amberLightMat.color.setRGB(0.96 * pulse, 0.69 * pulse, 0.25 * pulse);
      coast.update(t);
    },
    dispose: () => disposeSeaAssetGroup(group),
  };
}

function buildFuelTanksBackdrop(initialFireMode = false): BackdropResult {
  const group = new THREE.Group();
  const inkMat = createInkMaterial(0.9);
  let fireEnabled = initialFireMode;

  const bundMat = new THREE.MeshStandardMaterial({
    color: 0x3b454f,
    roughness: 0.9,
    metalness: 0.06,
    flatShading: true,
  });
  const tankMat = new THREE.MeshStandardMaterial({
    color: 0x73818e,
    roughness: 0.72,
    metalness: 0.16,
    flatShading: true,
  });
  const tankDamagedMat = new THREE.MeshStandardMaterial({
    color: 0x525b63,
    roughness: 0.82,
    metalness: 0.14,
    flatShading: true,
  });
  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0x2e3942,
    roughness: 0.76,
    metalness: 0.2,
    flatShading: true,
  });

  // Wide coastal shoreline seawall, light posts & cel-ink city skyline behind the fuel depot
  const coast = buildCoastalShorelineAndSkyline(group, inkMat, {
    frontZ: -19.2,
    slabHeight: 0.78,
    seed: 9421,
  });

  // Perimeter concrete bund containment pad & wall along z = -19..-29.5 (strictly z < -18)
  const padGeo = new THREE.BoxGeometry(34.0, 0.35, 11.8);
  const pad = addOutlinedMesh(group, padGeo, bundMat, inkMat);
  pad.position.set(0.6, 0.175, -24.6);

  const wallFrontGeo = new THREE.BoxGeometry(34.0, 1.05, 0.6);
  const wallFront = addOutlinedMesh(group, wallFrontGeo, bundMat, inkMat);
  wallFront.position.set(0.6, 0.525, -19.0);

  // Low seawall loading pier edge & valve apron linking depot manifold to the water edge
  const apronGeo = new THREE.BoxGeometry(10.5, 0.56, 2.2);
  const apron = addOutlinedMesh(group, apronGeo, bundMat, inkMat);
  apron.position.set(1.6, 0.28, -18.1);

  const pipeCollarMat = new THREE.MeshStandardMaterial({
    color: 0xc28a38,
    roughness: 0.7,
    metalness: 0.18,
    flatShading: true,
  });

  // 5 large cylindrical fuel storage tanks with ribbed roofs
  const tankSpecs: { x: number; z: number; r: number; h: number; burning: boolean }[] = [
    { x: -10.4, z: -23.8, r: 2.35, h: 3.8, burning: false },
    { x: -4.6, z: -25.5, r: 2.65, h: 4.4, burning: true },
    { x: 1.6, z: -23.5, r: 2.45, h: 4.0, burning: false },
    { x: 7.4, z: -25.4, r: 2.75, h: 4.5, burning: true },
    { x: 12.6, z: -23.6, r: 2.15, h: 3.5, burning: false },
  ];

  const fireCenters: THREE.Vector3[] = [];

  for (const spec of tankSpecs) {
    const cylGeo = new THREE.CylinderGeometry(spec.r, spec.r, spec.h, 14);
    const cyl = addOutlinedMesh(group, cylGeo, spec.burning ? tankDamagedMat : tankMat, inkMat, 22);
    cyl.position.set(spec.x, 0.35 + spec.h * 0.5, spec.z);

    // Conical roof + upper rim collar
    const roofGeo = new THREE.ConeGeometry(spec.r * 1.03, 0.72, 14);
    const roof = addOutlinedMesh(group, roofGeo, tankMat, inkMat, 24);
    roof.position.set(spec.x, 0.35 + spec.h + 0.36, spec.z);

    // Structural vertical stiffening ribs around perimeter
    const ribGeo = new THREE.BoxGeometry(0.14, spec.h * 0.96, 0.14);
    for (let rIdx = 0; rIdx < 4; rIdx++) {
      const ang = (rIdx * Math.PI) / 2 + 0.4;
      const rib = addOutlinedMesh(group, ribGeo, pipeMat, inkMat);
      rib.position.set(
        spec.x + Math.cos(ang) * (spec.r + 0.04),
        0.35 + spec.h * 0.5,
        spec.z + Math.sin(ang) * (spec.r + 0.04),
      );
    }

    // Visible horizontal branch pipe linking every tank forward into the main manifold rack
    const tankFrontZ = spec.z + spec.r * 0.92;
    const rackZ = -20.2;
    const linkLen = Math.max(0.6, rackZ - tankFrontZ);
    const branchGeo = new THREE.CylinderGeometry(0.15, 0.15, linkLen, 8);
    branchGeo.rotateX(Math.PI / 2);
    const branch = addOutlinedMesh(group, branchGeo, pipeMat, inkMat);
    branch.position.set(spec.x, 1.55, tankFrontZ + linkLen * 0.5);

    // Vertical riser entering manifold rack + amber valve collar
    const riserGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.75, 8);
    const riser = addOutlinedMesh(group, riserGeo, pipeMat, inkMat);
    riser.position.set(spec.x, 1.9, rackZ);
    const collarGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.18, 8);
    const collar = addOutlinedMesh(group, collarGeo, pipeCollarMat, inkMat);
    collar.position.set(spec.x, 1.58, rackZ);

    if (spec.burning) {
      fireCenters.push(new THREE.Vector3(spec.x, 0.35 + spec.h + 0.55, spec.z));
    }
  }

  // Connecting overhead manifold pipe rack linking the tanks
  const mainPipeGeo = new THREE.CylinderGeometry(0.24, 0.24, 25.5, 8);
  mainPipeGeo.rotateZ(Math.PI / 2);
  const mainPipe = addOutlinedMesh(group, mainPipeGeo, pipeMat, inkMat);
  mainPipe.position.set(1.0, 2.25, -20.2);

  // Secondary parallel return line + forward jetty feeder lines
  const subPipeGeo = new THREE.CylinderGeometry(0.14, 0.14, 25.5, 8);
  subPipeGeo.rotateZ(Math.PI / 2);
  const subPipe = addOutlinedMesh(group, subPipeGeo, pipeMat, inkMat);
  subPipe.position.set(1.0, 1.82, -20.2);

  for (const fx of [0.2, 3.0]) {
    const jettyPipeGeo = new THREE.CylinderGeometry(0.15, 0.15, 2.8, 8);
    jettyPipeGeo.rotateX(Math.PI / 2);
    const jettyPipe = addOutlinedMesh(group, jettyPipeGeo, pipeMat, inkMat);
    jettyPipe.position.set(fx, 1.25, -18.8);
    const vBox = addOutlinedMesh(group, new THREE.BoxGeometry(0.42, 0.5, 0.42), pipeCollarMat, inkMat);
    vBox.position.set(fx, 0.81, -17.5);
  }

  const strutGeo = new THREE.BoxGeometry(0.25, 2.25, 0.25);
  for (let px = -9.5; px <= 11.5; px += 5.25) {
    const strut = addOutlinedMesh(group, strutGeo, bundMat, inkMat);
    strut.position.set(px, 1.125, -20.2);
  }

  // Deterministic Fire & Smoke System (pre-allocated once, toggled cleanly by setFireMode)
  const fireGroup = new THREE.Group();
  fireGroup.visible = fireEnabled;
  group.add(fireGroup);

  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0xff6b1a,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffcf56,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0x1a2026,
    roughness: 0.95,
    metalness: 0.0,
    flatShading: true,
    transparent: true,
    opacity: 0.82,
  });

  const flameGeo = new THREE.ConeGeometry(0.95, 3.2, 7);
  const smokeGeo = new THREE.DodecahedronGeometry(1.15, 0);

  interface TankFireCluster {
    origin: THREE.Vector3;
    flames: THREE.Mesh[];
    smokes: THREE.Mesh[];
    light: THREE.PointLight;
  }

  const clusters: TankFireCluster[] = fireCenters.map((origin, cIdx) => {
    const flames: THREE.Mesh[] = [];
    for (let f = 0; f < 5; f++) {
      const fm = new THREE.Mesh(flameGeo, f % 2 === 0 ? flameOuterMat : flameCoreMat);
      fm.renderOrder = 12;
      fireGroup.add(fm);
      flames.push(fm);
    }

    const smokes: THREE.Mesh[] = [];
    for (let s = 0; s < 6; s++) {
      const sm = addOutlinedMesh(fireGroup, smokeGeo, smokeMat, inkMat, 30);
      sm.renderOrder = 11;
      smokes.push(sm);
    }

    const light = new THREE.PointLight(0xff7426, 22, 26, 1.4);
    light.position.set(origin.x, origin.y + 1.8, origin.z + 1.4 + cIdx * 0.1);
    fireGroup.add(light);

    return { origin, flames, smokes, light };
  });

  const resetClusters = () => {
    clusters.forEach((cl) => {
      cl.flames.forEach((fm) => {
        fm.position.copy(cl.origin);
        fm.scale.setScalar(1);
        fm.rotation.set(0, 0, 0);
      });
      cl.smokes.forEach((sm) => {
        sm.position.copy(cl.origin);
        sm.scale.setScalar(1);
        sm.rotation.set(0, 0, 0);
      });
      cl.light.intensity = 0;
    });
  };

  const update = (t: number) => {
    coast.update(t);
    if (!fireEnabled) {
      resetClusters();
      return;
    }

    clusters.forEach((cl, cIdx) => {
      // Flickering flame tongues
      cl.flames.forEach((fm, fIdx) => {
        const ang = (fIdx / cl.flames.length) * Math.PI * 2 + cIdx * 1.1;
        const rad = 0.45 + (fIdx % 2) * 0.35;
        const hScale = 0.82 + 0.38 * Math.sin(t * 7.4 + fIdx * 1.9 + cIdx * 2.3);
        const wScale = 0.85 + 0.2 * Math.cos(t * 5.8 + fIdx * 1.3);
        fm.position.set(
          cl.origin.x + Math.cos(ang) * rad,
          cl.origin.y + hScale * 1.05,
          cl.origin.z + Math.sin(ang) * rad,
        );
        fm.scale.set(wScale, hScale, wScale);
        fm.rotation.z = Math.sin(t * 4.5 + fIdx) * 0.14;
      });

      // Stepped rising dark smoke puffs looping deterministically over 3.2s cycle
      cl.smokes.forEach((sm, sIdx) => {
        const phase = ((t * 0.42 + sIdx / cl.smokes.length + cIdx * 0.25) % 1.0);
        const rise = phase * 9.5;
        const driftX = phase * 3.2 + Math.sin(t * 1.5 + sIdx) * 0.45;
        const driftZ = -phase * 1.4;
        const sc = 0.65 + phase * 1.45;
        sm.position.set(
          cl.origin.x + driftX,
          cl.origin.y + 2.1 + rise,
          cl.origin.z + driftZ,
        );
        sm.scale.setScalar(sc);
        sm.rotation.set(t * 0.5 + sIdx, t * 0.7 + sIdx, 0);
      });

      // Localized warm flicker illuminating nearby tank walls
      cl.light.intensity = 18 + 9 * Math.sin(t * 9.2 + cIdx * 1.7) + 4 * Math.cos(t * 14.1);
    });
  };

  update(0);

  return {
    type: 'fuel_tanks',
    group,
    get fireMode() {
      return fireEnabled;
    },
    setFireMode: (enabled: boolean) => {
      fireEnabled = enabled;
      fireGroup.visible = enabled;
      update(0);
    },
    update,
    dispose: () => disposeSeaAssetGroup(group),
  };
}

export function createBackdrop(
  type: WorldBackdropType = 'mountain_range',
  options: BackdropOptions = {},
): BackdropResult {
  switch (type) {
    case 'open_sea':
      return buildOpenSeaBackdrop();
    case 'mountain_range':
      return buildMountainRangeBackdrop();
    case 'city_blocks':
      return buildCityBlocksBackdrop();
    case 'harbor_cranes':
      return buildHarborCranesBackdrop();
    case 'fuel_tanks':
      return buildFuelTanksBackdrop(Boolean(options.fireMode));
  }
}

// ============================================================================
// COMBINED WORLD COMPOSER
// ============================================================================

export function createWorld(options: CreateWorldOptions = {}): WorldAssetResult {
  const group = new THREE.Group();

  let terrainType: WorldTerrainType = options.terrain ?? 'ocean';
  let backdropType: WorldBackdropType = options.backdrop ?? 'open_sea';
  let fireMode = Boolean(options.fireMode);
  let lastTime = 0;

  let activeTerrain = createTerrain(terrainType);
  let activeBackdrop = createBackdrop(backdropType, { fireMode });
  group.add(activeTerrain.group);
  group.add(activeBackdrop.group);

  const setTerrain = (nextType: WorldTerrainType) => {
    if (nextType === terrainType) return;
    group.remove(activeTerrain.group);
    activeTerrain.dispose();
    terrainType = nextType;
    activeTerrain = createTerrain(terrainType);
    group.add(activeTerrain.group);
    activeTerrain.update(lastTime);
  };

  const setBackdrop = (nextType: WorldBackdropType, nextOptions: BackdropOptions = {}) => {
    if (typeof nextOptions.fireMode === 'boolean') {
      fireMode = nextOptions.fireMode;
    }
    if (nextType === backdropType) {
      activeBackdrop.setFireMode(fireMode);
      return;
    }
    group.remove(activeBackdrop.group);
    activeBackdrop.dispose();
    backdropType = nextType;
    activeBackdrop = createBackdrop(backdropType, { fireMode });
    group.add(activeBackdrop.group);
    activeBackdrop.update(lastTime);
  };

  const setFireMode = (enabled: boolean) => {
    fireMode = enabled;
    activeBackdrop.setFireMode(enabled);
    activeBackdrop.update(lastTime);
  };

  const update = (t: number) => {
    lastTime = t;
    activeTerrain.update(t);
    activeBackdrop.update(t);
  };

  const dispose = () => {
    activeTerrain.dispose();
    activeBackdrop.dispose();
  };

  return {
    group,
    getTerrainType: () => terrainType,
    getBackdropType: () => backdropType,
    getFireMode: () => fireMode,
    getAtmosphere: () => activeTerrain.atmosphere,
    setTerrain,
    setBackdrop,
    setFireMode,
    update,
    dispose,
  };
}
