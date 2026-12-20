import * as THREE from 'three';
import {
  MOTION_RIG_INK_HEX,
  applyAntennaSway,
  applyBarrelRecoil,
  applyChassisSuspension,
  createBarrelFxRig,
  createContactShadowPad,
  createPlanExtrudeProfile,
  createSideExtrudeProfile,
  createWhipAntenna,
  evalChassisSuspension,
  evalFiringCycle,
  evalTurretScan,
  evalWheelSpin,
  evalWhipAntennaSway,
  getSharedToonGradientMap,
  makeCelToonMaterial,
  type CelToonOptions,
} from './dioramaMotionRig';

/**
 * Compute & Iron — Shared Hard-Surface Cel-Ink Polish Kit
 *
 * Reusable pure f(t) builders (zero Math.random()) used across all 11 overnight
 * additive asset packs (v41–v52, 188 assets):
 *  - 3-band stepped MeshToonMaterial cel-shading + #0b1117 edge outlines
 *  - Soft polygonOffset contact shadow pads seated flush at y = 0.008
 *  - Beveled ExtrudeGeometry block / sloped armored hull / tapered ship hull helpers
 *  - Real movable crawling tank track loops (closed path, rotating sprocket/idler/road wheels)
 *  - Reusable f(t) motion helpers (suspension bob, turret traverse, recoil, fans/rotors,
 *    radar sweep, beacon pulse, vessel wave roll, aircraft hover/bank, antenna sway)
 *  - Safe resource disposal skipping shared textures (gradientMap, contact shadow)
 */

export const POLISH_INK_HEX = MOTION_RIG_INK_HEX;

export {
  applyAntennaSway,
  applyBarrelRecoil,
  applyChassisSuspension,
  createBarrelFxRig,
  createContactShadowPad,
  createPlanExtrudeProfile,
  createSideExtrudeProfile,
  createWhipAntenna,
  evalChassisSuspension,
  evalFiringCycle,
  evalTurretScan,
  evalWheelSpin,
  evalWhipAntennaSway,
  getSharedToonGradientMap,
  makeCelToonMaterial,
};

export function makeInkMat(inkHex = POLISH_INK_HEX, opacity = 0.92): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({
    color: inkHex,
    transparent: opacity < 0.99,
    opacity,
  });
}

export function makeToonMat(
  color: THREE.ColorRepresentation,
  opts: CelToonOptions = {},
): THREE.MeshToonMaterial {
  return makeCelToonMaterial(color, opts);
}

export function makeDecalMat(
  color: THREE.ColorRepresentation = 0x262e36,
  opacity = 1.0,
): THREE.MeshToonMaterial {
  return makeCelToonMaterial(color, {
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    transparent: opacity < 0.99,
    opacity,
  });
}

export interface CelMeshOpts {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  edgeDeg?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  excludeFromBounds?: boolean;
}

/** Add a cel-shaded mesh with crisp #0b1117 EdgesGeometry ink outlines. */
export function addCelMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  ink: THREE.LineBasicMaterial,
  opts: CelMeshOpts = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
  mesh.rotation.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  if (opts.excludeFromBounds) mesh.userData.excludeFromBounds = true;

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo, opts.edgeDeg ?? 24),
    ink,
  );
  edges.userData.excludeFromBounds = true;
  mesh.add(edges);
  parent.add(mesh);
  return mesh;
}

/** Add a soft-edged polygonOffset contact shadow pad seated at y = 0.008. */
export function addContactShadow(
  parent: THREE.Object3D,
  widthX: number,
  depthZ: number,
  opacity = 0.52,
): THREE.Mesh {
  const pad = createContactShadowPad(widthX, depthZ, opacity);
  pad.position.y = 0.008;
  parent.add(pad);
  return pad;
}

/** Add a crisp polygonOffset ground pad + optional warning trim stripes + contact shadow. */
export function addCelPad(
  parent: THREE.Object3D,
  widthX: number,
  depthZ: number,
  padHex: THREE.ColorRepresentation = 0x262d36,
  ink?: THREE.LineBasicMaterial,
  stripeHex?: THREE.ColorRepresentation,
): THREE.Mesh {
  addContactShadow(parent, widthX * 1.12, depthZ * 1.12, 0.44);
  const geo = new THREE.BoxGeometry(widthX, 0.028, depthZ);
  const mat = makeDecalMat(padHex);
  const pad = new THREE.Mesh(geo, mat);
  pad.position.set(0, 0.014, 0);
  pad.receiveShadow = true;
  pad.userData.isContactShadow = true;
  if (ink) {
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 40), ink);
    edges.userData.excludeFromBounds = true;
    pad.add(edges);
  }
  parent.add(pad);

  if (stripeHex !== undefined) {
    const sGeo = new THREE.PlaneGeometry(widthX * 0.9, Math.min(0.14, depthZ * 0.07));
    sGeo.rotateX(-Math.PI / 2);
    const sMat = makeDecalMat(stripeHex);
    for (const sz of [-depthZ * 0.42, depthZ * 0.42]) {
      const s = new THREE.Mesh(sGeo, sMat);
      s.position.set(0, 0.031, sz);
      s.userData.excludeFromBounds = true;
      parent.add(s);
    }
  }
  return pad;
}

/**
 * Chamfered ExtrudeGeometry block centered at (0, 0, 0) so crates, bunkers,
 * chassis decks, and consoles read with crisp beveled cel-ink edges.
 */
export function createBeveledBoxGeo(
  w: number,
  h: number,
  d: number,
  bevel = 0.045,
): THREE.BufferGeometry {
  const b = Math.min(bevel, Math.min(w, h, d) * 0.22);
  const iw = Math.max(0.01, w - b * 2);
  const ih = Math.max(0.01, h - b * 2);
  const id = Math.max(0.01, d - b * 2);
  const hw = iw * 0.5;
  const hh = ih * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: id,
    bevelEnabled: b > 0.002,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -id * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tapered chamfered 4-sided pyramid (for dragon's teeth, concrete piers, bollards).
 * Bottom sits flush at y = 0.
 */
export function createChamferPyramidGeo(
  baseSize: number,
  topSize: number,
  height: number,
  sides = 4,
): THREE.BufferGeometry {
  const rBot = baseSize * 0.707;
  const rTop = topSize * 0.707;
  const geo = new THREE.CylinderGeometry(rTop, rBot, height, sides);
  if (sides === 4) geo.rotateY(Math.PI / 4);
  geo.translate(0, height * 0.5, 0);
  return geo;
}

/**
 * Tapered ship / boat hull extruded upward from y = 0 (+X forward bow).
 */
export function createShipHullGeo(
  lengthX: number,
  widthZ: number,
  heightY: number,
  bowTaper = 0.3,
  sternTaper = 0.1,
  bevel = 0.03,
): THREE.BufferGeometry {
  const hl = lengthX * 0.5;
  const hw = widthZ * 0.5;
  const bowShoulder = hl * (1 - bowTaper);
  const sternShoulder = -hl * (1 - sternTaper);
  const pts: [number, number][] = [
    [hl, 0],
    [bowShoulder, hw * 0.92],
    [sternShoulder, hw],
    [-hl, hw * 0.72],
    [-hl, -hw * 0.72],
    [sternShoulder, -hw],
    [bowShoulder, -hw * 0.92],
  ];
  return createPlanExtrudeProfile(pts, heightY, 0, true, bevel, bevel);
}

/**
 * Build an extruded U-arch shell (for hardened aircraft shelters, munitions igloos, tunnel ribs).
 * Spans along X (`lengthX`), outer radius `outerR`, wall thickness `thickness`, bottom flush at y = 0.
 */
export function createArchShellGeo(
  lengthX: number,
  outerR: number,
  thickness: number,
  segments = 14,
): THREE.BufferGeometry {
  const innerR = Math.max(0.2, outerR - thickness);
  const shape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI;
    const z = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  }
  for (let i = segments; i >= 0; i--) {
    const a = (i / segments) * Math.PI;
    const z = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    shape.lineTo(z, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthX,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 1,
  });
  // Extrude is in (z,y) extruded along +Z; rotate +Y 90deg so extrusion spans X
  geo.translate(0, 0, -lengthX * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Real steel I-beam geometry along X, centered vertically at y = 0.
 */
export function createIBeamGeo(
  lengthX: number,
  heightY = 0.28,
  widthZ = 0.26,
  flangeT = 0.048,
  webT = 0.055,
): THREE.BufferGeometry {
  const hh = heightY * 0.5;
  const hw = widthZ * 0.5;
  const hweb = webT * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, -hh + flangeT);
  shape.lineTo(hweb, -hh + flangeT);
  shape.lineTo(hweb, hh - flangeT);
  shape.lineTo(hw, hh - flangeT);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.lineTo(-hw, hh - flangeT);
  shape.lineTo(-hweb, hh - flangeT);
  shape.lineTo(-hweb, -hh + flangeT);
  shape.lineTo(-hw, -hh + flangeT);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthX,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -lengthX * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Spinning wheel pairs along X axles (+X forward, y = 0 flush).
 */
export interface WheelAssembly {
  wheels: THREE.Group[];
  update: (t: number, speed?: number) => void;
}

export function addPolishedWheels(
  parent: THREE.Group,
  xs: readonly number[],
  halfZ: number,
  radius: number,
  width: number,
  tireMat: THREE.Material,
  hubMat: THREE.Material,
  ink: THREE.LineBasicMaterial,
  spoked = false,
): WheelAssembly {
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 12);
  tireGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.025, 8);
  rimGeo.rotateX(Math.PI / 2);
  const lugGeo = new THREE.BoxGeometry(radius * 0.88, radius * 0.16, width + 0.045);

  const wheels: THREE.Group[] = [];
  for (const x of xs) {
    for (const sz of [-halfZ, halfZ]) {
      const wg = new THREE.Group();
      wg.position.set(x, radius, sz);
      addCelMesh(wg, tireGeo, tireMat, ink, { edgeDeg: 28 });
      addCelMesh(wg, rimGeo, hubMat, ink, { edgeDeg: 28 });
      addCelMesh(wg, lugGeo, tireMat, ink, { edgeDeg: 32 });
      if (spoked) {
        addCelMesh(wg, lugGeo, tireMat, ink, { rz: Math.PI / 2, edgeDeg: 32 });
      }
      parent.add(wg);
      wheels.push(wg);
    }
  }
  return {
    wheels,
    update: (t: number, speed = 1.4) => {
      const spin = evalWheelSpin(t, speed, radius);
      for (let i = 0; i < wheels.length; i++) {
        wheels[i].rotation.z = spin;
      }
    },
  };
}

/**
 * Closed-loop movable tank track path helper with repeating tread cleats
 * advancing smoothly around spinning road wheels, drive sprocket, and idler by f(t)!
 */
export interface TankTrackLoopOptions {
  /** Closed X-Y polyline loop defining the track belt centerline (in CCW or CW order). */
  pathXY: readonly [number, number][];
  /** Track belt width along Z. */
  widthZ: number;
  /** Number of visible repeating tread cleat links around the loop. */
  linkCount?: number;
  /** Road wheel centers [x, y, radius]. */
  roadWheels?: readonly [number, number, number][];
  /** Material for alternating tread cleats & housing. */
  trackDarkMat: THREE.Material;
  trackAltMat: THREE.Material;
  wheelMat: THREE.Material;
  ink: THREE.LineBasicMaterial;
  /** Optional internal core hull plate backing behind the cleats so gaps read solid. */
  includeCorePlate?: boolean;
  /** Offset Z for the track centerline (default 0). */
  zOffset?: number;
  /** Default crawling linear speed (+ = forward +X on top run). */
  defaultSpeed?: number;
}

export interface TankTrackHandle {
  group: THREE.Group;
  update: (t: number, speed?: number) => void;
}

interface PolySegment {
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  len: number;
  angle: number;
  startS: number;
}

function buildClosedPolyLookup(pointsXY: readonly [number, number][]) {
  const segs: PolySegment[] = [];
  let totalLen = 0;
  for (let i = 0; i < pointsXY.length; i++) {
    const [x0, y0] = pointsXY[i];
    const [x1, y1] = pointsXY[(i + 1) % pointsXY.length];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 1e-5) continue;
    segs.push({
      x0,
      y0,
      dx,
      dy,
      len,
      angle: Math.atan2(dy, dx),
      startS: totalLen,
    });
    totalLen += len;
  }

  const sample = (sRaw: number): { x: number; y: number; angle: number } => {
    const s = ((sRaw % totalLen) + totalLen) % totalLen;
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      if (s <= seg.startS + seg.len || i === segs.length - 1) {
        const u = Math.max(0, Math.min(1, (s - seg.startS) / seg.len));
        return {
          x: seg.x0 + seg.dx * u,
          y: seg.y0 + seg.dy * u,
          angle: seg.angle,
        };
      }
    }
    return { x: pointsXY[0][0], y: pointsXY[0][1], angle: 0 };
  };

  return { totalLen, sample };
}

export function createTankTrackLoop(opts: TankTrackLoopOptions): TankTrackHandle {
  const group = new THREE.Group();
  group.position.z = opts.zOffset ?? 0;

  const { totalLen, sample } = buildClosedPolyLookup(opts.pathXY);
  const count = opts.linkCount ?? Math.max(18, Math.round(totalLen / 0.24));
  const step = totalLen / count;
  const cleatLen = step * 0.72;
  const cleatH = 0.08;
  const defaultSpeed = opts.defaultSpeed ?? 1.45;

  // Solid recessed inner track guide plate so the loop looks armored from every angle
  if (opts.includeCorePlate !== false) {
    const coreGeo = createSideExtrudeProfile(opts.pathXY, opts.widthZ * 0.86, false);
    addCelMesh(group, coreGeo, opts.trackDarkMat, opts.ink, { edgeDeg: 32 });
  }

  // Spinning road wheels, drive sprocket & idler wheels
  const wheelMeshes: Array<{ obj: THREE.Group; radius: number }> = [];
  if (opts.roadWheels) {
    for (const [wx, wy, wr] of opts.roadWheels) {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, 0);
      const cylGeo = new THREE.CylinderGeometry(wr, wr, opts.widthZ * 0.94, 10);
      cylGeo.rotateX(Math.PI / 2);
      const hubGeo = new THREE.CylinderGeometry(wr * 0.44, wr * 0.44, opts.widthZ * 1.02, 6);
      hubGeo.rotateX(Math.PI / 2);
      const spokeGeo = new THREE.BoxGeometry(wr * 1.5, wr * 0.16, opts.widthZ * 1.04);
      addCelMesh(wg, cylGeo, opts.trackDarkMat, opts.ink, { edgeDeg: 28 });
      addCelMesh(wg, hubGeo, opts.wheelMat, opts.ink, { edgeDeg: 28 });
      addCelMesh(wg, spokeGeo, opts.wheelMat, opts.ink, { edgeDeg: 30 });
      group.add(wg);
      wheelMeshes.push({ obj: wg, radius: wr });
    }
  }

  // Repeating visible crawling tread cleat links (alternating tone reads clearly in motion!)
  const linkGeo = new THREE.BoxGeometry(cleatLen, cleatH, opts.widthZ);
  const links: THREE.Mesh[] = [];
  for (let i = 0; i < count; i++) {
    const mat = i % 2 === 0 ? opts.trackDarkMat : opts.trackAltMat;
    const link = addCelMesh(group, linkGeo, mat, opts.ink, { edgeDeg: 32 });
    links.push(link);
  }

  const update = (t: number, speed = defaultSpeed) => {
    const travel = t * speed;
    for (let i = 0; i < links.length; i++) {
      const pt = sample(i * step + travel);
      const link = links[i];
      link.position.set(pt.x, pt.y, 0);
      link.rotation.z = pt.angle;
    }
    for (let i = 0; i < wheelMeshes.length; i++) {
      const w = wheelMeshes[i];
      w.obj.rotation.z = -travel / Math.max(0.08, w.radius);
    }
  };

  // Initialize t = 0 cleanly so first frame has valid positions
  update(0, defaultSpeed);
  return { group, update };
}

/**
 * Convenience builder for a symmetric left/right pair of standard oval/trapezoid tank tracks.
 * Sits flush at y = 0 (+X forward).
 */
export function createStandardTrackPair(opts: {
  lengthX: number;
  heightY: number;
  trackWidthZ: number;
  halfTrackSpreadZ: number;
  trackDarkMat: THREE.Material;
  trackAltMat: THREE.Material;
  wheelMat: THREE.Material;
  ink: THREE.LineBasicMaterial;
  linkCount?: number;
  defaultSpeed?: number;
  wheelCount?: number;
}): TankTrackHandle {
  const hl = opts.lengthX * 0.5;
  const h = opts.heightY;
  const r = h * 0.44;
  const yBot = 0.04;
  const yTop = h - 0.04;
  const bevelX = r * 0.92;
  // Clockwise loop in XY so positive travel moves top run forward (+X) and bottom run backward
  const pathXY: [number, number][] = [
    [-hl + bevelX, yTop],
    [hl - bevelX, yTop],
    [hl, yTop - r * 0.52],
    [hl - bevelX * 0.55, yBot],
    [-hl + bevelX * 0.55, yBot],
    [-hl, yTop - r * 0.52],
  ];

  const wc = opts.wheelCount ?? 5;
  const roadWheels: [number, number, number][] = [];
  const innerLen = (hl - bevelX * 0.72) * 2;
  const wr = (h - 0.14) * 0.46;
  for (let i = 0; i < wc; i++) {
    const u = wc === 1 ? 0.5 : i / (wc - 1);
    roadWheels.push([-(innerLen * 0.5) + u * innerLen, wr + 0.05, wr]);
  }
  // Elevated idler & drive sprocket
  roadWheels.push([hl - bevelX * 0.34, yTop - r * 0.62, r * 0.66]);
  roadWheels.push([-hl + bevelX * 0.34, yTop - r * 0.62, r * 0.66]);

  const pair = new THREE.Group();
  const left = createTankTrackLoop({
    pathXY,
    widthZ: opts.trackWidthZ,
    linkCount: opts.linkCount,
    roadWheels,
    trackDarkMat: opts.trackDarkMat,
    trackAltMat: opts.trackAltMat,
    wheelMat: opts.wheelMat,
    ink: opts.ink,
    zOffset: opts.halfTrackSpreadZ,
    defaultSpeed: opts.defaultSpeed,
  });
  const right = createTankTrackLoop({
    pathXY,
    widthZ: opts.trackWidthZ,
    linkCount: opts.linkCount,
    roadWheels,
    trackDarkMat: opts.trackDarkMat,
    trackAltMat: opts.trackAltMat,
    wheelMat: opts.wheelMat,
    ink: opts.ink,
    zOffset: -opts.halfTrackSpreadZ,
    defaultSpeed: opts.defaultSpeed,
  });
  pair.add(left.group, right.group);
  return {
    group: pair,
    update: (t: number, speed?: number) => {
      left.update(t, speed);
      right.update(t, speed);
    },
  };
}

/**
 * Convenience builder for the iconic WW1 Mark IV / V wrap-around rhomboid track pair.
 * Sits flush at y = 0 (+X forward).
 */
export function createRhomboidTrackPair(opts: {
  lengthX?: number;
  heightY?: number;
  trackWidthZ?: number;
  halfTrackSpreadZ?: number;
  trackDarkMat: THREE.Material;
  trackAltMat: THREE.Material;
  wheelMat: THREE.Material;
  ink: THREE.LineBasicMaterial;
  defaultSpeed?: number;
}): TankTrackHandle {
  const hl = (opts.lengthX ?? 4.3) * 0.5;
  const h = opts.heightY ?? 1.48;
  // Iconic WW1 climbing horn profile (clockwise so top run marches +X)
  const pathXY: [number, number][] = [
    [-hl * 0.56, h - 0.05],
    [hl * 0.42, h - 0.05],
    [hl, h * 0.56],
    [hl * 0.72, 0.05],
    [-hl * 0.72, 0.05],
    [-hl, h * 0.58],
  ];
  const roadWheels: [number, number, number][] = [
    [-hl * 0.55, 0.24, 0.19],
    [-hl * 0.18, 0.24, 0.19],
    [hl * 0.18, 0.24, 0.19],
    [hl * 0.55, 0.24, 0.19],
    [hl * 0.76, h * 0.58, 0.21],
    [-hl * 0.76, h * 0.58, 0.21],
  ];
  const spread = opts.halfTrackSpreadZ ?? 0.96;
  const widthZ = opts.trackWidthZ ?? 0.48;
  const pair = new THREE.Group();
  const left = createTankTrackLoop({
    pathXY,
    widthZ,
    linkCount: 28,
    roadWheels,
    trackDarkMat: opts.trackDarkMat,
    trackAltMat: opts.trackAltMat,
    wheelMat: opts.wheelMat,
    ink: opts.ink,
    zOffset: spread,
    defaultSpeed: opts.defaultSpeed ?? 0.88,
  });
  const right = createTankTrackLoop({
    pathXY,
    widthZ,
    linkCount: 28,
    roadWheels,
    trackDarkMat: opts.trackDarkMat,
    trackAltMat: opts.trackAltMat,
    wheelMat: opts.wheelMat,
    ink: opts.ink,
    zOffset: -spread,
    defaultSpeed: opts.defaultSpeed ?? 0.88,
  });
  pair.add(left.group, right.group);
  return {
    group: pair,
    update: (t: number, speed?: number) => {
      left.update(t, speed);
      right.update(t, speed);
    },
  };
}

/** Pure f(t) plump rounded sandbag wall ring or row helper (replaces boxy sandbags). */
export function addPlumpSandbag(
  parent: THREE.Object3D,
  len: number,
  height: number,
  depth: number,
  mat: THREE.Material,
  ink: THREE.LineBasicMaterial,
  opts: CelMeshOpts = {},
): THREE.Mesh {
  const geo = new THREE.CapsuleGeometry(height * 0.52, Math.max(0.05, len - height * 0.8), 4, 8);
  geo.rotateZ(Math.PI / 2);
  geo.scale(1, 0.78, depth / Math.max(0.1, height));
  return addCelMesh(parent, geo, mat, ink, { ...opts, edgeDeg: 38 });
}

/** Pure f(t) smooth beacon pulse helper (returns 0.25..1.0 intensity factor). */
export function evalBeaconPulse(t: number, freq = 3.6, phase = 0): number {
  return 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * freq + phase), 2.2);
}

/** Pure f(t) slow naval pitch/roll/heave helper. */
export function applyVesselWave(obj: THREE.Object3D, t: number, seed = 0, amp = 1.0): void {
  const p = seed * 1.9;
  obj.rotation.x = Math.sin(t * 1.45 + p) * 0.022 * amp;
  obj.rotation.z = Math.cos(t * 1.15 + p * 0.7) * 0.014 * amp;
  obj.position.y = Math.sin(t * 1.6 + p) * 0.032 * amp;
}

/** Pure f(t) subtle aircraft/VTOL/orbital hover & banking motion. */
export function applyAircraftHover(
  obj: THREE.Object3D,
  baseY: number,
  t: number,
  seed = 0,
  amp = 1.0,
): void {
  const p = seed * 2.1;
  obj.position.y = baseY + Math.sin(t * 1.8 + p) * 0.09 * amp;
  obj.rotation.x = Math.sin(t * 1.15 + p) * 0.045 * amp;
  obj.rotation.z = Math.cos(t * 0.9 + p) * 0.022 * amp;
}

/**
 * Safely dispose geometries and non-shared materials/textures inside an asset group.
 * Never disposes textures tagged `userData.sharedAsset` (toon ramp, radial shadow).
 */
export function disposePolishedGroup(group: THREE.Group): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  group.traverse((obj) => {
    const anyObj = obj as {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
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
