import * as THREE from 'three';
import { DIORAMA_INK_HEX } from './dioramaSeaAssets';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smooth01(v: number): number {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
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

function makeToon(colorHex: number, emissiveHex = 0x000000, emissiveIntensity = 0): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity,
  });
}

function makeSteelMat(colorHex: number, roughness = 0.58, metalness = 0.42): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness,
    metalness,
  });
}

function makeCanvasLabelTexture(
  text: string,
  opts: {
    width?: number;
    height?: number;
    bg?: string;
    fg?: string;
    border?: string;
    sub?: string;
  } = {},
): THREE.CanvasTexture {
  const w = opts.width ?? 256;
  const h = opts.height ?? 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = opts.bg ?? '#071420';
    ctx.fillRect(0, 0, w, h);
    if (opts.border) {
      ctx.strokeStyle = opts.border;
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    }
    ctx.fillStyle = opts.fg ?? '#f5b041';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = opts.sub
      ? `900 ${Math.round(h * 0.42)}px ui-monospace, SFMono-Regular, Menlo, monospace`
      : `900 ${Math.round(h * 0.5)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(text, w * 0.5, opts.sub ? h * 0.4 : h * 0.52);
    if (opts.sub) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = `700 ${Math.round(h * 0.2)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText(opts.sub, w * 0.5, h * 0.74);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeHazardStripeTexture(baseHex = '#1a2430', stripeHex = '#f5b041'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = stripeHex;
    for (let x = -64; x < 320; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 20, 64);
      ctx.lineTo(x + 48, 0);
      ctx.lineTo(x + 28, 0);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  return tex;
}

export function createCutawayFloorDeck(
  width: number,
  depth: number,
  deckHex = 0x16212c,
  gridHex = 0x264256,
): THREE.Group {
  const group = new THREE.Group();
  const slabGeo = new THREE.BoxGeometry(width, 0.24, depth);
  const slab = new THREE.Mesh(slabGeo, makeSteelMat(deckHex, 0.76, 0.28));
  slab.position.set(0, -0.12, 0);
  slab.receiveShadow = true;
  addInkEdges(slab);
  group.add(slab);

  // Subtle painted tactical floor grid (polygonOffset prevents z-fighting)
  const lineMat = new THREE.MeshBasicMaterial({
    color: gridHex,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const cols = Math.max(4, Math.round(width / 2));
  for (let i = 0; i <= cols; i++) {
    const x = -width * 0.5 + (width * i) / cols;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, depth - 0.16), lineMat);
    strip.position.set(x, 0.008, 0);
    group.add(strip);
  }
  const rows = Math.max(3, Math.round(depth / 2));
  for (let j = 0; j <= rows; j++) {
    const z = -depth * 0.5 + (depth * j) / rows;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(width - 0.16, 0.012, 0.035), lineMat);
    strip.position.set(0, 0.008, z);
    group.add(strip);
  }

  // Steel perimeter bevel frame trim
  const trimMat = makeToon(0x283645);
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.1, 0.14), trimMat);
  frontTrim.position.set(0, 0.02, depth * 0.5);
  addInkEdges(frontTrim);
  group.add(frontTrim);

  const backTrim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.1, 0.14), trimMat);
  backTrim.position.set(0, 0.02, -depth * 0.5);
  addInkEdges(backTrim);
  group.add(backTrim);

  return group;
}

// ============================================================================
// 1. WAR ROOM TABLE (angled tactical holo-table + mini terrain + attack arcs)
// ============================================================================

export interface WarRoomTableHandle {
  group: THREE.Group;
  rimMat: THREE.MeshBasicMaterial;
  beaconLight: THREE.PointLight;
  update: (t: number, options?: { arcStartT?: number; alertLevel?: number }) => void;
}

export function createWarRoomTable(): WarRoomTableHandle {
  const group = new THREE.Group();

  const darkSteel = makeSteelMat(0x1f2b38, 0.55, 0.45);
  const slateHull = makeToon(0x2a3948);
  const trimMat = makeSteelMat(0x3a4d61, 0.45, 0.58);
  const rimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // Grounded plinth & recessed underglow base (flush on y = 0)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 3.6), darkSteel);
  plinth.position.set(0, 0.09, 0);
  addInkEdges(plinth);
  group.add(plinth);

  const underGlow = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.06, 2.95), rimMat);
  underGlow.position.set(0, 0.19, 0);
  group.add(underGlow);

  // Twin angled pedestal legs
  for (const sx of [-1.7, 1.7]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.88, 2.15), slateHull);
    leg.position.set(sx, 0.62, 0);
    addInkEdges(leg);
    group.add(leg);

    const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 2.5), trimMat);
    gusset.position.set(sx, 0.42, 0);
    addInkEdges(gusset);
    group.add(gusset);
  }

  // Central equipment core between legs
  const core = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.72, 1.55), darkSteel);
  core.position.set(0, 0.56, 0);
  addInkEdges(core);
  group.add(core);

  // Angled beveled tabletop frame
  const tablePivot = new THREE.Group();
  tablePivot.position.set(0, 1.12, 0);
  tablePivot.rotation.x = 0.08;
  group.add(tablePivot);

  const tableBase = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.34, 4.3), slateHull);
  tableBase.position.set(0, 0.0, 0);
  addInkEdges(tableBase);
  tablePivot.add(tableBase);

  // Heavy cel-ink corner bumpers & perimeter rail strips
  const bezelGeoX = new THREE.BoxGeometry(7.05, 0.24, 0.28);
  for (const sz of [-2.12, 2.12]) {
    const rail = new THREE.Mesh(bezelGeoX, trimMat);
    rail.position.set(0, 0.16, sz);
    addInkEdges(rail);
    tablePivot.add(rail);

    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.05, 0.07), rimMat);
    glowStrip.position.set(0, 0.29, sz * 0.94);
    tablePivot.add(glowStrip);
  }
  const bezelGeoZ = new THREE.BoxGeometry(0.28, 0.24, 4.5);
  for (const sx of [-3.38, 3.38]) {
    const rail = new THREE.Mesh(bezelGeoZ, trimMat);
    rail.position.set(sx, 0.16, 0);
    addInkEdges(rail);
    tablePivot.add(rail);

    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 3.85), rimMat);
    glowStrip.position.set(sx * 0.95, 0.29, 0);
    tablePivot.add(glowStrip);
  }

  // Mini angled telemetry readout pods around table edge (zero figures)
  const podMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (const sx of [-2.2, 0, 2.2]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.34), darkSteel);
    pod.position.set(sx, 0.22, 2.28);
    pod.rotation.x = 0.42;
    addInkEdges(pod);
    tablePivot.add(pod);

    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.2), podMat);
    screen.position.set(sx, 0.29, 2.29);
    screen.rotation.x = 0.42;
    tablePivot.add(screen);
  }

  // Recessed tactical map deck with crisp polygonOffset grid
  const mapDeck = new THREE.Mesh(
    new THREE.BoxGeometry(6.35, 0.06, 3.78),
    new THREE.MeshToonMaterial({
      color: 0x0b1f30,
      emissive: 0x092438,
      emissiveIntensity: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  mapDeck.position.set(0, 0.18, 0);
  tablePivot.add(mapDeck);

  const gridLineMat = new THREE.MeshBasicMaterial({
    color: 0x2279a8,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  for (let i = -3; i <= 3; i++) {
    const gx = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.015, 3.68), gridLineMat);
    gx.position.set(i * 0.9, 0.22, 0);
    tablePivot.add(gx);
  }
  for (let j = -2; j <= 2; j++) {
    const gz = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.015, 0.025), gridLineMat);
    gz.position.set(0, 0.22, j * 0.85);
    tablePivot.add(gz);
  }

  // Raised mini low-poly terrain blocks (coastal ridges, harbor corridor, citadel target)
  const terrainBlockMat = makeToon(0x1f3a4f, 0x0e2a3d, 0.35);
  const ridgeBlocks: Array<[number, number, number, number, number]> = [
    [-2.1, -0.8, 1.35, 0.34, 1.2],
    [-1.4, -1.2, 0.9, 0.52, 0.85],
    [-0.5, 0.95, 1.45, 0.28, 0.95],
    [0.2, 1.2, 0.8, 0.42, 0.65],
    [1.85, -0.25, 1.55, 0.26, 1.75],
    [2.3, -0.75, 0.65, 0.54, 0.72],
    [2.05, 0.45, 0.48, 0.42, 0.48],
    [1.25, 0.1, 0.75, 0.16, 1.15], // Harbor pier corridor
  ];
  for (const [bx, bz, bw, bh, bd] of ridgeBlocks) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), terrainBlockMat);
    blk.position.set(bx, 0.22 + bh * 0.5, bz);
    addInkEdges(blk, 20);
    tablePivot.add(blk);
  }

  // Target corridor strip highlight
  const corridorStrip = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.025, 0.42),
    new THREE.MeshBasicMaterial({
      color: 0xf5b041,
      transparent: true,
      opacity: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  corridorStrip.position.set(1.45, 0.24, 0.05);
  tablePivot.add(corridorStrip);

  // Pulsing objective markers (rings + vertical holo pins)
  const markers: Array<{ ring: THREE.Mesh; ringMat: THREE.MeshBasicMaterial; pin: THREE.Mesh; pinMat: THREE.MeshBasicMaterial; phase: number }> = [];
  const markerSpecs: Array<[number, number, number, number]> = [
    [1.85, 0.52, -0.2, 0.0],
    [2.05, 0.68, 0.45, 0.35],
    [-2.1, 0.58, -0.8, 0.7],
  ];
  for (const [mx, my, mz, phase] of markerSpecs) {
    const isHostileTarget = mx > 0;
    const ringGeo = new THREE.RingGeometry(0.18, 0.29, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: isHostileTarget ? 0xef4444 : 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(mx, my + 0.05, mz);
    tablePivot.add(ring);

    const pinMat = new THREE.MeshBasicMaterial({
      color: isHostileTarget ? 0xff5a5a : 0x7dd3fc,
      transparent: true,
      opacity: 0.82,
    });
    const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), pinMat);
    pin.position.set(mx, my + 0.42, mz);
    addInkEdges(pin, 20);
    tablePivot.add(pin);
    markers.push({ ring, ringMat, pin, pinMat, phase });
  }

  // Animated glowing trajectory arcs (TubeGeometry progressive drawRange)
  const arcDefs: Array<{
    pts: THREE.Vector3[];
    color: number;
    delay: number;
    duration: number;
  }> = [
    {
      pts: [
        new THREE.Vector3(-2.3, 0.55, -0.7),
        new THREE.Vector3(-0.75, 2.05, -0.2),
        new THREE.Vector3(0.65, 1.85, 0.1),
        new THREE.Vector3(1.9, 0.62, -0.2),
      ],
      color: 0xef4444,
      delay: 0.0,
      duration: 1.9,
    },
    {
      pts: [
        new THREE.Vector3(-2.0, 0.5, 0.95),
        new THREE.Vector3(-0.4, 1.75, 1.15),
        new THREE.Vector3(1.05, 1.55, 0.7),
        new THREE.Vector3(2.05, 0.68, 0.45),
      ],
      color: 0xf5b041,
      delay: 0.45,
      duration: 1.8,
    },
    {
      pts: [
        new THREE.Vector3(-1.3, 0.65, -1.25),
        new THREE.Vector3(0.1, 2.45, -1.05),
        new THREE.Vector3(1.3, 1.95, -0.75),
        new THREE.Vector3(2.3, 0.8, -0.75),
      ],
      color: 0xef4444,
      delay: 0.85,
      duration: 1.75,
    },
  ];

  const arcs: Array<{
    curve: THREE.CatmullRomCurve3;
    tube: THREE.Mesh;
    totalIndices: number;
    pip: THREE.Mesh;
    delay: number;
    duration: number;
  }> = [];

  for (const def of arcDefs) {
    const curve = new THREE.CatmullRomCurve3(def.pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.048, 6, false);
    const totalIndices = tubeGeo.index ? tubeGeo.index.count : tubeGeo.attributes.position.count;
    tubeGeo.setDrawRange(0, 0);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: def.color,
      transparent: true,
      opacity: 0.95,
    });
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    tube.userData.excludeFromBounds = true;
    tablePivot.add(tube);

    const pip = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.1, 0),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4 }),
    );
    pip.visible = false;
    pip.userData.excludeFromBounds = true;
    tablePivot.add(pip);

    arcs.push({ curve, tube, totalIndices, pip, delay: def.delay, duration: def.duration });
  }

  // Faint overhead holo projection glow light
  const beaconLight = new THREE.PointLight(0x38bdf8, 2.2, 9.5, 1.8);
  beaconLight.position.set(0, 2.6, 0);
  group.add(beaconLight);

  const _cyan = new THREE.Color(0x38bdf8);
  const _amber = new THREE.Color(0xf5b041);
  const _red = new THREE.Color(0xef4444);

  return {
    group,
    rimMat,
    beaconLight,
    update: (t, options = {}) => {
      const arcStartT = options.arcStartT ?? 0.35;
      const alertLevel = clamp01(options.alertLevel ?? smooth01((t - arcStartT) / 2.2));

      rimMat.color.copy(_cyan).lerp(_amber, alertLevel);
      podMat.color.copy(_cyan).lerp(_amber, alertLevel);
      beaconLight.color.copy(_cyan).lerp(_amber, alertLevel * 0.85);
      beaconLight.intensity = 2.0 + Math.sin(t * 5.2) * 0.35 * alertLevel + alertLevel * 0.9;

      for (const arc of arcs) {
        const u = clamp01((t - (arcStartT + arc.delay)) / arc.duration);
        const eased = smooth01(u);
        const count = Math.floor(eased * arc.totalIndices);
        // Align to triangle boundary (multiple of 3)
        const aligned = count - (count % 3);
        arc.tube.geometry.setDrawRange(0, aligned);
        arc.tube.visible = aligned > 0;
        if (u > 0.01 && u < 1.0) {
          arc.pip.visible = true;
          arc.curve.getPointAt(eased, arc.pip.position);
          arc.pip.rotation.set(t * 4.5, t * 3.1, 0);
        } else if (u >= 1.0) {
          arc.pip.visible = true;
          arc.curve.getPointAt(1, arc.pip.position);
          const pulse = 0.85 + Math.sin(t * 9.0 + arc.delay) * 0.35;
          arc.pip.scale.setScalar(pulse);
        } else {
          arc.pip.visible = false;
        }
      }

      for (const m of markers) {
        const p = (t * 0.9 + m.phase) % 1;
        m.ring.scale.setScalar(0.8 + p * 2.1);
        m.ringMat.opacity = (1 - p) * 0.9;
        m.pin.position.y = 0.94 + Math.sin(t * 3.2 + m.phase * 6.28) * 0.08;
        m.pin.rotation.y = t * 2.2 + m.phase * 4;
        if (alertLevel > 0.5 && m.phase < 0.5) {
          m.pinMat.color.copy(_red).lerp(_amber, 0.5 + 0.5 * Math.sin(t * 10 + m.phase));
        }
      }

      corridorStrip.scale.set(1, 1, 0.92 + 0.08 * Math.sin(t * 6.0));
    },
  };
}

// ============================================================================
// 2. RADAR WALL SCREEN (curved multi-panel command wall + sweep + ALERT blocks)
// ============================================================================

export interface RadarWallScreenHandle {
  group: THREE.Group;
  update: (t: number, options?: { lockT?: number; alertLevel?: number }) => void;
}

export function createRadarWallScreen(): RadarWallScreenHandle {
  const group = new THREE.Group();

  const frameSteel = makeSteelMat(0x1b2632, 0.6, 0.44);
  const hullSlate = makeToon(0x253445);
  const trimSlate = makeToon(0x374a5e);
  const screenBgMat = makeToon(0x061621, 0x051a27, 0.72);
  const accentMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // Grounded curved structural plinth & back frame (flush on y = 0)
  const panelCount = 5;
  const arcRadius = 7.4;
  const bayAngles = [-0.46, -0.23, 0, 0.23, 0.46];
  const centerX = -4.2; // Curved wall opens toward +X camera side

  const wallArc = new THREE.Group();
  wallArc.position.set(centerX + arcRadius, 0, 0);
  group.add(wallArc);

  const sweepGroup = new THREE.Group();
  const blipMeshes: Array<{ mesh: THREE.Mesh; ring: THREE.Mesh; ringMat: THREE.MeshBasicMaterial; mat: THREE.MeshBasicMaterial; baseAngle: number; r0: number; r1: number }> = [];
  const altBarsLeft: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseH: number; phase: number }> = [];
  const altBarsRight: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseH: number; phase: number }> = [];
  const alertBlockMats: THREE.MeshBasicMaterial[] = [];

  const alertTex = makeCanvasLabelTexture('ALERT', {
    bg: '#450a0a',
    fg: '#fef2f2',
    border: '#ef4444',
    sub: 'INTERCEPT LOCK',
  });
  const trackTex = makeCanvasLabelTexture('TRACK', {
    bg: '#082032',
    fg: '#7dd3fc',
    border: '#38bdf8',
    sub: 'ALT / RNG SCAN',
  });

  for (let i = 0; i < panelCount; i++) {
    const ang = bayAngles[i];
    const bay = new THREE.Group();
    bay.position.set(-Math.cos(ang) * arcRadius, 0, Math.sin(ang) * arcRadius);
    bay.rotation.y = -ang;
    wallArc.add(bay);

    const bayW = i === 2 ? 3.25 : 1.95;

    // Grounded base kickplate + lower desk console shelf
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, bayW + 0.08), frameSteel);
    base.position.set(0.18, 0.36, 0);
    addInkEdges(base);
    bay.add(base);

    const lowerGlow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, bayW - 0.16), accentMat);
    lowerGlow.position.set(0.67, 0.62, 0);
    bay.add(lowerGlow);

    // Tall backing display cabinet
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 3.65, bayW + 0.06), hullSlate);
    cabinet.position.set(-0.08, 2.52, 0);
    addInkEdges(cabinet);
    bay.add(cabinet);

    // Header cornice + status LED bar
    const header = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, bayW + 0.12), trimSlate);
    header.position.set(0.04, 4.46, 0);
    addInkEdges(header);
    bay.add(header);

    const headerStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, bayW - 0.24), accentMat);
    headerStrip.position.set(0.43, 4.46, 0);
    bay.add(headerStrip);

    // Main screen face plane (facing +X)
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.12, bayW - 0.22), screenBgMat);
    screen.position.set(0.22, 2.52, 0);
    bay.add(screen);

    // Center hero radar screen (bay 2)
    if (i === 2) {
      const rx = 0.27;
      const ry = 2.52;
      const rad = 1.28;

      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(rad, 28),
        new THREE.MeshBasicMaterial({ color: 0x06202e }),
      );
      disc.rotation.y = Math.PI / 2;
      disc.position.set(rx, ry, 0);
      bay.add(disc);

      // Concentric range rings
      const ringLineMat = new THREE.MeshBasicMaterial({ color: 0x2292bd });
      for (const frac of [0.33, 0.66, 1.0]) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(rad * frac - 0.024, rad * frac, 32),
          ringLineMat,
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(rx + 0.01, ry, 0);
        bay.add(ring);
      }

      // Crosshair axes
      const hAxis = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, rad * 2), ringLineMat);
      hAxis.position.set(rx + 0.012, ry, 0);
      bay.add(hAxis);
      const vAxis = new THREE.Mesh(new THREE.BoxGeometry(0.012, rad * 2, 0.022), ringLineMat);
      vAxis.position.set(rx + 0.012, ry, 0);
      bay.add(vAxis);

      // Rotating sweep wedge + leading line
      sweepGroup.position.set(rx + 0.022, ry, 0);
      const wedgeGeo = new THREE.CircleGeometry(rad - 0.03, 14, 0, 0.58);
      wedgeGeo.rotateY(Math.PI / 2);
      const wedge = new THREE.Mesh(
        wedgeGeo,
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      sweepGroup.add(wedge);

      const lineGeo = new THREE.BoxGeometry(0.015, 0.04, rad - 0.02);
      lineGeo.translate(0, 0, (rad - 0.02) * 0.5);
      const leadLine = new THREE.Mesh(
        lineGeo,
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
      );
      leadLine.rotation.x = -Math.PI / 2;
      sweepGroup.add(leadLine);
      bay.add(sweepGroup);

      // Incoming bogey blips drifting inward
      const blipSpecs: Array<[number, number, number]> = [
        [0.65, 1.05, 0.36],
        [2.1, 1.12, 0.44],
        [3.75, 0.96, 0.5],
        [5.1, 1.08, 0.62],
      ];
      for (const [bAng, r0, r1] of blipSpecs) {
        const bMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
        const bMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), bMat);
        bMesh.position.set(rx + 0.05, ry, 0);
        bay.add(bMesh);

        const rMat = new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
        });
        const bRing = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.155, 16), rMat);
        bRing.rotation.y = Math.PI / 2;
        bRing.position.set(rx + 0.045, ry, 0);
        bay.add(bRing);

        blipMeshes.push({ mesh: bMesh, ring: bRing, ringMat: rMat, mat: bMat, baseAngle: bAng, r0, r1 });
      }
    }

    // Inner flanking bays (1 & 3): altitude/range scrolling bars + header TRACK/ALERT blocks
    if (i === 1 || i === 3) {
      const barTarget = i === 1 ? altBarsLeft : altBarsRight;
      for (let b = 0; b < 6; b++) {
        const bMat = new THREE.MeshBasicMaterial({ color: i === 1 ? 0x38bdf8 : 0xf5b041 });
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 1.25), bMat);
        bar.position.set(0.28, 1.48 + b * 0.32, 0);
        bay.add(bar);
        barTarget.push({ mesh: bar, mat: bMat, baseH: 0.45 + (b % 3) * 0.25, phase: b * 0.85 + i });
      }

      const tagMat = new THREE.MeshBasicMaterial({ map: trackTex });
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.48), tagMat);
      tag.rotation.y = Math.PI / 2;
      tag.position.set(0.28, 3.68, 0);
      bay.add(tag);
    }

    // Outer flanking bays (0 & 4): large flickering ALERT status blocks
    if (i === 0 || i === 4) {
      for (let r = 0; r < 2; r++) {
        const aMat = new THREE.MeshBasicMaterial({
          map: alertTex,
          color: 0xffffff,
          transparent: true,
          opacity: 0.9,
        });
        const card = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.62), aMat);
        card.rotation.y = Math.PI / 2;
        card.position.set(0.28, 3.15 - r * 0.95, 0);
        bay.add(card);
        alertBlockMats.push(aMat);
      }

      const meterMat = new THREE.MeshBasicMaterial({ color: 0xf5b041 });
      const meter = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 1.32), meterMat);
      meter.position.set(0.28, 1.48, 0);
      bay.add(meter);
    }
  }

  const _cyan = new THREE.Color(0x38bdf8);
  const _amber = new THREE.Color(0xf5b041);
  const _red = new THREE.Color(0xef4444);

  return {
    group,
    update: (t, options = {}) => {
      const lockT = options.lockT ?? 1.9;
      const alertLevel = clamp01(options.alertLevel ?? smooth01((t - lockT) / 0.85));

      const strobe = 0.5 + 0.5 * Math.sin(t * 14.0);
      accentMat.color.copy(_cyan).lerp(alertLevel > 0.5 ? _red : _amber, alertLevel);

      // Rotate radar sweep wedge cleanly
      sweepGroup.rotation.x = t * 2.4;

      // Drift blips inward and flip from cyan patrol -> red intercept lock
      for (let i = 0; i < blipMeshes.length; i++) {
        const b = blipMeshes[i];
        const u = clamp01(t / 4.2);
        const rad = b.r0 + (b.r1 - b.r0) * u;
        const ang = b.baseAngle + u * 0.22;
        b.mesh.position.y = 2.52 + Math.sin(ang) * rad;
        b.mesh.position.z = Math.cos(ang) * rad;
        b.ring.position.y = b.mesh.position.y;
        b.ring.position.z = b.mesh.position.z;

        const locked = alertLevel > 0.35;
        b.mat.color.copy(_cyan).lerp(_red, alertLevel);
        b.mesh.scale.setScalar(locked ? 1.15 + strobe * 0.35 : 0.95);
        b.ringMat.opacity = locked ? 0.55 + strobe * 0.45 : 0;
        b.ring.scale.setScalar(1.0 + strobe * 0.55);
      }

      // Scrolling altitude/range telemetry bars
      const allBars = [...altBarsLeft, ...altBarsRight];
      for (const bar of allBars) {
        const wave = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * 3.8 + bar.phase));
        bar.mesh.scale.z = Math.max(0.18, wave);
        if (alertLevel > 0.55 && bar.phase > 3.5) {
          bar.mat.color.copy(_red);
        } else {
          bar.mat.color.copy(_cyan).lerp(_amber, alertLevel * 0.8);
        }
      }

      // Flickering ALERT status cards (deterministic square-ish pulse)
      for (let i = 0; i < alertBlockMats.length; i++) {
        const flick = Math.sin(t * (9.5 + i * 2.1) + i) > -0.25 ? 1.0 : 0.28;
        alertBlockMats[i].opacity = 0.18 + alertLevel * 0.82 * flick;
      }
    },
  };
}

// ============================================================================
// 3. BUNKER CORRIDOR FRAME (blast walls, strobe strips, armored blast door)
// ============================================================================

export interface BunkerCorridorFrameHandle {
  group: THREE.Group;
  strobeLight: THREE.PointLight;
  update: (t: number, options?: { sealProgress?: number; strobeIntensity?: number; alertColor?: number }) => void;
}

export function createBunkerCorridorFrame(): BunkerCorridorFrameHandle {
  const group = new THREE.Group();

  const concreteMat = makeToon(0x3a424c);
  const darkConcrete = makeToon(0x252c35);
  const steelDoorMat = makeSteelMat(0x2b3644, 0.5, 0.58);
  const pipeMat = makeSteelMat(0x4b5868, 0.42, 0.65);
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf5b041 });
  const hazardTex = makeHazardStripeTexture('#1f262e', '#f5b041');

  const len = 10.4;
  const width = 4.6;
  const height = 3.85;

  // Heavy floor slab (flush on y = 0)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(len, 0.26, width), darkConcrete);
  floor.position.set(0, -0.13, 0);
  addInkEdges(floor);
  group.add(floor);

  // Grated walkway + hazard edge stripes (polygonOffset)
  const walkway = new THREE.Mesh(
    new THREE.BoxGeometry(len - 0.6, 0.04, 2.2),
    new THREE.MeshStandardMaterial({
      color: 0x1b242e,
      roughness: 0.72,
      metalness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  walkway.position.set(0, 0.02, 0);
  group.add(walkway);

  const hazMat = new THREE.MeshBasicMaterial({
    map: hazardTex,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  for (const sz of [-1.22, 1.22]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(len - 0.8, 0.02, 0.26), hazMat);
    stripe.position.set(0, 0.032, sz);
    group.add(stripe);
  }

  // Far cutaway back wall (-Z only so camera on +Z sees cleanly inside!)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(len, height, 0.56), concreteMat);
  backWall.position.set(0, height * 0.5, -width * 0.5 + 0.1);
  addInkEdges(backWall);
  group.add(backWall);

  // Angled reinforced blast ribs along back wall & ceiling gantry arches
  for (let i = -2; i <= 2; i++) {
    const rx = i * 2.15;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.42, height, 0.48), darkConcrete);
    rib.position.set(rx, height * 0.5, -width * 0.5 + 0.52);
    addInkEdges(rib);
    group.add(rib);

    // Overhead concrete gantry beam across corridor width
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, width), darkConcrete);
    beam.position.set(rx, height - 0.16, 0);
    addInkEdges(beam);
    group.add(beam);

    // Front short cutaway stub pillar (keeps cutaway silhouette unmistakably armored)
    const stub = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.65, 0.36), darkConcrete);
    stub.position.set(rx, 0.325, width * 0.5 - 0.18);
    addInkEdges(stub);
    group.add(stub);
  }

  // Wall conduit pipes
  for (const py of [0.85, 1.22]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len - 0.6, 8), pipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, py, -width * 0.5 + 0.56);
    addInkEdges(pipe, 24);
    group.add(pipe);
  }

  // Ceiling light strips (4 transverse glowing panels)
  for (let i = 0; i < 4; i++) {
    const lx = -3.22 + i * 2.15;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 2.8), steelDoorMat);
    housing.position.set(lx, height - 0.28, 0);
    addInkEdges(housing);
    group.add(housing);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 2.52), stripMat);
    strip.position.set(lx, height - 0.35, 0);
    group.add(strip);
  }

  // Bulkhead doorway wall at +X end
  const doorX = len * 0.5 - 0.38;
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.05, width), concreteMat);
  frameTop.position.set(doorX, height - 0.525, 0);
  addInkEdges(frameTop);
  group.add(frameTop);

  for (const sz of [-1.72, 1.72]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.76, height, 1.18), concreteMat);
    jamb.position.set(doorX, height * 0.5, sz);
    addInkEdges(jamb);
    group.add(jamb);
  }

  // Dual sliding armored blast door leaves
  const leafW = 1.24;
  const leafH = 2.8;
  const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.34, leafH, leafW), steelDoorMat);
  leftLeaf.position.set(doorX - 0.04, leafH * 0.5, -1.1);
  addInkEdges(leftLeaf);
  const leftHaz = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, leafW - 0.1), hazMat);
  leftHaz.position.set(0, -0.82, 0);
  leftLeaf.add(leftHaz);
  group.add(leftLeaf);

  const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.34, leafH, leafW), steelDoorMat);
  rightLeaf.position.set(doorX - 0.04, leafH * 0.5, 1.1);
  addInkEdges(rightLeaf);
  const rightHaz = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, leafW - 0.1), hazMat);
  rightHaz.position.set(0, -0.82, 0);
  rightLeaf.add(rightHaz);
  group.add(rightLeaf);

  // Locking hydraulic piston rods above door
  const lockBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: 0xf5b041 }));
  lockBar.position.set(doorX - 0.22, 1.4, 0);
  lockBar.visible = false;
  group.add(lockBar);

  // Status beacon lights flanking door + header strobe
  for (const [bx, by, bz] of [
    [doorX - 0.42, 2.55, -1.35],
    [doorX - 0.42, 2.55, 1.35],
    [doorX - 0.42, 3.12, 0],
  ]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.14, 10), darkConcrete);
    cap.position.set(bx, by - 0.06, bz);
    addInkEdges(cap);
    group.add(cap);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), beaconMat);
    bulb.position.set(bx, by + 0.08, bz);
    group.add(bulb);
  }

  const strobeLight = new THREE.PointLight(0xf5b041, 1.6, 12, 1.7);
  strobeLight.position.set(doorX - 1.5, 2.9, 0);
  group.add(strobeLight);

  const _white = new THREE.Color(0xdde8f2);
  const _amber = new THREE.Color(0xf5b041);
  const _red = new THREE.Color(0xef4444);

  return {
    group,
    strobeLight,
    update: (t, options = {}) => {
      const seal = smooth01(options.sealProgress ?? 0);
      const strobe = clamp01(options.strobeIntensity ?? 0.5);
      const alertHex = options.alertColor ?? 0xf5b041;
      const _alert = new THREE.Color(alertHex);

      // Slide blast door leaves together cleanly until sealed
      const openOffset = 1.12;
      const closedOffset = 0.62;
      const zOff = openOffset + (closedOffset - openOffset) * seal;
      leftLeaf.position.z = -zOff;
      rightLeaf.position.z = zOff;

      // Seal indicator bar lights red/amber when locked shut
      lockBar.visible = seal > 0.92;
      (lockBar.material as THREE.MeshBasicMaterial).color.copy(seal > 0.98 ? _red : _amber);

      // Smooth deterministic strobe pulse across ceiling light strips & beacons
      const pulse = 0.5 + 0.5 * Math.sin(t * (5.5 + strobe * 9.5));
      stripMat.color.copy(_white).lerp(_alert, strobe * (0.45 + 0.55 * pulse));
      beaconMat.color.copy(_amber).lerp(_red, strobe * pulse);
      strobeLight.color.copy(_alert);
      strobeLight.intensity = 1.2 + strobe * 3.8 * (0.35 + 0.65 * pulse);
    },
  };
}

// ============================================================================
// 4. LAUNCH CONSOLE BAY (fire-control rack + sequential LED arming lights)
// ============================================================================

export interface LaunchConsoleBayHandle {
  group: THREE.Group;
  update: (t: number, options?: { armProgress?: number; fireStrobe?: number }) => void;
}

export function createLaunchConsoleBay(): LaunchConsoleBayHandle {
  const group = new THREE.Group();

  const bodySteel = makeSteelMat(0x1f2b38, 0.56, 0.44);
  const slateHull = makeToon(0x2a394b);
  const trimSteel = makeToon(0x3a4d62);

  // Grounded cabinet base flush on y = 0
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.18, 2.7), bodySteel);
  base.position.set(0, 0.09, 0);
  addInkEdges(base);
  group.add(base);

  const lowerCabinet = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.92, 2.52), slateHull);
  lowerCabinet.position.set(-0.08, 0.64, 0);
  addInkEdges(lowerCabinet);
  group.add(lowerCabinet);

  // Sloped angled control desk surface facing +X / toward viewer
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.24, 2.58), trimSteel);
  desk.position.set(0.18, 1.18, 0);
  desk.rotation.z = -0.28;
  addInkEdges(desk);
  group.add(desk);

  // Upper upright monitor rack
  const upperRack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.48, 2.52), slateHull);
  upperRack.position.set(-0.36, 1.9, 0);
  addInkEdges(upperRack);
  group.add(upperRack);

  // Top beacon pod
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf5b041 });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.26, 10), beaconMat);
  beacon.position.set(-0.34, 2.76, 0);
  addInkEdges(beacon);
  group.add(beacon);

  // Dual countdown & arming CRT screens on upright rack
  const texT3 = makeCanvasLabelTexture('T-03', { bg: '#052e16', fg: '#4ade80', border: '#22c55e', sub: 'SEQ ARM' });
  const texT2 = makeCanvasLabelTexture('T-02', { bg: '#2c1a03', fg: '#fbbf24', border: '#f5b041', sub: 'KEY RDY' });
  const texT1 = makeCanvasLabelTexture('T-01', { bg: '#3f1108', fg: '#fb923c', border: '#f97316', sub: 'IGNITION' });
  const texT0 = makeCanvasLabelTexture('T-00', { bg: '#450a0a', fg: '#ffffff', border: '#ef4444', sub: 'LAUNCH' });
  const countdownTextures = [texT3, texT2, texT1, texT0];

  const mainScreenMat = new THREE.MeshBasicMaterial({ map: texT3 });
  const mainScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.68), mainScreenMat);
  mainScreen.rotation.y = Math.PI / 2;
  mainScreen.position.set(-0.01, 2.0, -0.52);
  group.add(mainScreen);

  const armTex = makeCanvasLabelTexture('READY', { bg: '#071c2b', fg: '#38bdf8', border: '#38bdf8', sub: 'SILO 01' });
  const auxScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.88, 0.56),
    new THREE.MeshBasicMaterial({ map: armTex }),
  );
  auxScreen.rotation.y = Math.PI / 2;
  auxScreen.position.set(-0.01, 2.0, 0.62);
  group.add(auxScreen);

  // Sequential green -> amber -> red LED arming light ladder (8 LEDs)
  const ledColors = [
    0x22c55e, 0x22c55e, 0x4ade80,
    0xfacc15, 0xf5b041, 0xf97316,
    0xef4444, 0xef4444,
  ];
  const leds: Array<{ mat: THREE.MeshBasicMaterial; onHex: number }> = [];
  for (let i = 0; i < 8; i++) {
    const lz = -0.98 + i * 0.28;
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.16), bodySteel);
    bezel.position.set(0.0, 1.48, lz);
    addInkEdges(bezel);
    group.add(bezel);

    const lMat = new THREE.MeshBasicMaterial({ color: 0x16202b });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.1), lMat);
    led.position.set(0.05, 1.48, lz);
    group.add(led);
    leds.push({ mat: lMat, onHex: ledColors[i] });
  }

  // Launch button bezel on sloped desk (glows red on T-00)
  const launchBtnMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });
  const launchBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.1, 12), launchBtnMat);
  launchBtn.position.set(0.32, 1.32, 0.56);
  launchBtn.rotation.z = -0.28;
  addInkEdges(launchBtn);
  group.add(launchBtn);

  // Tactile keypad block on desk
  const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.92), bodySteel);
  keypad.position.set(0.3, 1.29, -0.45);
  keypad.rotation.z = -0.28;
  addInkEdges(keypad);
  group.add(keypad);

  const _offColor = new THREE.Color(0x16202b);
  const _amber = new THREE.Color(0xf5b041);
  const _red = new THREE.Color(0xef4444);

  return {
    group,
    update: (t, options = {}) => {
      const arm = clamp01(options.armProgress ?? 0);
      const fire = clamp01(options.fireStrobe ?? 0);
      const strobe = 0.5 + 0.5 * Math.sin(t * 16.0);

      // Update sequential green -> amber -> red arming LEDs
      const litCount = Math.floor(arm * leds.length + 0.001);
      for (let i = 0; i < leds.length; i++) {
        if (i < litCount) {
          leds[i].mat.color.setHex(leds[i].onHex);
          if (i >= 6 && fire > 0.2) {
            leds[i].mat.color.multiplyScalar(0.55 + 0.45 * strobe);
          }
        } else {
          leds[i].mat.color.copy(_offColor);
        }
      }

      // Countdown display texture step: T-03 -> T-02 -> T-01 -> T-00
      const idx = Math.min(3, Math.floor(arm * 3.99));
      if (mainScreenMat.map !== countdownTextures[idx]) {
        mainScreenMat.map = countdownTextures[idx];
        mainScreenMat.needsUpdate = true;
      }

      // Launch button + top beacon strobe
      if (fire > 0.2) {
        launchBtnMat.color.copy(_red).lerp(_amber, strobe * 0.45);
        beaconMat.color.copy(_red).lerp(_amber, strobe);
      } else {
        launchBtnMat.color.setHex(arm > 0.8 ? 0xef4444 : 0x7f1d1d);
        beaconMat.color.copy(_amber).lerp(_red, arm * 0.85);
      }
    },
  };
}
