/**
 * dioramaEraPacks.ts (v41 — Polished Hard-Surface Cel-Ink)
 * Swappable visual era/style overlays (Blood Dragon neon, WW1 sepia mud,
 * WW2 newsreel olive, Sci-Fi orbital cyan, AI swarm amber) + 13 polished
 * hard-surface modular assets across WW1, WW2, Sci-Fi, Chokepoints & AI Infra.
 *
 * Conventions: pure f(t) determinism (zero Math.random()), +X forward,
 * y = 0 flush grounding, #0b1117 cel-ink outlines, polygonOffset decals.
 */

import * as THREE from 'three';
import {
  addCelMesh,
  addCelPad,
  addContactShadow,
  applyAircraftHover,
  applyChassisSuspension,
  applyVesselWave,
  createBarrelFxRig,
  createBeveledBoxGeo,
  createRhomboidTrackPair,
  createShipHullGeo,
  createSideExtrudeProfile,
  createStandardTrackPair,
  createWhipAntenna,
  evalBeaconPulse,
  evalFiringCycle,
  evalTurretScan,
  evalWhipAntennaSway,
  makeInkMat,
  makeToonMat,
} from './dioramaPolishKit';

export type DioramaStyleLayerId =
  | 'modern_tactical'
  | 'blood_dragon_neon'
  | 'ww1_sepia_mud'
  | 'ww2_newsreel_olive'
  | 'scifi_orbital_cyan'
  | 'ai_swarm_amber';

export interface DioramaStyleLayer {
  id: DioramaStyleLayerId;
  label: string;
  skyTopHex: number;
  skyHorizonHex: number;
  fogHex: number;
  fogDensity: number;
  inkHex: number;
  accentHex: number;
  accentAltHex: number;
  groundTintHex: number;
  bloomTintHex: number;
}

export const DIORAMA_STYLE_LAYERS: Record<DioramaStyleLayerId, DioramaStyleLayer> = {
  modern_tactical: {
    id: 'modern_tactical',
    label: 'Modern Tactical',
    skyTopHex: 0x0b131d,
    skyHorizonHex: 0x263849,
    fogHex: 0x162230,
    fogDensity: 0.011,
    inkHex: 0x0b1117,
    accentHex: 0xffa62b,
    accentAltHex: 0x38bdf8,
    groundTintHex: 0x36414b,
    bloomTintHex: 0xff9b32,
  },
  blood_dragon_neon: {
    id: 'blood_dragon_neon',
    label: 'Blood Dragon Neon',
    skyTopHex: 0x140529,
    skyHorizonHex: 0x5c115e,
    fogHex: 0x28083a,
    fogDensity: 0.013,
    inkHex: 0x0b0414,
    accentHex: 0xff2a85,
    accentAltHex: 0x00f0ff,
    groundTintHex: 0x1e1330,
    bloomTintHex: 0xff2a85,
  },
  ww1_sepia_mud: {
    id: 'ww1_sepia_mud',
    label: 'WW1 Trench Sepia',
    skyTopHex: 0x2c241b,
    skyHorizonHex: 0x6b5842,
    fogHex: 0x4c3f30,
    fogDensity: 0.017,
    inkHex: 0x14100b,
    accentHex: 0xe39e48,
    accentAltHex: 0x8b6b43,
    groundTintHex: 0x463a2a,
    bloomTintHex: 0xff9a36,
  },
  ww2_newsreel_olive: {
    id: 'ww2_newsreel_olive',
    label: 'WW2 Olive Newsreel',
    skyTopHex: 0x1c221d,
    skyHorizonHex: 0x4c5449,
    fogHex: 0x323831,
    fogDensity: 0.013,
    inkHex: 0x0d100d,
    accentHex: 0xf5c542,
    accentAltHex: 0xd9483b,
    groundTintHex: 0x3c4338,
    bloomTintHex: 0xffa838,
  },
  scifi_orbital_cyan: {
    id: 'scifi_orbital_cyan',
    label: 'Sci-Fi Orbital Cyan',
    skyTopHex: 0x030914,
    skyHorizonHex: 0x0d2b45,
    fogHex: 0x071726,
    fogDensity: 0.010,
    inkHex: 0x040911,
    accentHex: 0x22d3ee,
    accentAltHex: 0xa855f7,
    groundTintHex: 0x1a2836,
    bloomTintHex: 0x38bdf8,
  },
  ai_swarm_amber: {
    id: 'ai_swarm_amber',
    label: 'AI Swarm Amber',
    skyTopHex: 0x0d1117,
    skyHorizonHex: 0x3a2410,
    fogHex: 0x1b1510,
    fogDensity: 0.011,
    inkHex: 0x090c10,
    accentHex: 0xf59e0b,
    accentAltHex: 0x10b981,
    groundTintHex: 0x24282e,
    bloomTintHex: 0xffb020,
  },
};

export type EraAssetId =
  | 'ww1_rhomboid_tank'
  | 'ww1_biplane'
  | 'ww2_sherman_tank'
  | 'ww2_prop_fighter'
  | 'scifi_hover_tank'
  | 'scifi_plasma_turret'
  | 'scifi_drop_pod'
  | 'canal_lock_gate'
  | 'lng_tanker'
  | 'subsea_cable_ship'
  | 'server_rack_aisle'
  | 'euv_lithography_bay'
  | 'hv_substation_pylon';

/** Build any WW1 / WW2 / Sci-Fi / Chokepoint / AI-Infra hard-surface asset (+X forward, y = 0 flush). */
export function buildEraAsset(id: EraAssetId, style?: DioramaStyleLayer): THREE.Group {
  const g = new THREE.Group();
  g.name = `v41_${id}`;
  const ink = makeInkMat(style?.inkHex ?? 0x0b1117, 0.94);
  const accentHex = style?.accentHex ?? 0xffa62b;
  const accentAltHex = style?.accentAltHex ?? 0x38bdf8;
  const accentMat = makeToonMat(accentHex, { emissive: accentHex, emissiveIntensity: 0.35 });
  const accentAltMat = makeToonMat(accentAltHex, { emissive: accentAltHex, emissiveIntensity: 0.72 });
  let updateFn: (t: number) => void = () => {};

  switch (id) {
    case 'ww1_rhomboid_tank': {
      addContactShadow(g, 5.2, 3.1, 0.56);
      const hullMat = makeToonMat(0x635946);
      const trimMat = makeToonMat(0x4a4335);
      const darkMat = makeToonMat(0x272420);
      const cleatAlt = makeToonMat(0x3f3932);
      const body = new THREE.Group();
      g.add(body);

      // Sloped rhomboid center hull
      const hullGeo = createSideExtrudeProfile(
        [
          [-1.65, 0.24],
          [1.65, 0.24],
          [1.82, 0.82],
          [0.95, 1.46],
          [-1.15, 1.46],
          [-1.82, 0.88],
        ],
        1.48,
        true,
      );
      addCelMesh(body, hullGeo, hullMat, ink, { edgeDeg: 22 });

      // Driver cupola cab + exhaust muffler + unditching beam
      addCelMesh(body, createBeveledBoxGeo(0.95, 0.34, 1.12, 0.04), trimMat, ink, { x: 0.58, y: 1.56, z: 0 });
      addCelMesh(body, new THREE.CylinderGeometry(0.11, 0.11, 1.45, 8), darkMat, ink, { x: -0.45, y: 1.54, z: 0, rz: Math.PI / 2 });
      addCelMesh(body, new THREE.CylinderGeometry(0.08, 0.08, 1.88, 6), makeToonMat(0x6d5239), ink, { x: -1.12, y: 1.62, z: 0, rx: Math.PI / 2 });

      // Side armored sponsons + tapered 6-pdr barrels with firing FX
      const barrels: THREE.Mesh[] = [];
      const fxRigs: ReturnType<typeof createBarrelFxRig>[] = [];
      for (const s of [-1, 1]) {
        const spGeo = createSideExtrudeProfile(
          [
            [-0.45, 0.42],
            [0.52, 0.48],
            [0.58, 0.92],
            [0.24, 1.18],
            [-0.45, 1.08],
          ],
          0.52,
          true,
        );
        addCelMesh(body, spGeo, trimMat, ink, { x: 0.18, y: 0, z: s * 1.28, edgeDeg: 24 });
        const bGeo = new THREE.CylinderGeometry(0.048, 0.082, 1.28, 8);
        bGeo.rotateZ(-Math.PI / 2);
        const barrel = addCelMesh(body, bGeo, darkMat, ink, { x: 1.1, y: 0.84, z: s * 1.3 });
        const muzzle = new THREE.Object3D();
        muzzle.position.set(0.68, 0, 0);
        barrel.add(muzzle);
        fxRigs.push(createBarrelFxRig(muzzle, 0.62, 0xffbe55));
        barrels.push(barrel);
      }

      // Crawling wrap-around rhomboid track loops
      const tracks = createRhomboidTrackPair({
        lengthX: 4.35,
        heightY: 1.5,
        trackWidthZ: 0.48,
        halfTrackSpreadZ: 0.96,
        trackDarkMat: darkMat,
        trackAltMat: cleatAlt,
        wheelMat: trimMat,
        ink,
        defaultSpeed: 0.82,
      });
      body.name = 'hull';
      if (tracks.group.children[0]) tracks.group.children[0].name = 'leftTrack';
      if (tracks.group.children[1]) tracks.group.children[1].name = 'rightTrack';
      g.add(tracks.group);
      g.userData.weaponAnchors = {
        combatClass: 'tank',
        muzzleAnchor: barrels[0]?.children[0] ?? barrels[0],
      };

      updateFn = (t: number) => {
        tracks.update(t, 0.82);
        applyChassisSuspension(body, t, 0.62, 1.0);
        for (let i = 0; i < barrels.length; i++) {
          const fire = evalFiringCycle(t, 2.8, i * 1.4, 0.18, 0.16);
          barrels[i].position.x = 1.1 - fire.recoilOffset;
          fxRigs[i].update(fire);
        }
      };
      break;
    }

    case 'ww1_biplane': {
      addContactShadow(g, 3.8, 4.4, 0.36);
      const olive = makeToonMat(0x6e5e44);
      const linen = makeToonMat(0x9b8763);
      const red = makeToonMat(0x8e352b);
      const wood = makeToonMat(0x5d432e);
      const dark = makeToonMat(0x1f2429);
      const plane = new THREE.Group();
      plane.position.set(0, 1.12, 0);
      g.add(plane);

      // Tapered fuselage profile
      const fuseGeo = createSideExtrudeProfile(
        [
          [-1.55, -0.06],
          [0.4, -0.26],
          [1.48, -0.22],
          [1.56, 0.2],
          [0.75, 0.3],
          [-0.25, 0.24],
          [-1.55, 0.12],
        ],
        0.54,
        true,
      );
      addCelMesh(plane, fuseGeo, olive, ink, { edgeDeg: 24 });
      // Open cockpit coaming
      addCelMesh(plane, new THREE.CylinderGeometry(0.18, 0.21, 0.12, 8), dark, ink, { x: -0.22, y: 0.29, z: 0 });
      // Twin wings + rounded wingtips + interplane struts + named wing halves for damage detachment
      plane.name = 'hull';
      const wL = addCelMesh(plane, createBeveledBoxGeo(0.86, 0.08, 2.2, 0.03), linen, ink, { x: 0.28, y: 0.62, z: 1.1 });
      const wR = addCelMesh(plane, createBeveledBoxGeo(0.86, 0.08, 2.2, 0.03), linen, ink, { x: 0.28, y: 0.62, z: -1.1 });
      wL.name = 'wingLeft';
      wR.name = 'wingRight';
      const pylonL = new THREE.Object3D(); pylonL.position.set(0.42, -0.32, 1.05); plane.add(pylonL);
      const pylonR = new THREE.Object3D(); pylonR.position.set(0.42, -0.32, -1.05); plane.add(pylonR);
      addCelMesh(plane, createBeveledBoxGeo(0.78, 0.08, 3.9, 0.03), linen, ink, { x: 0.14, y: -0.22, z: 0 });
      for (const sz of [-1.25, -0.45, 0.45, 1.25]) {
        addCelMesh(plane, new THREE.CylinderGeometry(0.025, 0.025, 0.84, 5), wood, ink, { x: 0.22, y: 0.2, z: sz });
      }
      g.userData.weaponAnchors = {
        combatClass: 'aircraft',
        muzzleAnchor: pylonL,
        launchTubeAnchors: [pylonL, pylonR],
      };
      // Tailplane & curved rudder
      addCelMesh(plane, createBeveledBoxGeo(0.54, 0.06, 1.48, 0.025), linen, ink, { x: -1.36, y: 0.08, z: 0 });
      const rudderGeo = createSideExtrudeProfile(
        [
          [-1.62, 0.06],
          [-1.08, 0.06],
          [-1.18, 0.62],
          [-1.56, 0.56],
        ],
        0.07,
        true,
      );
      addCelMesh(plane, rudderGeo, red, ink, { edgeDeg: 26 });
      // Radial cowling + spinning 2-blade prop
      addCelMesh(plane, new THREE.CylinderGeometry(0.32, 0.3, 0.32, 12), dark, ink, { x: 1.56, y: 0, z: 0, rz: Math.PI / 2 });
      const prop = new THREE.Group();
      prop.position.set(1.76, 0, 0);
      addCelMesh(prop, createBeveledBoxGeo(0.07, 1.46, 0.12, 0.02), wood, ink);
      addCelMesh(prop, new THREE.ConeGeometry(0.09, 0.22, 8), accentMat, ink, { x: 0.08, rz: -Math.PI / 2 });
      plane.add(prop);
      // Fixed landing gear
      for (const sz of [-0.52, 0.52]) {
        addCelMesh(plane, new THREE.BoxGeometry(0.07, 0.66, 0.07), dark, ink, { x: 0.6, y: -0.52, z: sz, rz: 0.15 });
        addCelMesh(plane, new THREE.CylinderGeometry(0.22, 0.22, 0.1, 10), dark, ink, { x: 0.62, y: -0.86, z: sz, rx: Math.PI / 2 });
      }
      updateFn = (t: number) => {
        prop.rotation.x = t * 22.0;
        applyAircraftHover(plane, 1.12, t, 0.4, 0.85);
      };
      break;
    }

    case 'ww2_sherman_tank': {
      addContactShadow(g, 4.9, 3.0, 0.58);
      const olive = makeToonMat(0x526148);
      const oliveDark = makeToonMat(0x3b4834);
      const trackDark = makeToonMat(0x232724);
      const trackAlt = makeToonMat(0x414842);
      const hull = new THREE.Group();
      g.add(hull);

      // Sloped Sherman hull + rounded cast transmission housing
      const hullGeo = createSideExtrudeProfile(
        [
          [-1.75, 0.34],
          [1.45, 0.34],
          [1.82, 0.64],
          [1.48, 0.94],
          [0.92, 1.16],
          [-1.65, 1.16],
        ],
        1.56,
        true,
      );
      addCelMesh(hull, hullGeo, olive, ink, { edgeDeg: 22 });
      addCelMesh(hull, createBeveledBoxGeo(1.05, 0.22, 1.48, 0.03), oliveDark, ink, { x: -1.18, y: 1.18, z: 0 });
      addCelMesh(hull, new THREE.CylinderGeometry(0.09, 0.09, 0.85, 8), trackDark, ink, { x: -1.78, y: 0.72, z: 0, rx: Math.PI / 2 });

      // Crawling oval track loops + spinning road wheels & sprockets
      const tracks = createStandardTrackPair({
        lengthX: 3.85,
        heightY: 0.68,
        trackWidthZ: 0.46,
        halfTrackSpreadZ: 0.98,
        trackDarkMat: trackDark,
        trackAltMat: trackAlt,
        wheelMat: oliveDark,
        ink,
        linkCount: 24,
        defaultSpeed: 1.35,
        wheelCount: 5,
      });
      hull.name = 'hull';
      if (tracks.group.children[0]) tracks.group.children[0].name = 'leftTrack';
      if (tracks.group.children[1]) tracks.group.children[1].name = 'rightTrack';
      g.add(tracks.group);

      // Beveled turret with cupola, bustle & recoiling 75mm barrel
      const turret = new THREE.Group();
      turret.name = 'turret';
      turret.position.set(0.06, 1.16, 0);
      addCelMesh(turret, new THREE.CylinderGeometry(0.68, 0.78, 0.64, 12), olive, ink, { y: 0.32, edgeDeg: 24 });
      addCelMesh(turret, createBeveledBoxGeo(0.75, 0.44, 0.96, 0.05), oliveDark, ink, { x: -0.6, y: 0.34, z: 0 });
      addCelMesh(turret, new THREE.CylinderGeometry(0.22, 0.25, 0.18, 8), oliveDark, ink, { x: -0.18, y: 0.72, z: 0.16 });
      const gunPivot = new THREE.Group();
      gunPivot.position.set(0.65, 0.34, 0);
      const bGeo = new THREE.CylinderGeometry(0.058, 0.092, 2.25, 8);
      bGeo.rotateZ(-Math.PI / 2);
      const barrel = addCelMesh(gunPivot, bGeo, trackDark, ink, { x: 1.05, y: 0, z: 0 });
      barrel.name = 'barrel';
      const muzzle = new THREE.Object3D();
      muzzle.position.set(1.16, 0, 0);
      barrel.add(muzzle);
      const fx = createBarrelFxRig(muzzle, 0.82, 0xffc857);
      turret.add(gunPivot);
      const whip = createWhipAntenna(1.18, trackDark, accentHex);
      whip.position.set(-0.66, 0.56, -0.34);
      turret.add(whip);
      hull.add(turret);
      g.userData.weaponAnchors = { combatClass: 'tank', muzzleAnchor: muzzle };

      updateFn = (t: number) => {
        tracks.update(t, 1.35);
        applyChassisSuspension(hull, t, 0.82, 1.0);
        const scan = evalTurretScan(t, 1.1, 0.38, 0.06, 0.05);
        const fire = evalFiringCycle(t, 2.6, 0.2, 0.26, 0.19);
        const sway = evalWhipAntennaSway(t, 1.1, 0.14);
        turret.rotation.y = scan.yawY;
        gunPivot.rotation.z = scan.elevZ;
        barrel.position.x = 1.05 - fire.recoilOffset;
        fx.update(fire);
        whip.rotation.z = sway.rotZ;
        whip.rotation.x = sway.rotX;
      };
      break;
    }

    case 'ww2_prop_fighter': {
      addContactShadow(g, 4.1, 4.6, 0.36);
      const bodyMat = makeToonMat(0x4a5c54);
      const wingMat = makeToonMat(0x5c7065);
      const glassMat = makeToonMat(0x7fd8f5, { emissive: 0x38bdf8, emissiveIntensity: 0.45 });
      const dark = makeToonMat(0x1a1e24);
      const plane = new THREE.Group();
      plane.position.set(0, 1.08, 0);
      g.add(plane);

      const fuseGeo = createSideExtrudeProfile(
        [
          [-1.72, -0.06],
          [0.35, -0.28],
          [1.68, -0.2],
          [1.76, 0.16],
          [0.72, 0.3],
          [-0.22, 0.26],
          [-1.72, 0.14],
        ],
        0.58,
        true,
      );
      addCelMesh(plane, fuseGeo, bodyMat, ink, { edgeDeg: 24 });
      // Bubble canopy glass
      addCelMesh(plane, new THREE.SphereGeometry(0.32, 10, 8), glassMat, ink, { x: -0.08, y: 0.34, z: 0, edgeDeg: 34 });
      // Swept tapered wings split into detachable wingLeft / wingRight + underwing pylons
      plane.name = 'hull';
      const fwL = addCelMesh(plane, createBeveledBoxGeo(1.08, 0.1, 2.25, 0.03), wingMat, ink, { x: 0.25, y: -0.14, z: 1.12 });
      const fwR = addCelMesh(plane, createBeveledBoxGeo(1.08, 0.1, 2.25, 0.03), wingMat, ink, { x: 0.25, y: -0.14, z: -1.12 });
      fwL.name = 'wingLeft';
      fwR.name = 'wingRight';
      const pylonFL = new THREE.Object3D(); pylonFL.position.set(0.95, -0.22, 1.05); plane.add(pylonFL);
      const pylonFR = new THREE.Object3D(); pylonFR.position.set(0.95, -0.22, -1.05); plane.add(pylonFR);
      // Wing cannons
      for (const sz of [-1.05, 1.05]) {
        addCelMesh(plane, new THREE.CylinderGeometry(0.025, 0.03, 0.65, 6), dark, ink, { x: 0.92, y: -0.14, z: sz, rz: Math.PI / 2 });
      }
      g.userData.weaponAnchors = {
        combatClass: 'aircraft',
        muzzleAnchor: pylonFL,
        launchTubeAnchors: [pylonFL, pylonFR],
      };
      // Tailfin + horizontal stabilizer
      addCelMesh(plane, createBeveledBoxGeo(0.55, 0.07, 1.65, 0.025), wingMat, ink, { x: -1.48, y: 0.06, z: 0 });
      const finGeo = createSideExtrudeProfile(
        [
          [-1.74, 0.08],
          [-1.12, 0.08],
          [-1.32, 0.82],
          [-1.68, 0.78],
        ],
        0.09,
        true,
      );
      addCelMesh(plane, finGeo, accentMat, ink, { edgeDeg: 24 });
      // Spinner + 3-blade spinning prop
      const prop = new THREE.Group();
      prop.position.set(1.82, 0, 0);
      addCelMesh(prop, new THREE.ConeGeometry(0.24, 0.36, 10), accentMat, ink, { x: 0.12, rz: -Math.PI / 2 });
      for (let i = 0; i < 3; i++) {
        const blade = new THREE.Group();
        blade.rotation.x = (i * Math.PI * 2) / 3;
        addCelMesh(blade, createBeveledBoxGeo(0.06, 0.82, 0.12, 0.018), dark, ink, { y: 0.44 });
        prop.add(blade);
      }
      plane.add(prop);
      updateFn = (t: number) => {
        prop.rotation.x = t * 26.0;
        applyAircraftHover(plane, 1.08, t, 1.5, 0.95);
      };
      break;
    }

    case 'scifi_hover_tank': {
      addContactShadow(g, 4.9, 3.3, 0.42);
      const hullMat = makeToonMat(0x233346);
      const deckMat = makeToonMat(0x324961);
      const dark = makeToonMat(0x141d28);
      const craft = new THREE.Group();
      craft.position.set(0, 0.25, 0);
      g.add(craft);

      const hullGeo = createSideExtrudeProfile(
        [
          [-1.95, 0.32],
          [1.65, 0.32],
          [2.15, 0.56],
          [1.35, 0.96],
          [-1.72, 0.96],
          [-2.05, 0.62],
        ],
        2.1,
        true,
      );
      addCelMesh(craft, hullGeo, hullMat, ink, { edgeDeg: 20 });

      const pads: THREE.Mesh[] = [];
      for (const [px, pz] of [
        [1.25, 1.08],
        [1.25, -1.08],
        [-1.25, 1.08],
        [-1.25, -1.08],
      ]) {
        addCelMesh(craft, createBeveledBoxGeo(1.05, 0.26, 0.56, 0.04), dark, ink, { x: px, y: 0.36, z: pz });
        pads.push(
          addCelMesh(craft, new THREE.CylinderGeometry(0.36, 0.44, 0.1, 10), accentAltMat, ink, { x: px, y: 0.2, z: pz, edgeDeg: 36 }),
        );
      }

      const turret = new THREE.Group();
      turret.position.set(-0.15, 0.96, 0);
      addCelMesh(turret, createBeveledBoxGeo(1.78, 0.52, 1.44, 0.07), deckMat, ink, { y: 0.26 });
      const rail = new THREE.Group();
      rail.position.set(0.75, 0.3, 0);
      addCelMesh(rail, createBeveledBoxGeo(2.3, 0.18, 0.34, 0.03), dark, ink, { x: 1.0 });
      addCelMesh(rail, new THREE.BoxGeometry(2.15, 0.08, 0.1), accentAltMat, ink, { x: 1.04, y: 0.05, z: 0.18, edgeDeg: 50 });
      addCelMesh(rail, new THREE.BoxGeometry(2.15, 0.08, 0.1), accentAltMat, ink, { x: 1.04, y: 0.05, z: -0.18, edgeDeg: 50 });
      const muzzle = new THREE.Object3D();
      muzzle.position.set(2.22, 0, 0);
      rail.add(muzzle);
      const fx = createBarrelFxRig(muzzle, 0.78, accentAltHex);
      turret.add(rail);
      craft.add(turret);

      updateFn = (t: number) => {
        applyAircraftHover(craft, 0.25, t, 2.3, 1.0);
        const scan = evalTurretScan(t, 2.0, 0.45, 0.06, 0.04);
        const fire = evalFiringCycle(t, 2.2, 0.3, 0.18, 0.18);
        turret.rotation.y = scan.yawY;
        rail.position.x = 0.75 - fire.recoilOffset;
        fx.update(fire);
        const pulse = evalBeaconPulse(t, 4.8);
        for (let i = 0; i < pads.length; i++) {
          pads[i].scale.setScalar(0.95 + pulse * 0.1);
        }
      };
      break;
    }

    case 'scifi_plasma_turret': {
      addCelPad(g, 3.2, 3.2, 0x1e2833, ink, accentAltHex);
      const baseMat = makeToonMat(0x283546);
      const turretMat = makeToonMat(0x364c64);
      addCelMesh(g, new THREE.CylinderGeometry(1.18, 1.48, 0.86, 8), baseMat, ink, { y: 0.43 });
      const turret = new THREE.Group();
      turret.position.set(0, 0.86, 0);
      addCelMesh(turret, createBeveledBoxGeo(1.52, 0.88, 1.42, 0.08), turretMat, ink, { y: 0.44 });
      const barrel = new THREE.Group();
      barrel.position.set(0.65, 0.48, 0);
      addCelMesh(barrel, new THREE.CylinderGeometry(0.16, 0.24, 1.85, 8), accentAltMat, ink, { x: 0.9, rz: -Math.PI / 2 });
      addCelMesh(barrel, createBeveledBoxGeo(1.25, 0.46, 0.56, 0.04), baseMat, ink, { x: 0.32 });
      const muzzle = new THREE.Object3D();
      muzzle.position.set(1.88, 0, 0);
      barrel.add(muzzle);
      const fx = createBarrelFxRig(muzzle, 0.85, accentAltHex);
      turret.add(barrel);
      g.add(turret);
      updateFn = (t: number) => {
        turret.rotation.y = Math.sin(t * 0.72) * 0.75;
        const fire = evalFiringCycle(t, 2.0, 0.4, 0.16, 0.18);
        barrel.position.x = 0.65 - fire.recoilOffset;
        fx.update(fire);
      };
      break;
    }

    case 'scifi_drop_pod': {
      addContactShadow(g, 2.8, 2.8, 0.52);
      const hullMat = makeToonMat(0x2c3b4a);
      const dark = makeToonMat(0x182029);
      addCelMesh(g, new THREE.CylinderGeometry(0.42, 0.98, 2.35, 6), hullMat, ink, { y: 1.24 });
      addCelMesh(g, new THREE.CylinderGeometry(0.96, 1.12, 0.24, 6), dark, ink, { y: 0.16 });
      const thruster = addCelMesh(g, new THREE.CylinderGeometry(0.32, 0.44, 0.14, 8), accentAltMat, ink, { y: 2.42, edgeDeg: 40 });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const fin = new THREE.Group();
        fin.rotation.y = a;
        addCelMesh(fin, createBeveledBoxGeo(0.68, 0.48, 0.12, 0.03), accentMat, ink, { x: 0.96, y: 0.34, rz: -0.35 });
        g.add(fin);
      }
      updateFn = (t: number) => {
        thruster.scale.setScalar(0.94 + evalBeaconPulse(t, 4.5) * 0.14);
      };
      break;
    }

    case 'canal_lock_gate': {
      addCelPad(g, 3.6, 7.6, 0x26323f, ink, accentHex);
      const concrete = makeToonMat(0x5b6673);
      const steel = makeToonMat(0x334155);
      addCelMesh(g, createBeveledBoxGeo(2.6, 2.7, 0.98, 0.06), concrete, ink, { y: 1.35, z: 3.25 });
      addCelMesh(g, createBeveledBoxGeo(2.6, 2.7, 0.98, 0.06), concrete, ink, { y: 1.35, z: -3.25 });
      const gateL = addCelMesh(g, createBeveledBoxGeo(0.42, 2.25, 2.95, 0.04), steel, ink, { x: 0.26, y: 1.12, z: 1.42 });
      const gateR = addCelMesh(g, createBeveledBoxGeo(0.42, 2.25, 2.95, 0.04), steel, ink, { x: 0.26, y: 1.12, z: -1.42 });
      for (const rz of [-0.6, 0.6]) {
        addCelMesh(gateL, new THREE.BoxGeometry(0.5, 0.14, 0.16), accentMat, ink, { z: rz, y: 0.5 });
        addCelMesh(gateR, new THREE.BoxGeometry(0.5, 0.14, 0.16), accentMat, ink, { z: rz, y: 0.5 });
      }
      addCelMesh(g, createBeveledBoxGeo(0.54, 0.24, 6.4, 0.03), accentMat, ink, { x: 0.26, y: 2.38 });
      const beacon = addCelMesh(g, new THREE.SphereGeometry(0.14, 8, 6), accentAltMat, ink, { x: 0.26, y: 2.66, z: 3.25, edgeDeg: 50 });
      updateFn = (t: number) => {
        const open = Math.max(0, Math.sin(t * 0.5)) * 0.42;
        gateL.rotation.y = open;
        gateR.rotation.y = -open;
        beacon.scale.setScalar(0.85 + evalBeaconPulse(t, 4.0) * 0.35);
      };
      break;
    }

    case 'lng_tanker': {
      addContactShadow(g, 9.2, 3.3, 0.46);
      const hullMat = makeToonMat(0x1f2f42);
      const bridgeMat = makeToonMat(0xe2e8f0);
      const ship = new THREE.Group();
      g.add(ship);
      addCelMesh(ship, createShipHullGeo(8.6, 2.55, 1.05, 0.24, 0.08, 0.04), hullMat, ink, { edgeDeg: 22 });
      addCelMesh(ship, createBeveledBoxGeo(1.55, 1.8, 1.92, 0.06), bridgeMat, ink, { x: -2.95, y: 1.92 });
      addCelMesh(ship, createBeveledBoxGeo(0.14, 0.32, 1.65, 0.02), accentAltMat, ink, { x: -2.14, y: 2.42, edgeDeg: 45 });
      addCelMesh(ship, new THREE.CylinderGeometry(0.28, 0.34, 0.78, 8), accentMat, ink, { x: -3.3, y: 3.05 });
      // Iconic 4 Moss LNG domes with equatorial bands
      for (let i = 0; i < 4; i++) {
        const dx = -0.85 + i * 1.62;
        addCelMesh(ship, new THREE.SphereGeometry(0.84, 14, 10), bridgeMat, ink, { x: dx, y: 1.32, edgeDeg: 28 });
        addCelMesh(ship, new THREE.TorusGeometry(0.86, 0.05, 6, 16), accentMat, ink, { x: dx, y: 1.32, rx: Math.PI / 2, edgeDeg: 45 });
      }
      addCelMesh(ship, createBeveledBoxGeo(6.4, 0.12, 0.34, 0.02), hullMat, ink, { x: 0.6, y: 2.22 });
      updateFn = (t: number) => applyVesselWave(ship, t, 0.5, 0.85);
      break;
    }

    case 'subsea_cable_ship': {
      addContactShadow(g, 6.8, 2.8, 0.46);
      const hullMat = makeToonMat(0x264653);
      const bridgeMat = makeToonMat(0xf1f5f9);
      const ship = new THREE.Group();
      g.add(ship);
      addCelMesh(ship, createShipHullGeo(6.2, 2.15, 0.96, 0.28, 0.06, 0.04), hullMat, ink, { edgeDeg: 22 });
      addCelMesh(ship, createBeveledBoxGeo(1.55, 1.4, 1.68, 0.06), bridgeMat, ink, { x: 1.4, y: 1.64 });
      addCelMesh(ship, createBeveledBoxGeo(0.12, 0.26, 1.45, 0.02), accentAltMat, ink, { x: 2.18, y: 2.02, edgeDeg: 45 });
      const radar = addCelMesh(ship, createBeveledBoxGeo(0.18, 0.18, 0.95, 0.02), accentMat, ink, { x: 1.4, y: 2.52 });
      // Rotating orange cable carousel drum
      const drum = addCelMesh(ship, new THREE.CylinderGeometry(0.76, 0.76, 0.86, 14), accentMat, ink, { x: -1.05, y: 1.38 });
      // Aft hydraulic A-frame gantry
      addCelMesh(ship, createBeveledBoxGeo(0.32, 1.55, 0.18, 0.03), makeToonMat(0xf97316), ink, { x: -2.65, y: 1.42, z: 0.76 });
      addCelMesh(ship, createBeveledBoxGeo(0.32, 1.55, 0.18, 0.03), makeToonMat(0xf97316), ink, { x: -2.65, y: 1.42, z: -0.76 });
      addCelMesh(ship, createBeveledBoxGeo(0.34, 0.22, 1.72, 0.03), makeToonMat(0xf97316), ink, { x: -2.65, y: 2.18 });
      updateFn = (t: number) => {
        applyVesselWave(ship, t, 1.3, 1.0);
        radar.rotation.y = t * 2.8;
        drum.rotation.y = t * 0.45;
      };
      break;
    }

    case 'server_rack_aisle': {
      addCelPad(g, 5.2, 2.4, 0x181f29, ink, accentAltHex);
      const rackMat = makeToonMat(0x1f2735);
      const leds: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const rx = -1.65 + i * 1.1;
        addCelMesh(g, createBeveledBoxGeo(0.92, 2.4, 1.24, 0.04), rackMat, ink, { x: rx, y: 1.2 });
        leds.push(addCelMesh(g, new THREE.BoxGeometry(0.08, 1.82, 0.14), accentAltMat, ink, { x: rx + 0.47, y: 1.2, z: 0.28, edgeDeg: 50 }));
        leds.push(addCelMesh(g, new THREE.BoxGeometry(0.08, 1.82, 0.14), accentMat, ink, { x: rx + 0.47, y: 1.2, z: -0.28, edgeDeg: 50 }));
      }
      addCelMesh(g, createBeveledBoxGeo(4.8, 0.18, 0.86, 0.03), makeToonMat(0x3b4859), ink, { y: 2.52 });
      updateFn = (t: number) => {
        for (let i = 0; i < leds.length; i++) {
          leds[i].visible = Math.sin(t * (3.6 + i * 0.5) + i * 1.3) > -0.35;
        }
      };
      break;
    }

    case 'euv_lithography_bay': {
      addCelPad(g, 5.4, 3.8, 0x202833, ink, accentHex);
      const white = makeToonMat(0xd8dee9);
      const slate = makeToonMat(0x3b4252);
      addCelMesh(g, createBeveledBoxGeo(4.45, 2.42, 2.85, 0.08), white, ink, { y: 1.21 });
      addCelMesh(g, createBeveledBoxGeo(1.75, 1.32, 1.56, 0.05), slate, ink, { x: 0.45, y: 1.65 });
      const laser = addCelMesh(g, new THREE.CylinderGeometry(0.36, 0.36, 2.52, 12), accentAltMat, ink, { x: -1.18, y: 1.26, z: 0.55, edgeDeg: 38 });
      addCelMesh(g, createBeveledBoxGeo(4.56, 0.18, 2.94, 0.03), accentMat, ink, { y: 2.34 });
      updateFn = (t: number) => {
        const s = 0.92 + evalBeaconPulse(t, 4.2) * 0.12;
        laser.scale.set(s, 1, s);
      };
      break;
    }

    case 'hv_substation_pylon': {
      addCelPad(g, 3.4, 3.4, 0x242c36, ink, accentHex);
      const steel = makeToonMat(0x64748b);
      addCelMesh(g, new THREE.CylinderGeometry(0.24, 0.78, 6.2, 4), steel, ink, { y: 3.1, ry: Math.PI / 4 });
      addCelMesh(g, createBeveledBoxGeo(3.9, 0.24, 0.28, 0.03), steel, ink, { y: 4.58 });
      addCelMesh(g, createBeveledBoxGeo(2.9, 0.2, 0.24, 0.03), steel, ink, { y: 5.68 });
      const insL = addCelMesh(g, new THREE.CylinderGeometry(0.13, 0.13, 0.5, 8), accentAltMat, ink, { x: -1.72, y: 4.26, edgeDeg: 40 });
      const insR = addCelMesh(g, new THREE.CylinderGeometry(0.13, 0.13, 0.5, 8), accentAltMat, ink, { x: 1.72, y: 4.26, edgeDeg: 40 });
      updateFn = (t: number) => {
        const s = 0.9 + evalBeaconPulse(t, 5.2) * 0.18;
        insL.scale.setScalar(s);
        insR.scale.setScalar(s);
      };
      break;
    }
  }

  g.userData.update = updateFn;
  return g;
}
