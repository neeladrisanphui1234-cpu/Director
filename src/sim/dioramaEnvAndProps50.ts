/**
 * dioramaEnvAndProps50.ts
 * 40 polished hard-surface cel-ink environment, nature, wall, metal, wiring,
 * industrial, and military props (+X forward, y = 0 flush, #0b1117 outlines).
 * Upgraded with 3-band MeshToonMaterial cel-shading, chamfered/extruded silhouettes,
 * coiled barbed wire, corrugated shipping containers, sloped cabs/barriers, spinning
 * radar & wheels, recoil FX, contact shadows, and pure f(t) living motion.
 */

import * as THREE from 'three';
import {
  addCelMesh,
  addCelPad,
  addContactShadow,
  addPlumpSandbag,
  addPolishedWheels,
  createBarrelFxRig,
  createBeveledBoxGeo,
  createChamferPyramidGeo,
  createIBeamGeo,
  createSideExtrudeProfile,
  evalBeaconPulse,
  evalFiringCycle,
  evalTurretScan,
  makeDecalMat,
  makeInkMat,
  makeToonMat,
} from './dioramaPolishKit';

export type EnvPropId =
  // Nature & Terrain (10)
  | 'boulder_cluster' | 'cliff_slab' | 'pine_tree' | 'palm_tree' | 'dead_tree_ww1'
  | 'scrub_bush' | 'tall_grass_tuft' | 'log_pile' | 'sand_berm' | 'snow_drift'
  // Walls, Metal & Wiring (10)
  | 'concrete_t_wall' | 'barbed_wire_coil' | 'steel_truss_beam' | 'chain_link_fence' | 'corrugated_barrier'
  | 'ammo_crate_stack' | 'oil_drum_cluster' | 'jersey_barrier' | 'watchtower_steel' | 'floodlight_mast'
  // Urban, Industrial & Infra (10)
  | 'apartment_block' | 'warehouse_shed' | 'control_tower' | 'fuel_pipe_rack' | 'radio_dish_mast'
  | 'rail_track_segment' | 'shipping_container' | 'transformer_unit' | 'checkpoint_booth' | 'bridge_pier'
  // Military Props & Emplacements (10)
  | 'mortar_pit' | 'aa_gun_emplacement' | 'radar_trailer' | 'fuel_bowser_truck' | 'munitions_cart'
  | 'hesco_bastion' | 'dragon_teeth_line' | 'trench_plank_section' | 'tent_command_hq' | 'helipad_pad';

export const ENV_PROP_IDS: readonly EnvPropId[] = [
  'boulder_cluster', 'cliff_slab', 'pine_tree', 'palm_tree', 'dead_tree_ww1',
  'scrub_bush', 'tall_grass_tuft', 'log_pile', 'sand_berm', 'snow_drift',
  'concrete_t_wall', 'barbed_wire_coil', 'steel_truss_beam', 'chain_link_fence', 'corrugated_barrier',
  'ammo_crate_stack', 'oil_drum_cluster', 'jersey_barrier', 'watchtower_steel', 'floodlight_mast',
  'apartment_block', 'warehouse_shed', 'control_tower', 'fuel_pipe_rack', 'radio_dish_mast',
  'rail_track_segment', 'shipping_container', 'transformer_unit', 'checkpoint_booth', 'bridge_pier',
  'mortar_pit', 'aa_gun_emplacement', 'radar_trailer', 'fuel_bowser_truck', 'munitions_cart',
  'hesco_bastion', 'dragon_teeth_line', 'trench_plank_section', 'tent_command_hq', 'helipad_pad',
];

export function buildEnvProp(id: EnvPropId, inkHex = 0x0b1117): THREE.Group {
  const g = new THREE.Group();
  g.name = `v42_${id}`;
  const ink = makeInkMat(inkHex, 0.9);
  const dark = makeToonMat(0x232933);
  const steel = makeToonMat(0x526070);
  const concrete = makeToonMat(0x88929e);
  const concreteDark = makeToonMat(0x5e6772);
  const olive = makeToonMat(0x4b5c42);
  const oliveDark = makeToonMat(0x3a4734);
  const sand = makeToonMat(0xb6996f);
  const wood = makeToonMat(0x634832);
  const woodDark = makeToonMat(0x433022);
  const glass = makeToonMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.45 });
  const amber = makeToonMat(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.55 });
  const red = makeToonMat(0xef4444, { emissive: 0xb91c1c, emissiveIntensity: 0.55 });

  let update: (t: number) => void = () => {};

  switch (id) {
    case 'boulder_cluster': {
      addContactShadow(g, 2.7, 2.1, 0.48);
      const b1 = new THREE.DodecahedronGeometry(0.84, 0);
      b1.scale(1.18, 0.78, 0.96);
      addCelMesh(g, b1, makeToonMat(0x606872), ink, { y: 0.48, ry: 0.3, edgeDeg: 20 });
      const b2 = new THREE.DodecahedronGeometry(0.56, 0);
      b2.scale(1.05, 0.72, 0.9);
      addCelMesh(g, b2, concreteDark, ink, { x: 0.85, y: 0.32, z: 0.42, ry: 1.0, edgeDeg: 20 });
      addCelMesh(g, new THREE.DodecahedronGeometry(0.42, 0), makeToonMat(0x6e7782), ink, { x: -0.74, y: 0.26, z: -0.38, ry: 0.6, edgeDeg: 20 });
      break;
    }
    case 'cliff_slab': {
      addContactShadow(g, 4.8, 2.8, 0.52);
      const cliffA = createSideExtrudeProfile(
        [
          [-2.2, 0], [-1.9, 2.4], [-0.9, 3.0], [0.4, 2.7], [1.6, 1.9], [2.25, 0],
        ],
        2.15,
        true,
      );
      addCelMesh(g, cliffA, concreteDark, ink, { edgeDeg: 22 });
      const cliffB = createSideExtrudeProfile(
        [
          [-1.3, 0], [-0.9, 1.4], [0.25, 1.65], [1.3, 0.85], [1.45, 0],
        ],
        1.55,
        true,
      );
      addCelMesh(g, cliffB, makeToonMat(0x66707c), ink, { x: 0.42, y: 2.35, z: -0.18, ry: -0.12, edgeDeg: 22 });
      break;
    }
    case 'pine_tree': {
      addContactShadow(g, 2.4, 2.4, 0.48);
      addCelMesh(g, new THREE.CylinderGeometry(0.15, 0.24, 1.45, 7), wood, ink, { y: 0.72, edgeDeg: 28 });
      const crown = new THREE.Group();
      crown.position.y = 1.25;
      addCelMesh(crown, new THREE.ConeGeometry(1.28, 2.0, 7), makeToonMat(0x2d4f3d), ink, { y: 0.88, edgeDeg: 24 });
      addCelMesh(crown, new THREE.ConeGeometry(0.96, 1.68, 7), makeToonMat(0x3a644b), ink, { y: 1.98, ry: 0.45, edgeDeg: 24 });
      addCelMesh(crown, new THREE.ConeGeometry(0.6, 1.22, 7), makeToonMat(0x457558), ink, { y: 2.86, ry: 0.15, edgeDeg: 24 });
      g.add(crown);
      update = (t) => {
        crown.rotation.z = Math.sin(t * 1.45) * 0.03;
      };
      break;
    }
    case 'palm_tree': {
      addContactShadow(g, 2.6, 2.6, 0.44);
      const segments = 5;
      let cx = 0;
      let cy = 0;
      for (let i = 0; i < segments; i++) {
        const tilt = 0.06 + i * 0.03;
        const h = 0.72;
        addCelMesh(g, new THREE.CylinderGeometry(0.18 - i * 0.015, 0.22 - i * 0.015, h, 7), makeToonMat(i % 2 === 0 ? 0x7a5e44 : 0x674e38), ink, {
          x: cx + Math.sin(tilt) * h * 0.25,
          y: cy + h * 0.48,
          rz: -tilt,
          edgeDeg: 28,
        });
        cx += Math.sin(tilt) * h * 0.48;
        cy += h * 0.94;
      }
      const crown = new THREE.Group();
      crown.position.set(cx, cy, 0);
      const frondGeo = createSideExtrudeProfile(
        [
          [0, 0.04], [0.55, 0.22], [1.25, 0.08], [1.85, -0.32], [1.2, -0.1], [0.45, 0.04], [0, -0.02],
        ],
        0.34,
        true,
      );
      for (let i = 0; i < 6; i++) {
        const fg = new THREE.Group();
        fg.rotation.y = (i * Math.PI * 2) / 6;
        addCelMesh(fg, frondGeo, i % 2 === 0 ? makeToonMat(0x4d7e45) : makeToonMat(0x3e6937), ink, { edgeDeg: 24 });
        crown.add(fg);
      }
      g.add(crown);
      update = (t) => {
        crown.rotation.z = Math.sin(t * 1.7) * 0.045;
      };
      break;
    }
    case 'dead_tree_ww1': {
      addContactShadow(g, 1.7, 1.7, 0.42);
      addCelMesh(g, new THREE.CylinderGeometry(0.13, 0.28, 2.95, 6), woodDark, ink, { y: 1.47, rz: -0.08, edgeDeg: 26 });
      addCelMesh(g, new THREE.CylinderGeometry(0.05, 0.09, 1.25, 5), woodDark, ink, { x: 0.42, y: 2.18, rz: -0.95, edgeDeg: 26 });
      addCelMesh(g, new THREE.CylinderGeometry(0.04, 0.08, 0.92, 5), wood, ink, { x: -0.34, y: 1.75, rz: 0.85, edgeDeg: 26 });
      addCelMesh(g, new THREE.ConeGeometry(0.08, 0.42, 4), wood, ink, { x: 0.12, y: 3.08, rz: -0.18, edgeDeg: 22 });
      break;
    }
    case 'scrub_bush': {
      addContactShadow(g, 1.6, 1.4, 0.42);
      const b1 = new THREE.DodecahedronGeometry(0.52, 0);
      b1.scale(1.15, 0.78, 1.0);
      addCelMesh(g, b1, makeToonMat(0x485e3c), ink, { y: 0.34, edgeDeg: 22 });
      addCelMesh(g, new THREE.DodecahedronGeometry(0.38, 0), makeToonMat(0x5a7347), ink, { x: 0.46, y: 0.25, z: 0.22, ry: 0.8, edgeDeg: 22 });
      addCelMesh(g, new THREE.DodecahedronGeometry(0.32, 0), makeToonMat(0x3f5234), ink, { x: -0.44, y: 0.22, z: -0.16, ry: 1.3, edgeDeg: 22 });
      break;
    }
    case 'tall_grass_tuft': {
      addContactShadow(g, 1.2, 0.8, 0.28);
      const blades: THREE.Mesh[] = [];
      for (let i = 0; i < 7; i++) {
        const h = 0.62 + (i % 3) * 0.22;
        const blade = addCelMesh(g, new THREE.ConeGeometry(0.06, h, 4), i % 2 === 0 ? makeToonMat(0x6b8248) : makeToonMat(0x556b38), ink, {
          x: (i - 3) * 0.13,
          y: h * 0.5,
          z: ((i * 3) % 3 - 1) * 0.1,
          rz: (i - 3) * 0.12,
          edgeDeg: 28,
        });
        blades.push(blade);
      }
      update = (t) => {
        for (let i = 0; i < blades.length; i++) {
          blades[i].rotation.z = (i - 3) * 0.12 + Math.sin(t * 2.3 + i * 0.6) * 0.08;
        }
      };
      break;
    }
    case 'log_pile': {
      addContactShadow(g, 2.6, 1.5, 0.48);
      for (let i = 0; i < 3; i++) {
        addCelMesh(g, new THREE.CylinderGeometry(0.18, 0.19, 2.24, 8), i === 1 ? woodDark : wood, ink, {
          y: 0.18,
          z: (i - 1) * 0.37,
          rz: Math.PI / 2,
          edgeDeg: 26,
        });
      }
      for (const sz of [-0.18, 0.18]) {
        addCelMesh(g, new THREE.CylinderGeometry(0.17, 0.18, 2.1, 8), wood, ink, {
          y: 0.49,
          z: sz,
          rz: Math.PI / 2,
          edgeDeg: 26,
        });
      }
      addCelMesh(g, new THREE.CylinderGeometry(0.16, 0.16, 1.96, 8), woodDark, ink, { y: 0.78, rz: Math.PI / 2, edgeDeg: 26 });
      break;
    }
    case 'sand_berm': {
      addContactShadow(g, 4.9, 1.9, 0.44);
      const bermGeo = createSideExtrudeProfile(
        [
          [-2.35, 0], [-1.75, 0.88], [-0.45, 1.05], [1.15, 0.92], [2.35, 0],
        ],
        1.55,
        true,
      );
      addCelMesh(g, bermGeo, sand, ink, { edgeDeg: 26 });
      addPlumpSandbag(g, 0.92, 0.24, 0.38, makeToonMat(0xc2a87e), ink, { x: -0.65, y: 1.06, z: 0.18 });
      addPlumpSandbag(g, 0.88, 0.24, 0.38, makeToonMat(0xaa8f66), ink, { x: 0.38, y: 1.04, z: -0.14 });
      break;
    }
    case 'snow_drift': {
      addContactShadow(g, 4.7, 1.95, 0.34);
      const driftGeo = createSideExtrudeProfile(
        [
          [-2.25, 0], [-1.4, 0.72], [-0.15, 0.92], [1.05, 0.64], [2.25, 0],
        ],
        1.65,
        true,
      );
      addCelMesh(g, driftGeo, makeToonMat(0xdce8f4), ink, { edgeDeg: 28 });
      break;
    }
    case 'concrete_t_wall': {
      addContactShadow(g, 3.5, 1.65, 0.5);
      // Real extruded inverted-T Bremer blast wall profile!
      const tGeo = new THREE.Shape();
      tGeo.moveTo(-0.74, 0);
      tGeo.lineTo(0.74, 0);
      tGeo.lineTo(0.74, 0.28);
      tGeo.lineTo(0.32, 0.44);
      tGeo.lineTo(0.22, 2.75);
      tGeo.lineTo(-0.22, 2.75);
      tGeo.lineTo(-0.32, 0.44);
      tGeo.lineTo(-0.74, 0.28);
      tGeo.closePath();
      const geo = new THREE.ExtrudeGeometry(tGeo, {
        depth: 3.16,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.025,
        bevelSegments: 1,
      });
      geo.translate(0, 0, -1.58);
      geo.rotateY(Math.PI / 2);
      addCelMesh(g, geo, concrete, ink, { edgeDeg: 24 });
      // Lifting lugs at top
      addCelMesh(g, new THREE.TorusGeometry(0.09, 0.025, 6, 10, Math.PI), dark, ink, { x: -0.95, y: 2.75, edgeDeg: 32 });
      addCelMesh(g, new THREE.TorusGeometry(0.09, 0.025, 6, 10, Math.PI), dark, ink, { x: 0.95, y: 2.75, edgeDeg: 32 });
      break;
    }
    case 'barbed_wire_coil': {
      addContactShadow(g, 3.2, 1.2, 0.36);
      const wireMat = makeToonMat(0x3a4350);
      for (const sx of [-1.45, 1.45]) {
        addCelMesh(g, new THREE.CylinderGeometry(0.04, 0.045, 0.98, 5), dark, ink, { x: sx, y: 0.49, edgeDeg: 28 });
      }
      for (let i = 0; i < 9; i++) {
        addCelMesh(g, new THREE.TorusGeometry(0.42, 0.032, 6, 14), wireMat, ink, {
          x: -1.3 + i * 0.325,
          y: 0.43,
          ry: Math.PI / 2 + 0.18 * (i % 2 === 0 ? 1 : -1),
          edgeDeg: 36,
        });
      }
      break;
    }
    case 'steel_truss_beam': {
      addContactShadow(g, 5.0, 0.85, 0.42);
      addCelMesh(g, createIBeamGeo(4.8, 0.18, 0.56, 0.04, 0.05), steel, ink, { y: 0.94, edgeDeg: 24 });
      addCelMesh(g, createIBeamGeo(4.8, 0.18, 0.56, 0.04, 0.05), steel, ink, { y: 0.09, edgeDeg: 24 });
      for (let i = -2; i <= 2; i++) {
        addCelMesh(g, createBeveledBoxGeo(0.14, 0.82, 0.48, 0.02), dark, ink, { x: i * 1.1, y: 0.51 });
        if (i < 2) {
          addCelMesh(g, new THREE.BoxGeometry(1.18, 0.08, 0.12), dark, ink, {
            x: i * 1.1 + 0.55,
            y: 0.51,
            rz: i % 2 === 0 ? 0.62 : -0.62,
          });
        }
      }
      break;
    }
    case 'chain_link_fence': {
      addContactShadow(g, 3.5, 0.6, 0.34);
      for (const sx of [-1.62, 0, 1.62]) {
        addCelMesh(g, new THREE.CylinderGeometry(0.06, 0.065, 2.25, 6), steel, ink, { x: sx, y: 1.12, edgeDeg: 28 });
      }
      addCelMesh(g, new THREE.CylinderGeometry(0.04, 0.04, 3.3, 6), steel, ink, { y: 2.08, rz: Math.PI / 2, edgeDeg: 28 });
      const meshMat = makeToonMat(0x64748b, { transparent: true, opacity: 0.55 });
      addCelMesh(g, new THREE.BoxGeometry(3.24, 1.88, 0.03), meshMat, ink, { y: 1.04, edgeDeg: 32 });
      // Outrigger barbed wire top bars
      for (const sx of [-1.62, 1.62]) {
        addCelMesh(g, new THREE.BoxGeometry(0.05, 0.42, 0.05), dark, ink, { x: sx, y: 2.32, z: 0.14, rx: 0.55 });
      }
      break;
    }
    case 'corrugated_barrier': {
      addContactShadow(g, 3.7, 0.9, 0.44);
      // Corrugated steel panel ribs
      addCelMesh(g, createBeveledBoxGeo(3.45, 1.62, 0.14, 0.025), steel, ink, { y: 0.81 });
      for (let i = -5; i <= 5; i++) {
        addCelMesh(g, createBeveledBoxGeo(0.14, 1.56, 0.24, 0.02), concreteDark, ink, { x: i * 0.29, y: 0.81 });
      }
      // Footing legs
      for (const sx of [-1.3, 1.3]) {
        addCelMesh(g, createBeveledBoxGeo(0.24, 0.14, 0.78, 0.02), dark, ink, { x: sx, y: 0.07 });
      }
      break;
    }
    case 'ammo_crate_stack': {
      addCelPad(g, 1.65, 1.1, 0x2a2f2a, ink);
      addCelMesh(g, createBeveledBoxGeo(1.24, 0.54, 0.72, 0.035), olive, ink, { y: 0.28 });
      addCelMesh(g, createBeveledBoxGeo(1.22, 0.54, 0.7, 0.035), oliveDark, ink, { x: 0.1, y: 0.82, ry: 0.08 });
      // Latches & rope handle accents
      for (const sx of [-0.36, 0.36]) {
        addCelMesh(g, createBeveledBoxGeo(0.08, 0.16, 0.75, 0.015), dark, ink, { x: sx, y: 0.36 });
      }
      addCelMesh(g, createBeveledBoxGeo(0.84, 0.08, 0.08, 0.015), amber, ink, { x: 0.1, y: 0.88, z: 0.36, ry: 0.08 });
      break;
    }
    case 'oil_drum_cluster': {
      addCelPad(g, 1.85, 1.75, 0x282d33, ink);
      const drums: Array<[number, number, number]> = [
        [-0.42, 0, 0x8f342a],
        [0.42, 0.22, 0x2f5375],
        [0.05, -0.58, 0x455844],
      ];
      for (const [dx, dz, hex] of drums) {
        addCelMesh(g, new THREE.CylinderGeometry(0.34, 0.34, 0.96, 12), makeToonMat(hex), ink, { x: dx, y: 0.49, z: dz, edgeDeg: 28 });
        // Rolling hoop ribs
        for (const ry of [0.26, 0.72]) {
          addCelMesh(g, new THREE.TorusGeometry(0.345, 0.024, 6, 12), dark, ink, { x: dx, y: ry, z: dz, rx: Math.PI / 2, edgeDeg: 36 });
        }
      }
      break;
    }
    case 'jersey_barrier': {
      addContactShadow(g, 2.9, 1.15, 0.48);
      // Real sloped New Jersey highway barrier profile
      const jb = new THREE.Shape();
      jb.moveTo(-0.44, 0);
      jb.lineTo(0.44, 0);
      jb.lineTo(0.44, 0.16);
      jb.lineTo(0.24, 0.42);
      jb.lineTo(0.16, 1.04);
      jb.lineTo(-0.16, 1.04);
      jb.lineTo(-0.24, 0.42);
      jb.lineTo(-0.44, 0.16);
      jb.closePath();
      const geo = new THREE.ExtrudeGeometry(jb, {
        depth: 2.56,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.02,
        bevelSegments: 1,
      });
      geo.translate(0, 0, -1.28);
      geo.rotateY(Math.PI / 2);
      addCelMesh(g, geo, concrete, ink, { edgeDeg: 24 });
      addCelMesh(g, new THREE.BoxGeometry(0.6, 0.12, 0.36), amber, ink, { y: 1.08 });
      break;
    }
    case 'watchtower_steel': {
      addCelPad(g, 2.8, 2.8, 0x262c35, ink);
      for (const sx of [-0.88, 0.88]) {
        for (const sz of [-0.88, 0.88]) {
          addCelMesh(g, createBeveledBoxGeo(0.22, 4.6, 0.22, 0.025), steel, ink, { x: sx, y: 2.3, z: sz });
        }
      }
      // Cross braces
      for (const y of [1.5, 3.1]) {
        addCelMesh(g, createBeveledBoxGeo(1.86, 0.12, 0.12, 0.015), dark, ink, { y, z: 0.88 });
        addCelMesh(g, createBeveledBoxGeo(1.86, 0.12, 0.12, 0.015), dark, ink, { y, z: -0.88 });
      }
      addCelMesh(g, createBeveledBoxGeo(2.55, 0.22, 2.55, 0.03), dark, ink, { y: 4.62 });
      addCelMesh(g, createBeveledBoxGeo(2.12, 1.32, 2.12, 0.04), steel, ink, { y: 5.38 });
      addCelMesh(g, new THREE.BoxGeometry(2.18, 0.48, 2.18), glass, ink, { y: 5.62 });
      addCelMesh(g, createBeveledBoxGeo(2.68, 0.2, 2.68, 0.03), dark, ink, { y: 6.18 });
      const beacon = makeToonMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 0.9 });
      addCelMesh(g, new THREE.SphereGeometry(0.11, 8, 8), beacon, ink, { y: 6.4, edgeDeg: 36 });
      update = (t) => {
        beacon.emissiveIntensity = 0.25 + evalBeaconPulse(t, 3.2) * 1.35;
      };
      break;
    }
    case 'floodlight_mast': {
      addCelPad(g, 1.4, 1.4, 0x262d36, ink, 0xf59e0b);
      addCelMesh(g, createBeveledBoxGeo(0.84, 0.42, 0.84, 0.04), concreteDark, ink, { y: 0.21 });
      addCelMesh(g, new THREE.CylinderGeometry(0.09, 0.15, 5.1, 8), steel, ink, { y: 2.85, edgeDeg: 28 });
      addCelMesh(g, createBeveledBoxGeo(1.52, 0.48, 0.38, 0.04), dark, ink, { y: 5.35 });
      const lensMat = makeToonMat(0xfff3b0, { emissive: 0xfde047, emissiveIntensity: 1.05 });
      addCelMesh(g, new THREE.BoxGeometry(1.36, 0.28, 0.1), lensMat, ink, { y: 5.35, z: 0.2 });
      update = (t) => {
        lensMat.emissiveIntensity = 0.85 + Math.sin(t * 2.4) * 0.22;
      };
      break;
    }
    case 'apartment_block': {
      addCelPad(g, 4.9, 4.5, 0x272e36, ink);
      addCelMesh(g, createBeveledBoxGeo(4.24, 7.6, 3.84, 0.06), makeToonMat(0x475569), ink, { y: 3.8 });
      addCelMesh(g, createBeveledBoxGeo(4.48, 0.36, 4.08, 0.04), dark, ink, { y: 7.76 });
      // Rooftop HVAC box & stairwell cap
      addCelMesh(g, createBeveledBoxGeo(1.4, 0.85, 1.2, 0.04), steel, ink, { x: -0.9, y: 8.32, z: -0.5 });
      addCelMesh(g, createBeveledBoxGeo(1.1, 0.52, 0.9, 0.03), concreteDark, ink, { x: 0.85, y: 8.15, z: 0.45 });
      // Lit window bands on front & back faces
      for (let r = 0; r < 4; r++) {
        const y = 1.75 + r * 1.58;
        for (let c = -1; c <= 1; c++) {
          addCelMesh(g, new THREE.BoxGeometry(0.9, 0.54, 0.08), (r + c) % 2 === 0 ? amber : glass, ink, { x: c * 1.2, y, z: 1.94 });
          addCelMesh(g, new THREE.BoxGeometry(0.9, 0.54, 0.08), (r + c) % 3 === 0 ? amber : dark, ink, { x: c * 1.2, y, z: -1.94 });
        }
      }
      break;
    }
    case 'warehouse_shed': {
      addCelPad(g, 6.7, 4.7, 0x252b33, ink);
      addCelMesh(g, createBeveledBoxGeo(6.0, 2.85, 4.0, 0.05), steel, ink, { y: 1.42 });
      // Pitched gabled roof extruded cleanly along X
      const roof = createSideExtrudeProfile(
        [
          [-2.25, 0], [0, 0.96], [2.25, 0],
        ],
        6.35,
        true,
      );
      roof.rotateY(Math.PI / 2);
      addCelMesh(g, roof, dark, ink, { y: 2.85, edgeDeg: 24 });
      // Ribbed roll-up bay door
      addCelMesh(g, createBeveledBoxGeo(2.4, 2.15, 0.14, 0.02), concreteDark, ink, { x: -1.1, y: 1.08, z: 2.04 });
      addCelMesh(g, createBeveledBoxGeo(1.0, 0.9, 0.14, 0.02), amber, ink, { x: 1.65, y: 1.65, z: 2.04 });
      break;
    }
    case 'control_tower': {
      addCelPad(g, 3.6, 3.6, 0x262d35, ink);
      addCelMesh(g, createBeveledBoxGeo(2.15, 6.2, 2.15, 0.06), concrete, ink, { y: 3.1 });
      // Flared angled cab
      addCelMesh(g, new THREE.CylinderGeometry(2.35, 1.45, 0.72, 8), dark, ink, { y: 6.48, edgeDeg: 24 });
      addCelMesh(g, new THREE.CylinderGeometry(2.45, 2.28, 1.15, 8), glass, ink, { y: 7.36, edgeDeg: 24 });
      addCelMesh(g, new THREE.CylinderGeometry(2.58, 2.52, 0.24, 8), concreteDark, ink, { y: 8.02, edgeDeg: 24 });
      const radar = new THREE.Group();
      radar.position.y = 8.48;
      addCelMesh(radar, new THREE.CylinderGeometry(0.12, 0.16, 0.65, 8), dark, ink, { edgeDeg: 28 });
      addCelMesh(radar, createBeveledBoxGeo(2.2, 0.28, 0.16, 0.025), amber, ink, { y: 0.36 });
      g.add(radar);
      update = (t) => {
        radar.rotation.y = t * 1.4;
      };
      break;
    }
    case 'fuel_pipe_rack': {
      addCelPad(g, 5.6, 2.6, 0x262c34, ink, 0xf59e0b);
      for (const sx of [-2.05, 0, 2.05]) {
        addCelMesh(g, createBeveledBoxGeo(0.26, 1.56, 2.08, 0.03), steel, ink, { x: sx, y: 0.78 });
      }
      for (let i = -1; i <= 1; i++) {
        addCelMesh(g, new THREE.CylinderGeometry(0.22, 0.22, 5.4, 10), i === 0 ? amber : concrete, ink, {
          y: 1.58,
          z: i * 0.66,
          rz: Math.PI / 2,
          edgeDeg: 28,
        });
        // Valve flange collars
        for (const fx of [-1.2, 1.2]) {
          addCelMesh(g, new THREE.CylinderGeometry(0.28, 0.28, 0.1, 10), dark, ink, {
            x: fx,
            y: 1.58,
            z: i * 0.66,
            rz: Math.PI / 2,
            edgeDeg: 28,
          });
        }
      }
      break;
    }
    case 'radio_dish_mast': {
      addCelPad(g, 2.0, 2.0, 0x272e36, ink);
      addCelMesh(g, createBeveledBoxGeo(0.95, 0.36, 0.95, 0.04), concreteDark, ink, { y: 0.18 });
      addCelMesh(g, new THREE.CylinderGeometry(0.14, 0.24, 3.65, 6), steel, ink, { y: 2.15, edgeDeg: 26 });
      const dishPivot = new THREE.Group();
      dishPivot.position.set(0, 3.95, 0);
      addCelMesh(dishPivot, new THREE.CylinderGeometry(0.92, 0.26, 0.42, 12), makeToonMat(0xdce6f0), ink, {
        x: 0.28,
        rx: 0.15,
        rz: -Math.PI / 2 + 0.25,
        edgeDeg: 26,
      });
      addCelMesh(dishPivot, new THREE.CylinderGeometry(0.04, 0.06, 0.72, 6), dark, ink, { x: 0.72, y: 0.12, rz: -Math.PI / 2 + 0.25, edgeDeg: 28 });
      g.add(dishPivot);
      update = (t) => {
        dishPivot.rotation.y = evalTurretScan(t, 0.45, 0.65).yawY;
      };
      break;
    }
    case 'rail_track_segment': {
      addContactShadow(g, 5.9, 2.1, 0.44);
      addCelMesh(g, createSideExtrudeProfile([[-2.8, 0], [2.8, 0], [2.8, 0.14], [-2.8, 0.14]], 1.88, true), concreteDark, ink, { edgeDeg: 26 });
      for (let i = -4; i <= 4; i++) {
        addCelMesh(g, createBeveledBoxGeo(0.22, 0.08, 1.56, 0.015), woodDark, ink, { x: i * 0.62, y: 0.16 });
      }
      for (const sz of [-0.62, 0.62]) {
        addCelMesh(g, createIBeamGeo(5.6, 0.14, 0.14, 0.03, 0.04), concrete, ink, { y: 0.24, z: sz, edgeDeg: 24 });
      }
      break;
    }
    case 'shipping_container': {
      addContactShadow(g, 5.0, 2.3, 0.52);
      const bodyHex = 0xb45309;
      addCelMesh(g, createBeveledBoxGeo(4.64, 2.12, 1.94, 0.04), makeToonMat(bodyHex), ink, { y: 1.06 });
      // Corrugation ribs along both long sides
      for (let i = -6; i <= 6; i++) {
        addCelMesh(g, createBeveledBoxGeo(0.14, 1.88, 2.02, 0.015), makeToonMat(0x92400e), ink, { x: i * 0.32, y: 1.06 });
      }
      // Corner twist-lock castings
      for (const sx of [-2.26, 2.26]) {
        for (const sz of [-0.9, 0.9]) {
          addCelMesh(g, createBeveledBoxGeo(0.18, 2.18, 0.18, 0.02), dark, ink, { x: sx, y: 1.09, z: sz });
        }
      }
      break;
    }
    case 'transformer_unit': {
      addCelPad(g, 3.0, 2.3, 0x262d36, ink, 0xf59e0b);
      addCelMesh(g, createBeveledBoxGeo(2.44, 1.72, 1.56, 0.05), steel, ink, { y: 0.88 });
      // Side radiator cooling fins
      for (let i = -3; i <= 3; i++) {
        addCelMesh(g, createBeveledBoxGeo(0.1, 1.24, 1.86, 0.015), concreteDark, ink, { x: i * 0.28, y: 0.88 });
      }
      // High-voltage ceramic bushings
      for (const sx of [-0.65, 0.65]) {
        addCelMesh(g, new THREE.CylinderGeometry(0.11, 0.18, 1.18, 8), glass, ink, { x: sx, y: 2.28, edgeDeg: 26 });
      }
      break;
    }
    case 'checkpoint_booth': {
      addCelPad(g, 2.8, 4.4, 0x262d36, ink, 0xf59e0b);
      addCelMesh(g, createBeveledBoxGeo(1.92, 2.18, 1.92, 0.05), concrete, ink, { y: 1.1 });
      addCelMesh(g, new THREE.BoxGeometry(1.98, 0.66, 1.98), glass, ink, { y: 1.48 });
      addCelMesh(g, createBeveledBoxGeo(2.42, 0.24, 2.42, 0.04), dark, ink, { y: 2.3 });
      // Animated red/white barrier gate arm
      const gate = new THREE.Group();
      gate.position.set(1.18, 1.04, 0.65);
      addCelMesh(gate, createBeveledBoxGeo(0.28, 1.06, 0.28, 0.03), dark, ink, { y: -0.52 });
      addCelMesh(gate, createBeveledBoxGeo(0.1, 0.12, 3.2, 0.015), red, ink, { z: 1.6 });
      g.add(gate);
      update = (t) => {
        const lift = Math.max(0, Math.sin(t * 0.7)) * 0.95;
        gate.rotation.x = -lift;
      };
      break;
    }
    case 'bridge_pier': {
      addContactShadow(g, 3.4, 5.8, 0.54);
      addCelMesh(g, createChamferPyramidGeo(2.9, 2.25, 4.05, 4), concrete, ink, { y: 0, edgeDeg: 24 });
      addCelMesh(g, createBeveledBoxGeo(3.25, 0.56, 5.45, 0.06), concreteDark, ink, { y: 4.3 });
      // Bearing pads on pier cap
      for (const sz of [-1.8, 0, 1.8]) {
        addCelMesh(g, createBeveledBoxGeo(0.75, 0.18, 0.75, 0.02), dark, ink, { y: 4.66, z: sz });
      }
      break;
    }
    case 'mortar_pit': {
      addCelPad(g, 3.8, 3.8, 0x3b3329, ink);
      // Plump rounded sandbag ring wall
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        addPlumpSandbag(g, 1.08, 0.34, 0.52, sand, ink, {
          x: Math.cos(a) * 1.56,
          y: 0.22,
          z: Math.sin(a) * 1.56,
          ry: -a + Math.PI / 2,
        });
      }
      const barrelPivot = new THREE.Group();
      barrelPivot.position.set(0, 0.26, 0);
      barrelPivot.rotation.z = -0.52;
      addCelMesh(barrelPivot, new THREE.CylinderGeometry(0.11, 0.14, 1.4, 10), dark, ink, { y: 0.7, edgeDeg: 26 });
      const fx = createBarrelFxRig(barrelPivot, 0.16);
      fx.group.position.set(0, 1.42, 0);
      fx.group.rotation.z = Math.PI / 2;
      g.add(barrelPivot);
      update = (t) => {
        const f = evalFiringCycle(t, 2.2, 0.1);
        fx.update(f);
        barrelPivot.position.y = 0.26 - f.recoilOffset * 0.25;
      };
      break;
    }
    case 'aa_gun_emplacement': {
      addCelPad(g, 3.2, 3.2, 0x262c34, ink);
      addCelMesh(g, new THREE.CylinderGeometry(1.28, 1.52, 0.62, 8), concreteDark, ink, { y: 0.31, edgeDeg: 24 });
      const turret = new THREE.Group();
      turret.position.y = 0.64;
      addCelMesh(turret, createBeveledBoxGeo(1.25, 0.72, 1.16, 0.04), olive, ink, { y: 0.36 });
      const guns = new THREE.Group();
      guns.position.set(0.28, 0.56, 0);
      guns.rotation.z = 0.62;
      const barrels: THREE.Mesh[] = [];
      for (const sz of [-0.26, 0.26]) {
        const b = addCelMesh(guns, new THREE.CylinderGeometry(0.075, 0.095, 2.15, 8), dark, ink, {
          x: 1.0,
          z: sz,
          rz: Math.PI / 2,
          edgeDeg: 26,
        });
        barrels.push(b);
      }
      const fx = createBarrelFxRig(guns, 0.22);
      fx.group.position.set(2.12, 0, 0);
      turret.add(guns);
      g.add(turret);
      update = (t) => {
        turret.rotation.y = evalTurretScan(t, 0.6, 0.55).yawY;
        const f = evalFiringCycle(t, 1.4, 0.2);
        for (const b of barrels) b.position.x = 1.0 - f.recoilOffset * 0.65;
        fx.update(f);
      };
      break;
    }
    case 'radar_trailer': {
      addContactShadow(g, 4.0, 2.3, 0.5);
      addCelMesh(g, createBeveledBoxGeo(3.45, 0.96, 1.82, 0.05), olive, ink, { y: 0.86 });
      // Outrigger stabilizer legs
      for (const sx of [-1.45, 1.45]) {
        for (const sz of [-1.05, 1.05]) {
          addCelMesh(g, createBeveledBoxGeo(0.16, 0.52, 0.16, 0.02), dark, ink, { x: sx, y: 0.26, z: sz });
        }
      }
      const wheels = addPolishedWheels(g, [-0.95, 0.45], 0.98, 0.34, 0.24, dark, concreteDark, ink);
      const dish = new THREE.Group();
      dish.position.set(0.25, 1.98, 0);
      addCelMesh(dish, new THREE.CylinderGeometry(0.16, 0.22, 0.85, 8), dark, ink, { y: -0.25, edgeDeg: 26 });
      addCelMesh(dish, createBeveledBoxGeo(0.22, 1.56, 2.24, 0.03), makeToonMat(0xdce6f0), ink, { y: 0.32 });
      addCelMesh(dish, new THREE.BoxGeometry(0.28, 0.14, 1.85), amber, ink, { x: 0.12, y: 0.32 });
      g.add(dish);
      update = (t) => {
        dish.rotation.y = t * 1.15;
        wheels.update(t, 0.4);
      };
      break;
    }
    case 'fuel_bowser_truck': {
      addContactShadow(g, 5.4, 2.4, 0.52);
      // Armored chassis deck
      addCelMesh(g, createBeveledBoxGeo(4.95, 0.36, 1.82, 0.04), dark, ink, { y: 0.56 });
      // Sloped extruded cab (+X forward)
      const cab = createSideExtrudeProfile(
        [
          [0.95, 0.72], [2.45, 0.72], [2.45, 1.48], [2.02, 2.02], [0.95, 2.02],
        ],
        1.88,
        true,
      );
      addCelMesh(g, cab, olive, ink, { edgeDeg: 24 });
      addCelMesh(g, new THREE.BoxGeometry(0.08, 0.46, 1.44), glass, ink, { x: 2.24, y: 1.66, rz: 0.65 });
      // Cylindrical pressurized fuel tank with reinforcing bands
      addCelMesh(g, new THREE.CylinderGeometry(0.84, 0.84, 3.32, 14), concrete, ink, { x: -0.82, y: 1.48, rz: Math.PI / 2, edgeDeg: 26 });
      for (const rx of [-1.95, -0.82, 0.32]) {
        addCelMesh(g, new THREE.TorusGeometry(0.86, 0.04, 6, 14), dark, ink, { x: rx, y: 1.48, ry: Math.PI / 2, edgeDeg: 36 });
      }
      addCelMesh(g, new THREE.BoxGeometry(1.1, 0.14, 0.08), amber, ink, { x: -0.82, y: 1.48, z: 0.87 });
      const wheels = addPolishedWheels(g, [-1.75, -0.55, 1.68], 0.98, 0.42, 0.3, dark, concreteDark, ink);
      update = (t) => {
        wheels.update(t, 1.2);
      };
      break;
    }
    case 'munitions_cart': {
      addContactShadow(g, 2.5, 1.5, 0.44);
      addCelMesh(g, createBeveledBoxGeo(2.24, 0.24, 1.24, 0.03), steel, ink, { y: 0.44 });
      addCelMesh(g, createBeveledBoxGeo(1.68, 0.48, 0.88, 0.035), olive, ink, { y: 0.8 });
      // Strapped artillery shells
      addCelMesh(g, new THREE.CylinderGeometry(0.11, 0.12, 0.9, 8), amber, ink, { x: -0.3, y: 1.14, rz: Math.PI / 2, edgeDeg: 26 });
      addCelMesh(g, new THREE.CylinderGeometry(0.11, 0.12, 0.9, 8), amber, ink, { x: 0.3, y: 1.14, z: 0.2, rz: Math.PI / 2, edgeDeg: 26 });
      const wheels = addPolishedWheels(g, [-0.78, 0.78], 0.62, 0.22, 0.16, dark, concreteDark, ink);
      update = (t) => {
        wheels.update(t, 0.75);
      };
      break;
    }
    case 'hesco_bastion': {
      addContactShadow(g, 2.9, 1.7, 0.48);
      // Wire mesh cage frame + slumped sand fill
      addCelMesh(g, createBeveledBoxGeo(2.6, 1.54, 1.4, 0.06), sand, ink, { y: 0.78 });
      for (const sx of [-1.28, 0, 1.28]) {
        addCelMesh(g, new THREE.BoxGeometry(0.06, 1.62, 1.46), concreteDark, ink, { x: sx, y: 0.81 });
      }
      for (const ry of [0.35, 0.82, 1.28]) {
        addCelMesh(g, new THREE.BoxGeometry(2.66, 0.04, 1.46), dark, ink, { y: ry });
      }
      break;
    }
    case 'dragon_teeth_line': {
      addContactShadow(g, 5.2, 1.2, 0.48);
      const toothGeo = createChamferPyramidGeo(0.76, 0.18, 0.98, 4);
      for (let i = -2; i <= 2; i++) {
        addCelMesh(g, toothGeo, concrete, ink, { x: i * 0.98, y: 0, z: (i % 2) * 0.18, edgeDeg: 22 });
      }
      break;
    }
    case 'trench_plank_section': {
      addContactShadow(g, 4.7, 1.6, 0.44);
      for (const sz of [-0.48, 0.48]) {
        addCelMesh(g, createBeveledBoxGeo(4.4, 0.1, 0.14, 0.015), woodDark, ink, { y: 0.05, z: sz });
      }
      for (let i = -6; i <= 6; i++) {
        addCelMesh(g, createBeveledBoxGeo(0.24, 0.07, 1.38, 0.015), i % 2 === 0 ? wood : woodDark, ink, { x: i * 0.32, y: 0.12 });
      }
      break;
    }
    case 'tent_command_hq': {
      addCelPad(g, 5.4, 3.8, 0x2e3128, ink);
      // Extruded ribbed ridge canvas tent
      const tentProfile = createSideExtrudeProfile(
        [
          [-1.65, 0], [-1.52, 1.62], [0, 2.52], [1.52, 1.62], [1.65, 0],
        ],
        4.84,
        true,
      );
      tentProfile.rotateY(Math.PI / 2);
      addCelMesh(g, tentProfile, olive, ink, { edgeDeg: 24 });
      for (const sx of [-1.6, 0, 1.6]) {
        addCelMesh(g, new THREE.BoxGeometry(0.12, 1.7, 3.16), oliveDark, ink, { x: sx, y: 0.85 });
      }
      // Glowing interior doorway + comms mast
      addCelMesh(g, new THREE.BoxGeometry(0.1, 1.48, 1.15), amber, ink, { x: 2.45, y: 0.76 });
      addCelMesh(g, new THREE.CylinderGeometry(0.05, 0.06, 1.85, 6), dark, ink, { x: -1.8, y: 3.1, z: 0.9, edgeDeg: 28 });
      break;
    }
    case 'helipad_pad': {
      addContactShadow(g, 6.8, 6.8, 0.48);
      addCelMesh(g, new THREE.CylinderGeometry(3.15, 3.3, 0.12, 24), makeToonMat(0x334155), ink, { y: 0.06, edgeDeg: 30 });
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.32, 2.62, 28),
        makeDecalMat(0xfacc15),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.132;
      ring.userData.excludeFromBounds = true;
      g.add(ring);
      // H marking bars
      const hMat = makeDecalMat(0xf8fafc);
      for (const sx of [-0.62, 0.62]) {
        const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1.85), hMat);
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(sx, 0.135, 0);
        bar.userData.excludeFromBounds = true;
        g.add(bar);
      }
      const cross = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.28), hMat);
      cross.rotation.x = -Math.PI / 2;
      cross.position.set(0, 0.135, 0);
      cross.userData.excludeFromBounds = true;
      g.add(cross);
      const beaconMat = makeToonMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 0.8 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addCelMesh(g, new THREE.CylinderGeometry(0.08, 0.09, 0.12, 6), beaconMat, ink, {
          x: Math.cos(a) * 2.9,
          y: 0.16,
          z: Math.sin(a) * 2.9,
          edgeDeg: 30,
        });
      }
      update = (t) => {
        beaconMat.emissiveIntensity = 0.25 + evalBeaconPulse(t, 2.8) * 1.15;
      };
      break;
    }
  }

  g.userData.update = update;
  return g;
}
