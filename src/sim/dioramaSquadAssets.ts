import * as THREE from 'three';
import { DIORAMA_INK_HEX } from './dioramaSeaAssets';
import { clamp01, smooth01, type TacticalSoldierPose } from './dioramaPhysicsSim';

export type { TacticalSoldierPose as SoldierPose };

interface SilhouetteRigRefs {
  bodyPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  riflePivot: THREE.Group;
  muzzleTip: THREE.Object3D;
  baseScale: number;
}

function addInkEdges(mesh: THREE.Mesh, thresholdDeg = 22): void {
  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdDeg);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color: DIORAMA_INK_HEX }),
  );
  line.userData.excludeFromBounds = true;
  mesh.add(line);
}

function makeToonMat(colorHex: number): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({ color: colorHex });
}

/**
 * Stylized minimal cel-ink tactical infantry silhouette (Bad North / OverSimplified aesthetic).
 * Hard-surface geometric blocks ONLY — ZERO faces, eyes, noses, or fingers.
 * Seated flush on y = 0, facing +X forward.
 */
export function createSilhouetteSoldier(
  colorHex: number,
  scale = 1.0,
): THREE.Group {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const uniformHex = 0x26303c;
  const darkHex = 0x161c24;
  const metalHex = 0x3b4654;

  const uniformMat = makeToonMat(uniformHex);
  const darkMat = makeToonMat(darkHex);
  const factionMat = makeToonMat(colorHex);
  const gunMat = makeToonMat(metalHex);

  // Legs (pivot at hip y = 0.56 so feet rest cleanly at y = 0)
  const legGeo = new THREE.BoxGeometry(0.16, 0.54, 0.16);
  legGeo.translate(0, -0.27, 0);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(0, 0.56, -0.11);
  const leftLegMesh = new THREE.Mesh(legGeo, darkMat);
  leftLegMesh.userData.soldierPart = 'gear';
  addInkEdges(leftLegMesh);
  leftLegPivot.add(leftLegMesh);
  root.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0, 0.56, 0.11);
  const rightLegMesh = new THREE.Mesh(legGeo, darkMat);
  rightLegMesh.userData.soldierPart = 'gear';
  addInkEdges(rightLegMesh);
  rightLegPivot.add(rightLegMesh);
  root.add(rightLegPivot);

  // Upper body pivot (at waist y = 0.56)
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.56, 0);
  root.add(bodyPivot);

  // Capsule-like blocky torso
  const torsoGeo = new THREE.CapsuleGeometry(0.18, 0.34, 3, 7);
  const torso = new THREE.Mesh(torsoGeo, uniformMat);
  torso.userData.soldierPart = 'uniform';
  torso.position.set(0, 0.34, 0);
  torso.scale.set(0.86, 1.0, 1.24);
  addInkEdges(torso, 26);
  bodyPivot.add(torso);

  // Faction shoulder stripe collar / band (clear side readability from 9:16 camera)
  const stripeGeo = new THREE.BoxGeometry(0.28, 0.11, 0.52);
  const stripe = new THREE.Mesh(stripeGeo, factionMat);
  stripe.userData.soldierPart = 'accent';
  stripe.position.set(0.01, 0.53, 0);
  addInkEdges(stripe);
  bodyPivot.add(stripe);

  // Compact tactical backpack (-X aft)
  const packGeo = new THREE.BoxGeometry(0.18, 0.42, 0.32);
  const pack = new THREE.Mesh(packGeo, darkMat);
  pack.userData.soldierPart = 'gear';
  pack.position.set(-0.22, 0.35, 0);
  addInkEdges(pack);
  bodyPivot.add(pack);

  // Faction tag strip on backpack
  const packTag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.24), factionMat);
  packTag.userData.soldierPart = 'accent';
  packTag.position.set(-0.31, 0.44, 0);
  addInkEdges(packTag);
  bodyPivot.add(packTag);

  // Beveled helmet (smooth featureless dome — zero eyes/nose/mouth)
  const headGeo = new THREE.SphereGeometry(0.15, 7, 6);
  const head = new THREE.Mesh(headGeo, darkMat);
  head.position.set(0.02, 0.78, 0);
  addInkEdges(head, 28);
  bodyPivot.add(head);

  const helmGeo = new THREE.CylinderGeometry(0.13, 0.21, 0.19, 7);
  const helm = new THREE.Mesh(helmGeo, uniformMat);
  helm.userData.soldierPart = 'uniform';
  helm.position.set(0.01, 0.85, 0);
  addInkEdges(helm, 20);
  bodyPivot.add(helm);

  const helmBand = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.2, 0.055, 7), factionMat);
  helmBand.userData.soldierPart = 'band';
  helmBand.position.set(0.01, 0.82, 0);
  addInkEdges(helmBand, 22);
  bodyPivot.add(helmBand);

  // Left & Right arm pivots (blocky shoulder/forearm silhouettes, no fingers)
  const armGeo = new THREE.BoxGeometry(0.13, 0.44, 0.13);
  armGeo.translate(0, -0.22, 0);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.03, 0.54, -0.28);
  const leftArm = new THREE.Mesh(armGeo, uniformMat);
  leftArm.userData.soldierPart = 'uniform';
  addInkEdges(leftArm);
  leftArmPivot.add(leftArm);
  bodyPivot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.05, 0.54, 0.28);
  const rightArm = new THREE.Mesh(armGeo, uniformMat);
  rightArm.userData.soldierPart = 'uniform';
  addInkEdges(rightArm);
  rightArmPivot.add(rightArm);
  bodyPivot.add(rightArmPivot);

  // Clean rifle block pointing +X forward
  const riflePivot = new THREE.Group();
  riflePivot.position.set(0.16, 0.39, 0.2);
  bodyPivot.add(riflePivot);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.075), darkMat);
  stock.position.set(-0.08, -0.02, 0);
  addInkEdges(stock);
  riflePivot.add(stock);

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.09), gunMat);
  receiver.position.set(0.18, 0.02, 0);
  addInkEdges(receiver);
  riflePivot.add(receiver);

  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.045), darkMat);
  barrel.position.set(0.56, 0.035, 0);
  addInkEdges(barrel);
  riflePivot.add(barrel);

  const muzzleTip = new THREE.Object3D();
  muzzleTip.position.set(0.84, 0.035, 0);
  riflePivot.add(muzzleTip);

  const refs: SilhouetteRigRefs = {
    bodyPivot,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    riflePivot,
    muzzleTip,
    baseScale: scale,
  };
  root.userData.silhouetteRig = refs;
  return root;
}

export function getSoldierMuzzleAnchor(group: THREE.Group, out: THREE.Vector3): THREE.Vector3 {
  const rig = group.userData.silhouetteRig as SilhouetteRigRefs | undefined;
  if (!rig) {
    return out.copy(group.position).add(new THREE.Vector3(0.8, 0.9, 0));
  }
  group.updateMatrixWorld(true);
  return rig.muzzleTip.getWorldPosition(out);
}

/**
 * Pure f(t) pose animation for silhouette infantry.
 */
export function updateSoldierPose(
  group: THREE.Group,
  pose: TacticalSoldierPose,
  phase: number,
  options?: { leanZ?: number; recoil?: number },
): void {
  const rig = group.userData.silhouetteRig as SilhouetteRigRefs | undefined;
  if (!rig) return;

  const extraLean = options?.leanZ ?? 0;
  const recoil = clamp01(options?.recoil ?? 0);

  if (pose === 'march') {
    const swing = Math.sin(phase) * 0.56;
    const bob = Math.abs(Math.sin(phase)) * 0.07;
    rig.leftLegPivot.rotation.z = swing;
    rig.rightLegPivot.rotation.z = -swing;
    rig.leftArmPivot.rotation.z = -swing * 0.72 + 0.15;
    rig.rightArmPivot.rotation.z = swing * 0.45 + 0.85;
    rig.bodyPivot.position.y = 0.56 + bob;
    rig.bodyPivot.rotation.set(0, Math.sin(phase) * 0.05, -0.09 + extraLean);
    rig.riflePivot.position.set(0.16, 0.39, 0.2);
    rig.riflePivot.rotation.set(0, 0, -0.22);
    rig.leftLegPivot.position.y = 0.56 + bob * 0.35;
    rig.rightLegPivot.position.y = 0.56 + bob * 0.35;
    return;
  }

  if (pose === 'crouch_cover') {
    const breathe = Math.sin(phase) * 0.02;
    rig.leftLegPivot.position.y = 0.34;
    rig.rightLegPivot.position.y = 0.34;
    rig.leftLegPivot.rotation.z = 0.92;
    rig.rightLegPivot.rotation.z = -0.62;
    rig.bodyPivot.position.y = 0.36 + breathe;
    rig.bodyPivot.rotation.set(0, 0, -0.26 + extraLean);
    rig.leftArmPivot.rotation.z = 1.05;
    rig.rightArmPivot.rotation.z = 1.25;
    rig.riflePivot.position.set(0.22, 0.38, 0.16);
    rig.riflePivot.rotation.set(0, 0, 0.06);
    return;
  }

  if (pose === 'brace') {
    rig.leftLegPivot.position.y = 0.4;
    rig.rightLegPivot.position.y = 0.4;
    rig.leftLegPivot.rotation.z = 0.65;
    rig.rightLegPivot.rotation.z = -0.5;
    rig.bodyPivot.position.y = 0.42;
    rig.bodyPivot.rotation.set(0, 0, 0.34 + extraLean);
    rig.leftArmPivot.rotation.z = 1.45;
    rig.rightArmPivot.rotation.z = 1.35;
    rig.riflePivot.position.set(0.12, 0.34, 0.22);
    rig.riflePivot.rotation.set(0, 0, 0.48);
    return;
  }

  if (pose === 'drop_roll') {
    rig.leftLegPivot.position.y = 0.26;
    rig.rightLegPivot.position.y = 0.26;
    rig.leftLegPivot.rotation.z = 1.2;
    rig.rightLegPivot.rotation.z = 1.0;
    rig.bodyPivot.position.y = 0.24;
    rig.bodyPivot.rotation.set(0, 0, -0.68);
    rig.leftArmPivot.rotation.z = 1.4;
    rig.rightArmPivot.rotation.z = 1.35;
    rig.riflePivot.position.set(0.14, 0.3, 0.22);
    rig.riflePivot.rotation.set(0, 0, 0.32);
    return;
  }

  // fire_burst: braced rifle shoulder stance + crisp recoil kick
  rig.leftLegPivot.position.y = 0.48;
  rig.rightLegPivot.position.y = 0.48;
  rig.leftLegPivot.rotation.z = 0.32;
  rig.rightLegPivot.rotation.z = -0.34;
  rig.bodyPivot.position.y = 0.48 - recoil * 0.03;
  rig.bodyPivot.rotation.set(0, 0, -0.1 + recoil * 0.14 + extraLean);
  rig.leftArmPivot.rotation.z = 1.32;
  rig.rightArmPivot.rotation.z = 1.48 - recoil * 0.12;
  rig.riflePivot.position.set(0.2 - recoil * 0.14, 0.42 + recoil * 0.03, 0.18);
  rig.riflePivot.rotation.set(0, 0, recoil * 0.16);
}

// ============================================================================
// Low-Poly Cover & Airborne Props (flush on y = 0, #0b1117 cel-ink outlines)
// ============================================================================

export function createSandbagWall(width = 3.2, height = 0.85, colorHex = 0x9b8c6e): THREE.Group {
  const group = new THREE.Group();
  const matMain = makeToonMat(colorHex);
  const matAlt = makeToonMat(new THREE.Color(colorHex).offsetHSL(0, 0, -0.06).getHex());

  const rows = 3;
  const cols = Math.max(3, Math.round(width / 0.72));
  const bagH = height / rows;
  const bagLen = width / cols;
  const bagGeo = new THREE.BoxGeometry(0.56, bagH * 0.96, bagLen * 0.94);

  for (let r = 0; r < rows; r++) {
    const stagger = r % 2 === 1 ? bagLen * 0.25 : 0;
    const count = r % 2 === 1 ? cols - 1 : cols;
    for (let c = 0; c < count; c++) {
      const bag = new THREE.Mesh(bagGeo, (r + c) % 2 === 0 ? matMain : matAlt);
      const zPos = -width * 0.5 + bagLen * (c + 0.5) + stagger;
      bag.position.set(r * 0.03, bagH * (r + 0.5), zPos);
      bag.rotation.y = ((r * 5 + c * 3) % 3 - 1) * 0.04;
      addInkEdges(bag, 18);
      group.add(bag);
    }
  }
  return group;
}

export function createTrenchBerm(length = 4.4, height = 1.0, earthHex = 0x5d4f3d): THREE.Group {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.95, 0);
  shape.lineTo(-0.42, height);
  shape.lineTo(0.32, height * 0.95);
  shape.lineTo(0.95, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
  geo.translate(0, 0, -length * 0.5);
  const mesh = new THREE.Mesh(geo, makeToonMat(earthHex));
  addInkEdges(mesh, 20);
  group.add(mesh);

  // Timber duckboard lip on friendly side (-X)
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.28, length * 0.96),
    makeToonMat(0x473827),
  );
  beam.position.set(-0.48, height * 0.82, 0);
  addInkEdges(beam, 18);
  group.add(beam);

  return group;
}

export interface ParachuteUnitHandle {
  root: THREE.Group;
  canopyPivot: THREE.Group;
  soldier: THREE.Group;
}

export function createParachuteCanopy(
  factionColorHex: number,
  canopyColorHex = 0xc9d1c8,
  scale = 1.0,
): ParachuteUnitHandle {
  const root = new THREE.Group();
  const soldier = createSilhouetteSoldier(factionColorHex, scale * 0.92);
  root.add(soldier);

  const canopyPivot = new THREE.Group();
  canopyPivot.position.set(0, 1.15 * scale, 0);
  root.add(canopyPivot);

  const domeHeight = 2.45 * scale;
  const domeGeo = new THREE.SphereGeometry(1.18 * scale, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const dome = new THREE.Mesh(domeGeo, makeToonMat(canopyColorHex));
  dome.position.set(0, domeHeight, 0);
  addInkEdges(dome, 22);
  canopyPivot.add(dome);

  // Faction stripe panel across canopy crown
  const stripeGeo = new THREE.RingGeometry(0.4 * scale, 0.72 * scale, 10);
  stripeGeo.rotateX(-Math.PI / 2);
  const stripe = new THREE.Mesh(
    stripeGeo,
    new THREE.MeshBasicMaterial({ color: factionColorHex, side: THREE.DoubleSide }),
  );
  stripe.position.set(0, domeHeight + 0.94 * scale, 0);
  canopyPivot.add(stripe);

  // 4 taut suspension lines connecting harness to canopy rim
  const lineMat = new THREE.LineBasicMaterial({ color: DIORAMA_INK_HEX });
  const rimPts: [number, number][] = [
    [0.92, 0.92],
    [-0.92, 0.92],
    [-0.92, -0.92],
    [0.92, -0.92],
  ];
  for (const [rx, rz] of rimPts) {
    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(rx * scale, domeHeight + 0.08 * scale, rz * scale),
    ];
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    canopyPivot.add(new THREE.Line(lineGeo, lineMat));
  }

  return { root, canopyPivot, soldier };
}

/**
 * Pure f(t) pendulum descent, canopy collapse, landing roll crouch, and perimeter fan-out.
 */
export function updateParachuteDescent(
  handle: ParachuteUnitHandle,
  t: number,
  tDrop: number,
  tLand: number,
  dropPos: THREE.Vector3,
  landPos: THREE.Vector3,
  fanPos: THREE.Vector3,
  seedIdx: number,
): void {
  if (t < tDrop) {
    handle.root.visible = false;
    return;
  }
  handle.root.visible = true;

  if (t < tLand) {
    const u = clamp01((t - tDrop) / Math.max(0.1, tLand - tDrop));
    const easeY = 1 - Math.pow(1 - u, 1.35);
    const sway = Math.sin(t * 2.8 + seedIdx * 1.3) * (1 - u * 0.65);
    const x = dropPos.x + (landPos.x - dropPos.x) * u + sway * 0.45;
    const z = dropPos.z + (landPos.z - dropPos.z) * u + Math.cos(t * 2.3 + seedIdx) * 0.35;
    const y = dropPos.y + (landPos.y - dropPos.y) * easeY;

    handle.root.position.set(x, y, z);
    handle.root.rotation.set(0, 0, sway * 0.16);
    handle.canopyPivot.visible = true;
    handle.canopyPivot.scale.set(1, 1, 1);
    handle.canopyPivot.rotation.set(0, 0, sway * 0.08);
    updateSoldierPose(handle.soldier, 'crouch_cover', t * 2 + seedIdx);
    return;
  }

  const post = t - tLand;
  // Collapse canopy flat over 0.45s
  const collapse = smooth01(post / 0.45);
  handle.canopyPivot.visible = collapse < 0.98;
  handle.canopyPivot.scale.set(1 + collapse * 0.25, Math.max(0.05, 1 - collapse), 1 + collapse * 0.25);

  if (post < 0.42) {
    handle.root.position.copy(landPos);
    handle.root.rotation.set(0, 0, 0);
    updateSoldierPose(handle.soldier, 'drop_roll', post * 4 + seedIdx);
    return;
  }

  const fanU = smooth01((post - 0.42) / 1.1);
  handle.root.position.set(
    landPos.x + (fanPos.x - landPos.x) * fanU,
    0,
    landPos.z + (fanPos.z - landPos.z) * fanU,
  );
  handle.root.rotation.set(0, 0, 0);
  if (fanU < 0.92) {
    updateSoldierPose(handle.soldier, 'march', t * 8.2 + seedIdx);
  } else {
    updateSoldierPose(handle.soldier, 'fire_burst', t * 5 + seedIdx, {
      recoil: Math.max(0, Math.sin(t * 14 + seedIdx)),
    });
  }
}

// ============================================================================
// Deterministic Footstep Dust Puffs
// ============================================================================

export interface FootstepDustPool {
  group: THREE.Group;
  update: (origins: ReadonlyArray<THREE.Vector3>, pulses: ReadonlyArray<number>, t: number) => void;
}

export function createFootstepDustPool(count = 10, tintHex = 0x9b8a74): FootstepDustPool {
  const group = new THREE.Group();
  group.userData.excludeFromBounds = true;

  const geo = new THREE.IcosahedronGeometry(0.18, 0);
  const edgeGeo = new THREE.EdgesGeometry(geo, 18);
  const puffs: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; lineMat: THREE.LineBasicMaterial }> = [];

  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: tintHex,
      transparent: true,
      opacity: 0,
    });
    const lineMat = new THREE.LineBasicMaterial({
      color: DIORAMA_INK_HEX,
      transparent: true,
      opacity: 0,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.add(new THREE.LineSegments(edgeGeo, lineMat));
    group.add(mesh);
    puffs.push({ mesh, mat, lineMat });
  }

  return {
    group,
    update: (origins, pulses, t) => {
      const n = Math.min(puffs.length, origins.length);
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        if (i >= n || (pulses[i] ?? 0) < 0.15) {
          p.mesh.visible = false;
          continue;
        }
        const o = origins[i];
        const amp = clamp01(pulses[i]);
        p.mesh.visible = true;
        p.mesh.position.set(o.x - 0.24 - amp * 0.2, 0.12 + amp * 0.18, o.z + Math.sin(t * 9 + i) * 0.08);
        p.mesh.scale.setScalar(0.65 + amp * 1.15);
        p.mesh.rotation.set(t + i, t * 0.7 + i, 0);
        p.mat.opacity = 0.58 * amp;
        p.lineMat.opacity = 0.42 * amp;
      }
    },
  };
}
