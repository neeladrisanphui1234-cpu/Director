/**
 * dioramaEnvAndProps50.ts
 * 40+ crisp hard-surface cel-ink environment, nature, wall, metal, wiring,
 * industrial, and military props (+X forward, y = 0 flush, #0b1117 outlines)
 * so dioramas look rich and lived-in even on mobile GPUs.
 */

import * as THREE from 'three';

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

function box(g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, color: number, ink = 0x0b1117): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color }));
  m.position.set(x, y, z);
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 24), new THREE.LineBasicMaterial({ color: ink })));
  g.add(m);
  return m;
}

function cyl(g: THREE.Group, rt: number, rb: number, h: number, segs: number, x: number, y: number, z: number, color: number, ink = 0x0b1117): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(rt, rb, h, segs);
  const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color }));
  m.position.set(x, y, z);
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28), new THREE.LineBasicMaterial({ color: ink })));
  g.add(m);
  return m;
}

function cone(g: THREE.Group, r: number, h: number, segs: number, x: number, y: number, z: number, color: number, ink = 0x0b1117): THREE.Mesh {
  const geo = new THREE.ConeGeometry(r, h, segs);
  const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color }));
  m.position.set(x, y, z);
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 26), new THREE.LineBasicMaterial({ color: ink })));
  g.add(m);
  return m;
}

export function buildEnvProp(id: EnvPropId, ink = 0x0b1117): THREE.Group {
  const g = new THREE.Group();
  switch (id) {
    case 'boulder_cluster':
      box(g, 1.4, 0.9, 1.2, 0, 0.45, 0, 0x5c636a, ink);
      box(g, 0.85, 0.65, 0.8, 0.85, 0.32, 0.45, 0x4f565c, ink);
      box(g, 0.7, 0.5, 0.65, -0.72, 0.25, -0.4, 0x676f76, ink);
      break;
    case 'cliff_slab':
      box(g, 4.2, 2.8, 2.2, 0, 1.4, 0, 0x4b5563, ink);
      box(g, 2.6, 1.3, 1.6, 0.5, 3.1, -0.2, 0x5b6470, ink);
      break;
    case 'pine_tree':
      cyl(g, 0.16, 0.24, 1.4, 6, 0, 0.7, 0, 0x5c4033, ink);
      cone(g, 1.25, 2.2, 7, 0, 2.1, 0, 0x2d4c3b, ink);
      cone(g, 0.95, 1.8, 7, 0, 3.3, 0, 0x355c47, ink);
      break;
    case 'palm_tree':
      cyl(g, 0.13, 0.22, 3.4, 6, 0, 1.7, 0, 0x735b43, ink);
      for (let i = 0; i < 5; i++) {
        const frond = box(g, 1.8, 0.08, 0.36, 0, 3.45, 0, 0x4c7c44, ink);
        frond.rotation.y = (i * Math.PI * 2) / 5;
        frond.rotation.z = -0.35;
        frond.translateX(0.8);
      }
      break;
    case 'dead_tree_ww1': {
      cyl(g, 0.14, 0.26, 2.9, 5, 0, 1.45, 0, 0x3c342e, ink);
      const b = box(g, 1.3, 0.1, 0.1, 0.45, 2.2, 0, 0x3c342e, ink);
      b.rotation.z = 0.55;
      break;
    }
    case 'scrub_bush':
      box(g, 1.0, 0.55, 0.9, 0, 0.28, 0, 0x4a5d3b, ink);
      box(g, 0.65, 0.42, 0.6, 0.42, 0.22, 0.22, 0x556b44, ink);
      break;
    case 'tall_grass_tuft':
      for (let i = 0; i < 5; i++) {
        const bl = box(g, 0.08, 0.85, 0.12, (i - 2) * 0.18, 0.42, (i % 2) * 0.15, 0x6b7f48, ink);
        bl.rotation.z = (i - 2) * 0.14;
      }
      break;
    case 'log_pile':
      for (let i = 0; i < 3; i++) {
        const l = cyl(g, 0.18, 0.18, 2.2, 7, 0, 0.18, (i - 1) * 0.36, 0x6e4f37, ink);
        l.rotation.z = Math.PI / 2;
      }
      const top = cyl(g, 0.17, 0.17, 2.1, 7, 0, 0.5, 0, 0x7c5a3e, ink);
      top.rotation.z = Math.PI / 2;
      break;
    case 'sand_berm':
      box(g, 4.6, 0.9, 1.6, 0, 0.45, 0, 0xb89c72, ink);
      break;
    case 'snow_drift':
      box(g, 4.4, 0.72, 1.7, 0, 0.36, 0, 0xdbe6f0, ink);
      break;
    case 'concrete_t_wall':
      box(g, 3.2, 0.35, 1.4, 0, 0.18, 0, 0x6b7280, ink);
      box(g, 3.2, 2.4, 0.45, 0, 1.55, 0, 0x7b838e, ink);
      break;
    case 'barbed_wire_coil': {
      for (let i = 0; i < 5; i++) {
        const geo = new THREE.TorusGeometry(0.42, 0.04, 5, 12);
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x374151 }));
        m.position.set(-1.2 + i * 0.6, 0.42, 0);
        m.rotation.y = Math.PI / 2;
        g.add(m);
      }
      break;
    }
    case 'steel_truss_beam':
      box(g, 4.8, 0.18, 0.55, 0, 0.9, 0, 0x4b5563, ink);
      box(g, 4.8, 0.18, 0.55, 0, 0.12, 0, 0x4b5563, ink);
      for (let i = -2; i <= 2; i++) box(g, 0.14, 0.85, 0.5, i * 1.1, 0.51, 0, 0x374151, ink);
      break;
    case 'chain_link_fence':
      box(g, 0.12, 2.1, 0.12, -1.6, 1.05, 0, 0x475569, ink);
      box(g, 0.12, 2.1, 0.12, 1.6, 1.05, 0, 0x475569, ink);
      box(g, 3.2, 1.85, 0.05, 0, 1.02, 0, 0x64748b, ink);
      break;
    case 'corrugated_barrier':
      box(g, 3.4, 1.6, 0.2, 0, 0.8, 0, 0x5f6b7a, ink);
      break;
    case 'ammo_crate_stack':
      box(g, 1.2, 0.55, 0.7, 0, 0.28, 0, 0x4f5d3e, ink);
      box(g, 1.2, 0.55, 0.7, 0.12, 0.83, 0, 0x485638, ink);
      break;
    case 'oil_drum_cluster':
      cyl(g, 0.34, 0.34, 0.95, 10, -0.4, 0.48, 0, 0x8f342a, ink);
      cyl(g, 0.34, 0.34, 0.95, 10, 0.38, 0.48, 0.2, 0x2f4f6f, ink);
      cyl(g, 0.34, 0.34, 0.95, 10, 0.05, 0.48, -0.58, 0x3e4c3d, ink);
      break;
    case 'jersey_barrier':
      box(g, 2.6, 0.45, 0.85, 0, 0.22, 0, 0x94a3b8, ink);
      box(g, 2.6, 0.65, 0.38, 0, 0.72, 0, 0xa3b0bf, ink);
      break;
    case 'watchtower_steel':
      box(g, 0.2, 4.6, 0.2, -0.85, 2.3, -0.85, 0x475569, ink);
      box(g, 0.2, 4.6, 0.2, 0.85, 2.3, -0.85, 0x475569, ink);
      box(g, 0.2, 4.6, 0.2, -0.85, 2.3, 0.85, 0x475569, ink);
      box(g, 0.2, 4.6, 0.2, 0.85, 2.3, 0.85, 0x475569, ink);
      box(g, 2.4, 0.24, 2.4, 0, 4.6, 0, 0x334155, ink);
      box(g, 2.1, 1.35, 2.1, 0, 5.4, 0, 0x526070, ink);
      box(g, 2.5, 0.18, 2.5, 0, 6.2, 0, 0x2c3643, ink);
      break;
    case 'floodlight_mast':
      cyl(g, 0.1, 0.14, 5.2, 6, 0, 2.6, 0, 0x475569, ink);
      box(g, 1.4, 0.42, 0.35, 0, 5.3, 0, 0x1e293b, ink);
      box(g, 1.25, 0.26, 0.1, 0, 5.3, 0.2, 0xfff3b0, ink);
      break;
    case 'apartment_block':
      box(g, 4.2, 7.6, 3.8, 0, 3.8, 0, 0x334155, ink);
      box(g, 4.4, 0.35, 4.0, 0, 7.75, 0, 0x1e293b, ink);
      for (let r = 0; r < 4; r++) {
        box(g, 3.4, 0.28, 0.08, 0, 1.8 + r * 1.6, 1.92, 0xfbbf24, ink);
      }
      break;
    case 'warehouse_shed':
      box(g, 6.0, 3.1, 4.0, 0, 1.55, 0, 0x475569, ink);
      box(g, 6.3, 0.35, 4.3, 0, 3.25, 0, 0x2c3a4b, ink);
      break;
    case 'control_tower':
      box(g, 2.1, 6.2, 2.1, 0, 3.1, 0, 0x64748b, ink);
      box(g, 3.4, 1.8, 3.4, 0, 6.9, 0, 0x1e293b, ink);
      box(g, 3.1, 1.0, 3.5, 0, 6.95, 0, 0x38bdf8, ink);
      box(g, 3.7, 0.25, 3.7, 0, 7.95, 0, 0x334155, ink);
      break;
    case 'fuel_pipe_rack':
      for (let i = -1; i <= 1; i++) {
        const p = cyl(g, 0.22, 0.22, 5.2, 8, 0, 1.45, i * 0.65, 0x9ca3af, ink);
        p.rotation.z = Math.PI / 2;
      }
      box(g, 0.28, 1.5, 2.0, -2.0, 0.75, 0, 0x475569, ink);
      box(g, 0.28, 1.5, 2.0, 2.0, 0.75, 0, 0x475569, ink);
      break;
    case 'radio_dish_mast':
      cyl(g, 0.14, 0.22, 3.8, 6, 0, 1.9, 0, 0x64748b, ink);
      box(g, 1.6, 1.1, 0.22, 0.2, 3.9, 0, 0xd8dee9, ink);
      break;
    case 'rail_track_segment':
      box(g, 5.6, 0.12, 1.8, 0, 0.06, 0, 0x4a4540, ink);
      box(g, 5.6, 0.14, 0.12, 0, 0.18, 0.62, 0x94a3b8, ink);
      box(g, 5.6, 0.14, 0.12, 0, 0.18, -0.62, 0x94a3b8, ink);
      break;
    case 'shipping_container':
      box(g, 4.6, 2.1, 1.9, 0, 1.05, 0, 0xb45309, ink);
      break;
    case 'transformer_unit':
      box(g, 2.4, 1.8, 1.6, 0, 0.9, 0, 0x475569, ink);
      cyl(g, 0.12, 0.16, 1.2, 6, -0.65, 2.3, 0, 0x38bdf8, ink);
      cyl(g, 0.12, 0.16, 1.2, 6, 0.65, 2.3, 0, 0x38bdf8, ink);
      break;
    case 'checkpoint_booth':
      box(g, 1.9, 2.2, 1.9, 0, 1.1, 0, 0x64748b, ink);
      box(g, 2.3, 0.2, 2.3, 0, 2.3, 0, 0x334155, ink);
      box(g, 0.12, 0.12, 3.6, 1.2, 1.1, 1.8, 0xef4444, ink);
      break;
    case 'bridge_pier':
      box(g, 2.4, 4.2, 4.8, 0, 2.1, 0, 0x64748b, ink);
      box(g, 3.0, 0.5, 5.4, 0, 4.35, 0, 0x475569, ink);
      break;
    case 'mortar_pit': {
      cyl(g, 1.6, 1.8, 0.55, 10, 0, 0.28, 0, 0x8a7d68, ink);
      const tube = cyl(g, 0.11, 0.14, 1.35, 8, 0.1, 0.95, 0, 0x262c34, ink);
      tube.rotation.z = -0.55;
      break;
    }
    case 'aa_gun_emplacement': {
      cyl(g, 1.25, 1.45, 0.65, 8, 0, 0.32, 0, 0x475569, ink);
      box(g, 1.2, 0.72, 1.1, 0, 0.95, 0, 0x3f4c3d, ink);
      const b = cyl(g, 0.08, 0.09, 2.0, 6, 0.75, 1.35, 0.25, 0x1e293b, ink);
      b.rotation.z = -1.0;
      const b2 = cyl(g, 0.08, 0.09, 2.0, 6, 0.75, 1.35, -0.25, 0x1e293b, ink);
      b2.rotation.z = -1.0;
      break;
    }
    case 'radar_trailer':
      box(g, 3.4, 1.1, 1.8, 0, 0.85, 0, 0x4d5d4e, ink);
      cyl(g, 0.32, 0.32, 0.42, 8, -1.0, 0.32, 0.95, 0x1f2937, ink);
      cyl(g, 0.32, 0.32, 0.42, 8, -1.0, 0.32, -0.95, 0x1f2937, ink);
      box(g, 0.22, 1.6, 2.1, 0.4, 2.1, 0, 0x94a3b8, ink);
      break;
    case 'fuel_bowser_truck':
      box(g, 1.6, 1.4, 1.9, 1.7, 1.0, 0, 0x5c6652, ink);
      {
        const tank = cyl(g, 0.85, 0.85, 3.4, 12, -0.85, 1.28, 0, 0x6b7280, ink);
        tank.rotation.z = Math.PI / 2;
      }
      break;
    case 'munitions_cart':
      box(g, 2.2, 0.35, 1.2, 0, 0.45, 0, 0x4b5563, ink);
      box(g, 1.6, 0.48, 0.85, 0, 0.86, 0, 0x5c6d45, ink);
      break;
    case 'hesco_bastion':
      box(g, 2.6, 1.6, 1.4, 0, 0.8, 0, 0xa89471, ink);
      break;
    case 'dragon_teeth_line':
      for (let i = -2; i <= 2; i++) cone(g, 0.42, 0.95, 4, i * 0.95, 0.48, 0, 0x6b7280, ink);
      break;
    case 'trench_plank_section':
      box(g, 4.4, 0.14, 1.35, 0, 0.07, 0, 0x5e4a35, ink);
      break;
    case 'tent_command_hq':
      box(g, 4.8, 1.8, 3.2, 0, 0.9, 0, 0x4e5b47, ink);
      box(g, 5.0, 0.55, 3.4, 0, 2.05, 0, 0x3f4a39, ink);
      break;
    case 'helipad_pad': {
      const geo = new THREE.CylinderGeometry(3.1, 3.2, 0.12, 24);
      const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color: 0x334155 }));
      m.position.y = 0.06;
      g.add(m);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.3, 2.6, 24),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.14;
      g.add(ring);
      break;
    }
  }
  return g;
}
