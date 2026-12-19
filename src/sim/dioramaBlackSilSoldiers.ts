/**
 * dioramaBlackSilSoldiers.ts
 * Matte-black cel-ink tactical soldiers with crisp swappable gear
 * (no goofy faces — solid #11151b body + sharp armor/helmet/weapon silhouettes)
 * + deterministic transport-drop spawn trajectories (planes/IFVs, never popping from nowhere!).
 */

import * as THREE from 'three';
import type { Vec3 } from './dioramaCollisionAndPhysics';

export type TacticalHelmetKind = 'ops_core' | 'nvg_quad' | 'ww1_brodie' | 'ww2_m1' | 'scifi_visor';
export type TacticalWeaponKind = 'rifle' | 'lmg' | 'sniper' | 'rpg' | 'rail_carbine';

export interface BlackSoldierRig {
  group: THREE.Group;
  torso: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  weaponPivot: THREE.Group;
  muzzlePoint: THREE.Object3D;
  dispose: () => void;
}

export function createBlackSilSoldier(options?: {
  factionAccentHex?: number;
  helmet?: TacticalHelmetKind;
  weapon?: TacticalWeaponKind;
  hasPlateCarrier?: boolean;
  hasRadioPack?: boolean;
  inkHex?: number;
}): BlackSoldierRig {
  const accent = options?.factionAccentHex ?? 0x38bdf8;
  const helmet = options?.helmet ?? 'ops_core';
  const weapon = options?.weapon ?? 'rifle';
  const ink = options?.inkHex ?? 0x05070a;
  const bodyColor = 0x11151b;
  const gearColor = 0x26303c;

  const group = new THREE.Group();
  const torso = new THREE.Group();
  torso.position.y = 0.85;
  group.add(torso);

  const disposables: Array<{ dispose: () => void }> = [];
  const makeBox = (w: number, h: number, d: number, color: number) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshToonMaterial({ color });
    const m = new THREE.Mesh(geo, mat);
    const eGeo = new THREE.EdgesGeometry(geo, 22);
    const eMat = new THREE.LineBasicMaterial({ color: ink });
    m.add(new THREE.LineSegments(eGeo, eMat));
    disposables.push(geo, mat, eGeo, eMat);
    return m;
  };

  // Legs (articulated at hip)
  const leftLeg = makeBox(0.18, 0.72, 0.2, bodyColor);
  leftLeg.position.set(0, 0.36, 0.14);
  group.add(leftLeg);

  const rightLeg = makeBox(0.18, 0.72, 0.2, bodyColor);
  rightLeg.position.set(0, 0.36, -0.14);
  group.add(rightLeg);

  // Core torso + crisp plate carrier + shoulder accent stripes
  const chest = makeBox(0.32, 0.62, 0.48, bodyColor);
  chest.position.y = 0.28;
  torso.add(chest);

  if (options?.hasPlateCarrier !== false) {
    const vest = makeBox(0.37, 0.42, 0.42, gearColor);
    vest.position.set(0.02, 0.30, 0);
    torso.add(vest);
    const stripe = makeBox(0.38, 0.07, 0.50, accent);
    stripe.position.set(0.02, 0.46, 0);
    torso.add(stripe);
  }

  if (options?.hasRadioPack) {
    const pack = makeBox(0.18, 0.42, 0.34, gearColor);
    pack.position.set(-0.24, 0.32, 0);
    torso.add(pack);
    const ant = makeBox(0.03, 0.55, 0.03, 0x94a3b8);
    ant.position.set(-0.26, 0.74, -0.1);
    torso.add(ant);
  }

  // Head (pure matte black, zero face) + swappable helmet
  const head = makeBox(0.24, 0.26, 0.24, bodyColor);
  head.position.set(0.02, 0.74, 0);
  torso.add(head);

  if (helmet === 'ww1_brodie') {
    const brim = makeBox(0.46, 0.05, 0.46, 0x4b4437);
    brim.position.set(0.02, 0.85, 0);
    torso.add(brim);
    const dome = makeBox(0.28, 0.14, 0.28, 0x4b4437);
    dome.position.set(0.02, 0.91, 0);
    torso.add(dome);
  } else if (helmet === 'scifi_visor') {
    const helm = makeBox(0.30, 0.28, 0.30, gearColor);
    helm.position.set(0.03, 0.78, 0);
    torso.add(helm);
    const visor = makeBox(0.08, 0.10, 0.26, accent);
    visor.position.set(0.17, 0.77, 0);
    torso.add(visor);
  } else {
    const helm = makeBox(0.29, 0.18, 0.29, gearColor);
    helm.position.set(0.02, 0.84, 0);
    torso.add(helm);
    if (helmet === 'nvg_quad') {
      const nvg = makeBox(0.14, 0.08, 0.22, 0x10b981);
      nvg.position.set(0.2, 0.81, 0);
      torso.add(nvg);
    }
  }

  // Crisp weapon pivot (+X forward)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.12, 0.34, 0.26);
  torso.add(weaponPivot);

  const wLen =
    weapon === 'sniper' ? 1.25 : weapon === 'rpg' ? 1.15 : weapon === 'lmg' ? 0.98 : 0.78;
  const wColor = weapon === 'rail_carbine' ? accent : 0x1f2937;
  const wMesh = makeBox(wLen, weapon === 'rpg' ? 0.11 : 0.09, 0.08, wColor);
  wMesh.position.set(wLen * 0.42, 0, 0);
  weaponPivot.add(wMesh);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(wLen * 0.92, 0, 0);
  weaponPivot.add(muzzlePoint);

  return {
    group,
    torso,
    leftLeg,
    rightLeg,
    weaponPivot,
    muzzlePoint,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export type SoldierActionPose = 'march' | 'sprint' | 'crouch_cover' | 'fire_burst' | 'drop_in';

/** Deterministic f(t) pose updater for matte-black tactical soldiers. */
export function updateBlackSilSoldierPose(
  rig: BlackSoldierRig,
  pose: SoldierActionPose,
  localT: number,
  phaseOffset = 0,
): void {
  const ph = localT * (pose === 'sprint' ? 13.5 : 8.2) + phaseOffset;
  if (pose === 'march' || pose === 'sprint') {
    const swing = pose === 'sprint' ? 0.58 : 0.36;
    rig.leftLeg.rotation.z = Math.sin(ph) * swing;
    rig.rightLeg.rotation.z = -Math.sin(ph) * swing;
    rig.torso.position.y = 0.85 + Math.abs(Math.cos(ph)) * 0.06;
    rig.torso.rotation.z = pose === 'sprint' ? -0.18 : -0.06;
    rig.weaponPivot.position.x = 0.12;
  } else if (pose === 'crouch_cover') {
    rig.leftLeg.rotation.z = 0.55;
    rig.rightLeg.rotation.z = -0.35;
    rig.torso.position.y = 0.56;
    rig.torso.rotation.z = -0.22;
    rig.weaponPivot.position.x = 0.16;
  } else if (pose === 'fire_burst') {
    const recoil = Math.max(0, Math.sin(localT * 38 + phaseOffset)) * 0.07;
    rig.leftLeg.rotation.z = 0.15;
    rig.rightLeg.rotation.z = -0.15;
    rig.torso.position.y = 0.80;
    rig.torso.rotation.z = -0.08 + recoil * 0.6;
    rig.weaponPivot.position.x = 0.12 - recoil;
  } else {
    // drop_in (exiting plane/IFV with braced knees)
    rig.leftLeg.rotation.z = 0.3;
    rig.rightLeg.rotation.z = 0.2;
    rig.torso.position.y = 0.78;
    rig.torso.rotation.z = -0.1;
  }
}

/**
 * Transport-exit deployment trajectory so soldiers NEVER spawn out of nowhere:
 * stays stowed inside carrier until `dropSec`, then glides down/out to `landingPos`.
 */
export function evalTransportExitSpawn(params: {
  t: number;
  dropSec: number;
  landSec: number;
  getCarrierPos: (time: number) => Vec3;
  landingPos: Vec3;
}): { pos: Vec3; visible: boolean; landed: boolean } {
  const { t, dropSec, landSec, getCarrierPos, landingPos } = params;
  if (t < dropSec) {
    return { pos: getCarrierPos(t), visible: false, landed: false };
  }
  if (t >= landSec) {
    return { pos: landingPos, visible: true, landed: true };
  }
  const u = (t - dropSec) / Math.max(0.1, landSec - dropSec);
  const start = getCarrierPos(dropSec);
  const ease = 1 - Math.pow(1 - u, 2.0);
  const sway = Math.sin(u * Math.PI * 3.0) * (1 - u) * 0.45;
  return {
    pos: {
      x: start.x + (landingPos.x - start.x) * ease + sway,
      y: start.y + (landingPos.y - start.y) * Math.pow(u, 1.3),
      z: start.z + (landingPos.z - start.z) * ease,
    },
    visible: true,
    landed: false,
  };
}
