import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { TerrainHeightKind } from './dioramaCollisionAndPhysics';
import { sampleGroundHeight } from './dioramaCollisionAndPhysics';
import { getSharedToonGradientMap } from './dioramaMotionRig';
import { getCamoTexture } from './dioramaCamoTextures';

/**
 * Compute & Iron — Fix B Terrain System (GLB Cel-Ink Pipeline + Sculpted Fallback)
 *
 * - `loadCelTerrainGlb(url)` routes any CC0/MIT low-poly `.glb` terrain asset through
 *   our shared 3-band stepped MeshToonMaterial + #0b1117 cel-ink EdgesGeometry outlines.
 * - `createSculptedDioramaTerrain(kind)` builds a contour-stepped, textured diorama slab
 *   matched to `sampleGroundHeight()` so Stage Lab never falls back to a flat grid.
 */

export interface DioramaTerrainHandle {
  group: THREE.Group;
  kind: TerrainHeightKind;
  isGlb: boolean;
  dispose: () => void;
}

const TERRAIN_PALETTE: Record<
  TerrainHeightKind,
  { top: number; mid: number; base: number; rim: number; camo: 'olive_camo' | 'desert_camo' | 'concrete_grime' | 'naval_slate' | 'urban_camo' }
> = {
  runway_tarmac: {
    top: 0x3b424c,
    mid: 0x2a3038,
    base: 0x181c22,
    rim: 0x64748b,
    camo: 'concrete_grime',
  },
  muddy_plains: {
    top: 0x564c3d,
    mid: 0x3d362b,
    base: 0x241f18,
    rim: 0x70644e,
    camo: 'olive_camo',
  },
  desert_dunes: {
    top: 0xc2a473,
    mid: 0x9c7f52,
    base: 0x5c492e,
    rim: 0xdcc296,
    camo: 'desert_camo',
  },
  snow_ridges: {
    top: 0xc8d6e3,
    mid: 0x8ea3b5,
    base: 0x415061,
    rim: 0xe6f0fa,
    camo: 'urban_camo',
  },
  ocean: {
    top: 0x1d5f7a,
    mid: 0x134257,
    base: 0x0b2533,
    rim: 0x7dd3fc,
    camo: 'naval_slate',
  },
  orbital_earth: {
    top: 0x273240,
    mid: 0x1a222d,
    base: 0x0f141b,
    rim: 0x38bdf8,
    camo: 'urban_camo',
  },
};

function disposeObjectTree(root: THREE.Object3D): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  root.traverse((obj) => {
    const anyObj = obj as {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (anyObj.geometry) geos.add(anyObj.geometry);
    if (anyObj.material) {
      if (Array.isArray(anyObj.material)) {
        for (const m of anyObj.material) mats.add(m);
      } else {
        mats.add(anyObj.material);
      }
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
}

/**
 * Load an external CC0/MIT low-poly `.glb` terrain mesh and restyle all meshes
 * to match Compute & Iron's 3-band cel-ink diorama shader pipeline.
 */
export async function loadCelTerrainGlb(params: {
  url: string;
  kind: TerrainHeightKind;
  targetSize?: number;
  inkHex?: number;
  edgeDeg?: number;
}): Promise<DioramaTerrainHandle> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(params.url);
  const root = gltf.scene;
  const inkHex = params.inkHex ?? 0x0b1117;
  const pal = TERRAIN_PALETTE[params.kind];
  const tex = getCamoTexture(pal.camo);
  const inkMat = new THREE.LineBasicMaterial({ color: inkHex, transparent: true, opacity: 0.72 });

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    const origMat = mesh.material as { color?: THREE.Color } | undefined;
    const baseColor = origMat?.color ? origMat.color.getHex() : pal.top;
    mesh.material = new THREE.MeshToonMaterial({
      color: baseColor,
      map: tex ?? undefined,
      gradientMap: getSharedToonGradientMap(),
    });
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry, params.edgeDeg ?? 28),
      inkMat,
    );
    edges.userData.excludeFromBounds = true;
    mesh.add(edges);
  });

  // Normalize footprint and keep top surface centered around y = 0
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (!box.isEmpty()) {
    const size = box.getSize(new THREE.Vector3());
    const maxHoriz = Math.max(size.x, size.z, 0.01);
    const scale = (params.targetSize ?? 32) / maxHoriz;
    root.scale.setScalar(scale);
    root.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(root);
    const center = scaledBox.getCenter(new THREE.Vector3());
    root.position.set(-center.x, -scaledBox.max.y, -center.z);
  }

  const group = new THREE.Group();
  group.name = `terrain_glb_${params.kind}`;
  group.userData.excludeFromBounds = true;
  group.add(root);

  return {
    group,
    kind: params.kind,
    isGlb: true,
    dispose: () => {
      disposeObjectTree(group);
    },
  };
}

/**
 * Instant sculpted cel-ink diorama terrain slab matching `sampleGroundHeight()`.
 * Gives Stage Lab depth, perimeter cliff skirt, road/runway markings, and contour relief
 * even when running offline without an external `.glb` file.
 */
export function createSculptedDioramaTerrain(
  kind: TerrainHeightKind,
  opts?: { width?: number; depth?: number; segments?: number; inkHex?: number },
): DioramaTerrainHandle {
  const width = opts?.width ?? 30;
  const depth = opts?.depth ?? 22;
  const segs = opts?.segments ?? 28;
  const inkHex = opts?.inkHex ?? 0x0b1117;
  const pal = TERRAIN_PALETTE[kind];

  const group = new THREE.Group();
  group.name = `terrain_sculpted_${kind}`;
  group.userData.excludeFromBounds = true;

  const tex = getCamoTexture(pal.camo);
  const topGeo = new THREE.PlaneGeometry(width, depth, segs, segs);
  topGeo.rotateX(-Math.PI / 2);
  const pos = topGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = sampleGroundHeight(kind, x, z);
    // Keep inner battle lane flush; exaggerate contour edges gently outside |x|>11 or |z|>7.5
    const edgeFactor = Math.max(
      0,
      Math.min(1, Math.max((Math.abs(x) - 10.5) / 4.5, (Math.abs(z) - 6.8) / 4.2)),
    );
    const rimWave =
      kind === 'runway_tarmac' || kind === 'orbital_earth'
        ? 0
        : edgeFactor * (0.45 + 0.35 * Math.sin(x * 0.48 + z * 0.31));
    pos.setY(i, h + rimWave);
  }
  topGeo.computeVertexNormals();

  const topMat = new THREE.MeshToonMaterial({
    color: pal.top,
    map: tex ?? undefined,
    gradientMap: getSharedToonGradientMap(),
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.receiveShadow = true;
  group.add(topMesh);

  // Subtle diorama tabletop plinth skirt (gives physical miniature weight)
  const skirtH = 1.6;
  const skirtGeo = new THREE.BoxGeometry(width + 0.2, skirtH, depth + 0.2);
  const skirtMat = new THREE.MeshToonMaterial({
    color: pal.base,
    gradientMap: getSharedToonGradientMap(),
  });
  const skirt = new THREE.Mesh(skirtGeo, skirtMat);
  skirt.position.set(0, -skirtH * 0.5 - 0.04, 0);
  group.add(skirt);

  const inkMat = new THREE.LineBasicMaterial({ color: inkHex, transparent: true, opacity: 0.68 });
  const skirtEdges = new THREE.LineSegments(new THREE.EdgesGeometry(skirtGeo, 25), inkMat);
  skirt.add(skirtEdges);

  // Surface landmarks (runway centerlines, mud lane ruts, ocean foam, orbital deck seams)
  if (kind === 'runway_tarmac') {
    const laneMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    for (let x = -11; x <= 11; x += 3.2) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.28), laneMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.02, 0);
      group.add(dash);
    }
    const edgeMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    for (const z of [-5.8, 5.8]) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(width - 2.4, 0.2), edgeMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(0, 0.02, z);
      group.add(stripe);
    }
  } else if (kind === 'muddy_plains' || kind === 'desert_dunes') {
    // Low cel-ink boulder clusters along the outer perimeter to frame shots cleanly
    const rockMat = new THREE.MeshToonMaterial({
      color: pal.mid,
      gradientMap: getSharedToonGradientMap(),
    });
    const rockCoords: Array<[number, number, number]> = [
      [-12.2, -7.4, 1.35],
      [-9.8, -8.3, 0.9],
      [11.4, -7.6, 1.5],
      [12.6, 6.9, 1.15],
      [-11.8, 7.6, 1.25],
      [2.2, -8.6, 1.05],
    ];
    for (const [rx, rz, rs] of rockCoords) {
      const rGeo = new THREE.DodecahedronGeometry(rs, 0);
      const rMesh = new THREE.Mesh(rGeo, rockMat);
      rMesh.scale.set(1.25, 0.58, 1.05);
      rMesh.position.set(rx, sampleGroundHeight(kind, rx, rz) + rs * 0.24, rz);
      rMesh.rotation.y = (rx + rz) * 0.37;
      rMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(rGeo, 24), inkMat));
      group.add(rMesh);
    }
  } else if (kind === 'ocean') {
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    for (let i = -3; i <= 3; i++) {
      const crest = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 0.24), foamMat);
      crest.rotation.x = -Math.PI / 2;
      crest.position.set(i * 3.8, 0.03, Math.sin(i * 1.4) * 5.2);
      group.add(crest);
    }
  }

  return {
    group,
    kind,
    isGlb: false,
    dispose: () => {
      disposeObjectTree(group);
    },
  };
}
