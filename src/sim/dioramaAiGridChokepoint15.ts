/**
 * dioramaAiGridChokepoint15.ts (v52)
 * 15 modular procedural hard-surface assets for AI compute campuses,
 * subsea-cable landing stations, HVDC power chokepoints, and field C2.
 *
 * Conventions: pure f(t) deterministic (zero Math.random()), +X forward,
 * y = 0 flush grounding, #0b1117 cel-ink outlines, polygonOffset decals.
 */

import * as THREE from 'three';

export const AI_GRID_CHOKEPOINT_KINDS = [
  'hvdc_converter_hall',
  'liquid_cooling_chiller_bank',
  'subsea_cable_landing_station',
  'cable_branching_unit',
  'fiber_trench_junction_vault',
  'diesel_backup_genset_enclosure',
  'battery_megapack_array',
  'substation_autotransformer_yard',
  'gas_insulated_switchgear_bay',
  'microwave_relay_lattice_tower',
  'satcom_radome_cluster',
  'fiber_spool_repair_trailer',
  'thermal_plume_exhaust_stack',
  'perimeter_blast_wall_gate',
  'mobile_soc_command_van',
] as const;

export type AiGridChokepointKind = (typeof AI_GRID_CHOKEPOINT_KINDS)[number];

export interface AiGridChokepointAsset {
  kind: AiGridChokepointKind;
  group: THREE.Group;
  monumentalEligible: boolean;
  update: (t: number) => void;
  dispose: () => void;
}

const INK_HEX = 0x0b1117;

function makeInkMat(): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({ color: INK_HEX });
}

function makeSolidMat(color: number, roughness = 0.72, metalness = 0.25): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function makeEmissiveMat(color: number, emissiveIntensity = 0.9): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity,
    roughness: 0.35,
    metalness: 0.15,
  });
}

function makeDecalMat(color: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

function addOutlinedBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  inkMat: THREE.LineBasicMaterial,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  const edges = new THREE.EdgesGeometry(geo, 22);
  const line = new THREE.LineSegments(edges, inkMat);
  mesh.add(line);
  parent.add(mesh);
  return mesh;
}

function addOutlinedCyl(
  parent: THREE.Group,
  rTop: number,
  rBot: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  inkMat: THREE.LineBasicMaterial,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  const edges = new THREE.EdgesGeometry(geo, 28);
  const line = new THREE.LineSegments(edges, inkMat);
  mesh.add(line);
  parent.add(mesh);
  return mesh;
}

function addGroundPad(
  parent: THREE.Group,
  w: number,
  d: number,
  color = 0x2a333c,
  stripeColor = 0xd9a13b,
): void {
  const padGeo = new THREE.PlaneGeometry(w, d);
  padGeo.rotateX(-Math.PI / 2);
  const pad = new THREE.Mesh(padGeo, makeDecalMat(color));
  pad.position.y = 0.01;
  parent.add(pad);

  const sGeo = new THREE.PlaneGeometry(w * 0.9, 0.14);
  sGeo.rotateX(-Math.PI / 2);
  const stripeMat = makeDecalMat(stripeColor);
  for (const sz of [-d * 0.42, d * 0.42]) {
    const s = new THREE.Mesh(sGeo, stripeMat);
    s.position.set(0, 0.015, sz);
    parent.add(s);
  }
}

export function createAiGridChokepointAsset(
  kind: AiGridChokepointKind,
  scale = 1,
): AiGridChokepointAsset {
  const group = new THREE.Group();
  group.name = `ai_grid_${kind}`;
  const ink = makeInkMat();
  const animHooks: Array<(t: number) => void> = [];
  let monumentalEligible = false;

  const steelDark = makeSolidMat(0x2d3741, 0.68, 0.4);
  const steelMid = makeSolidMat(0x52606d, 0.6, 0.35);
  const concrete = makeSolidMat(0x7c858e, 0.88, 0.05);
  const concreteDark = makeSolidMat(0x4b555f, 0.88, 0.06);
  const safetyAmber = makeSolidMat(0xd9922b, 0.55, 0.2);
  const hazardRed = makeSolidMat(0xc04639, 0.58, 0.18);
  const cableOrange = makeSolidMat(0xe06d22, 0.55, 0.2);
  const cyanGlow = makeEmissiveMat(0x38bdf8, 0.85);
  const amberGlow = makeEmissiveMat(0xffa62b, 0.85);

  switch (kind) {
    case 'hvdc_converter_hall': {
      monumentalEligible = true;
      addGroundPad(group, 11, 7);
      addOutlinedBox(group, 9.6, 4.2, 5.4, 0, 2.1, 0, concrete, ink);
      addOutlinedBox(group, 9.9, 0.35, 5.7, 0, 4.35, 0, steelDark, ink);
      // Valve hall louvers & busbar gantry (+X output)
      for (let i = -3.4; i <= 3.4; i += 1.7) {
        addOutlinedBox(group, 0.9, 2.1, 0.18, i, 2.4, 2.74, steelDark, ink);
        addOutlinedBox(group, 0.9, 2.1, 0.18, i, 2.4, -2.74, steelDark, ink);
      }
      for (const bz of [-1.2, 0, 1.2]) {
        const bus = addOutlinedCyl(group, 0.11, 0.11, 2.4, 8, 5.3, 3.0, bz, safetyAmber, ink);
        bus.rotation.z = Math.PI / 2;
      }
      const beacon = addOutlinedCyl(group, 0.14, 0.14, 0.3, 8, -4.3, 4.7, 2.2, amberGlow, ink);
      animHooks.push((t) => {
        beacon.scale.y = 0.8 + 0.35 * Math.sin(t * 4.2);
      });
      break;
    }

    case 'liquid_cooling_chiller_bank': {
      addGroundPad(group, 7.6, 4.4);
      addOutlinedBox(group, 6.8, 0.35, 3.2, 0, 0.175, 0, concreteDark, ink);
      for (const cx of [-2.1, 0, 2.1]) {
        addOutlinedBox(group, 1.7, 2.0, 2.6, cx, 1.35, 0, steelMid, ink);
        const fan = addOutlinedCyl(group, 0.62, 0.62, 0.18, 12, cx, 2.42, 0, steelDark, ink);
        const blade = addOutlinedBox(group, 1.05, 0.08, 0.16, 0, 0.1, 0, cyanGlow, ink);
        fan.add(blade);
        animHooks.push((t) => {
          fan.rotation.y = t * 6.5 + cx;
        });
      }
      // Header pipe along +X
      const pipe = addOutlinedCyl(group, 0.18, 0.18, 6.9, 10, 0, 0.9, 1.48, steelDark, ink);
      pipe.rotation.z = Math.PI / 2;
      break;
    }

    case 'subsea_cable_landing_station': {
      monumentalEligible = true;
      addGroundPad(group, 10.5, 6.8);
      addOutlinedBox(group, 7.8, 3.1, 5.2, -0.6, 1.55, 0, concrete, ink);
      addOutlinedBox(group, 8.2, 0.32, 5.6, -0.6, 3.26, 0, steelDark, ink);
      // Armored beach-manhole conduit exiting +X toward shoreline
      addOutlinedBox(group, 1.8, 1.1, 2.2, 4.0, 0.55, 0, concreteDark, ink);
      for (const bz of [-0.55, 0, 0.55]) {
        const duct = addOutlinedCyl(group, 0.14, 0.14, 2.8, 8, 5.2, 0.25, bz, cableOrange, ink);
        duct.rotation.z = Math.PI / 2;
      }
      addOutlinedBox(group, 0.2, 0.7, 1.4, 3.35, 1.9, 0, cyanGlow, ink);
      break;
    }

    case 'cable_branching_unit': {
      addGroundPad(group, 4.8, 3.2, 0x1d2b36, 0x38bdf8);
      const hull = addOutlinedCyl(group, 0.58, 0.58, 2.8, 10, 0, 0.62, 0, safetyAmber, ink);
      hull.rotation.z = Math.PI / 2;
      // Y-branch armored boots
      for (const ang of [-0.45, 0.45]) {
        const arm = addOutlinedCyl(group, 0.16, 0.22, 1.3, 8, 1.65, 0.42, ang * 1.1, steelDark, ink);
        arm.rotation.z = Math.PI / 2;
        arm.rotation.y = ang;
      }
      const trunk = addOutlinedCyl(group, 0.18, 0.24, 1.2, 8, -1.75, 0.42, 0, cableOrange, ink);
      trunk.rotation.z = Math.PI / 2;
      break;
    }

    case 'fiber_trench_junction_vault': {
      addGroundPad(group, 4.2, 3.0);
      addOutlinedBox(group, 2.8, 0.5, 1.9, 0, 0.25, 0, concrete, ink);
      addOutlinedBox(group, 2.4, 0.14, 1.5, 0, 0.56, 0, steelDark, ink);
      for (const mx of [-0.7, 0.7]) {
        addOutlinedBox(group, 0.16, 0.95, 0.16, mx, 0.475, 1.18, cableOrange, ink);
      }
      addOutlinedBox(group, 0.35, 0.28, 0.28, 0, 0.68, -0.5, amberGlow, ink);
      break;
    }

    case 'diesel_backup_genset_enclosure': {
      addGroundPad(group, 6.2, 3.2);
      addOutlinedBox(group, 5.2, 2.15, 2.1, 0, 1.075, 0, steelMid, ink);
      addOutlinedBox(group, 5.35, 0.18, 2.25, 0, 2.22, 0, steelDark, ink);
      // Exhaust muffler & vertical stack (+X)
      const muff = addOutlinedCyl(group, 0.24, 0.24, 1.6, 10, 1.1, 2.55, 0, steelDark, ink);
      muff.rotation.z = Math.PI / 2;
      addOutlinedCyl(group, 0.14, 0.16, 1.05, 8, 1.95, 3.05, 0, steelDark, ink);
      // Radiator grille front (+X)
      addOutlinedBox(group, 0.12, 1.4, 1.5, 2.62, 1.05, 0, concreteDark, ink);
      break;
    }

    case 'battery_megapack_array': {
      monumentalEligible = true;
      addGroundPad(group, 9.4, 5.6);
      for (const rz of [-1.4, 1.4]) {
        for (const cx of [-2.8, 0, 2.8]) {
          addOutlinedBox(group, 2.35, 2.15, 1.35, cx, 1.075, rz, steelMid, ink);
          addOutlinedBox(group, 2.0, 0.16, 0.08, cx, 1.78, rz + (rz > 0 ? 0.7 : -0.7), cyanGlow, ink);
        }
      }
      addOutlinedBox(group, 0.9, 1.6, 4.1, 4.05, 0.8, 0, steelDark, ink);
      break;
    }

    case 'substation_autotransformer_yard': {
      monumentalEligible = true;
      addGroundPad(group, 8.8, 6.2);
      addOutlinedBox(group, 4.2, 2.8, 2.8, 0, 1.4, 0, steelDark, ink);
      // Cooling fin banks on both sides
      for (const side of [-1, 1]) {
        for (const fx of [-1.2, 0, 1.2]) {
          addOutlinedBox(group, 0.8, 2.1, 0.65, fx, 1.25, side * 1.75, steelMid, ink);
        }
      }
      // Three HV ceramic bushings (+X/top)
      for (const bz of [-0.95, 0, 0.95]) {
        addOutlinedCyl(group, 0.12, 0.24, 1.85, 8, 1.25, 3.65, bz, safetyAmber, ink);
      }
      break;
    }

    case 'gas_insulated_switchgear_bay': {
      addGroundPad(group, 6.8, 3.8);
      for (const pz of [-0.95, 0, 0.95]) {
        const pipe = addOutlinedCyl(group, 0.26, 0.26, 5.4, 10, 0, 1.35, pz, steelMid, ink);
        pipe.rotation.z = Math.PI / 2;
        addOutlinedBox(group, 0.35, 1.2, 0.35, -1.6, 0.6, pz, steelDark, ink);
        addOutlinedBox(group, 0.35, 1.2, 0.35, 1.6, 0.6, pz, steelDark, ink);
      }
      addOutlinedBox(group, 0.85, 1.6, 3.1, 0, 1.35, 0, concreteDark, ink);
      break;
    }

    case 'microwave_relay_lattice_tower': {
      monumentalEligible = true;
      addGroundPad(group, 4.6, 4.6);
      // Tapered 4-post lattice core
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = addOutlinedBox(group, 0.18, 9.2, 0.18, sx * 0.72, 4.6, sz * 0.72, steelDark, ink);
          leg.rotation.z = sx * 0.08;
          leg.rotation.x = -sz * 0.08;
        }
      }
      for (const h of [2.4, 4.8, 7.2, 8.9]) {
        const w = 1.9 - h * 0.09;
        addOutlinedBox(group, w, 0.14, w, 0, h, 0, steelMid, ink);
      }
      // Twin parabolic microwave drums (+X facing)
      for (const dy of [6.8, 8.1]) {
        const dish = addOutlinedCyl(group, 0.55, 0.45, 0.35, 12, 0.68, dy, 0, concrete, ink);
        dish.rotation.z = Math.PI / 2;
      }
      const strobe = addOutlinedCyl(group, 0.1, 0.12, 0.32, 8, 0, 9.35, 0, hazardRed, ink);
      animHooks.push((t) => {
        strobe.visible = Math.sin(t * 5.0) > 0;
      });
      break;
    }

    case 'satcom_radome_cluster': {
      addGroundPad(group, 7.4, 4.4);
      const specs = [
        { x: -1.8, z: -0.6, r: 1.05, h: 1.2 },
        { x: 0.4, z: 0.4, r: 1.45, h: 1.65 },
        { x: 2.3, z: -0.7, r: 0.85, h: 1.0 },
      ];
      for (const s of specs) {
        addOutlinedCyl(group, s.r * 0.72, s.r * 0.82, s.h, 10, s.x, s.h / 2, s.z, concreteDark, ink);
        const geo = new THREE.SphereGeometry(s.r, 12, 10);
        const mesh = new THREE.Mesh(geo, concrete);
        mesh.position.set(s.x, s.h + s.r * 0.72, s.z);
        mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 24), ink));
        group.add(mesh);
      }
      break;
    }

    case 'fiber_spool_repair_trailer': {
      addGroundPad(group, 4.8, 2.8);
      // Chassis flatbed (+X tow tongue)
      addOutlinedBox(group, 3.1, 0.25, 1.85, -0.35, 0.62, 0, steelDark, ink);
      addOutlinedBox(group, 1.1, 0.12, 0.18, 1.65, 0.56, 0, steelDark, ink);
      for (const sz of [-0.95, 0.95]) {
        const w = addOutlinedCyl(group, 0.42, 0.42, 0.26, 12, -0.35, 0.42, sz, steelDark, ink);
        w.rotation.x = Math.PI / 2;
      }
      // Large orange fiber drum
      const spool = addOutlinedCyl(group, 0.85, 0.85, 1.1, 14, -0.45, 1.55, 0, cableOrange, ink);
      spool.rotation.x = Math.PI / 2;
      animHooks.push((t) => {
        spool.rotation.y = Math.sin(t * 0.8) * 0.08;
      });
      break;
    }

    case 'thermal_plume_exhaust_stack': {
      addGroundPad(group, 4.2, 4.2);
      addOutlinedBox(group, 2.4, 0.9, 2.4, 0, 0.45, 0, concreteDark, ink);
      addOutlinedCyl(group, 0.65, 0.95, 6.2, 12, 0, 4.0, 0, concrete, ink);
      addOutlinedCyl(group, 0.72, 0.72, 0.65, 12, 0, 6.25, 0, hazardRed, ink);
      addOutlinedCyl(group, 0.74, 0.74, 0.45, 12, 0, 5.45, 0, safetyAmber, ink);
      break;
    }

    case 'perimeter_blast_wall_gate': {
      addGroundPad(group, 7.6, 3.6);
      // Flanking T-wall bastions
      for (const sz of [-2.4, 2.4]) {
        addOutlinedBox(group, 1.1, 2.6, 2.2, 0, 1.3, sz, concrete, ink);
      }
      // Sliding armored gate leaf (+X approach)
      const gate = addOutlinedBox(group, 0.32, 2.2, 2.75, 0, 1.1, 0, steelDark, ink);
      addOutlinedBox(group, 0.38, 0.28, 2.75, 0, 1.65, 0, safetyAmber, ink);
      animHooks.push((t) => {
        gate.position.z = Math.max(0, Math.sin(t * 0.9)) * 1.1;
      });
      break;
    }

    case 'mobile_soc_command_van': {
      addGroundPad(group, 6.0, 3.0);
      // Box van body (+X cab)
      addOutlinedBox(group, 3.4, 1.85, 2.0, -0.75, 1.55, 0, steelDark, ink);
      addOutlinedBox(group, 1.35, 1.3, 1.9, 1.55, 1.25, 0, steelMid, ink);
      // Windshield visor
      addOutlinedBox(group, 0.14, 0.55, 1.65, 2.22, 1.5, 0, cyanGlow, ink);
      for (const wx of [-1.6, -0.45, 1.45]) {
        for (const wz of [-1.02, 1.02]) {
          const wh = addOutlinedCyl(group, 0.42, 0.42, 0.26, 12, wx, 0.42, wz, steelDark, ink);
          wh.rotation.x = Math.PI / 2;
        }
      }
      // Roof mast
      const mast = addOutlinedCyl(group, 0.05, 0.07, 1.8, 8, -1.6, 3.35, 0.5, safetyAmber, ink);
      const dish = addOutlinedBox(group, 0.75, 0.42, 0.12, 0, 0.85, 0, concrete, ink);
      mast.add(dish);
      animHooks.push((t) => {
        mast.rotation.y = t * 1.1;
      });
      break;
    }
  }

  if (scale !== 1) {
    group.scale.setScalar(scale);
  }

  return {
    kind,
    group,
    monumentalEligible,
    update: (t: number) => {
      for (const fn of animHooks) fn(t);
    },
    dispose: () => {
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose?.();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) m?.dispose?.();
        }
        const line = obj as THREE.LineSegments;
        if (line.isLineSegments) {
          line.geometry?.dispose?.();
        }
      });
      ink.dispose();
    },
  };
}
