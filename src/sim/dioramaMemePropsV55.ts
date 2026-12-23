import * as THREE from 'three';
import {
  addCelMesh,
  addContactShadow,
  createBeveledBoxGeo,
  createSideExtrudeProfile,
  disposePolishedGroup,
  makeInkMat,
  makeToonMat,
} from './dioramaPolishKit';

/**
 * Compute & Iron — Director v55 Additive Hero Pack
 *   1. `blue_porta_potty` — HDPE molded porta-potty with skylight dome, vent stack,
 *      hinged door, OCCUPIED badge, pressurized blue sludge jet, and tip-over animation.
 *   2. `ac130u_spooky` — High-wing C-130 gunship silhouette with 4 spinning turboprops,
 *      port-side 25mm/40mm/105mm barrels with pivot collars, under-nose EO/IR sensor ball,
 *      and animated blue-sludge lens blackout splat!
 *
 * Pure f(t) deterministic animation (zero Math.random()). +X forward, y = 0 flush.
 */

export const V55_INK_HEX = 0x0b1117;

export type MemeHeroV55Kind = 'blue_porta_potty' | 'ac130u_spooky';

export const MEME_HERO_V55_KINDS: readonly MemeHeroV55Kind[] = [
  'blue_porta_potty',
  'ac130u_spooky',
] as const;

export interface V55AssetHandle {
  kind: MemeHeroV55Kind;
  group: THREE.Group;
  monumentalEligible: boolean;
  update: (t: number) => void;
  dispose: () => void;
}

function buildBluePortaPotty(g: THREE.Group): (t: number) => void {
  const ink = makeInkMat(V55_INK_HEX, 0.94);
  const blueBody = makeToonMat(0x1d68c4);
  const blueDark = makeToonMat(0x134a8e);
  const skylight = makeToonMat(0xe2edf8, { emissive: 0x9ec5fe, emissiveIntensity: 0.18 });
  const darkTrim = makeToonMat(0x1e252d);
  const occupiedRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const sludgeMat = new THREE.MeshBasicMaterial({
    color: 0x5c3818,
    transparent: true,
    opacity: 0.94,
  });
  const blueJuiceMat = new THREE.MeshBasicMaterial({
    color: 0x0088ff,
    transparent: true,
    opacity: 0.88,
  });

  addContactShadow(g, 1.85, 1.85, 0.56);

  const unit = new THREE.Group();
  unit.name = 'porta_potty_unit';
  g.add(unit);

  // Molded plastic skid base seated flush at y = 0
  addCelMesh(unit, createBeveledBoxGeo(1.24, 0.12, 1.24, 0.025), darkTrim, ink, { y: 0.06 });

  // Main HDPE stall body (hollow-look recessed front wall frame)
  addCelMesh(unit, createBeveledBoxGeo(1.12, 2.08, 1.12, 0.05), blueBody, ink, { y: 1.16 });

  // Corner molded structural ribs
  for (const [rx, rz] of [
    [-0.53, -0.53],
    [-0.53, 0.53],
    [0.53, -0.53],
    [0.53, 0.53],
  ]) {
    addCelMesh(unit, createBeveledBoxGeo(0.11, 2.1, 0.11, 0.02), blueDark, ink, {
      x: rx,
      y: 1.16,
      z: rz,
    });
  }

  // Side ventilation louver strips
  for (const sz of [-0.57, 0.57]) {
    for (let i = 0; i < 3; i++) {
      addCelMesh(unit, createBeveledBoxGeo(0.58, 0.06, 0.04, 0.008), darkTrim, ink, {
        x: -0.05,
        y: 1.82 - i * 0.12,
        z: sz,
      });
    }
  }

  // Translucent arched white skylight roof cap
  addCelMesh(unit, createBeveledBoxGeo(1.22, 0.18, 1.22, 0.06), skylight, ink, { y: 2.28 });

  // Tall roof vent stack pipe
  addCelMesh(unit, new THREE.CylinderGeometry(0.055, 0.065, 0.42, 8), darkTrim, ink, {
    x: -0.34,
    y: 2.52,
    z: -0.34,
  });

  // Hinged front door on +X face
  const doorPivot = new THREE.Group();
  doorPivot.position.set(0.57, 1.16, 0.44);
  unit.add(doorPivot);

  addCelMesh(doorPivot, createBeveledBoxGeo(0.08, 1.92, 0.86, 0.02), blueDark, ink, {
    z: -0.44,
  });
  // Door handle + OCCUPIED red indicator badge
  addCelMesh(doorPivot, createBeveledBoxGeo(0.08, 0.24, 0.07, 0.01), darkTrim, ink, {
    x: 0.06,
    y: -0.06,
    z: -0.78,
  });
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.28), occupiedRed);
  badge.position.set(0.055, 0.48, -0.44);
  doorPivot.add(badge);

  // Pressurized upward blue sludge jet stream (visible during shot cycle)
  const jetGroup = new THREE.Group();
  jetGroup.userData.excludeFromBounds = true;
  jetGroup.position.set(0.25, 2.38, 0);
  const jetGeo = new THREE.CylinderGeometry(0.06, 0.14, 1.0, 8);
  jetGeo.translate(0, 0.5, 0);
  const jetBeam = new THREE.Mesh(jetGeo, sludgeMat);
  jetGroup.add(jetBeam);

  const dropGeo = new THREE.DodecahedronGeometry(0.14, 0);
  const drops: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new THREE.Mesh(dropGeo, i % 2 === 0 ? sludgeMat : blueJuiceMat);
    jetGroup.add(d);
    drops.push(d);
  }
  unit.add(jetGroup);

  return (t: number) => {
    const cycle = ((t % 6.0) + 6.0) % 6.0;
    // Slight wobble before firing
    unit.rotation.z = cycle < 1.2 ? Math.sin(t * 9.0) * 0.04 : 0;

    // Door kicks open at t = 1.2s
    const doorOpen = cycle < 1.2 ? 0 : Math.min(1, (cycle - 1.2) / 0.35);
    doorPivot.rotation.y = doorOpen * 1.45;

    // Pressurized blue sludge blast upward (1.5s -> 3.6s)
    const fireT = cycle - 1.5;
    const firing = fireT > 0 && fireT < 2.1;
    jetGroup.visible = firing;
    if (firing) {
      const len = Math.min(5.2, fireT * 7.5);
      jetBeam.scale.set(1.0 + Math.sin(t * 32) * 0.15, Math.max(0.2, len), 1.0);
      for (let i = 0; i < drops.length; i++) {
        const dt = ((fireT * 1.8 + i * 0.14) % 1.0);
        const a = i * 1.15;
        drops[i].position.set(
          Math.cos(a) * (0.14 + dt * 0.55),
          dt * len,
          Math.sin(a) * (0.14 + dt * 0.55),
        );
        drops[i].scale.setScalar(0.65 + dt * 0.9);
      }
    }

    // Unit tips onto its side behind the berm after firing (3.9s -> 5.3s)
    const tipPhase = cycle < 3.9 ? 0 : cycle < 5.3 ? Math.min(1, (cycle - 3.9) / 0.45) : Math.max(0, 1 - (cycle - 5.3) / 0.5);
    unit.rotation.x = tipPhase * (Math.PI * 0.46);
    unit.position.y = tipPhase * 0.58;
  };
}

function buildAc130Gunship(g: THREE.Group): (t: number) => void {
  const ink = makeInkMat(V55_INK_HEX, 0.94);
  const hullMat = makeToonMat(0x525b66);
  const darkMat = makeToonMat(0x232930);
  const gunMat = makeToonMat(0x161a1f);
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x0f1b2b });
  const lensMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const splatMat = new THREE.MeshBasicMaterial({ color: 0x5c3818 });
  const lightConeMat = new THREE.MeshBasicMaterial({
    color: 0xfff3c4,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const airframe = new THREE.Group();
  airframe.name = 'ac130_airframe';
  airframe.position.y = 3.2;
  g.add(airframe);

  // Real C-130 side fuselage silhouette (+X forward nose, tapered rear cargo ramp)
  const fuseGeo = createSideExtrudeProfile(
    [
      [-3.15, 0.35],
      [-2.15, -0.18],
      [2.15, -0.18],
      [2.85, 0.02],
      [3.12, 0.24],
      [2.72, 0.62],
      [2.05, 0.92],
      [-1.85, 0.92],
      [-3.15, 0.72],
    ],
    1.18,
    true,
    0.04,
    0.035,
  );
  addCelMesh(airframe, fuseGeo, hullMat, ink, { edgeDeg: 22 });

  // Cockpit wrap-around windows
  addCelMesh(airframe, createBeveledBoxGeo(0.55, 0.28, 0.92, 0.02), glassMat, ink, {
    x: 2.38,
    y: 0.62,
    rz: -0.32,
  });

  // High-mounted main wings (real aspect ratio span)
  addCelMesh(airframe, createBeveledBoxGeo(1.38, 0.14, 7.6, 0.03), hullMat, ink, {
    x: 0.15,
    y: 0.88,
  });

  // Tall vertical tail fin + horizontal stabilizers
  const tailGeo = createSideExtrudeProfile(
    [
      [-3.08, 0.65],
      [-2.15, 0.65],
      [-2.55, 2.32],
      [-3.05, 2.32],
    ],
    0.16,
    true,
  );
  addCelMesh(airframe, tailGeo, hullMat, ink, { edgeDeg: 24 });
  addCelMesh(airframe, createBeveledBoxGeo(0.82, 0.11, 2.85, 0.02), hullMat, ink, {
    x: -2.65,
    y: 0.66,
  });

  // 4 turboprop engine nacelles + spinning 4-blade propellers
  const props: THREE.Group[] = [];
  for (const pz of [-2.85, -1.55, 1.55, 2.85]) {
    addCelMesh(airframe, new THREE.CylinderGeometry(0.18, 0.22, 1.28, 8), darkMat, ink, {
      x: 0.62,
      y: 0.72,
      z: pz,
      rz: Math.PI / 2,
    });
    const propGroup = new THREE.Group();
    propGroup.position.set(1.28, 0.72, pz);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.92, 0.08), gunMat);
      blade.rotation.x = (b / 4) * Math.PI * 2;
      propGroup.add(blade);
    }
    airframe.add(propGroup);
    props.push(propGroup);
  }

  // Port-side (+Z) weapon battery with visible pivot collars: 25mm, 40mm, 105mm
  const gunSpecs: Array<[number, number, number, number]> = [
    [0.95, 0.04, 0.56, 0.055], // 25mm GAU-12
    [0.15, 0.05, 0.88, 0.075], // 40mm Bofors
    [-0.95, 0.08, 1.24, 0.105], // 105mm M102 howitzer
  ];
  for (const [gx, gy, len, rad] of gunSpecs) {
    // Pivot collar
    addCelMesh(airframe, new THREE.CylinderGeometry(rad * 1.6, rad * 1.6, 0.22, 8), darkMat, ink, {
      x: gx,
      y: gy,
      z: 0.6,
      rx: Math.PI / 2,
    });
    // Barrel
    addCelMesh(airframe, new THREE.CylinderGeometry(rad, rad * 1.1, len, 8), gunMat, ink, {
      x: gx,
      y: gy,
      z: 0.6 + len * 0.5,
      rx: Math.PI / 2,
    });
  }

  // Under-nose EO/IR sensor ball + coated germanium thermal lens
  const sensorGroup = new THREE.Group();
  sensorGroup.position.set(2.38, -0.32, 0.22);
  addCelMesh(sensorGroup, new THREE.SphereGeometry(0.24, 10, 8), darkMat, ink, { edgeDeg: 36 });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), lensMat);
  lens.position.set(0.21, -0.06, 0.09);
  lens.rotation.y = Math.PI * 0.36;
  sensorGroup.add(lens);

  // Blue sludge lens-blackout splat (appears right on cue!)
  const splat = new THREE.Group();
  const brownBlob = new THREE.Mesh(new THREE.DodecahedronGeometry(0.21, 0), splatMat);
  brownBlob.scale.set(0.58, 1.18, 1.18);
  splat.add(brownBlob);
  const blueRing = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.14, 0),
    new THREE.MeshBasicMaterial({ color: 0x0088ff }),
  );
  blueRing.position.set(0.03, -0.14, 0.08);
  blueRing.scale.set(0.55, 0.85, 0.95);
  splat.add(blueRing);
  splat.position.set(0.24, -0.04, 0.10);
  splat.visible = false;
  sensorGroup.add(splat);
  airframe.add(sensorGroup);

  // Faint searchlight / targeting beam
  const coneGeo = new THREE.ConeGeometry(1.15, 3.4, 12, 1, true);
  coneGeo.translate(0, -1.7, 0);
  const cone = new THREE.Mesh(coneGeo, lightConeMat);
  cone.position.set(2.38, -0.35, 0.22);
  cone.rotation.z = 0.22;
  airframe.add(cone);

  return (t: number) => {
    const cycle = ((t % 6.0) + 6.0) % 6.0;
    // Spin all 4 turboprops fast & smoothly
    for (let i = 0; i < props.length; i++) {
      props[i].rotation.x = t * 28.0 + i * 0.7;
    }
    // Gentle pylon-turn banking orbit
    airframe.position.y = 3.2 + Math.sin(t * 1.4) * 0.18;
    airframe.rotation.x = 0.16 + Math.sin(t * 0.9) * 0.04;
    airframe.rotation.z = Math.cos(t * 0.75) * 0.035;

    // Blue sludge hits the EO/IR sensor ball at t = 2.0s and blinds the beam!
    const blinded = cycle >= 2.0 && cycle < 5.4;
    splat.visible = blinded;
    cone.visible = !blinded;
    if (blinded) {
      const wob = 1.0 + Math.sin(t * 16.0) * 0.06;
      splat.scale.set(0.58 * wob, 1.2 * wob, 1.18 * wob);
    }
  };
}

export function createMemeHeroV55(kind: MemeHeroV55Kind): V55AssetHandle {
  const group = new THREE.Group();
  group.name = `v55_${kind}`;
  const update = kind === 'blue_porta_potty' ? buildBluePortaPotty(group) : buildAc130Gunship(group);
  return {
    kind,
    group,
    monumentalEligible: kind === 'ac130u_spooky',
    update,
    dispose: () => disposePolishedGroup(group),
  };
}
