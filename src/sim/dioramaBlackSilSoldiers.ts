/**
 * dioramaBlackSilSoldiers.ts
 * Matte-black cel-ink tactical soldiers with crisp swappable gear
 * (no goofy faces — solid #11151b body + sharp armor/helmet/weapon silhouettes)
 * + deterministic transport-drop spawn trajectories (planes/IFVs, never popping from nowhere!).
 */

import * as THREE from 'three';
import type { Vec3 } from './dioramaCollisionAndPhysics';

export type TacticalHelmetKind =
  | 'ops_core'
  | 'nvg_quad'
  | 'ww1_brodie'
  | 'ww2_m1'
  | 'scifi_visor'
  | 'officer_cap'
  | 'boonie_hood'
  | 'para_helmet';
export type TacticalWeaponKind =
  | 'rifle'
  | 'lmg'
  | 'sniper'
  | 'rpg'
  | 'rail_carbine'
  | 'smg_officer'
  | 'para_carbine';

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
  uniformHex?: number;
  gearHex?: number;
  helmet?: TacticalHelmetKind;
  weapon?: TacticalWeaponKind;
  hasPlateCarrier?: boolean;
  hasRadioPack?: boolean;
  hasReservePack?: boolean;
  hasRpgPack?: boolean;
  inkHex?: number;
}): BlackSoldierRig {
  const accent = options?.factionAccentHex ?? 0x38bdf8;
  const helmet = options?.helmet ?? 'ops_core';
  const weapon = options?.weapon ?? 'rifle';
  const ink = options?.inkHex ?? 0x0b1117;
  const bodyColor = options?.uniformHex ?? 0x161d26;
  const gearColor = options?.gearHex ?? 0x2a3542;

  const group = new THREE.Group();
  const torso = new THREE.Group();
  torso.position.y = 0.78;
  group.add(torso);

  const disposables: Array<{ dispose: () => void }> = [];
  const makeBox = (
    w: number,
    h: number,
    d: number,
    color: number,
    role?: 'uniform' | 'gear' | 'accent' | 'band',
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshToonMaterial({ color });
    const m = new THREE.Mesh(geo, mat);
    if (role) m.userData.soldierPart = role;
    const eGeo = new THREE.EdgesGeometry(geo, 22);
    const eMat = new THREE.LineBasicMaterial({ color: ink });
    const edges = new THREE.LineSegments(eGeo, eMat);
    edges.userData.excludeFromBounds = true;
    m.add(edges);
    disposables.push(geo, mat, eGeo, eMat);
    return m;
  };

  // Pelvis / tactical belt hub bridging legs directly into the torso (ZERO floating gap!)
  const pelvis = makeBox(0.30, 0.18, 0.44, gearColor, 'gear');
  pelvis.position.set(0, 0.76, 0);
  group.add(pelvis);

  const buckle = makeBox(0.06, 0.09, 0.12, 0x4b5563);
  buckle.position.set(0.15, 0.76, 0);
  group.add(buckle);

  // Articulated hip-pivoted legs (origin centered at hip socket y=0.72, extending flush to boots y=0.0)
  const buildJointedLeg = (zOffset: number) => {
    const legRoot = makeBox(0.17, 0.36, 0.18, bodyColor, 'uniform');
    legRoot.position.set(0, 0.56, zOffset);
    // Knee cap collar bridging thigh to shin cleanly
    const knee = makeBox(0.16, 0.10, 0.16, gearColor, 'gear');
    knee.position.set(0.03, -0.18, 0);
    legRoot.add(knee);
    // Lower shin flush under knee
    const shin = makeBox(0.15, 0.32, 0.16, bodyColor, 'uniform');
    shin.position.set(0, -0.34, 0);
    legRoot.add(shin);
    // Grounded tactical boot seated flush at y=0
    const boot = makeBox(0.25, 0.12, 0.19, 0x0e1318);
    boot.position.set(0.05, -0.14, 0);
    shin.add(boot);
    group.add(legRoot);
    return legRoot;
  };

  const leftLeg = buildJointedLeg(0.13);
  const rightLeg = buildJointedLeg(-0.13);

  // Core torso + blocky shoulder arms (no uncanny fingers)
  const chest = makeBox(0.32, 0.62, 0.48, bodyColor, 'uniform');
  chest.position.y = 0.28;
  torso.add(chest);

  const leftArm = makeBox(0.14, 0.42, 0.13, bodyColor, 'uniform');
  leftArm.position.set(0.06, 0.32, -0.29);
  leftArm.rotation.z = 0.65;
  torso.add(leftArm);

  const rightArm = makeBox(0.14, 0.42, 0.13, bodyColor, 'uniform');
  rightArm.position.set(0.08, 0.34, 0.29);
  rightArm.rotation.z = 0.85;
  torso.add(rightArm);

  if (options?.hasPlateCarrier !== false) {
    const vest = makeBox(0.38, 0.42, 0.42, gearColor, 'gear');
    vest.position.set(0.02, 0.30, 0);
    torso.add(vest);
    const magPouch = makeBox(0.12, 0.14, 0.34, 0x1e2630);
    magPouch.position.set(0.2, 0.22, 0);
    torso.add(magPouch);
    const stripe = makeBox(0.39, 0.07, 0.52, accent, 'accent');
    stripe.position.set(0.02, 0.46, 0);
    torso.add(stripe);
  }

  // Officer chest binoculars + epaulettes
  if (helmet === 'officer_cap') {
    const bino = makeBox(0.12, 0.1, 0.22, 0x1e293b);
    bino.position.set(0.2, 0.38, 0);
    torso.add(bino);
    const epL = makeBox(0.14, 0.04, 0.12, 0xfacc15);
    epL.position.set(0.02, 0.6, -0.22);
    torso.add(epL);
    const epR = makeBox(0.14, 0.04, 0.12, 0xfacc15);
    epR.position.set(0.02, 0.6, 0.22);
    torso.add(epR);
  }

  // Role-specific backpacks
  if (options?.hasRadioPack) {
    const pack = makeBox(0.2, 0.44, 0.34, gearColor, 'gear');
    pack.position.set(-0.24, 0.32, 0);
    torso.add(pack);
    const radioTop = makeBox(0.12, 0.08, 0.26, 0x334155);
    radioTop.position.set(-0.24, 0.56, 0);
    torso.add(radioTop);
    const ant = makeBox(0.028, 0.72, 0.028, 0x94a3b8);
    ant.position.set(-0.26, 0.92, -0.1);
    torso.add(ant);
  } else if (options?.hasRpgPack) {
    const pack = makeBox(0.18, 0.4, 0.3, gearColor, 'gear');
    pack.position.set(-0.23, 0.32, 0);
    torso.add(pack);
    for (const tz of [-0.08, 0.08]) {
      const rTube = makeBox(0.09, 0.58, 0.09, 0x4b5548);
      rTube.position.set(-0.27, 0.42, tz);
      rTube.rotation.z = 0.14;
      torso.add(rTube);
    }
  } else if (options?.hasReservePack) {
    const backPack = makeBox(0.22, 0.46, 0.36, gearColor, 'gear');
    backPack.position.set(-0.24, 0.32, 0);
    torso.add(backPack);
    const reserve = makeBox(0.18, 0.2, 0.28, 0xd6d3d1);
    reserve.position.set(0.24, 0.18, 0);
    torso.add(reserve);
  }

  // Head (pure minimal cel-ink silhouette, zero eyes/noses/mouths)
  const head = makeBox(0.24, 0.25, 0.24, 0x11151b);
  head.position.set(0.02, 0.74, 0);
  torso.add(head);

  if (helmet === 'ww1_brodie') {
    const brim = makeBox(0.48, 0.05, 0.48, 0x5c5340);
    brim.position.set(0.02, 0.85, 0);
    torso.add(brim);
    const dome = makeBox(0.28, 0.14, 0.28, 0x5c5340);
    dome.position.set(0.02, 0.91, 0);
    torso.add(dome);
    const band = makeBox(0.3, 0.045, 0.3, accent, 'band');
    band.position.set(0.02, 0.87, 0);
    torso.add(band);
  } else if (helmet === 'officer_cap') {
    const crown = makeBox(0.32, 0.14, 0.32, gearColor, 'gear');
    crown.position.set(0.02, 0.89, 0);
    torso.add(crown);
    const visor = makeBox(0.18, 0.04, 0.26, 0x0b1117);
    visor.position.set(0.16, 0.82, 0);
    torso.add(visor);
    const band = makeBox(0.33, 0.045, 0.33, accent, 'band');
    band.position.set(0.02, 0.84, 0);
    torso.add(band);
  } else if (helmet === 'boonie_hood') {
    const hood = makeBox(0.31, 0.22, 0.31, gearColor, 'gear');
    hood.position.set(0.01, 0.82, 0);
    torso.add(hood);
    const brim = makeBox(0.42, 0.045, 0.42, gearColor, 'gear');
    brim.position.set(0.02, 0.83, 0);
    torso.add(brim);
    const band = makeBox(0.32, 0.04, 0.32, accent, 'band');
    band.position.set(0.01, 0.86, 0);
    torso.add(band);
  } else if (helmet === 'scifi_visor') {
    const helm = makeBox(0.31, 0.29, 0.31, gearColor, 'gear');
    helm.position.set(0.03, 0.78, 0);
    torso.add(helm);
    const visor = makeBox(0.08, 0.1, 0.26, accent, 'band');
    visor.position.set(0.18, 0.77, 0);
    torso.add(visor);
  } else if (helmet === 'para_helmet') {
    const helm = makeBox(0.32, 0.22, 0.32, gearColor, 'gear');
    helm.position.set(0.02, 0.84, 0);
    torso.add(helm);
    const goggle = makeBox(0.09, 0.08, 0.26, 0x94a3b8);
    goggle.position.set(0.17, 0.85, 0);
    torso.add(goggle);
    const band = makeBox(0.33, 0.045, 0.33, accent, 'band');
    band.position.set(0.02, 0.81, 0);
    torso.add(band);
  } else {
    const helm = makeBox(0.3, 0.19, 0.3, gearColor, 'gear');
    helm.position.set(0.02, 0.84, 0);
    torso.add(helm);
    const band = makeBox(0.31, 0.045, 0.31, accent, 'band');
    band.position.set(0.02, 0.8, 0);
    torso.add(band);
    if (helmet === 'nvg_quad') {
      const nvg = makeBox(0.14, 0.08, 0.22, 0x10b981);
      nvg.position.set(0.2, 0.81, 0);
      torso.add(nvg);
    }
  }

  // Distinct weapon silhouettes (+X forward)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.12, weapon === 'rpg' ? 0.56 : 0.35, 0.26);
  torso.add(weaponPivot);

  const wLen =
    weapon === 'sniper'
      ? 1.38
      : weapon === 'rpg'
        ? 1.24
        : weapon === 'lmg'
          ? 1.04
          : weapon === 'smg_officer'
            ? 0.56
            : weapon === 'para_carbine'
              ? 0.66
              : 0.82;
  const wColor = weapon === 'rail_carbine' ? accent : 0x1f2937;
  const wMesh = makeBox(
    wLen,
    weapon === 'rpg' ? 0.12 : weapon === 'lmg' ? 0.11 : 0.09,
    weapon === 'rpg' ? 0.12 : 0.085,
    wColor,
    weapon === 'rail_carbine' ? 'accent' : undefined,
  );
  wMesh.position.set(weapon === 'rpg' ? wLen * 0.22 : wLen * 0.42, 0, 0);
  weaponPivot.add(wMesh);

  if (weapon === 'rpg') {
    // Flared RPG warhead cone + rear exhaust bell
    const headConeGeo = new THREE.ConeGeometry(0.11, 0.3, 6);
    headConeGeo.rotateZ(-Math.PI / 2);
    const headMat = new THREE.MeshToonMaterial({ color: 0x5d6b4e });
    const warhead = new THREE.Mesh(headConeGeo, headMat);
    warhead.position.set(wLen * 0.72 + 0.12, 0, 0);
    weaponPivot.add(warhead);
    const bellGeo = new THREE.CylinderGeometry(0.06, 0.1, 0.18, 6);
    bellGeo.rotateZ(Math.PI / 2);
    const bell = new THREE.Mesh(bellGeo, new THREE.MeshToonMaterial({ color: 0x334155 }));
    bell.position.set(-0.36, 0, 0);
    weaponPivot.add(bell);
    disposables.push(headConeGeo, headMat, bellGeo);
  } else if (weapon === 'sniper') {
    const scope = makeBox(0.32, 0.08, 0.07, 0x0f172a);
    scope.position.set(0.36, 0.095, 0);
    weaponPivot.add(scope);
    const bipod = makeBox(0.04, 0.24, 0.16, 0x334155);
    bipod.position.set(0.92, -0.14, 0);
    weaponPivot.add(bipod);
  } else if (weapon === 'lmg') {
    const drum = makeBox(0.16, 0.16, 0.14, 0x475569);
    drum.position.set(0.38, -0.11, 0);
    weaponPivot.add(drum);
    const bipod = makeBox(0.04, 0.22, 0.18, 0x334155);
    bipod.position.set(0.84, -0.12, 0);
    weaponPivot.add(bipod);
  }

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(weapon === 'rpg' ? wLen * 0.85 : wLen * 0.94, 0, 0);
  weaponPivot.add(muzzlePoint);

  const liveAnchors = {
    combatClass: 'infantry' as const,
    muzzleAnchor: muzzlePoint,
    launchTubeAnchors: [muzzlePoint],
    backblastAnchors: weapon === 'rpg' ? [weaponPivot] : [],
    launchDirLocal: { x: 1, y: 0.04, z: 0 },
  };
  group.userData.weaponAnchors = liveAnchors;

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


export type TrooperPoseMode = 'idle' | 'walk' | 'run' | 'crouch' | 'aim_fire' | 'jump_vault';

/** Pure f(t) articulated pose driver keeping boots grounded and waist solidly seated. */
export function applyTrooperPose(
  rig: BlackSoldierRig,
  t: number,
  mode: TrooperPoseMode = 'walk',
): void {
  if (mode === 'idle') {
    const breath = Math.sin(t * 2.2) * 0.015;
    rig.torso.position.y = 0.78 + breath;
    rig.torso.rotation.z = 0;
    rig.leftLeg.rotation.z = 0.04;
    rig.rightLeg.rotation.z = -0.04;
    return;
  }
  if (mode === 'crouch' || mode === 'aim_fire') {
    rig.torso.position.y = 0.60;
    rig.torso.rotation.z = mode === 'aim_fire' ? -0.16 : -0.22;
    rig.leftLeg.rotation.z = 0.36;
    rig.rightLeg.rotation.z = -0.42;
    return;
  }
  if (mode === 'jump_vault') {
    const hop = Math.abs(Math.sin(t * 3.4));
    rig.group.position.y = hop * 0.45;
    rig.torso.position.y = 0.78;
    rig.torso.rotation.z = -0.24 * hop;
    rig.leftLeg.rotation.z = 0.55 * hop;
    rig.rightLeg.rotation.z = -0.48 * hop;
    return;
  }
  // walk / run
  const freq = mode === 'run' ? 9.5 : 5.2;
  const amp = mode === 'run' ? 0.54 : 0.30;
  const swing = Math.sin(t * freq) * amp;
  rig.torso.position.y = 0.78 + Math.abs(Math.cos(t * freq)) * (mode === 'run' ? 0.06 : 0.025);
  rig.torso.rotation.z = mode === 'run' ? -0.18 : -0.05;
  rig.leftLeg.rotation.z = swing;
  rig.rightLeg.rotation.z = -swing;
}
