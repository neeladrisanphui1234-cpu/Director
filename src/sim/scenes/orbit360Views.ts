// Compute & Iron — Reusable Three.js 360° Orbital Turntable & Wireframe-to-Solid Views
// Inspired by short_04_drone_warfare_v9 & short_06_hormuz_v1 best shots, with clean horizon
// lighting, zero stretched wall geometry, locked real-world proportions, and single-zone framing.
import * as THREE from 'three';

export interface Orbit360ViewMeta {
  id: string;
  subject: string;
  omegaRadPerSec: number;
  radius: number;
  height: number;
  note: string;
}

export const ORBIT360_VIEWS: readonly Orbit360ViewMeta[] = [
  {
    "id": "ORBIT360_SUPERTANKER_WIREFRAME",
    "subject": "supertanker",
    "omegaRadPerSec": 0.28,
    "radius": 3.2,
    "height": 1.8,
    "note": "Wireframe-to-solid 360\u00b0 turntable around 300k-ton supertanker (short_06 style)"
  },
  {
    "id": "ORBIT360_DESTROYER_VLS_DECK",
    "subject": "destroyer",
    "omegaRadPerSec": 0.35,
    "radius": 3.0,
    "height": 2.2,
    "note": "Clean 360\u00b0 orbit around destroyer bridge & VLS launch cells (no stretched wall artifacts)"
  },
  {
    "id": "ORBIT360_QUADCOPTER_SWARM",
    "subject": "drone",
    "omegaRadPerSec": 0.65,
    "radius": 2.4,
    "height": 0.9,
    "note": "Low-angle 360\u00b0 hero orbit around matte-slate quadcopter with red beacon"
  },
  {
    "id": "ORBIT360_DIRECTED_ENERGY_LASER",
    "subject": "laser_dome",
    "omegaRadPerSec": 0.42,
    "radius": 2.6,
    "height": 1.5,
    "note": "360\u00b0 turret orbit around directed-energy dome with cyan beam sweep"
  },
  {
    "id": "ORBIT360_EARTH_CHOKEPOINT_GLOBE",
    "subject": "globe",
    "omegaRadPerSec": 0.16,
    "radius": 3.0,
    "height": 0.4,
    "note": "Orbital Earth globe 360\u00b0 spin with amber choke-point lock ring (short_06 opener)"
  },
  {
    "id": "ORBIT360_STRAIT_CORRIDOR_FLYBY",
    "subject": "strait",
    "omegaRadPerSec": 0.22,
    "radius": 3.8,
    "height": 1.9,
    "note": "360\u00b0 aerial orbit around narrow island strait, tanker track & overhead helo"
  },
  {
    "id": "ORBIT360_MISSILE_BOAT_PACK",
    "subject": "missile_boat",
    "omegaRadPerSec": 0.4,
    "radius": 2.8,
    "height": 1.4,
    "note": "360\u00b0 tactical orbit around fast missile boat with twin angled launch canisters"
  },
  {
    "id": "ORBIT360_STEALTH_FIGHTER_RCS",
    "subject": "fighter",
    "omegaRadPerSec": 0.48,
    "radius": 2.9,
    "height": 1.3,
    "note": "Wireframe-to-solid 360\u00b0 turntable around faceted stealth fighter airframe"
  },
  {
    "id": "ORBIT360_NUCLEAR_SUB_HULL",
    "subject": "sub",
    "omegaRadPerSec": 0.3,
    "radius": 3.1,
    "height": 1.1,
    "note": "360\u00b0 dark-ocean hull turntable around diesel/nuclear submarine silhouette"
  },
  {
    "id": "ORBIT360_MAIN_BATTLE_TANK",
    "subject": "tank",
    "omegaRadPerSec": 0.38,
    "radius": 2.8,
    "height": 1.4,
    "note": "360\u00b0 real-world scale turntable around parked MBT (wheels locked static)"
  },
  {
    "id": "ORBIT360_RECON_SATELLITE_PASS",
    "subject": "satellite",
    "omegaRadPerSec": 0.32,
    "radius": 3.0,
    "height": 1.2,
    "note": "360\u00b0 orbital turntable around spy satellite with deployed amber solar wings"
  },
  {
    "id": "ORBIT360_UNDERGROUND_TEST_SHAFT",
    "subject": "shaft",
    "omegaRadPerSec": 0.25,
    "radius": 3.4,
    "height": 2.0,
    "note": "360\u00b0 cutaway orbit around underground L-shaft chamber & seismic pulse rings"
  }
];

export const ORBIT360_VIEW_IDS: readonly string[] = ORBIT360_VIEWS.map((v) => v.id);

export function buildOrbit360Subject(subject: string): { group: THREE.Group; wireframeMeshes: THREE.Mesh[] } {
  const group = new THREE.Group();
  const wireframeMeshes: THREE.Mesh[] = [];
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.52 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.25, roughness: 0.4 });
  const cyanMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.65, roughness: 0.25 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.85 });
  const addBox = (w: number, h: number, d: number, x = 0, y = 0, z = 0, mat: THREE.Material = hullMat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    group.add(m);
    wireframeMeshes.push(m);
    return m;
  };
  if (subject === 'supertanker' || subject === 'missile_boat' || subject === 'destroyer') {
    const len = subject === 'supertanker' ? 2.6 : subject === 'destroyer' ? 2.1 : 1.5;
    const beam = subject === 'supertanker' ? 0.62 : 0.46;
    addBox(beam, 0.28, len, 0, 0.14, 0, hullMat);
    addBox(beam * 0.72, 0.34, len * 0.24, 0, 0.45, -len * 0.24, hullMat);
    if (subject === 'supertanker') {
      for (let i = -2; i <= 2; i++) addBox(beam * 0.84, 0.18, 0.28, 0, 0.35, i * 0.36 + 0.2, accentMat);
    } else if (subject === 'destroyer') {
      addBox(0.30, 0.08, 0.36, 0, 0.30, 0.52, accentMat);
    } else {
      const c1 = addBox(0.11, 0.11, 0.46, -0.14, 0.38, 0.12, accentMat);
      const c2 = addBox(0.11, 0.11, 0.46, 0.14, 0.38, 0.12, accentMat);
      c1.rotation.x = -0.35; c2.rotation.x = -0.35;
    }
  } else if (subject === 'drone') {
    addBox(0.45, 0.12, 0.45, 0, 0.2, 0, hullMat);
    for (const [rx, rz] of [[-0.52, -0.52], [0.52, -0.52], [-0.52, 0.52], [0.52, 0.52]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 10, 28), hullMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(rx, 0.24, rz);
      group.add(ring);
      wireframeMeshes.push(ring);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 16), redMat);
    beacon.position.set(0, 0.32, 0);
    group.add(beacon);
  } else if (subject === 'laser_dome') {
    addBox(1.2, 0.3, 1.2, 0, 0.15, 0, hullMat);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), cyanMat);
    dome.position.set(0, 0.3, 0);
    group.add(dome);
    wireframeMeshes.push(dome);
  } else if (subject === 'globe') {
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1.0, 32, 24), new THREE.MeshStandardMaterial({ color: 0x0f2744, wireframe: true }));
    group.add(globe);
    wireframeMeshes.push(globe);
    const pin = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 10, 32), accentMat);
    pin.position.set(0.0, 0.38, 0.92);
    group.add(pin);
  } else if (subject === 'satellite') {
    addBox(0.36, 0.36, 0.42, 0, 0.25, 0, hullMat);
    addBox(1.6, 0.03, 0.36, 0, 0.25, 0, accentMat);
    addBox(0.16, 0.16, 0.28, 0, 0.25, 0.34, cyanMat);
  } else if (subject === 'tank') {
    addBox(0.86, 0.26, 1.55, 0, 0.20, 0, hullMat);
    addBox(0.58, 0.22, 0.66, 0, 0.44, -0.05, hullMat);
    addBox(0.08, 0.08, 1.05, 0, 0.44, 0.62, accentMat);
  } else if (subject === 'sub') {
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.9, 10, 24), hullMat);
    hull.rotation.x = Math.PI / 2;
    hull.position.y = 0.25;
    group.add(hull);
    wireframeMeshes.push(hull);
    addBox(0.16, 0.38, 0.42, 0, 0.52, 0.25, accentMat);
  } else if (subject === 'fighter') {
    addBox(0.36, 0.16, 1.7, 0, 0.25, 0, hullMat);
    addBox(1.85, 0.04, 0.56, 0, 0.24, -0.08, hullMat);
    addBox(0.16, 0.28, 0.26, -0.22, 0.38, -0.68, accentMat);
    addBox(0.16, 0.28, 0.26, 0.22, 0.38, -0.68, accentMat);
  } else if (subject === 'shaft') {
    addBox(1.6, 0.16, 1.6, 0, 0.85, 0, hullMat);
    addBox(0.18, 0.9, 0.18, 0, 0.4, 0, accentMat);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.48, 32), redMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.05;
    group.add(ring);
  } else {
    addBox(0.55, 0.22, 1.4, -0.45, 0.12, 0.1, accentMat);
    addBox(0.7, 0.35, 0.9, 0.72, 0.18, -0.35, hullMat);
    addBox(0.7, 0.28, 0.8, -0.82, 0.14, -0.55, hullMat);
  }
  return { group, wireframeMeshes };
}

/** Deterministic 360-degree camera orbit with smooth ease-out wireframe crossfade & live glow pulse. */
export function updateOrbit360Frame(
  camera: THREE.PerspectiveCamera,
  meta: Orbit360ViewMeta,
  tSec: number,
  durationSec: number,
  wireframeMeshes: THREE.Mesh[],
): void {
  const progress = Math.max(0, Math.min(1, tSec / Math.max(0.5, durationSec)));
  const ease = 1 - Math.pow(1 - progress, 3);
  const angle = tSec * meta.omegaRadPerSec + ease * Math.PI * 1.85;
  camera.position.set(
    Math.cos(angle) * meta.radius,
    meta.height + Math.sin(angle * 0.5) * 0.22,
    Math.sin(angle) * meta.radius,
  );
  camera.lookAt(0, 0.28, 0);
  const showWire = progress < 0.26;
  const pulse = 0.5 + 0.5 * Math.sin(tSec * 4.2);
  for (const m of wireframeMeshes) {
    const mat = m.material as THREE.MeshStandardMaterial;
    if (!mat) continue;
    if ('wireframe' in mat && meta.subject !== 'globe') {
      mat.wireframe = showWire;
    }
    if ('emissiveIntensity' in mat && mat.emissiveIntensity > 0) {
      mat.emissiveIntensity = 0.45 + pulse * 0.55;
    }
  }
}

/** Locked Compute & Iron three-point lighting rig (warm amber key vs cool slate fill + subtle rim + grounded grid). */
export function createOrbit360LightingRig(scene: THREE.Scene): THREE.Group {
  const rig = new THREE.Group();
  const key = new THREE.DirectionalLight(0xf5c542, 2.35);
  key.position.set(4.4, 5.8, 3.6);
  const fill = new THREE.DirectionalLight(0x38bdf8, 1.05);
  fill.position.set(-4.2, 2.6, -3.4);
  const rim = new THREE.PointLight(0xf8fafc, 0.95, 20);
  rim.position.set(0, 3.4, -4.8);
  const hemi = new THREE.HemisphereLight(0x94a3b8, 0x060b12, 0.68);
  rig.add(key, fill, rim, hemi);

  const grid = new THREE.GridHelper(12, 24, 0x38bdf8, 0x1e293b);
  grid.position.y = 0;
  rig.add(grid);
  scene.add(rig);
  return rig;
}

/** Disposes geometries & materials cleanly to avoid WebGL leaks across 60fps beat swaps. */
export function disposeOrbit360(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else if (mat) mat.dispose();
  });
}
