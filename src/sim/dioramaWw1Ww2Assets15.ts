import * as THREE from 'three';

/**
 * Compute & Iron — Director v44 Additive Asset Pack (15 WW1 & WW2 Assets)
 *
 * Categories (5 each):
 *  - WW1 Western Front:
 *      ww1_trench_bay_duckboard, ww1_mark_v_rhomboid_tank, ww1_field_howitzer_18pdr,
 *      ww1_observation_periscope_post, ww1_biplane_sopwith
 *  - WW2 Atlantic Wall & Fortifications (Regelbau 612 ~9x9x5.1m proportions):
 *      ww2_regelbau_612_casemate, ww2_tobruk_mg_pit, ww2_dragons_teeth_row,
 *      ww2_flak_88_emplacement, ww2_belgian_gate_obstacle
 *  - WW2 Armor & Period Field Props:
 *      ww2_sherman_silhouette, ww2_halftrack_scout, ww2_bailey_bridge_span,
 *      ww2_ammo_crate_stack, ww2_field_radio_tent
 *
 * Guardrails:
 *  - Pure f(t) deterministic animation (zero Math dot random)
 *  - +X forward, y = 0 flush
 *  - #0b1117 cel-ink outlines via EdgesGeometry
 *  - polygonOffset on ground pads/decals
 *  - Monumental low-angle flag ONLY on heavy/capital bunkers & armor
 */

export const V44_INK_HEX = 0x0b1117;

export type Ww1Ww2AssetKind =
  | 'ww1_trench_bay_duckboard'
  | 'ww1_mark_v_rhomboid_tank'
  | 'ww1_field_howitzer_18pdr'
  | 'ww1_observation_periscope_post'
  | 'ww1_biplane_sopwith'
  | 'ww2_regelbau_612_casemate'
  | 'ww2_tobruk_mg_pit'
  | 'ww2_dragons_teeth_row'
  | 'ww2_flak_88_emplacement'
  | 'ww2_belgian_gate_obstacle'
  | 'ww2_sherman_silhouette'
  | 'ww2_halftrack_scout'
  | 'ww2_bailey_bridge_span'
  | 'ww2_ammo_crate_stack'
  | 'ww2_field_radio_tent';

export const WW1_WW2_ASSET_KINDS: readonly Ww1Ww2AssetKind[] = [
  'ww1_trench_bay_duckboard',
  'ww1_mark_v_rhomboid_tank',
  'ww1_field_howitzer_18pdr',
  'ww1_observation_periscope_post',
  'ww1_biplane_sopwith',
  'ww2_regelbau_612_casemate',
  'ww2_tobruk_mg_pit',
  'ww2_dragons_teeth_row',
  'ww2_flak_88_emplacement',
  'ww2_belgian_gate_obstacle',
  'ww2_sherman_silhouette',
  'ww2_halftrack_scout',
  'ww2_bailey_bridge_span',
  'ww2_ammo_crate_stack',
  'ww2_field_radio_tent',
] as const;

export interface V44AssetOptions {
  hullHex?: number;
  accentHex?: number;
  emissiveHex?: number;
  inkHex?: number;
  scale?: number;
}

export interface V44AssetHandle {
  kind: Ww1Ww2AssetKind;
  group: THREE.Group;
  monumentalEligible: boolean;
  update: (t: number) => void;
  dispose: () => void;
}

interface MatSet {
  hull: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  emissive: THREE.MeshStandardMaterial;
  decal: THREE.MeshStandardMaterial;
  ink: THREE.LineBasicMaterial;
}

function makeMats(opts?: V44AssetOptions): MatSet {
  const hullHex = opts?.hullHex ?? 0x5c614c; // WW2 olive drab default
  const accentHex = opts?.accentHex ?? 0x8a826c;
  const emissiveHex = opts?.emissiveHex ?? 0xfbbf24;
  const inkHex = opts?.inkHex ?? V44_INK_HEX;

  return {
    hull: new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.78, metalness: 0.2 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x767873, roughness: 0.92, metalness: 0.05 }),
    timber: new THREE.MeshStandardMaterial({ color: 0x6b5139, roughness: 0.9, metalness: 0.04 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x262925, roughness: 0.85, metalness: 0.24 }),
    accent: new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.65, metalness: 0.35 }),
    emissive: new THREE.MeshStandardMaterial({
      color: emissiveHex,
      emissive: emissiveHex,
      emissiveIntensity: 1.3,
      roughness: 0.4,
      metalness: 0.1,
    }),
    decal: new THREE.MeshStandardMaterial({
      color: 0x3b352c,
      roughness: 0.95,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
    ink: new THREE.LineBasicMaterial({ color: inkHex, transparent: true, opacity: 0.88 }),
  };
}

function addBox(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  ink: THREE.LineBasicMaterial,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  edgeDeg = 28
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, edgeDeg), ink));
  parent.add(mesh);
  return mesh;
}

function addPad(
  parent: THREE.Object3D,
  w: number,
  d: number,
  mat: THREE.Material,
  ink: THREE.LineBasicMaterial
): THREE.Mesh {
  return addBox(parent, new THREE.BoxGeometry(w, 0.03, d), mat, ink, 0, 0.015, 0, 0, 0, 0, 45);
}

function disposeGroup(group: THREE.Group): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  group.traverse((obj) => {
    const anyObj = obj as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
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

function buildWw1TrenchBay(g: THREE.Group, m: MatSet): (t: number) => void {
  // Authentic cross-section proportions: narrow duckboard base, fire-step, parapet + parados sandbags
  addPad(g, 2.4, 3.8, m.decal, m.ink);
  // Duckboards running along Z
  for (let i = -3; i <= 3; i++) {
    addBox(g, new THREE.BoxGeometry(0.62, 0.06, 0.42), m.timber, m.ink, 0, 0.05, i * 0.48);
  }
  // Fire-step ledge on +X (enemy-facing) wall
  addBox(g, new THREE.BoxGeometry(0.45, 0.46, 3.4), m.timber, m.ink, 0.52, 0.23, 0);
  // Revetment walls (parapet +X higher, parados -X)
  addBox(g, new THREE.BoxGeometry(0.28, 1.35, 3.6), m.timber, m.ink, 0.92, 0.675, 0);
  addBox(g, new THREE.BoxGeometry(0.28, 1.25, 3.6), m.timber, m.ink, -0.68, 0.625, 0);
  // Top sandbag rows (parapet + parados)
  for (let i = -3; i <= 3; i++) {
    addBox(g, new THREE.BoxGeometry(0.46, 0.22, 0.46), m.accent, m.ink, 0.94, 1.46, i * 0.48);
    addBox(g, new THREE.BoxGeometry(0.44, 0.2, 0.46), m.accent, m.ink, -0.7, 1.35, i * 0.48);
  }
  // A-frame vertical timber posts
  for (const z of [-1.45, 0, 1.45]) {
    addBox(g, new THREE.BoxGeometry(0.1, 1.4, 0.1), m.dark, m.ink, 0.78, 0.7, z);
    addBox(g, new THREE.BoxGeometry(0.1, 1.3, 0.1), m.dark, m.ink, -0.54, 0.65, z);
  }
  return () => {};
}

function buildWw1MarkVTank(g: THREE.Group, m: MatSet): (t: number) => void {
  // Iconic rhomboid hull (+X forward), side sponsons with 6-pdr barrels
  addBox(g, new THREE.BoxGeometry(3.8, 0.95, 1.55), m.hull, m.ink, 0, 0.68, 0);
  addBox(g, new THREE.BoxGeometry(1.5, 0.48, 1.4), m.dark, m.ink, -0.1, 1.34, 0);
  // Left & right rhomboid track frames
  for (const s of [-1, 1]) {
    addBox(g, new THREE.BoxGeometry(4.25, 1.15, 0.46), m.dark, m.ink, 0, 0.62, s * 0.96);
    addBox(g, new THREE.BoxGeometry(1.05, 0.56, 0.48), m.accent, m.ink, 1.55, 0.74, s * 0.96, 0, 0, -0.52);
    addBox(g, new THREE.BoxGeometry(1.05, 0.56, 0.48), m.accent, m.ink, -1.55, 0.74, s * 0.96, 0, 0, 0.52);
    // Side sponson + barrel
    addBox(g, new THREE.BoxGeometry(0.92, 0.62, 0.54), m.hull, m.ink, 0.15, 0.76, s * 1.35);
    addBox(g, new THREE.CylinderGeometry(0.05, 0.06, 0.95, 8), m.dark, m.ink, 0.75, 0.78, s * 1.35, 0, 0, Math.PI / 2);
  }
  return (t: number) => {
    g.rotation.z = Math.sin(t * 2.4) * 0.014;
  };
}

function buildWw1Howitzer18pdr(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.8, 1.8, m.decal, m.ink);
  // Spoked field wheels
  addBox(g, new THREE.CylinderGeometry(0.56, 0.56, 0.14, 12), m.dark, m.ink, 0.15, 0.56, 0.68, Math.PI / 2, 0, 0);
  addBox(g, new THREE.CylinderGeometry(0.56, 0.56, 0.14, 12), m.dark, m.ink, 0.15, 0.56, -0.68, Math.PI / 2, 0, 0);
  // Trail spade extending -X
  addBox(g, new THREE.BoxGeometry(1.85, 0.14, 0.24), m.hull, m.ink, -0.78, 0.3, 0, 0, 0, 0.28);
  // Gun shield
  addBox(g, new THREE.BoxGeometry(0.12, 0.85, 1.15), m.hull, m.ink, 0.28, 0.78, 0, 0, 0, -0.18);
  const barrel = addBox(g, new THREE.CylinderGeometry(0.065, 0.085, 1.95, 8), m.dark, m.ink, 0.85, 0.86, 0, 0, 0, Math.PI / 2 - 0.14);
  return (t: number) => {
    const c = t % 4.5;
    const kick = c < 0.2 ? Math.sin((c / 0.2) * Math.PI) * 0.16 : 0;
    barrel.position.set(0.85 - kick, 0.86 - kick * 0.14, 0);
  };
}

function buildWw1ObservationPost(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.6, 1.6, m.decal, m.ink);
  // Armored observation cupola + sandbag collar
  addBox(g, new THREE.CylinderGeometry(0.62, 0.68, 0.95, 8), m.concrete, m.ink, 0, 0.475, 0);
  addBox(g, new THREE.CylinderGeometry(0.45, 0.48, 0.26, 8), m.dark, m.ink, 0, 1.05, 0);
  const peri = new THREE.Group();
  peri.position.set(0, 1.18, 0);
  addBox(peri, new THREE.CylinderGeometry(0.055, 0.055, 0.95, 6), m.accent, m.ink, 0, 0.475, 0);
  addBox(peri, new THREE.BoxGeometry(0.24, 0.14, 0.14), m.dark, m.ink, 0.08, 0.92, 0);
  g.add(peri);
  return (t: number) => {
    peri.rotation.y = Math.sin(t * 0.7) * 0.9;
  };
}

function buildWw1BiplaneSopwith(g: THREE.Group, m: MatSet): (t: number) => void {
  // Grounded tail-dragger stance (+X forward)
  const body = new THREE.Group();
  body.position.set(0, 0.95, 0);
  body.rotation.z = 0.08;
  addBox(body, new THREE.BoxGeometry(2.8, 0.48, 0.48), m.hull, m.ink, -0.1, 0, 0);
  // Lower & upper wings
  addBox(body, new THREE.BoxGeometry(0.76, 0.07, 4.1), m.accent, m.ink, 0.35, -0.16, 0);
  addBox(body, new THREE.BoxGeometry(0.8, 0.07, 4.3), m.accent, m.ink, 0.48, 0.68, 0);
  // Struts
  for (const sz of [-1.2, 1.2]) {
    addBox(body, new THREE.BoxGeometry(0.06, 0.84, 0.06), m.timber, m.ink, 0.42, 0.26, sz);
  }
  // Tailplane & fin
  addBox(body, new THREE.BoxGeometry(0.55, 0.06, 1.35), m.hull, m.ink, -1.3, 0.14, 0);
  addBox(body, new THREE.BoxGeometry(0.5, 0.56, 0.06), m.hull, m.ink, -1.35, 0.38, 0);
  // Nose radial cowling + spinning prop
  addBox(body, new THREE.CylinderGeometry(0.32, 0.3, 0.36, 10), m.dark, m.ink, 1.4, 0, 0, 0, 0, Math.PI / 2);
  const prop = addBox(body, new THREE.BoxGeometry(0.06, 1.28, 0.12), m.timber, m.ink, 1.62, 0, 0);
  // Main landing gear struts + wheels
  addBox(body, new THREE.CylinderGeometry(0.24, 0.24, 0.1, 10), m.dark, m.ink, 0.65, -0.68, 0.52, Math.PI / 2, 0, 0);
  addBox(body, new THREE.CylinderGeometry(0.24, 0.24, 0.1, 10), m.dark, m.ink, 0.65, -0.68, -0.52, Math.PI / 2, 0, 0);
  g.add(body);
  return (t: number) => {
    prop.rotation.x = t * 18.0;
  };
}

function buildRegelbau612(g: THREE.Group, m: MatSet): (t: number) => void {
  // Scaled to authentic 9 x 9 x 5.1m proportions (~1.76:1 footprint-to-height)
  addPad(g, 5.4, 4.8, m.decal, m.ink);
  // Main reinforced concrete block
  addBox(g, new THREE.BoxGeometry(3.8, 2.05, 3.8), m.concrete, m.ink, -0.25, 1.025, 0);
  // Heavy overhanging roof slab
  addBox(g, new THREE.BoxGeometry(4.25, 0.38, 4.2), m.concrete, m.ink, -0.18, 2.22, 0);
  // Flanking wing wall (Flügelmauer) shielding embrasure side
  addBox(g, new THREE.BoxGeometry(1.45, 2.15, 0.48), m.concrete, m.ink, 1.95, 1.075, -1.66);
  // Glacis shell-deflecting concrete plate below front embrasure (+X)
  addBox(g, new THREE.BoxGeometry(0.85, 0.72, 2.1), m.concrete, m.ink, 1.82, 0.36, 0, 0, 0, -0.34);
  // Dark gun embrasure recess + field gun barrel
  addBox(g, new THREE.BoxGeometry(0.28, 0.85, 1.45), m.dark, m.ink, 1.66, 1.28, 0);
  addBox(g, new THREE.CylinderGeometry(0.08, 0.1, 1.55, 8), m.dark, m.ink, 2.25, 1.24, 0, 0, 0, Math.PI / 2);
  // Rear perforated steel fume vent
  addBox(g, new THREE.CylinderGeometry(0.2, 0.2, 0.34, 8), m.accent, m.ink, -1.7, 2.52, 1.2);
  // Rear outward-opening steel double door recess
  addBox(g, new THREE.BoxGeometry(0.14, 1.32, 0.96), m.dark, m.ink, -2.18, 0.66, -0.65);
  return () => {};
}

function buildTobrukMgPit(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 2.4, 2.4, m.decal, m.ink);
  addBox(g, new THREE.BoxGeometry(1.85, 0.85, 1.85), m.concrete, m.ink, 0, 0.425, 0);
  addBox(g, new THREE.CylinderGeometry(0.68, 0.68, 0.22, 10), m.dark, m.ink, 0, 0.88, 0);
  const mg = new THREE.Group();
  mg.position.set(0, 1.0, 0);
  addBox(mg, new THREE.BoxGeometry(0.9, 0.14, 0.14), m.dark, m.ink, 0.35, 0.08, 0);
  addBox(mg, new THREE.BoxGeometry(0.32, 0.22, 0.18), m.accent, m.ink, 0.02, 0.04, 0);
  g.add(mg);
  return (t: number) => {
    mg.rotation.y = Math.sin(t * 1.1) * 0.85;
  };
}

function buildDragonsTeethRow(g: THREE.Group, m: MatSet): (t: number) => void {
  // Continuous concrete plinth + staggered pyramid anti-tank teeth
  addBox(g, new THREE.BoxGeometry(1.15, 0.22, 4.2), m.concrete, m.ink, 0, 0.11, 0);
  const heights = [0.72, 0.96, 1.18, 0.86, 1.1];
  for (let i = 0; i < 5; i++) {
    const h = heights[i];
    addBox(g, new THREE.ConeGeometry(0.42, h, 4), m.concrete, m.ink, 0, 0.22 + h / 2, -1.6 + i * 0.8, 0, Math.PI / 4, 0);
  }
  return () => {};
}

function buildFlak88Emplacement(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 3.8, 3.8, m.decal, m.ink);
  // Cruciform outriggers
  addBox(g, new THREE.BoxGeometry(3.4, 0.22, 0.42), m.dark, m.ink, 0, 0.11, 0);
  addBox(g, new THREE.BoxGeometry(0.42, 0.22, 3.4), m.dark, m.ink, 0, 0.11, 0);
  // Rotating pedestal & sloped gun shield
  const turret = new THREE.Group();
  turret.position.set(0, 0.22, 0);
  addBox(turret, new THREE.CylinderGeometry(0.42, 0.56, 0.78, 8), m.hull, m.ink, 0, 0.39, 0);
  addBox(turret, new THREE.BoxGeometry(0.14, 1.05, 1.48), m.hull, m.ink, 0.42, 1.05, 0, 0, 0, -0.22);
  const gun = new THREE.Group();
  gun.position.set(0, 1.05, 0);
  addBox(gun, new THREE.CylinderGeometry(0.08, 0.12, 3.1, 10), m.dark, m.ink, 1.35, 0, 0, 0, 0, Math.PI / 2);
  addBox(gun, new THREE.BoxGeometry(0.75, 0.34, 0.42), m.accent, m.ink, -0.28, 0, 0);
  turret.add(gun);
  g.add(turret);
  return (t: number) => {
    turret.rotation.y = Math.sin(t * 0.45) * 0.65;
    gun.rotation.z = 0.26 + Math.sin(t * 0.8) * 0.22;
  };
}

function buildBelgianGate(g: THREE.Group, m: MatSet): (t: number) => void {
  // Cointet steel beach obstacle
  addPad(g, 2.2, 2.4, m.decal, m.ink);
  // Vertical front frame
  for (const z of [-0.95, 0, 0.95]) {
    addBox(g, new THREE.BoxGeometry(0.12, 1.65, 0.12), m.dark, m.ink, 0.55, 0.825, z);
    // Diagonal rear braces
    addBox(g, new THREE.BoxGeometry(1.7, 0.1, 0.1), m.dark, m.ink, -0.18, 0.62, z, 0, 0, 0.62);
  }
  addBox(g, new THREE.BoxGeometry(0.14, 0.14, 2.15), m.accent, m.ink, 0.55, 1.52, 0);
  addBox(g, new THREE.BoxGeometry(0.14, 0.14, 2.15), m.accent, m.ink, 0.55, 0.62, 0);
  addBox(g, new THREE.BoxGeometry(0.14, 0.14, 2.15), m.accent, m.ink, -0.85, 0.12, 0);
  return () => {};
}

function buildShermanSilhouette(g: THREE.Group, m: MatSet): (t: number) => void {
  // M4 Sherman high-profile hull + rounded turret (+X forward)
  addBox(g, new THREE.BoxGeometry(3.45, 0.88, 1.52), m.hull, m.ink, 0, 0.72, 0);
  // Transmission nose
  addBox(g, new THREE.BoxGeometry(0.45, 0.58, 1.52), m.accent, m.ink, 1.72, 0.58, 0, 0, 0, -0.25);
  for (const s of [-1, 1]) {
    addBox(g, new THREE.BoxGeometry(3.65, 0.58, 0.44), m.dark, m.ink, 0, 0.31, s * 0.94);
  }
  const turret = new THREE.Group();
  turret.position.set(0.08, 1.16, 0);
  addBox(turret, new THREE.CylinderGeometry(0.68, 0.76, 0.62, 10), m.hull, m.ink, 0, 0.31, 0);
  addBox(turret, new THREE.CylinderGeometry(0.22, 0.24, 0.16, 8), m.accent, m.ink, -0.18, 0.68, 0.14);
  addBox(turret, new THREE.CylinderGeometry(0.065, 0.08, 2.1, 8), m.dark, m.ink, 1.25, 0.34, 0, 0, 0, Math.PI / 2);
  g.add(turret);
  return (t: number) => {
    turret.rotation.y = Math.sin(t * 0.5) * 0.32;
  };
}

function buildHalftrackScout(g: THREE.Group, m: MatSet): (t: number) => void {
  // Front armored hood & wheels (+X forward), rear open troop bed + tracks
  addBox(g, new THREE.BoxGeometry(3.55, 0.68, 1.48), m.hull, m.ink, 0, 0.68, 0);
  addBox(g, new THREE.BoxGeometry(1.15, 0.5, 1.18), m.hull, m.ink, 1.25, 1.02, 0);
  // Front wheels
  addBox(g, new THREE.CylinderGeometry(0.38, 0.38, 0.22, 10), m.dark, m.ink, 1.38, 0.38, 0.82, Math.PI / 2, 0, 0);
  addBox(g, new THREE.CylinderGeometry(0.38, 0.38, 0.22, 10), m.dark, m.ink, 1.38, 0.38, -0.82, Math.PI / 2, 0, 0);
  // Rear tracks
  for (const s of [-1, 1]) {
    addBox(g, new THREE.BoxGeometry(1.85, 0.52, 0.36), m.dark, m.ink, -0.78, 0.28, s * 0.84);
  }
  // Open bed side rails
  addBox(g, new THREE.BoxGeometry(1.9, 0.34, 0.12), m.accent, m.ink, -0.75, 1.18, 0.68);
  addBox(g, new THREE.BoxGeometry(1.9, 0.34, 0.12), m.accent, m.ink, -0.75, 1.18, -0.68);
  return () => {};
}

function buildBaileyBridgeSpan(g: THREE.Group, m: MatSet): (t: number) => void {
  // Modular steel truss bridge span along X
  addBox(g, new THREE.BoxGeometry(4.8, 0.22, 2.2), m.timber, m.ink, 0, 0.26, 0);
  // Concrete abutment piers at ends
  addBox(g, new THREE.BoxGeometry(0.6, 0.28, 2.5), m.concrete, m.ink, -2.15, 0.14, 0);
  addBox(g, new THREE.BoxGeometry(0.6, 0.28, 2.5), m.concrete, m.ink, 2.15, 0.14, 0);
  // Left & right truss chords + vertical posts
  for (const sz of [-1.08, 1.08]) {
    addBox(g, new THREE.BoxGeometry(4.6, 0.14, 0.14), m.dark, m.ink, 0, 1.25, sz);
    addBox(g, new THREE.BoxGeometry(4.6, 0.14, 0.14), m.dark, m.ink, 0, 0.35, sz);
    for (let i = -2; i <= 2; i++) {
      addBox(g, new THREE.BoxGeometry(0.12, 0.96, 0.12), m.accent, m.ink, i * 1.05, 0.8, sz);
    }
  }
  return () => {};
}

function buildAmmoCrateStack(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 1.8, 1.5, m.decal, m.ink);
  // Bottom row of olive wooden crates
  addBox(g, new THREE.BoxGeometry(0.95, 0.44, 0.56), m.timber, m.ink, -0.32, 0.22, 0.32);
  addBox(g, new THREE.BoxGeometry(0.95, 0.44, 0.56), m.timber, m.ink, 0.32, 0.22, -0.32);
  addBox(g, new THREE.BoxGeometry(0.56, 0.44, 0.95), m.hull, m.ink, -0.46, 0.22, -0.2);
  // Stacked top crate + stencil band
  addBox(g, new THREE.BoxGeometry(0.86, 0.4, 0.52), m.hull, m.ink, 0, 0.64, 0.08, 0, 0.22, 0);
  addBox(g, new THREE.BoxGeometry(0.16, 0.42, 0.54), m.emissive, m.ink, 0.12, 0.64, 0.08, 0, 0.22, 0, 60);
  return () => {};
}

function buildFieldRadioTent(g: THREE.Group, m: MatSet): (t: number) => void {
  addPad(g, 3.2, 2.8, m.decal, m.ink);
  // Canvas ridge tent body
  addBox(g, new THREE.BoxGeometry(2.5, 0.95, 2.1), m.hull, m.ink, 0, 0.475, 0);
  addBox(g, new THREE.CylinderGeometry(1.12, 1.12, 2.58, 3), m.accent, m.ink, 0, 1.38, 0, 0, 0, Math.PI / 2);
  // Whip antenna mast + beacon
  addBox(g, new THREE.CylinderGeometry(0.03, 0.04, 2.35, 6), m.dark, m.ink, 1.05, 1.18, 0.85);
  const beacon = addBox(g, new THREE.SphereGeometry(0.07, 8, 6), m.emissive, m.ink, 1.05, 2.42, 0.85, 0, 0, 0, 60);
  return (t: number) => {
    beacon.visible = Math.sin(t * 3.5) > -0.25;
  };
}

export function createWw1Ww2Asset(
  kind: Ww1Ww2AssetKind,
  opts?: V44AssetOptions
): V44AssetHandle {
  const group = new THREE.Group();
  group.name = `v44_${kind}`;
  const mats = makeMats(opts);
  let update: (t: number) => void = () => {};
  let monumentalEligible = false;

  switch (kind) {
    case 'ww1_trench_bay_duckboard':
      update = buildWw1TrenchBay(group, mats);
      break;
    case 'ww1_mark_v_rhomboid_tank':
      update = buildWw1MarkVTank(group, mats);
      monumentalEligible = true;
      break;
    case 'ww1_field_howitzer_18pdr':
      update = buildWw1Howitzer18pdr(group, mats);
      break;
    case 'ww1_observation_periscope_post':
      update = buildWw1ObservationPost(group, mats);
      break;
    case 'ww1_biplane_sopwith':
      update = buildWw1BiplaneSopwith(group, mats);
      break;
    case 'ww2_regelbau_612_casemate':
      update = buildRegelbau612(group, mats);
      monumentalEligible = true;
      break;
    case 'ww2_tobruk_mg_pit':
      update = buildTobrukMgPit(group, mats);
      break;
    case 'ww2_dragons_teeth_row':
      update = buildDragonsTeethRow(group, mats);
      break;
    case 'ww2_flak_88_emplacement':
      update = buildFlak88Emplacement(group, mats);
      monumentalEligible = true;
      break;
    case 'ww2_belgian_gate_obstacle':
      update = buildBelgianGate(group, mats);
      break;
    case 'ww2_sherman_silhouette':
      update = buildShermanSilhouette(group, mats);
      monumentalEligible = true;
      break;
    case 'ww2_halftrack_scout':
      update = buildHalftrackScout(group, mats);
      break;
    case 'ww2_bailey_bridge_span':
      update = buildBaileyBridgeSpan(group, mats);
      break;
    case 'ww2_ammo_crate_stack':
      update = buildAmmoCrateStack(group, mats);
      break;
    case 'ww2_field_radio_tent':
      update = buildFieldRadioTent(group, mats);
      break;
  }

  if (opts?.scale && opts.scale !== 1) {
    group.scale.setScalar(opts.scale);
  }

  return {
    kind,
    group,
    monumentalEligible,
    update,
    dispose: () => disposeGroup(group),
  };
}
