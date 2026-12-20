/**
 * dioramaAiGridChokepoint15.ts (v52 — Polished Hard-Surface Cel-Ink)
 * 15 modular procedural hard-surface assets for AI compute campuses,
 * subsea-cable landing stations, HVDC power chokepoints, and field C2.
 *
 * Conventions: pure f(t) deterministic (zero Math.random()), +X forward,
 * y = 0 flush grounding, #0b1117 cel-ink outlines, polygonOffset decals.
 */

import * as THREE from 'three';
import {
  addCelMesh,
  addCelPad,
  addPolishedWheels,
  applyChassisSuspension,
  createBeveledBoxGeo,
  createSideExtrudeProfile,
  disposePolishedGroup,
  evalBeaconPulse,
  makeInkMat,
  makeToonMat,
} from './dioramaPolishKit';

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

export function createAiGridChokepointAsset(
  kind: AiGridChokepointKind,
  scale = 1,
): AiGridChokepointAsset {
  const group = new THREE.Group();
  group.name = `ai_grid_${kind}`;
  const ink = makeInkMat(0x0b1117, 0.94);
  const animHooks: Array<(t: number) => void> = [];
  let monumentalEligible = false;

  const steelDark = makeToonMat(0x2a3440);
  const steelMid = makeToonMat(0x526170);
  const concrete = makeToonMat(0x808993);
  const concreteDark = makeToonMat(0x4b555f);
  const safetyAmber = makeToonMat(0xd9922b);
  const hazardRed = makeToonMat(0xc04639);
  const cableOrange = makeToonMat(0xe06d22);
  const cyanGlow = makeToonMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.15 });
  const amberGlow = makeToonMat(0xffa62b, { emissive: 0xffa62b, emissiveIntensity: 1.15 });

  switch (kind) {
    case 'hvdc_converter_hall': {
      monumentalEligible = true;
      addCelPad(group, 11.2, 7.2, 0x2a333c, ink, 0xd9a13b);
      addCelMesh(group, createBeveledBoxGeo(9.65, 4.25, 5.45, 0.09), concrete, ink, { y: 2.125 });
      addCelMesh(group, createBeveledBoxGeo(9.98, 0.38, 5.78, 0.06), steelDark, ink, { y: 4.38 });
      for (let i = -3.4; i <= 3.4; i += 1.7) {
        addCelMesh(group, createBeveledBoxGeo(0.94, 2.15, 0.22, 0.03), steelDark, ink, { x: i, y: 2.4, z: 2.74 });
        addCelMesh(group, createBeveledBoxGeo(0.94, 2.15, 0.22, 0.03), steelDark, ink, { x: i, y: 2.4, z: -2.74 });
      }
      for (const bz of [-1.2, 0, 1.2]) {
        addCelMesh(group, new THREE.CylinderGeometry(0.11, 0.11, 2.45, 8), safetyAmber, ink, { x: 5.3, y: 3.0, z: bz, rz: Math.PI / 2 });
      }
      const beacon = addCelMesh(group, new THREE.CylinderGeometry(0.14, 0.16, 0.34, 8), amberGlow, ink, { x: -4.3, y: 4.74, z: 2.2, edgeDeg: 45 });
      animHooks.push((t) => {
        beacon.scale.y = 0.8 + evalBeaconPulse(t, 4.2) * 0.4;
      });
      break;
    }

    case 'liquid_cooling_chiller_bank': {
      addCelPad(group, 7.8, 4.6, 0x2a333c, ink, 0x38bdf8);
      addCelMesh(group, createBeveledBoxGeo(6.9, 0.36, 3.25, 0.05), concreteDark, ink, { y: 0.18 });
      for (const cx of [-2.1, 0, 2.1]) {
        addCelMesh(group, createBeveledBoxGeo(1.74, 2.04, 2.64, 0.06), steelMid, ink, { x: cx, y: 1.38 });
        // Recessed louver panels
        addCelMesh(group, createBeveledBoxGeo(1.36, 1.15, 0.1, 0.015), steelDark, ink, { x: cx, y: 1.3, z: 1.34 });
        addCelMesh(group, new THREE.CylinderGeometry(0.64, 0.68, 0.2, 12), steelDark, ink, { x: cx, y: 2.46 });
        const fan = new THREE.Group();
        fan.position.set(cx, 2.54, 0);
        addCelMesh(fan, createBeveledBoxGeo(1.08, 0.08, 0.18, 0.02), cyanGlow, ink, { edgeDeg: 50 });
        addCelMesh(fan, createBeveledBoxGeo(0.18, 0.08, 1.08, 0.02), cyanGlow, ink, { edgeDeg: 50 });
        group.add(fan);
        animHooks.push((t) => {
          fan.rotation.y = t * 6.5 + cx;
        });
      }
      addCelMesh(group, new THREE.CylinderGeometry(0.19, 0.19, 6.95, 10), steelDark, ink, { y: 0.9, z: 1.48, rz: Math.PI / 2 });
      break;
    }

    case 'subsea_cable_landing_station': {
      monumentalEligible = true;
      addCelPad(group, 10.6, 6.9, 0x2a333c, ink, 0xd9a13b);
      addCelMesh(group, createBeveledBoxGeo(7.85, 3.14, 5.25, 0.08), concrete, ink, { x: -0.6, y: 1.57 });
      addCelMesh(group, createBeveledBoxGeo(8.28, 0.34, 5.68, 0.06), steelDark, ink, { x: -0.6, y: 3.28 });
      addCelMesh(group, createBeveledBoxGeo(1.85, 1.12, 2.24, 0.06), concreteDark, ink, { x: 4.0, y: 0.56 });
      for (const bz of [-0.55, 0, 0.55]) {
        addCelMesh(group, new THREE.CylinderGeometry(0.14, 0.14, 2.85, 8), cableOrange, ink, { x: 5.2, y: 0.25, z: bz, rz: Math.PI / 2 });
      }
      addCelMesh(group, new THREE.BoxGeometry(0.2, 0.72, 1.44), cyanGlow, ink, { x: 3.35, y: 1.9, edgeDeg: 55 });
      break;
    }

    case 'cable_branching_unit': {
      addCelPad(group, 4.9, 3.3, 0x1d2b36, ink, 0x38bdf8);
      addCelMesh(group, new THREE.CylinderGeometry(0.6, 0.6, 2.85, 12), safetyAmber, ink, { y: 0.62, rz: Math.PI / 2 });
      for (const ang of [-0.45, 0.45]) {
        addCelMesh(group, new THREE.CylinderGeometry(0.16, 0.23, 1.32, 8), steelDark, ink, { x: 1.65, y: 0.42, z: ang * 1.1, ry: ang, rz: Math.PI / 2 });
      }
      addCelMesh(group, new THREE.CylinderGeometry(0.18, 0.25, 1.24, 8), cableOrange, ink, { x: -1.75, y: 0.42, rz: Math.PI / 2 });
      break;
    }

    case 'fiber_trench_junction_vault': {
      addCelPad(group, 4.3, 3.1, 0x2a333c, ink, 0xd9a13b);
      addCelMesh(group, createBeveledBoxGeo(2.85, 0.52, 1.95, 0.05), concrete, ink, { y: 0.26 });
      addCelMesh(group, createBeveledBoxGeo(2.45, 0.16, 1.55, 0.03), steelDark, ink, { y: 0.56 });
      for (const mx of [-0.7, 0.7]) {
        addCelMesh(group, createBeveledBoxGeo(0.17, 0.96, 0.17, 0.02), cableOrange, ink, { x: mx, y: 0.48, z: 1.18 });
      }
      addCelMesh(group, new THREE.BoxGeometry(0.36, 0.28, 0.28), amberGlow, ink, { y: 0.68, z: -0.5, edgeDeg: 50 });
      break;
    }

    case 'diesel_backup_genset_enclosure': {
      addCelPad(group, 6.4, 3.4, 0x2a333c, ink, 0xd9a13b);
      addCelMesh(group, createBeveledBoxGeo(5.26, 2.18, 2.14, 0.07), steelMid, ink, { y: 1.09 });
      addCelMesh(group, createBeveledBoxGeo(5.4, 0.2, 2.28, 0.04), steelDark, ink, { y: 2.24 });
      addCelMesh(group, new THREE.CylinderGeometry(0.25, 0.25, 1.65, 10), steelDark, ink, { x: 1.1, y: 2.58, rz: Math.PI / 2 });
      addCelMesh(group, new THREE.CylinderGeometry(0.14, 0.17, 1.08, 8), steelDark, ink, { x: 1.95, y: 3.08 });
      addCelMesh(group, createBeveledBoxGeo(0.14, 1.44, 1.54, 0.025), concreteDark, ink, { x: 2.64, y: 1.06 });
      const fan = new THREE.Group();
      fan.position.set(2.72, 1.06, 0);
      addCelMesh(fan, createBeveledBoxGeo(0.05, 1.1, 0.16, 0.01), safetyAmber, ink);
      addCelMesh(fan, createBeveledBoxGeo(0.05, 0.16, 1.1, 0.01), safetyAmber, ink);
      group.add(fan);
      animHooks.push((t) => { fan.rotation.x = t * 5.8; });
      break;
    }

    case 'battery_megapack_array': {
      monumentalEligible = true;
      addCelPad(group, 9.6, 5.8, 0x2a333c, ink, 0x38bdf8);
      for (const rz of [-1.4, 1.4]) {
        for (const cx of [-2.8, 0, 2.8]) {
          addCelMesh(group, createBeveledBoxGeo(2.38, 2.18, 1.38, 0.06), steelMid, ink, { x: cx, y: 1.09, z: rz });
          addCelMesh(group, new THREE.BoxGeometry(2.02, 0.17, 0.09), cyanGlow, ink, { x: cx, y: 1.78, z: rz + (rz > 0 ? 0.71 : -0.71), edgeDeg: 55 });
        }
      }
      addCelMesh(group, createBeveledBoxGeo(0.94, 1.64, 4.14, 0.05), steelDark, ink, { x: 4.05, y: 0.82 });
      break;
    }

    case 'substation_autotransformer_yard': {
      monumentalEligible = true;
      addCelPad(group, 9.0, 6.4, 0x2a333c, ink, 0xd9a13b);
      addCelMesh(group, createBeveledBoxGeo(4.26, 2.85, 2.85, 0.08), steelDark, ink, { y: 1.425 });
      for (const side of [-1, 1]) {
        for (const fx of [-1.2, 0, 1.2]) {
          addCelMesh(group, createBeveledBoxGeo(0.82, 2.14, 0.68, 0.04), steelMid, ink, { x: fx, y: 1.26, z: side * 1.76 });
        }
      }
      for (const bz of [-0.95, 0, 0.95]) {
        addCelMesh(group, new THREE.CylinderGeometry(0.12, 0.25, 1.88, 8), safetyAmber, ink, { x: 1.25, y: 3.68, z: bz });
      }
      break;
    }

    case 'gas_insulated_switchgear_bay': {
      addCelPad(group, 7.0, 4.0, 0x2a333c, ink, 0xd9a13b);
      for (const pz of [-0.95, 0, 0.95]) {
        addCelMesh(group, new THREE.CylinderGeometry(0.27, 0.27, 5.45, 10), steelMid, ink, { y: 1.36, z: pz, rz: Math.PI / 2 });
        addCelMesh(group, createBeveledBoxGeo(0.36, 1.22, 0.36, 0.03), steelDark, ink, { x: -1.6, y: 0.61, z: pz });
        addCelMesh(group, createBeveledBoxGeo(0.36, 1.22, 0.36, 0.03), steelDark, ink, { x: 1.6, y: 0.61, z: pz });
      }
      addCelMesh(group, createBeveledBoxGeo(0.88, 1.64, 3.15, 0.05), concreteDark, ink, { y: 1.36 });
      break;
    }

    case 'microwave_relay_lattice_tower': {
      monumentalEligible = true;
      addCelPad(group, 4.8, 4.8, 0x2a333c, ink, 0xd9a13b);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addCelMesh(group, createBeveledBoxGeo(0.2, 9.2, 0.2, 0.02), steelDark, ink, {
            x: sx * 0.72,
            y: 4.6,
            z: sz * 0.72,
            rx: -sz * 0.08,
            rz: sx * 0.08,
          });
        }
      }
      for (const h of [2.4, 4.8, 7.2, 8.9]) {
        const w = 1.92 - h * 0.09;
        addCelMesh(group, createBeveledBoxGeo(w, 0.16, w, 0.02), steelMid, ink, { y: h });
      }
      for (const dy of [6.8, 8.1]) {
        addCelMesh(group, new THREE.CylinderGeometry(0.56, 0.46, 0.36, 12), concrete, ink, { x: 0.68, y: dy, rz: Math.PI / 2 });
      }
      const strobe = addCelMesh(group, new THREE.CylinderGeometry(0.11, 0.13, 0.34, 8), hazardRed, ink, { y: 9.38, edgeDeg: 45 });
      animHooks.push((t) => { strobe.scale.setScalar(0.85 + evalBeaconPulse(t, 5.2) * 0.35); });
      break;
    }

    case 'satcom_radome_cluster': {
      addCelPad(group, 7.6, 4.6, 0x2a333c, ink, 0x38bdf8);
      for (const s of [
        { x: -1.8, z: -0.6, r: 1.05, h: 1.2 },
        { x: 0.4, z: 0.4, r: 1.45, h: 1.65 },
        { x: 2.3, z: -0.7, r: 0.85, h: 1.0 },
      ]) {
        addCelMesh(group, new THREE.CylinderGeometry(s.r * 0.72, s.r * 0.82, s.h, 10), concreteDark, ink, { x: s.x, y: s.h / 2, z: s.z });
        addCelMesh(group, new THREE.IcosahedronGeometry(s.r, 1), concrete, ink, { x: s.x, y: s.h + s.r * 0.72, z: s.z, edgeDeg: 22 });
      }
      break;
    }

    case 'fiber_spool_repair_trailer': {
      addCelPad(group, 5.0, 3.0, 0x2a333c, ink, 0xd9a13b);
      const wheels = addPolishedWheels(group, [-0.35], 0.96, 0.42, 0.28, steelDark, concrete, ink);
      addCelMesh(group, createBeveledBoxGeo(3.15, 0.26, 1.88, 0.04), steelDark, ink, { x: -0.35, y: 0.62 });
      addCelMesh(group, createBeveledBoxGeo(1.12, 0.14, 0.2, 0.02), steelDark, ink, { x: 1.65, y: 0.56 });
      const spool = addCelMesh(group, new THREE.CylinderGeometry(0.86, 0.86, 1.12, 14), cableOrange, ink, { x: -0.45, y: 1.56, rx: Math.PI / 2 });
      animHooks.push((t) => {
        spool.rotation.y = Math.sin(t * 0.8) * 0.08;
        wheels.update(t, 0.6);
      });
      break;
    }

    case 'thermal_plume_exhaust_stack': {
      addCelPad(group, 4.4, 4.4, 0x2a333c, ink, 0xd9a13b);
      addCelMesh(group, createBeveledBoxGeo(2.46, 0.92, 2.46, 0.06), concreteDark, ink, { y: 0.46 });
      addCelMesh(group, new THREE.CylinderGeometry(0.66, 0.96, 6.24, 12), concrete, ink, { y: 4.02 });
      addCelMesh(group, new THREE.CylinderGeometry(0.74, 0.74, 0.66, 12), hazardRed, ink, { y: 6.28 });
      addCelMesh(group, new THREE.CylinderGeometry(0.76, 0.76, 0.46, 12), safetyAmber, ink, { y: 5.48 });
      // Subtle rising cel-ink plume puffs
      const puffs: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        puffs.push(addCelMesh(group, new THREE.DodecahedronGeometry(0.45 + i * 0.12, 0), concrete, ink, { y: 7.4 + i * 0.8, edgeDeg: 36, excludeFromBounds: true }));
      }
      animHooks.push((t) => {
        for (let i = 0; i < puffs.length; i++) {
          const u = ((t * 0.35 + i / 3) % 1);
          puffs[i].position.set(u * 0.55, 7.2 + u * 2.8, Math.sin(u * 6 + i) * 0.18);
          puffs[i].scale.setScalar(0.5 + u * 0.95);
        }
      });
      break;
    }

    case 'perimeter_blast_wall_gate': {
      addCelPad(group, 7.8, 3.8, 0x2a333c, ink, 0xd9a13b);
      for (const sz of [-2.4, 2.4]) {
        addCelMesh(group, createBeveledBoxGeo(1.16, 2.64, 2.24, 0.06), concrete, ink, { y: 1.32, z: sz });
      }
      const gate = new THREE.Group();
      gate.position.set(0, 1.1, 0);
      addCelMesh(gate, createBeveledBoxGeo(0.34, 2.22, 2.78, 0.04), steelDark, ink);
      addCelMesh(gate, new THREE.BoxGeometry(0.4, 0.28, 2.78), safetyAmber, ink, { y: 0.55, edgeDeg: 45 });
      group.add(gate);
      animHooks.push((t) => {
        gate.position.z = Math.max(0, Math.sin(t * 0.9)) * 1.12;
      });
      break;
    }

    case 'mobile_soc_command_van': {
      addCelPad(group, 6.2, 3.2, 0x2a333c, ink, 0x38bdf8);
      const wheelRig = addPolishedWheels(group, [-1.6, -0.45, 1.45], 1.02, 0.42, 0.28, steelDark, steelMid, ink);
      const chassis = new THREE.Group();
      group.add(chassis);
      addCelMesh(chassis, createBeveledBoxGeo(3.46, 1.88, 2.04, 0.06), steelDark, ink, { x: -0.75, y: 1.56 });
      const cabGeo = createSideExtrudeProfile(
        [
          [0.9, 0.72],
          [2.22, 0.72],
          [2.32, 1.24],
          [1.98, 1.9],
          [0.9, 1.9],
        ],
        1.92,
        true,
      );
      addCelMesh(chassis, cabGeo, steelMid, ink, { edgeDeg: 22 });
      addCelMesh(chassis, new THREE.BoxGeometry(0.14, 0.52, 1.66), cyanGlow, ink, { x: 2.18, y: 1.54, rz: 0.42, edgeDeg: 45 });
      const mast = new THREE.Group();
      mast.position.set(-1.6, 2.5, 0.5);
      addCelMesh(mast, new THREE.CylinderGeometry(0.05, 0.075, 1.82, 8), safetyAmber, ink, { y: 0.9 });
      addCelMesh(mast, createBeveledBoxGeo(0.78, 0.44, 0.14, 0.03), concrete, ink, { y: 1.78 });
      chassis.add(mast);
      animHooks.push((t) => {
        applyChassisSuspension(chassis, t, 0.45, 0.9);
        mast.rotation.y = t * 1.2;
        wheelRig.update(t, 1.2);
      });
      break;
    }
  }

  if (scale !== 1) group.scale.setScalar(scale);

  return {
    kind,
    group,
    monumentalEligible,
    update: (t: number) => {
      for (const fn of animHooks) fn(t);
    },
    dispose: () => {
      disposePolishedGroup(group);
      ink.dispose();
    },
  };
}
