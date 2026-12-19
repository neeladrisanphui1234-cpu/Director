import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const OCEAN_STAGE_WIDTH = 1080;
export const OCEAN_STAGE_HEIGHT = 1920;
export const OCEAN_STAGE_ASPECT = OCEAN_STAGE_WIDTH / OCEAN_STAGE_HEIGHT;
export const OCEAN_STAGE_DURATION_SEC = 4.0;

export type OceanTimeOfDay = 'night' | 'dawn' | 'storm';
export type OceanStageAction =
  | 'searchlight_track'
  | 'missile_launch'
  | 'burning_target'
  | 'idle_patrol';
export type OceanCameraMove =
  | 'dolly_in'
  | 'orbit_left'
  | 'bow_reveal'
  | 'top_down_zoom';

export interface OceanInterceptStageParams {
  timeOfDay?: OceanTimeOfDay;
  action?: OceanStageAction;
  cameraMove?: OceanCameraMove;
  flagA?: string;
  flagB?: string;
  showSoldiers?: boolean;
}

export const DEFAULT_OCEAN_STAGE_PARAMS: Required<OceanInterceptStageParams> = {
  timeOfDay: 'night',
  action: 'searchlight_track',
  cameraMove: 'dolly_in',
  flagA: 'IND',
  flagB: 'HOSTILE',
  showSoldiers: true,
};

/** Shared cel-shaded tactical diorama palette */
export const OCEAN_PALETTE = {
  skyTop: '#0b1724',
  skyMid: '#10202e',
  skyHorizon: '#162938',
  fogHex: 0x162938,
  fogDensity: 0.018,
  oceanHex: 0x153543,
  hullHex: 0x4c5a67,
  hullDarkHex: 0x36434f,
  hullLightHex: 0x627280,
  inkHex: 0x0b1117,
  amberHex: 0xf5b041,
  fireOrangeHex: 0xff6b2b,
  searchlightHex: 0xa8f0ff,
} as const;

interface TimeOfDayTheme {
  skyTopHex: number;
  skyMidHex: number;
  skyHorizonHex: number;
  fogHex: number;
  fogDensity: number;
  oceanHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  keyHex: number;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimHex: number;
  rimIntensity: number;
  envIntensity: number;
  waveAmpScale: number;
  wakeOpacity: number;
}

const TIME_OF_DAY_THEMES: Record<OceanTimeOfDay, TimeOfDayTheme> = {
  night: {
    skyTopHex: 0x0b1724,
    skyMidHex: 0x10202e,
    skyHorizonHex: 0x162938,
    fogHex: 0x162938,
    fogDensity: 0.0175,
    oceanHex: 0x153543,
    hemiSkyHex: 0x527a96,
    hemiGroundHex: 0x0b1822,
    hemiIntensity: 0.95,
    keyHex: 0xc8e4f5,
    keyIntensity: 1.55,
    keyPos: [-18, 26, 14],
    rimHex: 0x7fc4dc,
    rimIntensity: 0.72,
    envIntensity: 0.35,
    waveAmpScale: 1.0,
    wakeOpacity: 0.56,
  },
  dawn: {
    skyTopHex: 0x17223a,
    skyMidHex: 0x454965,
    skyHorizonHex: 0x9b6859,
    fogHex: 0x9b6859,
    fogDensity: 0.0135,
    oceanHex: 0x1d404f,
    hemiSkyHex: 0xe6a685,
    hemiGroundHex: 0x142634,
    hemiIntensity: 1.08,
    keyHex: 0xffc18a,
    keyIntensity: 1.85,
    keyPos: [22, 14, -22],
    rimHex: 0x9ad0e6,
    rimIntensity: 0.78,
    envIntensity: 0.48,
    waveAmpScale: 0.88,
    wakeOpacity: 0.52,
  },
  storm: {
    skyTopHex: 0x0b1118,
    skyMidHex: 0x151f28,
    skyHorizonHex: 0x202e3a,
    fogHex: 0x202e3a,
    fogDensity: 0.0225,
    oceanHex: 0x102731,
    hemiSkyHex: 0x5e7688,
    hemiGroundHex: 0x09131a,
    hemiIntensity: 0.82,
    keyHex: 0x9bb3c4,
    keyIntensity: 1.18,
    keyPos: [-14, 24, 16],
    rimHex: 0x6b90a8,
    rimIntensity: 0.65,
    envIntensity: 0.25,
    waveAmpScale: 1.65,
    wakeOpacity: 0.64,
  },
};

export interface ContactSheetFrame {
  timeSec: number;
  dataUrl: string;
}

export interface OceanInterceptDiagnostics {
  timeSec: number;
  frigateForwardDotVelocity: number;
  freighterForwardDotVelocity: number;
  missileForwardDots: number[];
  frigateNdcBounds: { minX: number; maxX: number; minY: number; maxY: number };
  freighterNdcBounds: { minX: number; maxX: number; minY: number; maxY: number };
}

export interface OceanInterceptController {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderAt: (timeSec: number) => void;
  setParams: (next: OceanInterceptStageParams) => void;
  getParams: () => Required<OceanInterceptStageParams>;
  setShowForwardArrows: (visible: boolean) => void;
  getShowForwardArrows: () => boolean;
  captureContactSheet: (timestamps?: readonly number[]) => ContactSheetFrame[];
  getDiagnosticsAt: (timeSec: number) => OceanInterceptDiagnostics;
  dispose: () => void;
}

export interface ResolvedFlagInfo {
  colorHex: number;
  cssColor: string;
  label: string;
}

const KNOWN_FLAG_PRESETS: Record<string, { cssColor: string; label: string }> = {
  IND: { cssColor: '#f59e0b', label: 'IND' },
  INDIA: { cssColor: '#f59e0b', label: 'IND' },
  BLUE: { cssColor: '#38bdf8', label: 'BLUE' },
  FRIENDLY: { cssColor: '#38bdf8', label: 'FRIENDLY' },
  US: { cssColor: '#38bdf8', label: 'USN' },
  NATO: { cssColor: '#38bdf8', label: 'NATO' },
  PAK: { cssColor: '#22c55e', label: 'PAK' },
  RED: { cssColor: '#ef4444', label: 'RED' },
  HOSTILE: { cssColor: '#ef4444', label: 'HOSTILE' },
  OPFOR: { cssColor: '#ef4444', label: 'OPFOR' },
  CARGO: { cssColor: '#f97316', label: 'CARGO' },
};

export function resolveFlagInfo(
  raw: string | undefined,
  side: 'A' | 'B',
): ResolvedFlagInfo {
  const trimmed = (raw ?? '').trim();
  const upper = trimmed.toUpperCase();
  if (upper && KNOWN_FLAG_PRESETS[upper]) {
    const preset = KNOWN_FLAG_PRESETS[upper];
    return {
      colorHex: parseInt(preset.cssColor.slice(1), 16),
      cssColor: preset.cssColor,
      label: preset.label,
    };
  }
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return {
      colorHex: parseInt(trimmed.slice(1), 16),
      cssColor: trimmed,
      label: side === 'A' ? 'UNIT-A' : 'TARGET-B',
    };
  }
  const fallbackCss = side === 'A' ? '#38bdf8' : '#ef4444';
  const fallbackLabel = trimmed ? trimmed.slice(0, 12).toUpperCase() : side === 'A' ? 'FRIGATE' : 'TARGET';
  return {
    colorHex: parseInt(fallbackCss.slice(1), 16),
    cssColor: fallbackCss,
    label: fallbackLabel,
  };
}

/** Pure deterministic wave surface height at world (x, z) and timeSec */
export function sampleOceanWaveHeight(
  x: number,
  z: number,
  timeSec: number,
  ampScale = 1.0,
): number {
  return (
    (Math.sin(x * 0.22 + timeSec * 1.15) * 0.2 +
      Math.cos(z * 0.19 - timeSec * 0.92) * 0.17 +
      Math.sin(x * 0.14 + z * 0.17 + timeSec * 1.55) * 0.1) *
    ampScale
  );
}

/** Deterministic easing helper (cubic smoothstep) */
function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Pure deterministic vessel kinematics for t in [0, 4.0].
 * Both vessels cruise smoothly on steady curved headings so their bow (+X)
 * tracks strictly along their instantaneous velocity vector.
 */
export function evaluateFrigateKinematics(
  timeSec: number,
  outPos: THREE.Vector3,
  outVel: THREE.Vector3,
  waveAmpScale = 1.0,
): void {
  const t = timeSec;
  const x = -3.4 + t * 0.62 + Math.sin(t * 0.32) * 0.22;
  const z = 8.4 - t * 0.56;
  const vx = 0.62 + Math.cos(t * 0.32) * 0.22 * 0.32;
  const vz = -0.56;
  const y = sampleOceanWaveHeight(x, z, t, waveAmpScale) * 0.42;

  outPos.set(x, y, z);
  outVel.set(vx, 0, vz);
}

export function evaluateFreighterKinematics(
  timeSec: number,
  outPos: THREE.Vector3,
  outVel: THREE.Vector3,
  waveAmpScale = 1.0,
): void {
  const t = timeSec;
  const x = 4.9 + t * 0.44;
  const z = -15.6 + t * 0.16 + Math.sin(t * 0.25) * 0.14;
  const vx = 0.44;
  const vz = 0.16 + Math.cos(t * 0.25) * 0.14 * 0.25;
  const y = sampleOceanWaveHeight(x, z, t, waveAmpScale) * 0.32;

  outPos.set(x, y, z);
  outVel.set(vx, 0, vz);
}

/**
 * Canonical +X-to-lookAt orientation rig.
 *
 * Every vessel & projectile is built strictly in local +X forward, +Y up, +Z starboard.
 * Because Three.js Object3D.lookAt(target) aligns local +Z to the target,
 * `headingRig` runs `lookAt(pos + vel)` and its child `basisXToZ` carries a
 * single right-handed orthonormal basis mapping local +X -> headingRig +Z
 * (det = +1, zero mirror or per-frame rotation flips).
 */
interface CanonicalRig {
  headingRig: THREE.Group;
  basisXToZ: THREE.Group;
  modelRoot: THREE.Group;
  forwardArrow: THREE.Group;
}

const BASIS_LOCAL_X_TO_LOOKAT_Z = new THREE.Matrix4().makeBasis(
  new THREE.Vector3(0, 0, 1), // local +X maps to headingRig +Z (lookAt forward)
  new THREE.Vector3(0, 1, 0), // local +Y remains +Y (up)
  new THREE.Vector3(-1, 0, 0), // local +Z maps to headingRig -X (right-handed, det = +1)
);
const QUAT_LOCAL_X_TO_LOOKAT_Z = new THREE.Quaternion().setFromRotationMatrix(
  BASIS_LOCAL_X_TO_LOOKAT_Z,
);

function createCanonicalRig(
  modelRoot: THREE.Group,
  arrowLength: number,
  arrowHeightY: number,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
): CanonicalRig {
  const headingRig = new THREE.Group();
  const basisXToZ = new THREE.Group();
  basisXToZ.quaternion.copy(QUAT_LOCAL_X_TO_LOOKAT_Z);

  const forwardArrow = buildForwardXArrow(arrowLength, arrowHeightY, disposables);
  forwardArrow.visible = false;
  modelRoot.add(forwardArrow);

  basisXToZ.add(modelRoot);
  headingRig.add(basisXToZ);

  return { headingRig, basisXToZ, modelRoot, forwardArrow };
}

/** Build a subtle crisp +X forward arrow mounted directly along local +X */
function buildForwardXArrow(
  length: number,
  heightY: number,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(0, heightY, 0);

  const shaftLen = Math.max(0.9, length - 0.65);
  const shaftGeo = new THREE.CylinderGeometry(0.048, 0.048, shaftLen, 8);
  shaftGeo.rotateZ(-Math.PI / 2);
  shaftGeo.translate(shaftLen * 0.5, 0, 0);

  const headGeo = new THREE.ConeGeometry(0.18, 0.65, 10);
  headGeo.rotateZ(-Math.PI / 2);
  headGeo.translate(shaftLen + 0.325, 0, 0);

  const originDotGeo = new THREE.SphereGeometry(0.09, 10, 8);

  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0xa8f0ff,
    transparent: true,
    opacity: 0.92,
    depthTest: false,
    fog: false,
  });

  const shaft = new THREE.Mesh(shaftGeo, arrowMat);
  const head = new THREE.Mesh(headGeo, arrowMat);
  const originDot = new THREE.Mesh(originDotGeo, arrowMat);
  shaft.renderOrder = 20;
  head.renderOrder = 20;
  originDot.renderOrder = 20;

  group.add(shaft, head, originDot);
  disposables.geometries.push(shaftGeo, headGeo, originDotGeo);
  disposables.materials.push(arrowMat);
  return group;
}

/** Create crisp 4-band cel-shading gradient map for MeshToonMaterial */
function createToonGradientTexture(): THREE.DataTexture {
  const stops = new Uint8Array([84, 146, 206, 255]);
  const tex = new THREE.DataTexture(stops, stops.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Seamless world-space SkyDome shader so the horizon always melts cleanly into
 * `scene.fog` with zero flat horizon step or semicircular radial blotches.
 */
function createSkyDome(
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
): {
  mesh: THREE.Mesh;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
  };
} {
  const geo = new THREE.SphereGeometry(280, 36, 24);
  const uniforms = {
    uTopColor: { value: new THREE.Color(TIME_OF_DAY_THEMES.night.skyTopHex) },
    uMidColor: { value: new THREE.Color(TIME_OF_DAY_THEMES.night.skyMidHex) },
    uHorizonColor: { value: new THREE.Color(TIME_OF_DAY_THEMES.night.skyHorizonHex) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));
        col = mix(col, uTopColor, smoothstep(0.20, 0.72, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  disposables.geometries.push(geo);
  disposables.materials.push(mat);
  return { mesh, uniforms };
}

/** Crisp helipad markings CanvasTexture for frigate aft flight deck */
function createHelipadTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#384652';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(11, 17, 23, 0.35)';
  ctx.lineWidth = 3;
  for (let x = 64; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(245, 176, 65, 0.72)';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, 476, 220);

  ctx.strokeStyle = 'rgba(226, 238, 246, 0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.moveTo(30, 128);
  ctx.lineTo(482, 128);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = '#f5b041';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(240, 128, 76, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#dce7ee';
  ctx.fillRect(204, 82, 16, 92);
  ctx.fillRect(260, 82, 16, 92);
  ctx.fillRect(204, 120, 72, 16);

  ctx.fillStyle = '#f5b041';
  ctx.fillRect(26, 26, 14, 14);
  ctx.fillRect(26, 216, 14, 14);
  ctx.fillRect(472, 26, 14, 14);
  ctx.fillRect(472, 216, 14, 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural 2D minimalist tactical soldier silhouette sprite texture */
function createSoldierSpriteTexture(pose: 'lookout' | 'rifle'): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 128, 192);

  ctx.fillStyle = 'rgba(11, 17, 23, 0.55)';
  ctx.beginPath();
  ctx.ellipse(64, 180, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawFigure = (fill: string, offsetX: number, offsetY: number) => {
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.fillStyle = fill;

    ctx.beginPath();
    ctx.arc(64, 34, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(49, 28, 30, 8);

    ctx.beginPath();
    ctx.moveTo(45, 52);
    ctx.lineTo(83, 52);
    ctx.lineTo(78, 114);
    ctx.lineTo(50, 114);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(50, 112);
    ctx.lineTo(62, 112);
    ctx.lineTo(54, 176);
    ctx.lineTo(41, 176);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(66, 112);
    ctx.lineTo(78, 112);
    ctx.lineTo(88, 176);
    ctx.lineTo(74, 176);
    ctx.closePath();
    ctx.fill();

    if (pose === 'rifle') {
      ctx.fillRect(36, 58, 12, 34);
      ctx.fillRect(78, 56, 14, 28);
      ctx.save();
      ctx.translate(68, 74);
      ctx.rotate(-0.18);
      ctx.fillRect(-16, -4, 58, 8);
      ctx.fillRect(10, 4, 8, 14);
      ctx.restore();
    } else {
      ctx.fillRect(38, 56, 11, 44);
      ctx.fillRect(76, 46, 13, 30);
      ctx.fillRect(72, 34, 20, 10);
    }

    ctx.restore();
  };

  drawFigure('#8ca7bc', -2, -1);
  drawFigure('#0e1720', 0, 0);

  ctx.fillStyle = '#f5b041';
  ctx.fillRect(61, 64, 6, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Upgrade #1: Soft translucent V-shaped sea foam ribbons.
 * Zero dashed road-like lines and zero hard dotted arcs — smooth organic V-wake
 * ribbons tapering cleanly from the stern into the dark teal water.
 */
function createWakeRibbonTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 256, 128);

  // Soft translucent V-wake wash tapering from stern (x=254) toward open water (x=0)
  const washGrad = ctx.createLinearGradient(0, 64, 256, 64);
  washGrad.addColorStop(0.0, 'rgba(168, 240, 255, 0.0)');
  washGrad.addColorStop(0.38, 'rgba(168, 240, 255, 0.07)');
  washGrad.addColorStop(0.82, 'rgba(198, 244, 255, 0.20)');
  washGrad.addColorStop(1.0, 'rgba(220, 248, 255, 0.30)');

  ctx.fillStyle = washGrad;
  ctx.beginPath();
  ctx.moveTo(254, 48);
  ctx.lineTo(254, 80);
  ctx.quadraticCurveTo(130, 102, 4, 120);
  ctx.lineTo(4, 8);
  ctx.quadraticCurveTo(130, 26, 254, 48);
  ctx.closePath();
  ctx.fill();

  // Outer & inner paired smooth V-shaped sea foam ribbons (soft feathered gradients, no dashes)
  const drawFoamRibbon = (
    ySternTop: number,
    yTailTop: number,
    ySternBot: number,
    yTailBot: number,
    width: number,
    peakAlpha: number,
  ) => {
    const ribbonGrad = ctx.createLinearGradient(10, 64, 254, 64);
    ribbonGrad.addColorStop(0.0, 'rgba(190, 242, 255, 0.0)');
    ribbonGrad.addColorStop(0.35, `rgba(190, 242, 255, ${(peakAlpha * 0.38).toFixed(3)})`);
    ribbonGrad.addColorStop(0.84, `rgba(218, 248, 255, ${peakAlpha.toFixed(3)})`);
    ribbonGrad.addColorStop(1.0, `rgba(232, 252, 255, ${(peakAlpha * 0.92).toFixed(3)})`);

    ctx.strokeStyle = ribbonGrad;
    ctx.lineCap = 'round';
    ctx.lineWidth = width;

    ctx.beginPath();
    ctx.moveTo(254, ySternTop);
    ctx.quadraticCurveTo(148, (ySternTop + yTailTop) * 0.52, 14, yTailTop);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(254, ySternBot);
    ctx.quadraticCurveTo(148, (ySternBot + yTailBot) * 0.48 + 4, 14, yTailBot);
    ctx.stroke();
  };

  // Outer Kelvin V-ribbons (soft halo + crisp inner core)
  drawFoamRibbon(51, 14, 77, 114, 9, 0.24);
  drawFoamRibbon(51, 15, 77, 113, 4, 0.42);

  // Secondary inner turbulent V-ribbons
  drawFoamRibbon(57, 36, 71, 92, 6, 0.18);
  drawFoamRibbon(59, 44, 69, 84, 3, 0.26);

  // Soft stern prop-wash taper (continuous gradient, never dashed)
  const propGrad = ctx.createLinearGradient(86, 64, 254, 64);
  propGrad.addColorStop(0.0, 'rgba(215, 246, 255, 0.0)');
  propGrad.addColorStop(0.6, 'rgba(215, 246, 255, 0.16)');
  propGrad.addColorStop(1.0, 'rgba(235, 252, 255, 0.32)');
  ctx.fillStyle = propGrad;
  ctx.beginPath();
  ctx.ellipse(202, 64, 58, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Add a cel-shaded mesh with crisp dark-ink EdgesGeometry outline */
function addOutlinedMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  edgeMaterial: THREE.LineBasicMaterial,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
  thresholdAngle = 22,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  const edgesGeo = new THREE.EdgesGeometry(geometry, thresholdAngle);
  const edges = new THREE.LineSegments(edgesGeo, edgeMaterial);
  mesh.add(edges);
  parent.add(mesh);
  disposables.geometries.push(geometry, edgesGeo);
  return mesh;
}

/** Build an extruded ship hull centered at origin, bow pointing strictly +X */
function createHullExtrudeGeometry(
  pointsXZ: readonly [number, number][],
  depthY: number,
  bottomY: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  pointsXZ.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: depthY,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bottomY, 0);
  geo.computeVertexNormals();
  return geo;
}

interface FrigateBuildResult {
  root: THREE.Group;
  searchlightAnchor: THREE.Object3D;
  bowLaunchAnchorA: THREE.Object3D;
  bowLaunchAnchorB: THREE.Object3D;
  radarBar: THREE.Object3D;
  wakeMesh: THREE.Mesh;
  soldierSprites: THREE.Sprite[];
  flagMesh: THREE.Mesh;
  flagMat: THREE.MeshBasicMaterial;
  hullBannerMat: THREE.MeshBasicMaterial;
}

/**
 * Foreground Naval Frigate
 * - Origin at center waterline (0, 0, 0)
 * - Bow strictly along +X (+4.7), stern at -4.5
 */
function buildNavalFrigate(
  materials: {
    hull: THREE.Material;
    hullDark: THREE.Material;
    hullLight: THREE.Material;
    amberGlow: THREE.Material;
    inkEdges: THREE.LineBasicMaterial;
    railingLine: THREE.LineBasicMaterial;
    helipadMat: THREE.Material;
    wakeMat: THREE.Material;
    soldierLookoutMat: THREE.SpriteMaterial;
    soldierRifleMat: THREE.SpriteMaterial;
  },
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
): FrigateBuildResult {
  const root = new THREE.Group();

  // 1. Main beveled warship hull (bow strictly at +4.7, stern transom at -4.5)
  const mainHullOutline: [number, number][] = [
    [-4.5, -0.82],
    [1.6, -0.96],
    [3.35, -0.66],
    [4.7, 0.0],
    [3.35, 0.66],
    [1.6, 0.96],
    [-4.5, 0.82],
  ];
  const hullGeo = createHullExtrudeGeometry(mainHullOutline, 1.18, -0.46);
  addOutlinedMesh(root, hullGeo, materials.hull, materials.inkEdges, disposables, 20);

  const forecastleOutline: [number, number][] = [
    [1.45, -0.86],
    [3.3, -0.58],
    [4.62, 0.0],
    [3.3, 0.58],
    [1.45, 0.86],
  ];
  const forecastleGeo = createHullExtrudeGeometry(forecastleOutline, 0.24, 0.68);
  addOutlinedMesh(root, forecastleGeo, materials.hullLight, materials.inkEdges, disposables, 22);

  const bootGeo = createHullExtrudeGeometry(mainHullOutline, 0.24, -0.52);
  bootGeo.scale(1.008, 1, 1.015);
  addOutlinedMesh(root, bootGeo, materials.hullDark, materials.inkEdges, disposables, 30);

  // Subtle flag-tinted hull identification band on port & starboard hull flanks
  const hullBannerMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  disposables.materials.push(hullBannerMat);
  const hullStripeGeo = new THREE.BoxGeometry(1.15, 0.14, 1.98);
  const hullStripe = new THREE.Mesh(hullStripeGeo, hullBannerMat);
  hullStripe.position.set(1.9, 0.44, 0);
  root.add(hullStripe);
  disposables.geometries.push(hullStripeGeo);

  // 2. Main naval gun turret + VLS launcher on foredeck (+X)
  const turretBaseGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.28, 6);
  const turretBase = addOutlinedMesh(root, turretBaseGeo, materials.hullLight, materials.inkEdges, disposables);
  turretBase.position.set(2.85, 1.06, 0);

  const barrelGeo = new THREE.CylinderGeometry(0.04, 0.055, 1.08, 8);
  barrelGeo.rotateZ(-Math.PI / 2 + 0.14);
  const barrel = addOutlinedMesh(root, barrelGeo, materials.hullDark, materials.inkEdges, disposables);
  barrel.position.set(3.45, 1.16, 0);

  const vlsGeo = new THREE.BoxGeometry(0.88, 0.14, 0.78);
  const vls = addOutlinedMesh(root, vlsGeo, materials.hullDark, materials.inkEdges, disposables);
  vls.position.set(1.9, 0.99, 0);

  // Bow missile launch anchors strictly on +X foredeck ahead of bridge
  const bowLaunchAnchorA = new THREE.Object3D();
  bowLaunchAnchorA.position.set(2.2, 1.18, 0.22);
  root.add(bowLaunchAnchorA);

  const bowLaunchAnchorB = new THREE.Object3D();
  bowLaunchAnchorB.position.set(2.2, 1.18, -0.22);
  root.add(bowLaunchAnchorB);

  // 3. Stepped bridge superstructure
  const lowerHouseGeo = new THREE.BoxGeometry(2.45, 0.88, 1.44);
  const lowerHouse = addOutlinedMesh(root, lowerHouseGeo, materials.hull, materials.inkEdges, disposables);
  lowerHouse.position.set(0.15, 1.16, 0);

  const upperBridgeGeo = new THREE.BoxGeometry(1.48, 0.64, 1.24);
  const upperBridge = addOutlinedMesh(root, upperBridgeGeo, materials.hullLight, materials.inkEdges, disposables);
  upperBridge.position.set(0.45, 1.88, 0);

  const wingGeo = new THREE.BoxGeometry(0.54, 0.22, 1.86);
  const wing = addOutlinedMesh(root, wingGeo, materials.hull, materials.inkEdges, disposables);
  wing.position.set(0.68, 1.98, 0);

  const frontWinGeo = new THREE.BoxGeometry(0.06, 0.18, 0.92);
  const frontWin = new THREE.Mesh(frontWinGeo, materials.amberGlow);
  frontWin.position.set(1.2, 1.96, 0);
  root.add(frontWin);
  disposables.geometries.push(frontWinGeo);

  const sideWinGeo = new THREE.BoxGeometry(0.68, 0.14, 1.28);
  const sideWin = new THREE.Mesh(sideWinGeo, materials.amberGlow);
  sideWin.position.set(0.55, 1.96, 0);
  root.add(sideWin);
  disposables.geometries.push(sideWinGeo);

  const lampHousingGeo = new THREE.CylinderGeometry(0.14, 0.17, 0.22, 8);
  const lampHousing = addOutlinedMesh(root, lampHousingGeo, materials.hullDark, materials.inkEdges, disposables);
  lampHousing.position.set(0.95, 2.31, 0);

  const lampLensGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const lampLensMat = new THREE.MeshBasicMaterial({ color: OCEAN_PALETTE.searchlightHex });
  const lampLens = new THREE.Mesh(lampLensGeo, lampLensMat);
  lampLens.position.set(0.99, 2.35, 0);
  root.add(lampLens);
  disposables.geometries.push(lampLensGeo);
  disposables.materials.push(lampLensMat);

  const searchlightAnchor = new THREE.Object3D();
  searchlightAnchor.position.set(0.98, 2.35, 0);
  root.add(searchlightAnchor);

  // 4. Tapered radar mast, yardarm, rotating scanner & naval flag pennant
  const mastBaseGeo = new THREE.CylinderGeometry(0.14, 0.34, 1.42, 4);
  mastBaseGeo.rotateY(Math.PI / 4);
  const mastBase = addOutlinedMesh(root, mastBaseGeo, materials.hull, materials.inkEdges, disposables);
  mastBase.position.set(0.28, 2.88, 0);

  const mastSpireGeo = new THREE.CylinderGeometry(0.04, 0.1, 0.92, 6);
  const mastSpire = addOutlinedMesh(root, mastSpireGeo, materials.hullDark, materials.inkEdges, disposables);
  mastSpire.position.set(0.28, 3.92, 0);

  const yardarmGeo = new THREE.BoxGeometry(0.08, 0.08, 1.28);
  const yardarm = addOutlinedMesh(root, yardarmGeo, materials.hullLight, materials.inkEdges, disposables);
  yardarm.position.set(0.28, 3.44, 0);

  // Crisp naval pennant flag streaming aft (-X) from mast
  const flagGeo = new THREE.PlaneGeometry(0.86, 0.44);
  flagGeo.translate(-0.43, 0, 0); // attach hoist to mast
  const flagMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
  });
  const flagMesh = addOutlinedMesh(root, flagGeo, flagMat, materials.inkEdges, disposables, 40);
  flagMesh.position.set(0.28, 4.12, 0);
  disposables.materials.push(flagMat);

  const radarBar = new THREE.Group();
  radarBar.position.set(0.28, 3.66, 0);
  const scannerGeo = new THREE.BoxGeometry(0.14, 0.1, 0.86);
  addOutlinedMesh(radarBar, scannerGeo, materials.hullLight, materials.inkEdges, disposables);
  root.add(radarBar);

  const beaconGeo = new THREE.SphereGeometry(0.075, 8, 8);
  const beacon = new THREE.Mesh(beaconGeo, materials.amberGlow);
  beacon.position.set(0.28, 4.4, 0);
  root.add(beacon);
  disposables.geometries.push(beaconGeo);

  // 5. Aft funnel + helicopter hangar + helipad flight deck
  const funnelGeo = new THREE.BoxGeometry(0.76, 0.78, 0.82);
  const funnel = addOutlinedMesh(root, funnelGeo, materials.hullDark, materials.inkEdges, disposables);
  funnel.position.set(-0.72, 1.88, 0);

  const hangarGeo = new THREE.BoxGeometry(1.38, 0.72, 1.32);
  const hangar = addOutlinedMesh(root, hangarGeo, materials.hull, materials.inkEdges, disposables);
  hangar.position.set(-1.68, 1.12, 0);

  const hangarLightGeo = new THREE.BoxGeometry(0.05, 0.16, 0.76);
  const hangarLight = new THREE.Mesh(hangarLightGeo, materials.amberGlow);
  hangarLight.position.set(-2.38, 1.28, 0);
  root.add(hangarLight);
  disposables.geometries.push(hangarLightGeo);

  const deckLightGeo = new THREE.BoxGeometry(0.1, 0.08, 0.1);
  const deckLightPositions: [number, number, number][] = [
    [-4.28, 0.84, -0.68],
    [-4.28, 0.84, 0.68],
    [-2.5, 0.84, -0.76],
    [-2.5, 0.84, 0.76],
    [1.38, 1.02, -0.78],
    [1.38, 1.02, 0.78],
  ];
  for (const [lx, ly, lz] of deckLightPositions) {
    const lightBox = new THREE.Mesh(deckLightGeo, materials.amberGlow);
    lightBox.position.set(lx, ly, lz);
    root.add(lightBox);
  }
  disposables.geometries.push(deckLightGeo);

  const helipadGeo = new THREE.PlaneGeometry(1.94, 1.44);
  helipadGeo.rotateX(-Math.PI / 2);
  const helipad = new THREE.Mesh(helipadGeo, materials.helipadMat);
  helipad.position.set(-3.42, 0.82, 0);
  root.add(helipad);
  disposables.geometries.push(helipadGeo);

  const deckAmberLight = new THREE.PointLight(OCEAN_PALETTE.amberHex, 3.2, 7.5, 1.7);
  deckAmberLight.position.set(-1.8, 2.0, 0.1);
  root.add(deckAmberLight);

  // 6. Clean deck safety railings
  const railPts: number[] = [];
  const addRailRun = (x0: number, z0: number, x1: number, z1: number, yBase: number, posts: number) => {
    const yTop = yBase + 0.24;
    const yMid = yBase + 0.12;
    railPts.push(x0, yTop, z0, x1, yTop, z1);
    railPts.push(x0, yMid, z0, x1, yMid, z1);
    for (let i = 0; i <= posts; i++) {
      const f = i / posts;
      const px = x0 + (x1 - x0) * f;
      const pz = z0 + (z1 - z0) * f;
      railPts.push(px, yBase, pz, px, yTop, pz);
    }
  };
  addRailRun(-4.42, -0.78, -2.38, -0.78, 0.8, 5);
  addRailRun(-4.42, 0.78, -2.38, 0.78, 0.8, 5);
  addRailRun(1.48, -0.82, 3.25, -0.56, 0.96, 4);
  addRailRun(1.48, 0.82, 3.25, 0.56, 0.96, 4);

  const railGeo = new THREE.BufferGeometry();
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPts, 3));
  const railings = new THREE.LineSegments(railGeo, materials.railingLine);
  root.add(railings);
  disposables.geometries.push(railGeo);

  // 7. Flat 2D minimalist soldier silhouettes (toggled cleanly by params.showSoldiers)
  const soldierSprites: THREE.Sprite[] = [];
  const soldierConfigs: Array<{ x: number; y: number; z: number; scale: number; pose: 'lookout' | 'rifle' }> = [
    { x: -3.05, y: 1.07, z: 0.42, scale: 0.52, pose: 'rifle' },
    { x: -3.62, y: 1.07, z: -0.38, scale: 0.5, pose: 'lookout' },
    { x: 0.72, y: 2.34, z: 0.76, scale: 0.48, pose: 'lookout' },
    { x: 2.32, y: 1.24, z: 0.44, scale: 0.5, pose: 'rifle' },
  ];
  for (const cfg of soldierConfigs) {
    const sprite = new THREE.Sprite(
      cfg.pose === 'rifle' ? materials.soldierRifleMat : materials.soldierLookoutMat,
    );
    sprite.position.set(cfg.x, cfg.y, cfg.z);
    sprite.scale.set(cfg.scale * 0.68, cfg.scale, 1);
    root.add(sprite);
    soldierSprites.push(sprite);
  }

  // 8. Soft V-shaped sea foam wake ribbon trailing strictly behind -X
  const wakeGeo = new THREE.PlaneGeometry(7.2, 2.8);
  wakeGeo.rotateX(-Math.PI / 2);
  const wakeMesh = new THREE.Mesh(wakeGeo, materials.wakeMat);
  wakeMesh.position.set(-7.9, 0.08, 0);
  wakeMesh.renderOrder = 3;
  root.add(wakeMesh);
  disposables.geometries.push(wakeGeo);

  return {
    root,
    searchlightAnchor,
    bowLaunchAnchorA,
    bowLaunchAnchorB,
    radarBar,
    wakeMesh,
    soldierSprites,
    flagMesh,
    flagMat,
    hullBannerMat,
  };
}

interface FreighterBuildResult {
  root: THREE.Group;
  targetAnchor: THREE.Object3D;
  wakeMesh: THREE.Mesh;
  flagMesh: THREE.Mesh;
  flagMat: THREE.MeshBasicMaterial;
  hullBannerMat: THREE.MeshBasicMaterial;
}

/**
 * Distant Cargo Freighter
 * - Origin at center waterline (0, 0, 0)
 * - Bow strictly along +X (+5.6), stern at -5.4
 */
function buildCargoFreighter(
  materials: {
    hull: THREE.Material;
    hullDark: THREE.Material;
    hullLight: THREE.Material;
    amberGlow: THREE.Material;
    inkEdges: THREE.LineBasicMaterial;
    containers: THREE.Material[];
    wakeMat: THREE.Material;
  },
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
): FreighterBuildResult {
  const root = new THREE.Group();

  const hullOutline: [number, number][] = [
    [-5.4, -1.05],
    [3.35, -1.12],
    [4.65, -0.78],
    [5.6, 0.0],
    [4.65, 0.78],
    [3.35, 1.12],
    [-5.4, 1.05],
  ];
  const hullGeo = createHullExtrudeGeometry(hullOutline, 1.32, -0.52);
  addOutlinedMesh(root, hullGeo, materials.hull, materials.inkEdges, disposables, 22);

  const bootGeo = createHullExtrudeGeometry(hullOutline, 0.28, -0.58);
  bootGeo.scale(1.006, 1, 1.012);
  addOutlinedMesh(root, bootGeo, materials.hullDark, materials.inkEdges, disposables, 30);

  const bowDeckOutline: [number, number][] = [
    [3.55, -1.02],
    [4.62, -0.72],
    [5.52, 0.0],
    [4.62, 0.72],
    [3.55, 1.02],
  ];
  const bowDeckGeo = createHullExtrudeGeometry(bowDeckOutline, 0.36, 0.76);
  addOutlinedMesh(root, bowDeckGeo, materials.hullLight, materials.inkEdges, disposables, 22);

  // Hull flag identification stripe
  const hullBannerMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  disposables.materials.push(hullBannerMat);
  const hullStripeGeo = new THREE.BoxGeometry(1.4, 0.16, 2.3);
  const hullStripe = new THREE.Mesh(hullStripeGeo, hullBannerMat);
  hullStripe.position.set(2.4, 0.48, 0);
  root.add(hullStripe);
  disposables.geometries.push(hullStripeGeo);

  // Aft accommodation superstructure
  const accomBaseGeo = new THREE.BoxGeometry(1.75, 1.38, 1.88);
  const accomBase = addOutlinedMesh(root, accomBaseGeo, materials.hullLight, materials.inkEdges, disposables);
  accomBase.position.set(-4.05, 1.52, 0);

  const bridgeTopGeo = new THREE.BoxGeometry(1.18, 0.62, 2.22);
  const bridgeTop = addOutlinedMesh(root, bridgeTopGeo, materials.hullLight, materials.inkEdges, disposables);
  bridgeTop.position.set(-3.95, 2.52, 0);

  const funnelGeo = new THREE.BoxGeometry(0.68, 0.96, 0.72);
  const funnel = addOutlinedMesh(root, funnelGeo, materials.hullDark, materials.inkEdges, disposables);
  funnel.position.set(-4.62, 2.68, 0);

  const foremastGeo = new THREE.CylinderGeometry(0.05, 0.08, 1.65, 6);
  const foremast = addOutlinedMesh(root, foremastGeo, materials.hullDark, materials.inkEdges, disposables);
  foremast.position.set(4.55, 1.94, 0);

  // Mast pennant flag for target vessel (flagB)
  const flagGeo = new THREE.PlaneGeometry(0.95, 0.48);
  flagGeo.translate(-0.475, 0, 0);
  const flagMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    side: THREE.DoubleSide,
  });
  const flagMesh = addOutlinedMesh(root, flagGeo, flagMat, materials.inkEdges, disposables, 40);
  flagMesh.position.set(4.55, 2.52, 0);
  disposables.materials.push(flagMat);

  // Warm amber cabin windows & deck lights
  const cabinStripGeo = new THREE.BoxGeometry(0.06, 0.14, 1.45);
  const cabinRow1 = new THREE.Mesh(cabinStripGeo, materials.amberGlow);
  cabinRow1.position.set(-3.16, 1.64, 0);
  const cabinRow2 = new THREE.Mesh(cabinStripGeo, materials.amberGlow);
  cabinRow2.position.set(-3.16, 1.98, 0);
  const bridgeWinGeo = new THREE.BoxGeometry(0.06, 0.18, 1.72);
  const bridgeWin = new THREE.Mesh(bridgeWinGeo, materials.amberGlow);
  bridgeWin.position.set(-3.35, 2.56, 0);
  root.add(cabinRow1, cabinRow2, bridgeWin);
  disposables.geometries.push(cabinStripGeo, bridgeWinGeo);

  const navDotGeo = new THREE.SphereGeometry(0.09, 8, 8);
  const bowLamp = new THREE.Mesh(navDotGeo, materials.amberGlow);
  bowLamp.position.set(4.55, 2.78, 0);
  const sternLamp = new THREE.Mesh(navDotGeo, materials.amberGlow);
  sternLamp.position.set(-3.95, 3.05, 0);
  root.add(bowLamp, sternLamp);
  disposables.geometries.push(navDotGeo);

  const freighterAmber = new THREE.PointLight(OCEAN_PALETTE.amberHex, 2.4, 8.0, 1.8);
  freighterAmber.position.set(-2.9, 2.2, 0.8);
  root.add(freighterAmber);

  // Stacked intermodal shipping containers
  const bayCentersX = [-2.15, -0.58, 0.98, 2.54];
  const rowOffsetsZ = [-0.46, 0.46];
  const tierHeights = [
    [2, 3],
    [3, 2],
    [2, 3],
    [2, 2],
  ];
  const containerLen = 1.44;
  const containerH = 0.44;
  const containerW = 0.82;
  const sharedContainerGeo = new THREE.BoxGeometry(containerLen, containerH, containerW);
  const sharedContainerEdges = new THREE.EdgesGeometry(sharedContainerGeo, 25);
  disposables.geometries.push(sharedContainerGeo, sharedContainerEdges);

  let colorIdx = 0;
  for (let b = 0; b < bayCentersX.length; b++) {
    for (let r = 0; r < rowOffsetsZ.length; r++) {
      const tiers = tierHeights[b][r];
      for (let tier = 0; tier < tiers; tier++) {
        const mat = materials.containers[colorIdx % materials.containers.length];
        colorIdx++;
        const box = new THREE.Mesh(sharedContainerGeo, mat);
        box.position.set(
          bayCentersX[b],
          0.86 + containerH * 0.5 + tier * containerH,
          rowOffsetsZ[r],
        );
        const outline = new THREE.LineSegments(sharedContainerEdges, materials.inkEdges);
        box.add(outline);
        root.add(box);
      }
    }
  }

  const targetAnchor = new THREE.Object3D();
  targetAnchor.position.set(0.25, 1.55, 0);
  root.add(targetAnchor);

  // Soft translucent V-shaped sea foam wake trailing strictly behind -X
  const wakeGeo = new THREE.PlaneGeometry(8.2, 3.1);
  wakeGeo.rotateX(-Math.PI / 2);
  const wakeMesh = new THREE.Mesh(wakeGeo, materials.wakeMat);
  wakeMesh.position.set(-9.3, 0.08, 0);
  wakeMesh.renderOrder = 3;
  root.add(wakeMesh);
  disposables.geometries.push(wakeGeo);

  return { root, targetAnchor, wakeMesh, flagMesh, flagMat, hullBannerMat };
}

/** Create translucent additive searchlight cone (#a8f0ff) oriented along +Z for lookAt */
function createSearchlightBeam(
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
): {
  pivot: THREE.Group;
  coneMesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uColor: { value: THREE.Color };
    uIntensity: { value: number };
  };
} {
  const pivot = new THREE.Group();

  const coneGeo = new THREE.ConeGeometry(1.0, 1.0, 32, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, 0.5);
  coneGeo.computeVertexNormals();

  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(OCEAN_PALETTE.searchlightHex) },
    uIntensity: { value: 1.0 },
  };

  const beamMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        float axial = smoothstep(0.0, 0.85, vUv.y);
        float nearLampBoost = pow(vUv.y, 2.2) * 0.42;
        float farFade = smoothstep(0.0, 0.24, vUv.y);

        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float edgeSoft = pow(ndotv, 1.55);

        float mist = 0.92 + 0.08 * sin(vUv.y * 14.0 - uTime * 2.2 + vUv.x * 6.28318);

        float alpha = clamp((axial * 0.34 + nearLampBoost) * farFade * edgeSoft * mist * uIntensity, 0.0, 0.62);
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

  const coneMesh = new THREE.Mesh(coneGeo, beamMat);
  coneMesh.renderOrder = 8;
  pivot.add(coneMesh);

  disposables.geometries.push(coneGeo);
  disposables.materials.push(beamMat);
  return { pivot, coneMesh, uniforms };
}

/**
 * Upgrade #3: Canonical +X Anti-Ship Missile Entity
 * - Nose cone strictly along +X (+0.62)
 * - Tail exhaust nozzle strictly at -X (-0.48)
 * - Mounted inside CanonicalRig so headingRig.lookAt(pos + vel) keeps nose pointed
 *   100% along instantaneous velocity vector at all times.
 */
interface MissileSystemSlot {
  rig: CanonicalRig;
  plumeMesh: THREE.Mesh;
  trailDots: THREE.Mesh[];
  launchTime: number;
  impactTime: number;
  lateralArc: number;
}

const TRAIL_DOT_COUNT = 18;

function createMissileSlot(
  launchTime: number,
  impactTime: number,
  lateralArc: number,
  materials: {
    hullLight: THREE.Material;
    hullDark: THREE.Material;
    inkEdges: THREE.LineBasicMaterial;
    amberGlow: THREE.Material;
  },
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
): MissileSystemSlot {
  const modelRoot = new THREE.Group();

  // Cylindrical fuselage along +X
  const bodyGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.78, 10);
  bodyGeo.rotateZ(-Math.PI / 2);
  addOutlinedMesh(modelRoot, bodyGeo, materials.hullLight, materials.inkEdges, disposables, 24);

  // Sharp ogive nose cone pointing strictly +X
  const noseGeo = new THREE.ConeGeometry(0.115, 0.36, 10);
  noseGeo.rotateZ(-Math.PI / 2);
  noseGeo.translate(0.57, 0, 0);
  addOutlinedMesh(modelRoot, noseGeo, materials.amberGlow, materials.inkEdges, disposables, 35);

  // Cruciform tail stabilizers at -X
  const finHGeo = new THREE.BoxGeometry(0.22, 0.025, 0.44);
  const finH = addOutlinedMesh(modelRoot, finHGeo, materials.hullDark, materials.inkEdges, disposables);
  finH.position.set(-0.28, 0, 0);

  const finVGeo = new THREE.BoxGeometry(0.22, 0.44, 0.025);
  const finV = addOutlinedMesh(modelRoot, finVGeo, materials.hullDark, materials.inkEdges, disposables);
  finV.position.set(-0.28, 0, 0);

  // Warm amber rocket exhaust cone extending behind -X (apex at tail, opening aft)
  const plumeGeo = new THREE.ConeGeometry(0.16, 1.05, 10);
  plumeGeo.rotateZ(Math.PI / 2); // apex points +X (attached to tail), base opens -X
  plumeGeo.translate(-0.92, 0, 0);
  const plumeMat = new THREE.MeshBasicMaterial({
    color: OCEAN_PALETTE.amberHex,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
  plumeMesh.renderOrder = 10;
  modelRoot.add(plumeMesh);
  disposables.geometries.push(plumeGeo);
  disposables.materials.push(plumeMat);

  const rig = createCanonicalRig(modelRoot, 2.4, 0.45, disposables);
  rig.headingRig.visible = false;

  // Pre-allocated deterministic warm amber exhaust trail orbs
  const trailDots: THREE.Mesh[] = [];
  const trailDotGeo = new THREE.SphereGeometry(0.18, 8, 8);
  disposables.geometries.push(trailDotGeo);

  for (let i = 0; i < TRAIL_DOT_COUNT; i++) {
    const tFrac = i / (TRAIL_DOT_COUNT - 1);
    const dotMat = new THREE.MeshBasicMaterial({
      color: i < 5 ? 0xffe090 : i < 12 ? OCEAN_PALETTE.amberHex : OCEAN_PALETTE.fireOrangeHex,
      transparent: true,
      opacity: (1 - tFrac) * 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const dot = new THREE.Mesh(trailDotGeo, dotMat);
    dot.visible = false;
    dot.renderOrder = 9;
    trailDots.push(dot);
    disposables.materials.push(dotMat);
  }

  return { rig, plumeMesh, trailDots, launchTime, impactTime, lateralArc };
}

/**
 * Evaluate deterministic curved low-altitude sea-skimming missile position for s in [0, 1].
 * Boosts upward & forward (+X) off the frigate bow, cruises low over the waves,
 * and dives cleanly into the freighter midship hull.
 */
function evaluateMissilePoint(
  sRaw: number,
  startWorld: THREE.Vector3,
  endWorld: THREE.Vector3,
  bowForward: THREE.Vector3,
  lateralArc: number,
  outPos: THREE.Vector3,
): void {
  const s = Math.max(0, Math.min(1, sRaw));
  const inv = 1 - s;

  // Control point 1: steep boost straight forward (+X) and upward off the bow VLS
  const c1x = startWorld.x + bowForward.x * 5.2;
  const c1y = startWorld.y + 4.35;
  const c1z = startWorld.z + bowForward.z * 5.2 + lateralArc * 0.55;

  // Control point 2: sea-skimming cruise altitude approaching the target deck
  const c2x = THREE.MathUtils.lerp(startWorld.x, endWorld.x, 0.68) + lateralArc * 0.25;
  const c2y = 2.65;
  const c2z = THREE.MathUtils.lerp(startWorld.z, endWorld.z, 0.68) + lateralArc;

  // Cubic Bézier evaluation
  const b0 = inv * inv * inv;
  const b1 = 3 * inv * inv * s;
  const b2 = 3 * inv * s * s;
  const b3 = s * s * s;

  outPos.set(
    b0 * startWorld.x + b1 * c1x + b2 * c2x + b3 * endWorld.x,
    b0 * startWorld.y + b1 * c1y + b2 * c2y + b3 * endWorld.y,
    b0 * startWorld.z + b1 * c1z + b2 * c2z + b3 * endWorld.z,
  );
}

/** Pre-allocated deterministic fire, impact flash, shockwave & smoke system attached to freighter */
interface ImpactFireSystem {
  group: THREE.Group;
  flashMesh: THREE.Mesh;
  flashMat: THREE.MeshBasicMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  flameMeshes: THREE.Mesh[];
  smokeMeshes: THREE.Mesh[];
  fireLight: THREE.PointLight;
}

function createImpactFireSystem(
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
): ImpactFireSystem {
  const group = new THREE.Group();
  group.position.set(0.35, 1.55, 0);
  group.visible = false;

  const flashGeo = new THREE.SphereGeometry(1.15, 14, 12);
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffd27a,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flashMesh = new THREE.Mesh(flashGeo, flashMat);
  flashMesh.renderOrder = 12;
  group.add(flashMesh);
  disposables.geometries.push(flashGeo);
  disposables.materials.push(flashMat);

  const ringGeo = new THREE.RingGeometry(0.65, 1.0, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: OCEAN_PALETTE.amberHex,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.renderOrder = 11;
  group.add(ringMesh);
  disposables.geometries.push(ringGeo);
  disposables.materials.push(ringMat);

  // 5 layered cel-shaded flame tongues (orange + bright amber cores)
  const flameGeo = new THREE.ConeGeometry(0.55, 1.5, 7);
  const flameMeshes: THREE.Mesh[] = [];
  const flameMatOuter = new THREE.MeshBasicMaterial({
    color: OCEAN_PALETTE.fireOrangeHex,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameMatCore = new THREE.MeshBasicMaterial({
    color: OCEAN_PALETTE.amberHex,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.geometries.push(flameGeo);
  disposables.materials.push(flameMatOuter, flameMatCore);

  for (let i = 0; i < 5; i++) {
    const f = new THREE.Mesh(flameGeo, i % 2 === 0 ? flameMatOuter : flameMatCore);
    f.renderOrder = 12;
    group.add(f);
    flameMeshes.push(f);
  }

  // 6 deterministic rising dark charcoal smoke puffs
  const smokeGeo = new THREE.DodecahedronGeometry(0.58, 0);
  const smokeMat = new THREE.MeshToonMaterial({
    color: 0x1d2630,
    transparent: true,
    opacity: 0.72,
  });
  const smokeMeshes: THREE.Mesh[] = [];
  disposables.geometries.push(smokeGeo);
  disposables.materials.push(smokeMat);

  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(smokeGeo, smokeMat);
    s.renderOrder = 11;
    group.add(s);
    smokeMeshes.push(s);
  }

  const fireLight = new THREE.PointLight(0xff7426, 8.0, 18, 1.4);
  fireLight.position.set(0, 1.4, 0.4);
  group.add(fireLight);

  return {
    group,
    flashMesh,
    flashMat,
    ringMesh,
    ringMat,
    flameMeshes,
    smokeMeshes,
    fireLight,
  };
}

/**
 * Create the complete deterministic OceanInterceptStage Three.js controller.
 * Zero per-frame allocations, zero Math.random(), zero hidden timers.
 */
export function createOceanInterceptScene(
  renderer: THREE.WebGLRenderer | null,
  initialParams: OceanInterceptStageParams = {},
): OceanInterceptController {
  const disposables = {
    geometries: [] as THREE.BufferGeometry[],
    materials: [] as THREE.Material[],
    textures: [] as THREE.Texture[],
  };

  let activeParams: Required<OceanInterceptStageParams> = {
    ...DEFAULT_OCEAN_STAGE_PARAMS,
    ...initialParams,
  };

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(
    TIME_OF_DAY_THEMES[activeParams.timeOfDay].fogHex,
    TIME_OF_DAY_THEMES[activeParams.timeOfDay].fogDensity,
  );

  // Seamless sky dome matching horizon fog seamlessly in all camera directions
  const skyDome = createSkyDome(disposables);
  scene.add(skyDome.mesh);

  let pmremGenerator: THREE.PMREMGenerator | null = null;
  let envRT: THREE.WebGLRenderTarget | null = null;
  if (renderer) {
    pmremGenerator = new THREE.PMREMGenerator(renderer);
    envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = TIME_OF_DAY_THEMES[activeParams.timeOfDay].envIntensity;
  }

  const camera = new THREE.PerspectiveCamera(46, OCEAN_STAGE_ASPECT, 0.25, 320);

  const hemiLight = new THREE.HemisphereLight(0x527a96, 0x0b1822, 0.95);
  scene.add(hemiLight);

  const moonKey = new THREE.DirectionalLight(0xc8e4f5, 1.55);
  moonKey.position.set(-18, 26, 14);
  scene.add(moonKey);

  const rimLight = new THREE.DirectionalLight(0x7fc4dc, 0.72);
  rimLight.position.set(16, 10, -24);
  scene.add(rimLight);

  const toonGrad = createToonGradientTexture();
  disposables.textures.push(toonGrad);

  const hullMat = new THREE.MeshToonMaterial({
    color: OCEAN_PALETTE.hullHex,
    gradientMap: toonGrad,
  });
  const hullDarkMat = new THREE.MeshToonMaterial({
    color: OCEAN_PALETTE.hullDarkHex,
    gradientMap: toonGrad,
  });
  const hullLightMat = new THREE.MeshToonMaterial({
    color: OCEAN_PALETTE.hullLightHex,
    gradientMap: toonGrad,
  });
  const amberGlowMat = new THREE.MeshBasicMaterial({
    color: OCEAN_PALETTE.amberHex,
  });
  const inkEdgesMat = new THREE.LineBasicMaterial({
    color: OCEAN_PALETTE.inkHex,
    transparent: true,
    opacity: 0.88,
  });
  const railingLineMat = new THREE.LineBasicMaterial({
    color: 0x16222c,
    transparent: true,
    opacity: 0.92,
  });

  const containerHexes = [0x3c4f5e, 0x6a4c43, 0x2f525d, 0x4b5c69, 0x5c4a3d];
  const containerMats = containerHexes.map(
    (hex) => new THREE.MeshToonMaterial({ color: hex, gradientMap: toonGrad }),
  );

  const helipadTex = createHelipadTexture();
  const helipadMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    ...(helipadTex ? { map: helipadTex } : {}),
    gradientMap: toonGrad,
  });
  if (helipadTex) disposables.textures.push(helipadTex);

  const wakeTex = createWakeRibbonTexture();
  const wakeMat = new THREE.MeshBasicMaterial({
    ...(wakeTex ? { map: wakeTex } : {}),
    color: OCEAN_PALETTE.searchlightHex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  if (wakeTex) disposables.textures.push(wakeTex);

  const soldierLookoutTex = createSoldierSpriteTexture('lookout');
  const soldierRifleTex = createSoldierSpriteTexture('rifle');
  if (soldierLookoutTex) disposables.textures.push(soldierLookoutTex);
  if (soldierRifleTex) disposables.textures.push(soldierRifleTex);

  const soldierLookoutMat = new THREE.SpriteMaterial({
    ...(soldierLookoutTex ? { map: soldierLookoutTex } : {}),
    transparent: true,
    depthWrite: false,
  });
  const soldierRifleMat = new THREE.SpriteMaterial({
    ...(soldierRifleTex ? { map: soldierRifleTex } : {}),
    transparent: true,
    depthWrite: false,
  });

  disposables.materials.push(
    hullMat,
    hullDarkMat,
    hullLightMat,
    amberGlowMat,
    inkEdgesMat,
    railingLineMat,
    helipadMat,
    wakeMat,
    soldierLookoutMat,
    soldierRifleMat,
    ...containerMats,
  );

  // 1. Wide displaced low-poly ocean (340x340 so boundaries dissolve cleanly into exponential fog)
  const oceanGeo = new THREE.PlaneGeometry(340, 340, 108, 108);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanPosAttr = oceanGeo.attributes.position as THREE.BufferAttribute;
  const oceanBaseXZ = new Float32Array(oceanPosAttr.count * 2);
  for (let i = 0; i < oceanPosAttr.count; i++) {
    oceanBaseXZ[i * 2] = oceanPosAttr.getX(i);
    oceanBaseXZ[i * 2 + 1] = oceanPosAttr.getZ(i);
  }
  const oceanMat = new THREE.MeshStandardMaterial({
    color: OCEAN_PALETTE.oceanHex,
    roughness: 0.86,
    metalness: 0.08,
    flatShading: true,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.set(0, 0, -10);
  scene.add(oceanMesh);
  disposables.geometries.push(oceanGeo);
  disposables.materials.push(oceanMat);

  // 2. Build frigate & freighter in canonical +X local frames
  const frigateBuild = buildNavalFrigate(
    {
      hull: hullMat,
      hullDark: hullDarkMat,
      hullLight: hullLightMat,
      amberGlow: amberGlowMat,
      inkEdges: inkEdgesMat,
      railingLine: railingLineMat,
      helipadMat,
      wakeMat,
      soldierLookoutMat,
      soldierRifleMat,
    },
    disposables,
  );
  const frigateRig = createCanonicalRig(frigateBuild.root, 6.4, 2.7, disposables);
  scene.add(frigateRig.headingRig);

  const freighterBuild = buildCargoFreighter(
    {
      hull: hullMat,
      hullDark: hullDarkMat,
      hullLight: hullLightMat,
      amberGlow: amberGlowMat,
      inkEdges: inkEdgesMat,
      containers: containerMats,
      wakeMat,
    },
    disposables,
  );
  const freighterRig = createCanonicalRig(freighterBuild.root, 7.2, 3.2, disposables);
  scene.add(freighterRig.headingRig);

  // 3. Searchlight cone
  const searchlight = createSearchlightBeam(disposables);
  scene.add(searchlight.pivot);

  const searchlightSpotLight = new THREE.PointLight(OCEAN_PALETTE.searchlightHex, 4.2, 14, 1.5);
  scene.add(searchlightSpotLight);

  // 4. Curved low-altitude sea-skimming missiles + warm amber trails
  const missileSlots: MissileSystemSlot[] = [
    createMissileSlot(
      0.35,
      2.65,
      1.35,
      { hullLight: hullLightMat, hullDark: hullDarkMat, inkEdges: inkEdgesMat, amberGlow: amberGlowMat },
      disposables,
    ),
    createMissileSlot(
      0.95,
      3.25,
      -1.15,
      { hullLight: hullLightMat, hullDark: hullDarkMat, inkEdges: inkEdgesMat, amberGlow: amberGlowMat },
      disposables,
    ),
  ];
  for (const slot of missileSlots) {
    scene.add(slot.rig.headingRig);
    for (const dot of slot.trailDots) {
      scene.add(dot);
    }
  }

  // 5. Impact flash + burning target fire/smoke attached cleanly onto freighter hull
  const impactFire = createImpactFireSystem(disposables);
  freighterBuild.root.add(impactFire.group);

  // Pre-allocated scratch vectors/quaternions (zero per-frame allocations)
  const tmpFrigatePos = new THREE.Vector3();
  const tmpFrigateVel = new THREE.Vector3();
  const tmpFreighterPos = new THREE.Vector3();
  const tmpFreighterVel = new THREE.Vector3();
  const tmpLookTarget = new THREE.Vector3();
  const tmpBeamOrigin = new THREE.Vector3();
  const tmpBeamTarget = new THREE.Vector3();
  const tmpCamPos = new THREE.Vector3();
  const tmpCamTarget = new THREE.Vector3();
  const tmpWorldQuat = new THREE.Quaternion();
  const tmpLocalForward = new THREE.Vector3();
  const tmpSamplePt = new THREE.Vector3();

  // Missile scratch vectors
  const tmpLaunchFrigPos = new THREE.Vector3();
  const tmpLaunchFrigVel = new THREE.Vector3();
  const tmpImpactFrePos = new THREE.Vector3();
  const tmpImpactFreVel = new THREE.Vector3();
  const tmpMissileStart = new THREE.Vector3();
  const tmpMissileEnd = new THREE.Vector3();
  const tmpMissileBowDir = new THREE.Vector3();
  const tmpMissilePos = new THREE.Vector3();
  const tmpMissilePrev = new THREE.Vector3();
  const tmpMissileNext = new THREE.Vector3();
  const tmpMissileVel = new THREE.Vector3();
  const tmpTrailPt = new THREE.Vector3();
  const tmpMissileQuat = new THREE.Quaternion();

  let showForwardArrows = false;
  let lastRenderedTime = 0;

  function applyStaticThemeAndFlags(): void {
    const theme = TIME_OF_DAY_THEMES[activeParams.timeOfDay];
    skyDome.uniforms.uTopColor.value.setHex(theme.skyTopHex);
    skyDome.uniforms.uMidColor.value.setHex(theme.skyMidHex);
    skyDome.uniforms.uHorizonColor.value.setHex(theme.skyHorizonHex);
    scene.background = new THREE.Color(theme.fogHex);

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.setHex(theme.fogHex);
      scene.fog.density = theme.fogDensity;
    }

    oceanMat.color.setHex(theme.oceanHex);
    wakeMat.opacity = theme.wakeOpacity;
    hemiLight.color.setHex(theme.hemiSkyHex);
    hemiLight.groundColor.setHex(theme.hemiGroundHex);
    hemiLight.intensity = theme.hemiIntensity;

    moonKey.color.setHex(theme.keyHex);
    moonKey.intensity = theme.keyIntensity;
    moonKey.position.set(theme.keyPos[0], theme.keyPos[1], theme.keyPos[2]);

    rimLight.color.setHex(theme.rimHex);
    rimLight.intensity = theme.rimIntensity;
    scene.environmentIntensity = theme.envIntensity;

    // Apply flagA & flagB tints onto vessel mast pennants + hull stripes
    const infoA = resolveFlagInfo(activeParams.flagA, 'A');
    const infoB = resolveFlagInfo(activeParams.flagB, 'B');
    frigateBuild.flagMat.color.setHex(infoA.colorHex);
    frigateBuild.hullBannerMat.color.setHex(infoA.colorHex);
    freighterBuild.flagMat.color.setHex(infoB.colorHex);
    freighterBuild.hullBannerMat.color.setHex(infoB.colorHex);

    // Toggle 2D deck soldier sprites cleanly
    for (const sp of frigateBuild.soldierSprites) {
      sp.visible = activeParams.showSoldiers;
    }
  }

  function updateOceanVertices(timeSec: number, waveAmpScale: number): void {
    const count = oceanPosAttr.count;
    const offsetZ = oceanMesh.position.z;
    for (let i = 0; i < count; i++) {
      const lx = oceanBaseXZ[i * 2];
      const lz = oceanBaseXZ[i * 2 + 1];
      const y = sampleOceanWaveHeight(lx, lz + offsetZ, timeSec, waveAmpScale);
      oceanPosAttr.setY(i, y);
    }
    oceanPosAttr.needsUpdate = true;
    oceanGeo.computeVertexNormals();
  }

  function evaluateCameraPose(timeSec: number, move: OceanCameraMove): void {
    const u = smoothstep01(timeSec / OCEAN_STAGE_DURATION_SEC);

    if (move === 'orbit_left') {
      // Sweeping left-quarter orbit keeping both vessels cleanly inside 9:16 safe zone
      const angle = THREE.MathUtils.lerp(-0.24, -0.54, u);
      const radius = THREE.MathUtils.lerp(36.8, 33.4, u);
      const centerX = THREE.MathUtils.lerp(-0.85, 0.5, u);
      const centerZ = -3.4;
      tmpCamPos.set(
        centerX + Math.sin(angle) * radius,
        THREE.MathUtils.lerp(13.8, 11.6, u),
        centerZ + Math.cos(angle) * radius,
      );
      tmpCamTarget.set(
        THREE.MathUtils.lerp(0.0, 0.65, u),
        1.45,
        THREE.MathUtils.lerp(-2.8, -3.4, u),
      );
    } else if (move === 'bow_reveal') {
      // Low 3/4 bow reveal gliding up past the frigate foredeck toward the freighter
      tmpCamPos.set(
        THREE.MathUtils.lerp(-9.6, -6.2, u),
        THREE.MathUtils.lerp(5.2, 10.4, u),
        THREE.MathUtils.lerp(22.4, 28.4, u),
      );
      tmpCamTarget.set(
        THREE.MathUtils.lerp(-0.4, 0.85, u),
        THREE.MathUtils.lerp(1.45, 1.55, u),
        THREE.MathUtils.lerp(-1.2, -3.5, u),
      );
    } else if (move === 'top_down_zoom') {
      // Elevated tactical command view zooming smoothly inward inside 9:16 bounds
      tmpCamPos.set(
        THREE.MathUtils.lerp(-4.8, -2.6, u),
        THREE.MathUtils.lerp(42.5, 32.0, u),
        THREE.MathUtils.lerp(29.5, 22.8, u),
      );
      tmpCamTarget.set(
        THREE.MathUtils.lerp(0.3, 0.85, u),
        1.0,
        THREE.MathUtils.lerp(-3.2, -3.6, u),
      );
    } else {
      // Default 'dolly_in' (exact original camera path)
      tmpCamPos.set(
        THREE.MathUtils.lerp(-11.4, -7.8, u),
        THREE.MathUtils.lerp(13.6, 11.4, u),
        THREE.MathUtils.lerp(33.2, 29.2, u),
      );
      tmpCamTarget.set(
        THREE.MathUtils.lerp(-0.15, 0.9, u),
        THREE.MathUtils.lerp(1.5, 1.55, u),
        THREE.MathUtils.lerp(-2.8, -3.5, u),
      );
    }

    camera.position.copy(tmpCamPos);
    camera.lookAt(tmpCamTarget);
    camera.updateMatrixWorld(true);
  }

  /** Pure deterministic scene update for any timeSec in [0, 4.0] */
  function evaluateScene(timeSec: number): void {
    const t = Math.max(0, Math.min(OCEAN_STAGE_DURATION_SEC, timeSec));
    const theme = TIME_OF_DAY_THEMES[activeParams.timeOfDay];

    // Subtle deterministic lightning sheen boost in 'storm' around t = 2.15s
    if (activeParams.timeOfDay === 'storm') {
      const pulse = Math.exp(-Math.pow((t - 2.15) / 0.14, 2));
      moonKey.intensity = theme.keyIntensity + pulse * 2.1;
    } else {
      moonKey.intensity = theme.keyIntensity;
    }

    // 1. Displace ocean mesh deterministically
    updateOceanVertices(t, theme.waveAmpScale);

    // 2. Position & orient frigate via lookAt(pos + vel) on canonical +X rig
    evaluateFrigateKinematics(t, tmpFrigatePos, tmpFrigateVel, theme.waveAmpScale);
    frigateRig.headingRig.position.copy(tmpFrigatePos);
    tmpLookTarget.copy(tmpFrigatePos).add(tmpFrigateVel);
    frigateRig.headingRig.lookAt(tmpLookTarget);

    const frigRoll = Math.sin(t * 1.45 + 0.4) * 0.032 * theme.waveAmpScale;
    const frigPitch = Math.cos(t * 1.15) * 0.018 * theme.waveAmpScale;
    frigateRig.modelRoot.rotation.set(frigRoll, 0, frigPitch);
    frigateBuild.radarBar.rotation.y = t * 1.85;
    frigateBuild.flagMesh.rotation.y = Math.sin(t * 5.2) * 0.16;
    const frigWakePulse = 0.96 + Math.sin(t * 3.1) * 0.05;
    frigateBuild.wakeMesh.scale.set(frigWakePulse, 1, 0.96 + Math.cos(t * 2.4) * 0.04);

    // 3. Position & orient freighter via lookAt(pos + vel) on canonical +X rig
    evaluateFreighterKinematics(t, tmpFreighterPos, tmpFreighterVel, theme.waveAmpScale);
    freighterRig.headingRig.position.copy(tmpFreighterPos);
    tmpLookTarget.copy(tmpFreighterPos).add(tmpFreighterVel);
    freighterRig.headingRig.lookAt(tmpLookTarget);

    const freRoll = Math.sin(t * 1.05 + 1.8) * 0.02 * theme.waveAmpScale;
    const frePitch = Math.cos(t * 0.85 + 0.7) * 0.012 * theme.waveAmpScale;
    freighterRig.modelRoot.rotation.set(freRoll, 0, frePitch);
    freighterBuild.flagMesh.rotation.y = Math.sin(t * 4.8 + 0.9) * 0.18;
    const freWakePulse = 0.97 + Math.sin(t * 2.3 + 1.1) * 0.04;
    freighterBuild.wakeMesh.scale.set(freWakePulse, 1, 1);

    frigateRig.headingRig.updateMatrixWorld(true);
    freighterRig.headingRig.updateMatrixWorld(true);

    // 4. Searchlight cone behavior per params.action
    const showSearchlight = activeParams.action !== 'idle_patrol';
    searchlight.pivot.visible = showSearchlight;
    searchlightSpotLight.visible = showSearchlight;

    if (showSearchlight) {
      frigateBuild.searchlightAnchor.getWorldPosition(tmpBeamOrigin);
      freighterBuild.targetAnchor.getWorldPosition(tmpBeamTarget);

      if (activeParams.action === 'searchlight_track') {
        const lockFactor = 1 - smoothstep01(t / 1.45);
        tmpBeamTarget.x -= lockFactor * 3.6;
        tmpBeamTarget.y += lockFactor * 0.55;
      }

      searchlight.pivot.position.copy(tmpBeamOrigin);
      searchlight.pivot.lookAt(tmpBeamTarget);

      const beamDist = tmpBeamOrigin.distanceTo(tmpBeamTarget);
      const beamRadius = Math.max(1.8, beamDist * 0.145);
      searchlight.coneMesh.scale.set(beamRadius, beamRadius, beamDist * 1.06);
      searchlight.uniforms.uTime.value = t;
      searchlight.uniforms.uIntensity.value =
        activeParams.action === 'searchlight_track'
          ? 1.0
          : activeParams.action === 'missile_launch'
            ? 0.55
            : 0.7;

      searchlightSpotLight.position.copy(tmpBeamTarget);
      searchlightSpotLight.position.z += 2.2;
      searchlightSpotLight.position.y += 0.4;
      searchlightSpotLight.intensity = activeParams.action === 'searchlight_track' ? 4.2 : 2.2;
    }

    // 5. Missiles & exhaust trails (active in 'missile_launch')
    let highestImpactProgress = -1;
    const missilesEnabled = activeParams.action === 'missile_launch';
    for (let idx = 0; idx < missileSlots.length; idx++) {
      const slot = missileSlots[idx];
      if (!missilesEnabled) {
        slot.rig.headingRig.visible = false;
        for (const dot of slot.trailDots) dot.visible = false;
        continue;
      }

      // Compute deterministic launch origin (frigate bow at launchTime) & target impact (freighter at impactTime)
      evaluateFrigateKinematics(slot.launchTime, tmpLaunchFrigPos, tmpLaunchFrigVel, theme.waveAmpScale);
      tmpMissileBowDir.copy(tmpLaunchFrigVel).normalize();
      // Bow launch offset strictly ahead (+X) of frigate origin (local x = +2.3, y = +1.18, z = +-0.22)
      const sideOffset = idx === 0 ? 0.24 : -0.24;
      tmpMissileStart.set(
        tmpLaunchFrigPos.x + tmpMissileBowDir.x * 2.35 - tmpMissileBowDir.z * sideOffset,
        tmpLaunchFrigPos.y + 1.18,
        tmpLaunchFrigPos.z + tmpMissileBowDir.z * 2.35 + tmpMissileBowDir.x * sideOffset,
      );

      evaluateFreighterKinematics(slot.impactTime, tmpImpactFrePos, tmpImpactFreVel, theme.waveAmpScale);
      tmpMissileEnd.set(
        tmpImpactFrePos.x + (idx === 0 ? 0.45 : -0.35),
        tmpImpactFrePos.y + 1.65,
        tmpImpactFrePos.z,
      );

      const dur = slot.impactTime - slot.launchTime;
      const s = (t - slot.launchTime) / dur;

      if (s >= 0 && s <= 1) {
        slot.rig.headingRig.visible = true;
        evaluateMissilePoint(s, tmpMissileStart, tmpMissileEnd, tmpMissileBowDir, slot.lateralArc, tmpMissilePos);

        // Compute exact velocity tangent for lookAt(pos + vel)
        const eps = 0.008;
        const sPrev = Math.max(0, s - eps);
        const sNext = Math.min(1, s + eps);
        evaluateMissilePoint(sPrev, tmpMissileStart, tmpMissileEnd, tmpMissileBowDir, slot.lateralArc, tmpMissilePrev);
        evaluateMissilePoint(sNext, tmpMissileStart, tmpMissileEnd, tmpMissileBowDir, slot.lateralArc, tmpMissileNext);
        tmpMissileVel.subVectors(tmpMissileNext, tmpMissilePrev).normalize();

        slot.rig.headingRig.position.copy(tmpMissilePos);
        tmpLookTarget.copy(tmpMissilePos).add(tmpMissileVel);
        slot.rig.headingRig.lookAt(tmpLookTarget);

        const plumeFlicker = 0.9 + Math.sin(t * 32 + idx * 2.1) * 0.14;
        slot.plumeMesh.scale.set(plumeFlicker, 1, 1);

        // Warm amber exhaust trail orbs strictly along past curve samples behind missile
        const trailSpan = 0.3;
        for (let i = 0; i < slot.trailDots.length; i++) {
          const dot = slot.trailDots[i];
          const frac = (i + 1) / slot.trailDots.length;
          const sSample = s - frac * trailSpan;
          if (sSample <= 0) {
            dot.visible = false;
          } else {
            dot.visible = true;
            evaluateMissilePoint(
              sSample,
              tmpMissileStart,
              tmpMissileEnd,
              tmpMissileBowDir,
              slot.lateralArc,
              tmpTrailPt,
            );
            dot.position.copy(tmpTrailPt);
            const dotScale = (1 - frac * 0.68) * (0.85 + 0.15 * Math.sin(t * 18 + i));
            dot.scale.setScalar(dotScale);
          }
        }
      } else {
        slot.rig.headingRig.visible = false;
        // Fade exhaust trail cleanly right after impact
        const postS = t - slot.impactTime;
        if (s > 1 && postS < 0.55) {
          const fade = 1 - postS / 0.55;
          for (let i = 0; i < slot.trailDots.length; i++) {
            const dot = slot.trailDots[i];
            const frac = (i + 1) / slot.trailDots.length;
            const sSample = 1 - frac * 0.3;
            if (sSample > 0) {
              dot.visible = true;
              evaluateMissilePoint(
                sSample,
                tmpMissileStart,
                tmpMissileEnd,
                tmpMissileBowDir,
                slot.lateralArc,
                tmpTrailPt,
              );
              dot.position.copy(tmpTrailPt);
              dot.scale.setScalar((1 - frac * 0.68) * fade);
            }
          }
        } else {
          for (const dot of slot.trailDots) dot.visible = false;
        }
      }

      if (t >= slot.impactTime) {
        const age = t - slot.impactTime;
        if (highestImpactProgress < 0 || age < highestImpactProgress) {
          highestImpactProgress = age;
        }
      }
    }

    // 6. Impact flash & deterministic orange fire glow ('missile_launch' after impact OR 'burning_target' full duration)
    const showFire =
      activeParams.action === 'burning_target' ||
      (activeParams.action === 'missile_launch' && highestImpactProgress >= 0);

    impactFire.group.visible = showFire;
    if (showFire) {
      const burnAge =
        activeParams.action === 'burning_target'
          ? t + 1.5
          : Math.max(0, highestImpactProgress);

      // Initial bright flash & expanding shockwave ring on missile impact (0..0.45s after impact)
      if (activeParams.action === 'missile_launch' && burnAge < 0.5) {
        const f = burnAge / 0.5;
        impactFire.flashMesh.visible = true;
        impactFire.flashMesh.scale.setScalar(0.55 + (1 - f) * 1.45);
        impactFire.flashMat.opacity = (1 - f) * 0.92;

        impactFire.ringMesh.visible = true;
        impactFire.ringMesh.scale.setScalar(0.8 + f * 3.8);
        impactFire.ringMat.opacity = (1 - f) * 0.85;
      } else {
        impactFire.flashMesh.visible = false;
        impactFire.ringMesh.visible = false;
      }

      // Deterministic layered orange/amber flames
      for (let i = 0; i < impactFire.flameMeshes.length; i++) {
        const flame = impactFire.flameMeshes[i];
        const phase = i * 1.25;
        const swayX = Math.sin(t * 7.2 + phase) * 0.14;
        const offsetX = ((i % 3) - 1) * 0.52;
        const offsetZ = (i % 2 === 0 ? 1 : -1) * 0.24;
        const heightPulse = 0.72 + 0.34 * Math.sin(t * 11.5 + phase);
        flame.position.set(offsetX + swayX, 0.35 + heightPulse * 0.35, offsetZ);
        flame.scale.set(0.85 + (i % 2) * 0.25, heightPulse, 0.85);
        flame.rotation.set(Math.sin(t * 5.0 + phase) * 0.12, phase, Math.cos(t * 6.1 + phase) * 0.14);
      }

      // Deterministic rising charcoal smoke puffs drifting aft (-X)
      for (let i = 0; i < impactFire.smokeMeshes.length; i++) {
        const puff = impactFire.smokeMeshes[i];
        const cycle = ((t * 0.42 + i / impactFire.smokeMeshes.length) % 1);
        puff.position.set(
          -cycle * 2.8 + Math.sin(t * 1.8 + i) * 0.22,
          0.95 + cycle * 2.6,
          Math.cos(t * 1.4 + i * 1.7) * 0.28,
        );
        const s = 0.55 + Math.sin(cycle * Math.PI) * 0.95;
        puff.scale.setScalar(s);
      }

      impactFire.fireLight.intensity = 6.5 + Math.sin(t * 14.0) * 1.9 + Math.cos(t * 9.3) * 0.9;
    }

    // 7. Camera pose per params.cameraMove
    evaluateCameraPose(t, activeParams.cameraMove);

    lastRenderedTime = t;
  }

  function renderAt(timeSec: number): void {
    evaluateScene(timeSec);
    if (renderer) {
      renderer.render(scene, camera);
    }
  }

  function setParams(next: OceanInterceptStageParams): void {
    activeParams = {
      ...DEFAULT_OCEAN_STAGE_PARAMS,
      ...activeParams,
      ...next,
    };
    applyStaticThemeAndFlags();
    evaluateScene(lastRenderedTime);
    if (renderer) {
      renderer.render(scene, camera);
    }
  }

  function getParams(): Required<OceanInterceptStageParams> {
    return { ...activeParams };
  }

  function setShowForwardArrows(visible: boolean): void {
    showForwardArrows = visible;
    frigateRig.forwardArrow.visible = visible;
    freighterRig.forwardArrow.visible = visible;
    for (const slot of missileSlots) {
      slot.rig.forwardArrow.visible = visible;
    }
  }

  function getShowForwardArrows(): boolean {
    return showForwardArrows;
  }

  function captureContactSheet(
    timestamps: readonly number[] = [0, 1, 2, 3],
  ): ContactSheetFrame[] {
    if (!renderer) return [];
    const savedTime = lastRenderedTime;
    const frames: ContactSheetFrame[] = [];
    for (const ts of timestamps) {
      renderAt(ts);
      frames.push({
        timeSec: ts,
        dataUrl: renderer.domElement.toDataURL('image/png'),
      });
    }
    renderAt(savedTime);
    return frames;
  }

  function projectVesselNdcBounds(
    modelRoot: THREE.Group,
    sternX: number,
    bowX: number,
    halfBeam: number,
    maxY: number,
  ): { minX: number; maxX: number; minY: number; maxY: number } {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxNdcY = -Infinity;
    const xs = [sternX, 0, bowX];
    const ys = [0, maxY];
    const zs = [-halfBeam, halfBeam];
    for (const x of xs) {
      for (const y of ys) {
        for (const z of zs) {
          tmpSamplePt.set(x, y, z).applyMatrix4(modelRoot.matrixWorld).project(camera);
          if (tmpSamplePt.x < minX) minX = tmpSamplePt.x;
          if (tmpSamplePt.x > maxX) maxX = tmpSamplePt.x;
          if (tmpSamplePt.y < minY) minY = tmpSamplePt.y;
          if (tmpSamplePt.y > maxNdcY) maxNdcY = tmpSamplePt.y;
        }
      }
    }
    return { minX, maxX, minY, maxY: maxNdcY };
  }

  function getDiagnosticsAt(timeSec: number): OceanInterceptDiagnostics {
    evaluateScene(timeSec);

    frigateRig.basisXToZ.getWorldQuaternion(tmpWorldQuat);
    tmpLocalForward.set(1, 0, 0).applyQuaternion(tmpWorldQuat).normalize();
    evaluateFrigateKinematics(timeSec, tmpFrigatePos, tmpFrigateVel);
    const frigateForwardDotVelocity = tmpLocalForward.dot(tmpFrigateVel.clone().normalize());

    freighterRig.basisXToZ.getWorldQuaternion(tmpWorldQuat);
    tmpLocalForward.set(1, 0, 0).applyQuaternion(tmpWorldQuat).normalize();
    evaluateFreighterKinematics(timeSec, tmpFreighterPos, tmpFreighterVel);
    const freighterForwardDotVelocity = tmpLocalForward.dot(tmpFreighterVel.clone().normalize());

    const missileForwardDots: number[] = [];
    if (activeParams.action === 'missile_launch') {
      const theme = TIME_OF_DAY_THEMES[activeParams.timeOfDay];
      for (let idx = 0; idx < missileSlots.length; idx++) {
        const slot = missileSlots[idx];
        const dur = slot.impactTime - slot.launchTime;
        const s = (timeSec - slot.launchTime) / dur;
        if (s >= 0 && s <= 1) {
          slot.rig.headingRig.updateMatrixWorld(true);
          slot.rig.basisXToZ.getWorldQuaternion(tmpMissileQuat);
          tmpLocalForward.set(1, 0, 0).applyQuaternion(tmpMissileQuat).normalize();

          evaluateFrigateKinematics(slot.launchTime, tmpLaunchFrigPos, tmpLaunchFrigVel, theme.waveAmpScale);
          tmpMissileBowDir.copy(tmpLaunchFrigVel).normalize();
          const sideOffset = idx === 0 ? 0.24 : -0.24;
          tmpMissileStart.set(
            tmpLaunchFrigPos.x + tmpMissileBowDir.x * 2.35 - tmpMissileBowDir.z * sideOffset,
            tmpLaunchFrigPos.y + 1.18,
            tmpLaunchFrigPos.z + tmpMissileBowDir.z * 2.35 + tmpMissileBowDir.x * sideOffset,
          );
          evaluateFreighterKinematics(slot.impactTime, tmpImpactFrePos, tmpImpactFreVel, theme.waveAmpScale);
          tmpMissileEnd.set(
            tmpImpactFrePos.x + (idx === 0 ? 0.45 : -0.35),
            tmpImpactFrePos.y + 1.65,
            tmpImpactFrePos.z,
          );
          const eps = 0.008;
          evaluateMissilePoint(Math.max(0, s - eps), tmpMissileStart, tmpMissileEnd, tmpMissileBowDir, slot.lateralArc, tmpMissilePrev);
          evaluateMissilePoint(Math.min(1, s + eps), tmpMissileStart, tmpMissileEnd, tmpMissileBowDir, slot.lateralArc, tmpMissileNext);
          tmpMissileVel.subVectors(tmpMissileNext, tmpMissilePrev).normalize();

          missileForwardDots.push(tmpLocalForward.dot(tmpMissileVel));
        }
      }
    }

    return {
      timeSec,
      frigateForwardDotVelocity,
      freighterForwardDotVelocity,
      missileForwardDots,
      frigateNdcBounds: projectVesselNdcBounds(frigateRig.modelRoot, -4.5, 4.7, 0.96, 4.4),
      freighterNdcBounds: projectVesselNdcBounds(freighterRig.modelRoot, -5.4, 5.6, 1.12, 3.1),
    };
  }

  function dispose(): void {
    for (const geo of disposables.geometries) geo.dispose();
    for (const mat of disposables.materials) mat.dispose();
    for (const tex of disposables.textures) tex.dispose();
    envRT?.dispose();
    pmremGenerator?.dispose();
  }

  applyStaticThemeAndFlags();
  evaluateScene(0);

  return {
    scene,
    camera,
    renderAt,
    setParams,
    getParams,
    setShowForwardArrows,
    getShowForwardArrows,
    captureContactSheet,
    getDiagnosticsAt,
    dispose,
  };
}
