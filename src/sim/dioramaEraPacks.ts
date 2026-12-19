/**
 * dioramaEraPacks.ts
 * Swappable visual era/style overlays (Blood Dragon neon, WW1 sepia mud,
 * WW2 newsreel olive, Sci-Fi orbital cyan, AI swarm amber) + starter
 * hard-surface modular assets across WW1, WW2, Sci-Fi, Chokepoints & AI Infra.
 *
 * Conventions: +X forward, y = 0 flush grounding, #0b1117 cel-ink outlines.
 */

import * as THREE from 'three';

export type DioramaStyleLayerId =
  | 'modern_tactical'
  | 'blood_dragon_neon'
  | 'ww1_sepia_mud'
  | 'ww2_newsreel_olive'
  | 'scifi_orbital_cyan'
  | 'ai_swarm_amber';

export interface DioramaStyleLayer {
  id: DioramaStyleLayerId;
  label: string;
  skyTopHex: number;
  skyHorizonHex: number;
  fogHex: number;
  fogDensity: number;
  inkHex: number;
  accentHex: number;
  accentAltHex: number;
  groundTintHex: number;
  bloomTintHex: number;
}

export const DIORAMA_STYLE_LAYERS: Record<DioramaStyleLayerId, DioramaStyleLayer> = {
  modern_tactical: {
    id: 'modern_tactical',
    label: 'Modern Tactical',
    skyTopHex: 0x0b131d,
    skyHorizonHex: 0x263849,
    fogHex: 0x162230,
    fogDensity: 0.011,
    inkHex: 0x0b1117,
    accentHex: 0xffa62b,
    accentAltHex: 0x38bdf8,
    groundTintHex: 0x36414b,
    bloomTintHex: 0xff9b32,
  },
  blood_dragon_neon: {
    id: 'blood_dragon_neon',
    label: 'Blood Dragon Neon',
    skyTopHex: 0x140529,
    skyHorizonHex: 0x5c115e,
    fogHex: 0x28083a,
    fogDensity: 0.013,
    inkHex: 0x0b0414,
    accentHex: 0xff2a85,
    accentAltHex: 0x00f0ff,
    groundTintHex: 0x1e1330,
    bloomTintHex: 0xff2a85,
  },
  ww1_sepia_mud: {
    id: 'ww1_sepia_mud',
    label: 'WW1 Trench Sepia',
    skyTopHex: 0x2c241b,
    skyHorizonHex: 0x6b5842,
    fogHex: 0x4c3f30,
    fogDensity: 0.017,
    inkHex: 0x14100b,
    accentHex: 0xe39e48,
    accentAltHex: 0x8b6b43,
    groundTintHex: 0x463a2a,
    bloomTintHex: 0xff9a36,
  },
  ww2_newsreel_olive: {
    id: 'ww2_newsreel_olive',
    label: 'WW2 Olive Newsreel',
    skyTopHex: 0x1c221d,
    skyHorizonHex: 0x4c5449,
    fogHex: 0x323831,
    fogDensity: 0.013,
    inkHex: 0x0d100d,
    accentHex: 0xf5c542,
    accentAltHex: 0xd9483b,
    groundTintHex: 0x3c4338,
    bloomTintHex: 0xffa838,
  },
  scifi_orbital_cyan: {
    id: 'scifi_orbital_cyan',
    label: 'Sci-Fi Orbital Cyan',
    skyTopHex: 0x030914,
    skyHorizonHex: 0x0d2b45,
    fogHex: 0x071726,
    fogDensity: 0.010,
    inkHex: 0x040911,
    accentHex: 0x22d3ee,
    accentAltHex: 0xa855f7,
    groundTintHex: 0x1a2836,
    bloomTintHex: 0x38bdf8,
  },
  ai_swarm_amber: {
    id: 'ai_swarm_amber',
    label: 'AI Swarm Amber',
    skyTopHex: 0x0d1117,
    skyHorizonHex: 0x3a2410,
    fogHex: 0x1b1510,
    fogDensity: 0.011,
    inkHex: 0x090c10,
    accentHex: 0xf59e0b,
    accentAltHex: 0x10b981,
    groundTintHex: 0x24282e,
    bloomTintHex: 0xffb020,
  },
};

export type EraAssetId =
  | 'ww1_rhomboid_tank'
  | 'ww1_biplane'
  | 'ww2_sherman_tank'
  | 'ww2_prop_fighter'
  | 'scifi_hover_tank'
  | 'scifi_plasma_turret'
  | 'scifi_drop_pod'
  | 'canal_lock_gate'
  | 'lng_tanker'
  | 'subsea_cable_ship'
  | 'server_rack_aisle'
  | 'euv_lithography_bay'
  | 'hv_substation_pylon';

function addInkBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color: number,
  inkHex = 0x0b1117,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshToonMaterial({ color });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo, 22),
    new THREE.LineBasicMaterial({ color: inkHex }),
  );
  m.add(edges);
  parent.add(m);
  return m;
}

function addInkCyl(
  parent: THREE.Group,
  rTop: number,
  rBot: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  color: number,
  inkHex = 0x0b1117,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  const mat = new THREE.MeshToonMaterial({ color });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo, 26),
    new THREE.LineBasicMaterial({ color: inkHex }),
  );
  m.add(edges);
  parent.add(m);
  return m;
}

/** Build any WW1 / WW2 / Sci-Fi / Chokepoint / AI-Infra hard-surface asset (+X forward, y = 0 flush). */
export function buildEraAsset(id: EraAssetId, style?: DioramaStyleLayer): THREE.Group {
  const g = new THREE.Group();
  const ink = style?.inkHex ?? 0x0b1117;
  const accent = style?.accentHex ?? 0xffa62b;
  const accentAlt = style?.accentAltHex ?? 0x38bdf8;

  switch (id) {
    case 'ww1_rhomboid_tank': {
      // Classic Mark IV silhouette with side sponsons
      addInkBox(g, 3.6, 1.35, 1.5, 0, 0.72, 0, 0x5c5342, ink);
      addInkBox(g, 4.1, 1.45, 0.48, 0, 0.72, 0.92, 0x3c362c, ink);
      addInkBox(g, 4.1, 1.45, 0.48, 0, 0.72, -0.92, 0x3c362c, ink);
      addInkBox(g, 0.9, 0.65, 0.55, 0.35, 0.78, 1.25, 0x4b4437, ink);
      addInkBox(g, 0.9, 0.65, 0.55, 0.35, 0.78, -1.25, 0x4b4437, ink);
      const b1 = addInkCyl(g, 0.08, 0.09, 1.1, 8, 1.0, 0.8, 1.25, 0x262626, ink);
      b1.rotation.z = -Math.PI / 2;
      const b2 = addInkCyl(g, 0.08, 0.09, 1.1, 8, 1.0, 0.8, -1.25, 0x262626, ink);
      b2.rotation.z = -Math.PI / 2;
      break;
    }
    case 'ww1_biplane': {
      addInkBox(g, 3.0, 0.55, 0.55, 0, 1.0, 0, 0x6b5b43, ink);
      addInkBox(g, 0.85, 0.08, 4.2, 0.2, 1.52, 0, 0x8f7a58, ink);
      addInkBox(g, 0.85, 0.08, 3.8, 0.05, 0.75, 0, 0x8f7a58, ink);
      addInkBox(g, 0.65, 0.62, 0.08, -1.35, 1.32, 0, 0x7c3329, ink);
      addInkBox(g, 0.08, 1.35, 0.14, 1.56, 1.0, 0, 0x1f2429, ink);
      break;
    }
    case 'ww2_sherman_tank': {
      addInkBox(g, 3.4, 0.85, 2.0, 0, 0.62, 0, 0x526148, ink);
      addInkBox(g, 3.6, 0.55, 0.45, 0, 0.30, 1.05, 0x2c302c, ink);
      addInkBox(g, 3.6, 0.55, 0.45, 0, 0.30, -1.05, 0x2c302c, ink);
      addInkCyl(g, 0.68, 0.76, 0.62, 12, 0.1, 1.36, 0, 0x48563f, ink);
      const barrel = addInkCyl(g, 0.075, 0.09, 2.1, 8, 1.45, 1.40, 0, 0x333c2e, ink);
      barrel.rotation.z = -Math.PI / 2;
      break;
    }
    case 'ww2_prop_fighter': {
      addInkBox(g, 3.4, 0.58, 0.62, 0, 0.9, 0, 0x4a5952, ink);
      addInkBox(g, 1.15, 0.10, 4.4, 0.25, 0.75, 0, 0x5c6d63, ink);
      addInkBox(g, 0.95, 0.36, 0.44, -0.1, 1.28, 0, 0x86c5da, ink);
      addInkBox(g, 0.72, 0.78, 0.10, -1.45, 1.32, 0, accent, ink);
      addInkBox(g, 0.09, 1.5, 0.14, 1.75, 0.9, 0, 0x1a1e24, ink);
      break;
    }
    case 'scifi_hover_tank': {
      addInkBox(g, 3.8, 0.68, 2.2, 0, 0.85, 0, 0x223244, ink);
      // Glowing repulsor pads
      addInkCyl(g, 0.42, 0.48, 0.14, 12, 1.2, 0.35, 0.95, accentAlt, ink);
      addInkCyl(g, 0.42, 0.48, 0.14, 12, 1.2, 0.35, -0.95, accentAlt, ink);
      addInkCyl(g, 0.42, 0.48, 0.14, 12, -1.2, 0.35, 0.95, accentAlt, ink);
      addInkCyl(g, 0.42, 0.48, 0.14, 12, -1.2, 0.35, -0.95, accentAlt, ink);
      addInkBox(g, 1.65, 0.52, 1.35, -0.15, 1.45, 0, 0x2f455c, ink);
      const rail = addInkBox(g, 2.6, 0.22, 0.32, 1.45, 1.48, 0, 0x192533, ink);
      addInkBox(g, 2.4, 0.08, 0.12, 1.48, 1.52, 0.18, accentAlt, ink);
      void rail;
      break;
    }
    case 'scifi_plasma_turret': {
      addInkCyl(g, 1.15, 1.45, 0.85, 8, 0, 0.42, 0, 0x253242, ink);
      addInkCyl(g, 0.72, 0.88, 0.95, 8, 0, 1.32, 0, 0x334860, ink);
      const p = addInkCyl(g, 0.16, 0.20, 2.0, 8, 1.0, 1.45, 0, accentAlt, ink);
      p.rotation.z = -Math.PI / 2;
      break;
    }
    case 'scifi_drop_pod': {
      addInkCyl(g, 0.42, 0.98, 2.3, 6, 0, 1.15, 0, 0x2b3948, ink);
      addInkBox(g, 0.55, 0.45, 0.12, 0, 0.22, 0.95, accent, ink);
      addInkBox(g, 0.55, 0.45, 0.12, 0, 0.22, -0.95, accent, ink);
      break;
    }
    case 'canal_lock_gate': {
      addInkBox(g, 2.4, 2.6, 0.9, 0, 1.3, 3.2, 0x4b5563, ink);
      addInkBox(g, 2.4, 2.6, 0.9, 0, 1.3, -3.2, 0x4b5563, ink);
      addInkBox(g, 0.38, 2.2, 3.0, 0.28, 1.1, 1.42, 0x334155, ink);
      addInkBox(g, 0.38, 2.2, 3.0, 0.28, 1.1, -1.42, 0x334155, ink);
      addInkBox(g, 0.48, 0.22, 6.2, 0.28, 2.32, 0, accent, ink);
      break;
    }
    case 'lng_tanker': {
      addInkBox(g, 8.2, 1.1, 2.4, 0, 0.55, 0, 0x1e293b, ink);
      addInkBox(g, 1.5, 1.75, 1.9, -2.9, 1.95, 0, 0xdfe6ee, ink);
      // Iconic 4 spherical LNG containment domes
      for (let i = 0; i < 4; i++) {
        const sGeo = new THREE.SphereGeometry(0.86, 14, 10);
        const sMat = new THREE.MeshToonMaterial({ color: 0xe2e8f0 });
        const dome = new THREE.Mesh(sGeo, sMat);
        dome.position.set(-0.8 + i * 1.65, 1.32, 0);
        dome.add(new THREE.LineSegments(new THREE.EdgesGeometry(sGeo, 25), new THREE.LineBasicMaterial({ color: ink })));
        g.add(dome);
      }
      break;
    }
    case 'subsea_cable_ship': {
      addInkBox(g, 5.8, 0.95, 2.0, 0, 0.48, 0, 0x264653, ink);
      addInkBox(g, 1.5, 1.35, 1.65, 1.4, 1.62, 0, 0xf4f4f5, ink);
      addInkCyl(g, 0.72, 0.72, 0.85, 14, -1.1, 1.35, 0, accent, ink);
      addInkBox(g, 0.8, 1.4, 0.16, -2.6, 1.4, 0.75, 0xf97316, ink);
      addInkBox(g, 0.8, 1.4, 0.16, -2.6, 1.4, -0.75, 0xf97316, ink);
      break;
    }
    case 'server_rack_aisle': {
      for (let i = 0; i < 4; i++) {
        addInkBox(g, 0.9, 2.4, 1.2, -1.65 + i * 1.1, 1.2, 0, 0x1e2430, ink);
        addInkBox(g, 0.08, 1.8, 0.12, -1.65 + i * 1.1 + 0.46, 1.2, 0.28, accentAlt, ink);
        addInkBox(g, 0.08, 1.8, 0.12, -1.65 + i * 1.1 + 0.46, 1.2, -0.28, accent, ink);
      }
      break;
    }
    case 'euv_lithography_bay': {
      addInkBox(g, 4.4, 2.4, 2.8, 0, 1.2, 0, 0xd8dee9, ink);
      addInkBox(g, 1.6, 1.3, 1.5, 0.4, 1.65, 0, 0x3b4252, ink);
      addInkCyl(g, 0.35, 0.35, 2.5, 12, -1.2, 1.25, 0.55, accentAlt, ink);
      addInkBox(g, 4.48, 0.16, 2.88, 0, 2.32, 0, accent, ink);
      break;
    }
    case 'hv_substation_pylon': {
      addInkCyl(g, 0.22, 0.72, 6.2, 4, 0, 3.1, 0, 0x64748b, ink);
      addInkBox(g, 3.8, 0.22, 0.22, 0, 4.6, 0, 0x64748b, ink);
      addInkBox(g, 2.8, 0.18, 0.18, 0, 5.7, 0, 0x64748b, ink);
      addInkCyl(g, 0.12, 0.12, 0.45, 8, -1.7, 4.3, 0, accentAlt, ink);
      addInkCyl(g, 0.12, 0.12, 0.45, 8, 1.7, 4.3, 0, accentAlt, ink);
      break;
    }
  }

  return g;
}
