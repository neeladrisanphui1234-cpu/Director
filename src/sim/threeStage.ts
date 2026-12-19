import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { resolveCountryHardware } from './countryHardware';
import { getSceneById, type SceneId } from './sceneCatalog';
import type {
  CameraPresetMode,
  Faction,
  FactionTheme,
  HistoricalEra,
  MaterialDebrisStyle,
  StylePreset,
} from './types';

export const THREE_STAGE_SUPPORTED_SCENES: ReadonlySet<string> = new Set([
  'TANK_FENDER_CAM',
  'TANK_DUEL_DESERT',
  'SIM_CHOPPER_MAYDAY',
  'BRIDGE_CROSSING_ASSAULT',
  'DESTROYER_CIWS_INTERCEPT',
  'URBAN_BREACH_CONVOY',
  'TROOP_MARCH_MOBILIZATION',
  'INFANTRY_BATTALION_MARCH',
  'ARMORED_COLUMN_ADVANCE',
  'PARATROOPER_PARADE_LOAD',
  'AIR_MOBILIZATION',
  'MISSILE_TRACER_CAM',
  'JET_DOGFIGHT_3D',
  'FIGHTER_DOGFIGHT_NIGHT',
  'OIL_REFINERY_INFERNO',
  'TRENCH_MORTAR_BARRAGE',
  'CITY_CAPTURE_FLAG_RAISE',
  'SIM_NIGHT_VISION',
  'FPS_BREACH_3D',
  'SUBMARINE_TORPEDO_AMBUSH',
  'SATELLITE_RECON_ORBIT',
  'ORBIT360_SUPERTANKER_WIREFRAME',
  'ORBIT360_DESTROYER_VLS_DECK',
  'ORBIT360_QUADCOPTER_SWARM',
  'ORBIT360_DIRECTED_ENERGY_LASER',
  'ORBIT360_EARTH_CHOKEPOINT_GLOBE',
  'ORBIT360_STRAIT_CORRIDOR_FLYBY',
  'ORBIT360_MISSILE_BOAT_PACK',
  'ORBIT360_STEALTH_FIGHTER_RCS',
  'ORBIT360_NUCLEAR_SUB_HULL',
  'ORBIT360_MAIN_BATTLE_TANK',
  'ORBIT360_RECON_SATELLITE_PASS',
  'ORBIT360_UNDERGROUND_TEST_SHAFT',
]);

export interface ThreeStageRenderOpts {
  era?: HistoricalEra;
  stylePreset?: StylePreset;
  debrisStyle?: MaterialDebrisStyle;
  cameraPreset?: CameraPresetMode;
  camFov?: number;
  camOffset?: [number, number, number];
  hasMapSpec?: boolean;
  hasNewspaperSpec?: boolean;
  hasChartSpec?: boolean;
}

/**
 * Maps, broadsheets, data charts, X-ray cutaways, and local video beats stay 2D regardless of 2D/3D toggle.
 */
export function isThreeStageScene(
  sceneId: SceneId | string,
  opts?: {
    hasMapSpec?: boolean;
    hasNewspaperSpec?: boolean;
    hasChartSpec?: boolean;
  },
): boolean {
  if (opts?.hasMapSpec || opts?.hasNewspaperSpec || opts?.hasChartSpec) {
    return false;
  }
  if (
    sceneId === 'STAT_BAR_DUEL' ||
    sceneId === 'SIM_SHELL_XRAY' ||
    sceneId === 'ESCALATION_METER' ||
    sceneId === 'SILO_HATCH_UNSEAL' ||
    sceneId === 'VIDEO_CLIP' ||
    sceneId === 'BREAKING_NEWS_BROADCAST' ||
    sceneId === 'TICKER_FLASH_CRASH' ||
    sceneId === 'STOCK_MARKET_CRASH_BOARD' ||
    sceneId === 'CYBER_OPS_WALL' ||
    sceneId === 'DEFCON_BOARD_FLIP' ||
    sceneId === 'TIMELINE_WAR_CALENDAR' ||
    sceneId === 'AIS_TRANSPONDER_DARK' ||
    sceneId === 'SWIFT_BANK_CUTOFF' ||
    sceneId.startsWith('NEWSPAPER_') ||
    sceneId.startsWith('MAP_')
  ) {
    return false;
  }
  return true;
}

// ============================================================================
// Persistent Single Offscreen WebGLRenderer & Software-GL Guard
// ============================================================================

let sharedRenderer: THREE.WebGLRenderer | null = null;
let webglUnavailable = false;
let currentRenderW = 0;
let currentRenderH = 0;

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probe = document.createElement('canvas');
    const gl =
      (probe.getContext('webgl2') as WebGLRenderingContext | null) ||
      (probe.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const r = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|softpipe/i.test(r)) {
        return true;
      }
    }
    return false;
  } catch {
    return true;
  }
}

function getOrCreateRenderer(w: number, h: number): THREE.WebGLRenderer | null {
  if (webglUnavailable || typeof document === 'undefined') return null;
  if (!sharedRenderer) {
    try {
      const isSoft = detectSoftwareWebGL();
      const canvas = document.createElement('canvas');
      sharedRenderer = new THREE.WebGLRenderer({
        canvas,
        preserveDrawingBuffer: true,
        antialias: !isSoft,
        alpha: false,
        powerPreference: 'high-performance',
      });
      sharedRenderer.setPixelRatio(1);
      sharedRenderer.outputColorSpace = THREE.SRGBColorSpace;
      sharedRenderer.toneMapping = THREE.NoToneMapping;
      sharedRenderer.shadowMap.enabled = true;
      sharedRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
      currentRenderW = 0;
      currentRenderH = 0;
    } catch {
      webglUnavailable = true;
      return null;
    }
  }
  if (currentRenderW !== w || currentRenderH !== h) {
    sharedRenderer.setSize(w, h, false);
    currentRenderW = w;
    currentRenderH = h;
  }
  return sharedRenderer;
}

let sharedComposer: EffectComposer | null = null;
let sharedRenderPass: RenderPass | null = null;
let sharedBloomPass: UnrealBloomPass | null = null;
let composerW = 0;
let composerH = 0;
let composerDisabled = false;

function renderWithBloom(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  w: number,
  h: number,
): void {
  if (composerDisabled || w <= 240 || h <= 240) {
    renderer.render(scene, camera);
    return;
  }
  try {
    if (!sharedComposer || composerW !== w || composerH !== h) {
      sharedComposer?.dispose();
      sharedComposer = new EffectComposer(renderer);
      sharedRenderPass = new RenderPass(scene, camera);
      sharedBloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.42, 0.35, 0.86);
      const outputPass = new OutputPass();
      sharedComposer.addPass(sharedRenderPass);
      sharedComposer.addPass(sharedBloomPass);
      sharedComposer.addPass(outputPass);
      composerW = w;
      composerH = h;
    } else if (sharedRenderPass) {
      sharedRenderPass.scene = scene;
      sharedRenderPass.camera = camera;
    }
    sharedComposer.render();
  } catch {
    composerDisabled = true;
    renderer.render(scene, camera);
  }
}

export function disposeThreeStage(): void {
  clearTankDecalCache();
  if (sharedComposer) {
    sharedComposer.dispose();
    sharedComposer = null;
  }
  sharedRenderPass = null;
  sharedBloomPass = null;
  composerW = 0;
  composerH = 0;
  if (sharedRenderer) {
    sharedRenderer.dispose();
    sharedRenderer = null;
  }
  currentRenderW = 0;
  currentRenderH = 0;
}

// ============================================================================
// Stepped Borderlands Toon Gradient + Ink Outline Helpers
// ============================================================================

let sharedToonRamp: THREE.DataTexture | null = null;

function getToonGradientMap(): THREE.DataTexture {
  if (sharedToonRamp) return sharedToonRamp;
  // 4-step Borderlands cel ramp stored in RGBA8 for universal WebGL2 compatibility
  const levels = [46, 118, 198, 255];
  const data = new Uint8Array(levels.length * 4);
  for (let i = 0; i < levels.length; i++) {
    const v = levels[i];
    data[i * 4 + 0] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, levels.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedToonRamp = tex;
  return tex;
}

const INK_MAT = new THREE.MeshBasicMaterial({
  color: 0x090d16,
  side: THREE.BackSide,
});

function createToonMat(
  color: string | number,
  opts?: { emissive?: string | number; emissiveIntensity?: number; transparent?: boolean; opacity?: number },
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradientMap(),
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
  });
}

function addInkOutlinedMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  outlineScale: [number, number, number] | number = 1.055,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);

  const outline = new THREE.Mesh(geometry, INK_MAT);
  if (typeof outlineScale === 'number') {
    outline.scale.set(outlineScale, outlineScale, outlineScale);
  } else {
    outline.scale.set(outlineScale[0], outlineScale[1], outlineScale[2]);
  }
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return mesh;
}

// ============================================================================
// Reusable Zero-GC Scratch Objects
// ============================================================================

const _mat4 = new THREE.Matrix4();
const _mat4Out = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _pos2 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _scaleOut = new THREE.Vector3();
const _color = new THREE.Color();
const _colorBase = new THREE.Color();
const _colorFog = new THREE.Color();

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const x = 1 - clamp01(t);
  return 1 - x * x * x;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ============================================================================
// Procedural Tank Patches & Weathering CanvasTexture Cache (Phone-GPU Fast)
// ============================================================================

const tankDecalCache = new Map<string, THREE.CanvasTexture>();

function clearTankDecalCache(): void {
  for (const tex of tankDecalCache.values()) {
    tex.dispose();
  }
  tankDecalCache.clear();
}

function getTankHullDecalTexture(
  theme: FactionTheme,
  era: HistoricalEra,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const key = `${theme.id}:${theme.armor}:${theme.armorHighlight}:${theme.primary}:${era}`;
  const cached = tankDecalCache.get(key);
  if (cached) return cached;

  try {
    const size = 256;
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext('2d');
    if (!ctx) return null;

    // Base armor coat
    ctx.fillStyle = theme.armor;
    ctx.fillRect(0, 0, size, size);

    // Subtle upper highlight + mud/grime weathering streaks along lower third
    const mudGrad = ctx.createLinearGradient(0, size * 0.58, 0, size);
    mudGrad.addColorStop(0, 'rgba(28, 22, 16, 0)');
    mudGrad.addColorStop(0.55, 'rgba(42, 32, 22, 0.34)');
    mudGrad.addColorStop(1, 'rgba(22, 17, 12, 0.68)');
    ctx.fillStyle = mudGrad;
    ctx.fillRect(0, size * 0.58, size, size * 0.42);

    // Panel welds & cel seam lines
    ctx.strokeStyle = 'rgba(10, 14, 22, 0.58)';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, size - 16, size - 16);
    ctx.beginPath();
    ctx.moveTo(8, size * 0.44);
    ctx.lineTo(size - 8, size * 0.44);
    ctx.moveTo(size * 0.5, 8);
    ctx.lineTo(size * 0.5, size - 8);
    ctx.stroke();

    // Brushed plate edge highlights
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(11, 11);
    ctx.lineTo(size - 11, 11);
    ctx.moveTo(11, size * 0.44 + 3);
    ctx.lineTo(size - 11, size * 0.44 + 3);
    ctx.stroke();

    // Rivets along seams
    ctx.fillStyle = 'rgba(15, 20, 30, 0.65)';
    for (let rx = 20; rx <= size - 20; rx += 26) {
      ctx.beginPath();
      ctx.arc(rx, 18, 2.5, 0, Math.PI * 2);
      ctx.arc(rx, size * 0.44 - 8, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Scorch / diagonal weathering scratches
    ctx.fillStyle = 'rgba(18, 20, 26, 0.25)';
    for (let s = 0; s < 5; s++) {
      const sx = 24 + s * 44;
      const sy = 152 + (s % 2) * 18;
      ctx.fillRect(sx, sy, 26, 6);
    }

    // Faction emblem / flag patch (upper-left quadrant)
    const patchX = 24;
    const patchY = 30;
    const patchW = 72;
    const patchH = 44;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(patchX - 3, patchY - 3, patchW + 6, patchH + 6);
    ctx.fillStyle = theme.primary;
    ctx.fillRect(patchX, patchY, patchW, patchH * 0.52);
    ctx.fillStyle = theme.armorHighlight;
    ctx.fillRect(patchX, patchY + patchH * 0.52, patchW, patchH * 0.48);
    // Crisp tactical chevron emblem inside patch
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(patchX + 16, patchY + patchH * 0.7);
    ctx.lineTo(patchX + patchW * 0.5, patchY + 9);
    ctx.lineTo(patchX + patchW - 16, patchY + patchH * 0.7);
    ctx.lineTo(patchX + patchW * 0.5, patchY + patchH * 0.48);
    ctx.closePath();
    ctx.fill();

    // Tactical hull stencil number (upper-right quadrant)
    const codeTag = (theme.id || 'ARM')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 3)
      .toUpperCase() || 'ARM';
    const num = String((hashString(theme.id + era) % 89) + 10);
    const hullText = `${codeTag}-${num}`;
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(12, 16, 24, 0.78)';
    ctx.fillText(hullText, size * 0.75 + 2, 54);
    ctx.fillStyle = era === 'WWI' ? '#e7e5e4' : '#f8fafc';
    ctx.fillText(hullText, size * 0.75, 52);

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 2;
    tex.needsUpdate = true;

    if (tankDecalCache.size >= 24) {
      const oldestKey = tankDecalCache.keys().next().value;
      if (oldestKey) {
        tankDecalCache.get(oldestKey)?.dispose();
        tankDecalCache.delete(oldestKey);
      }
    }
    tankDecalCache.set(key, tex);
    return tex;
  } catch {
    return null;
  }
}

// ============================================================================
// Modular Tank Rig (Hull + Turret + Barrel + ERA + Shtora + Wheels)
// ============================================================================

interface TankRig {
  root: THREE.Group;
  hullGroup: THREE.Group;
  turretGroup: THREE.Group;
  barrelGroup: THREE.Group;
  muzzlePoint: THREE.Object3D;
  pennantMesh: THREE.Mesh;
  eraGroup: THREE.Group;
  shtoraGroup: THREE.Group;
  wheels: THREE.Mesh[];
  matArmor: THREE.MeshToonMaterial;
  matHighlight: THREE.MeshToonMaterial;
  matAccent: THREE.MeshToonMaterial;
  matShtora: THREE.MeshBasicMaterial;
}

function buildTankRig(): TankRig {
  const root = new THREE.Group();
  const hullGroup = new THREE.Group();
  const turretGroup = new THREE.Group();
  const barrelGroup = new THREE.Group();
  const eraGroup = new THREE.Group();
  const shtoraGroup = new THREE.Group();

  const matArmor = createToonMat('#4c5c3e');
  const matHighlight = createToonMat('#637552');
  const matDark = createToonMat('#1b222c');
  const matTrack = createToonMat('#262d38');
  const matAccent = createToonMat('#f59e0b');
  const matShtora = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  root.add(hullGroup);

  // Main sloped chassis
  addInkOutlinedMesh(
    hullGroup,
    new THREE.BoxGeometry(3.4, 0.88, 6.2),
    matArmor,
    [0, 0.92, 0],
    [0, 0, 0],
    [1.03, 1.06, 1.02],
  );
  // Front sloped glacis wedge
  addInkOutlinedMesh(
    hullGroup,
    new THREE.BoxGeometry(3.25, 0.56, 1.55),
    matHighlight,
    [0, 1.0, 2.75],
    [0.34, 0, 0],
    [1.03, 1.08, 1.04],
  );
  // Rear engine deck
  addInkOutlinedMesh(
    hullGroup,
    new THREE.BoxGeometry(3.1, 0.35, 1.8),
    matDark,
    [0, 1.42, -2.0],
    [0, 0, 0],
    [1.03, 1.09, 1.04],
  );

  // Side fenders & track sponsons
  for (const side of [-1, 1]) {
    addInkOutlinedMesh(
      hullGroup,
      new THREE.BoxGeometry(0.68, 0.72, 6.45),
      matTrack,
      [side * 1.62, 0.56, 0],
      [0, 0, 0],
      [1.06, 1.07, 1.02],
    );
    // Side fender top mudguard
    addInkOutlinedMesh(
      hullGroup,
      new THREE.BoxGeometry(0.76, 0.18, 6.55),
      matArmor,
      [side * 1.64, 1.02, 0],
      [0, 0, 0],
      [1.05, 1.2, 1.02],
    );
    // ERA skirt tiles along side fender (for Modern ERA tanks like T-90 / Al-Khalid)
    for (let zi = -2.2; zi <= 2.25; zi += 0.9) {
      addInkOutlinedMesh(
        eraGroup,
        new THREE.BoxGeometry(0.14, 0.44, 0.76),
        matHighlight,
        [side * 2.02, 0.84, zi],
        [0, 0, 0],
        [1.15, 1.08, 1.06],
      );
    }
  }
  hullGroup.add(eraGroup);

  // Front glacis ERA tiles
  for (let xi = -1.1; xi <= 1.11; xi += 0.55) {
    addInkOutlinedMesh(
      eraGroup,
      new THREE.BoxGeometry(0.46, 0.24, 0.55),
      matHighlight,
      [xi, 1.24, 2.75],
      [0.34, 0, 0],
      [1.08, 1.12, 1.08],
    );
  }

  // 6 roadwheels per side
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.32, 12);
  wheelGeo.rotateZ(Math.PI * 0.5);
  for (const side of [-1, 1]) {
    for (let wi = 0; wi < 6; wi++) {
      const wz = -2.35 + wi * 0.94;
      const wMesh = addInkOutlinedMesh(
        hullGroup,
        wheelGeo,
        matDark,
        [side * 1.68, 0.38, wz],
        [0, 0, 0],
        1.07,
      );
      wheels.push(wMesh);
    }
  }

  // Independent Turret Group
  turretGroup.position.set(0, 1.42, 0.25);
  hullGroup.add(turretGroup);

  addInkOutlinedMesh(
    turretGroup,
    new THREE.CylinderGeometry(1.18, 1.56, 0.82, 8),
    matHighlight,
    [0, 0.42, 0],
    [0, Math.PI / 8, 0],
    1.045,
  );
  // Turret bustle
  addInkOutlinedMesh(
    turretGroup,
    new THREE.BoxGeometry(1.95, 0.62, 1.25),
    matArmor,
    [0, 0.42, -1.25],
    [0, 0, 0],
    1.05,
  );
  // Commander cupola
  addInkOutlinedMesh(
    turretGroup,
    new THREE.CylinderGeometry(0.38, 0.42, 0.32, 10),
    matDark,
    [-0.56, 0.95, -0.2],
    [0, 0, 0],
    1.08,
  );

  // Shtora-1 active IR pods flanking gun mantlet (hidden unless modern Russian/Indian T-90)
  for (const side of [-1, 1]) {
    addInkOutlinedMesh(
      shtoraGroup,
      new THREE.BoxGeometry(0.32, 0.28, 0.34),
      matDark,
      [side * 0.82, 0.48, 1.24],
      [0, 0, 0],
      1.09,
    );
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.06), matShtora);
    lens.position.set(side * 0.82, 0.48, 1.42);
    shtoraGroup.add(lens);
  }
  turretGroup.add(shtoraGroup);

  // Faction turret pennant pole & flag
  addInkOutlinedMesh(
    turretGroup,
    new THREE.CylinderGeometry(0.03, 0.03, 1.45, 6),
    matDark,
    [-0.95, 1.35, -1.05],
    [0, 0, 0],
    1.18,
    false,
    false,
  );
  const pennantMesh = addInkOutlinedMesh(
    turretGroup,
    new THREE.BoxGeometry(0.05, 0.46, 0.88),
    matAccent,
    [-0.95, 1.85, -1.5],
    [0, 0, 0],
    [1.3, 1.08, 1.06],
    false,
    false,
  );

  // Independent Barrel Group (pivots for elevation + recoil)
  barrelGroup.position.set(0, 0.42, 1.25);
  turretGroup.add(barrelGroup);

  // Gun mantlet
  addInkOutlinedMesh(
    barrelGroup,
    new THREE.BoxGeometry(0.68, 0.44, 0.56),
    matDark,
    [0, 0, 0.12],
    [0, 0, 0],
    1.07,
  );
  // Main 125mm/120mm gun tube
  const tubeGeo = new THREE.CylinderGeometry(0.115, 0.135, 4.1, 10);
  tubeGeo.rotateX(Math.PI * 0.5);
  addInkOutlinedMesh(barrelGroup, tubeGeo, matHighlight, [0, 0, 2.25], [0, 0, 0], [1.14, 1.14, 1.02]);
  // Bore evacuator collar
  const boreGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.72, 10);
  boreGeo.rotateX(Math.PI * 0.5);
  addInkOutlinedMesh(barrelGroup, boreGeo, matArmor, [0, 0, 2.1], [0, 0, 0], [1.12, 1.12, 1.05]);
  // Muzzle tip collar
  const tipGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.25, 10);
  tipGeo.rotateX(Math.PI * 0.5);
  addInkOutlinedMesh(barrelGroup, tipGeo, matDark, [0, 0, 4.25], [0, 0, 0], [1.12, 1.12, 1.08]);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0, 4.45);
  barrelGroup.add(muzzlePoint);

  return {
    root,
    hullGroup,
    turretGroup,
    barrelGroup,
    muzzlePoint,
    pennantMesh,
    eraGroup,
    shtoraGroup,
    wheels,
    matArmor,
    matHighlight,
    matAccent,
    matShtora,
  };
}

function applyFactionToTankRig(
  rig: TankRig,
  theme: FactionTheme,
  era: HistoricalEra,
): void {
  const hw = resolveCountryHardware(theme);
  const decalTex = getTankHullDecalTexture(theme, era);
  if (decalTex) {
    if (rig.matArmor.map !== decalTex) {
      rig.matArmor.map = decalTex;
      rig.matArmor.needsUpdate = true;
    }
    rig.matArmor.color.setHex(0xffffff);
  } else {
    if (rig.matArmor.map) {
      rig.matArmor.map = null;
      rig.matArmor.needsUpdate = true;
    }
    rig.matArmor.color.set(theme.armor);
  }
  rig.matHighlight.color.set(theme.armorHighlight);
  rig.matAccent.color.set(theme.primary);
  rig.eraGroup.visible = era === 'MODERN';
  rig.shtoraGroup.visible =
    era === 'MODERN' && (hw.tank === 'arjun_t90' || hw.tank === 't90m_relikt');
}

// ============================================================================
// Articulated Attack Chopper Rig
// ============================================================================

interface ChopperRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  mainRotorGroup: THREE.Group;
  tailRotorGroup: THREE.Group;
  matArmor: THREE.MeshToonMaterial;
  matHighlight: THREE.MeshToonMaterial;
  matAccent: THREE.MeshToonMaterial;
}

function buildChopperRig(): ChopperRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const mainRotorGroup = new THREE.Group();
  const tailRotorGroup = new THREE.Group();

  const matArmor = createToonMat('#3b4656');
  const matHighlight = createToonMat('#526075');
  const matGlass = createToonMat('#38bdf8', { emissive: '#0284c7', emissiveIntensity: 0.25 });
  const matDark = createToonMat('#171c26');
  const matAccent = createToonMat('#f59e0b');

  root.add(bodyGroup);

  // Stepped fuselage body
  addInkOutlinedMesh(
    bodyGroup,
    new THREE.BoxGeometry(1.35, 1.25, 5.2),
    matArmor,
    [0, 0.2, 0],
    [0, 0, 0],
    1.05,
  );
  // Sloped tandem armored canopy
  addInkOutlinedMesh(
    bodyGroup,
    new THREE.BoxGeometry(0.96, 0.72, 2.3),
    matGlass,
    [0, 0.68, 1.25],
    [0.24, 0, 0],
    1.06,
  );
  // Nose sensor turret + chin cannon
  addInkOutlinedMesh(
    bodyGroup,
    new THREE.SphereGeometry(0.42, 10, 8),
    matDark,
    [0, 0.05, 2.65],
    [0, 0, 0],
    1.08,
  );
  const chinGunGeo = new THREE.CylinderGeometry(0.06, 0.07, 1.5, 8);
  chinGunGeo.rotateX(Math.PI * 0.5);
  addInkOutlinedMesh(bodyGroup, chinGunGeo, matDark, [0, -0.45, 2.45], [0.08, 0, 0], 1.15);

  // Stub wings & rocket pods
  for (const side of [-1, 1]) {
    addInkOutlinedMesh(
      bodyGroup,
      new THREE.BoxGeometry(2.1, 0.18, 0.95),
      matHighlight,
      [side * 1.45, 0.15, -0.15],
      [0, 0, side * -0.06],
      1.07,
    );
    const podGeo = new THREE.CylinderGeometry(0.24, 0.24, 1.25, 10);
    podGeo.rotateX(Math.PI * 0.5);
    addInkOutlinedMesh(
      bodyGroup,
      podGeo,
      matDark,
      [side * 2.15, -0.05, 0.0],
      [0, 0, 0],
      1.09,
    );
    // Accent fin stripe
    addInkOutlinedMesh(
      bodyGroup,
      new THREE.BoxGeometry(0.42, 0.08, 0.48),
      matAccent,
      [side * 2.2, 0.26, -0.2],
      [0, 0, 0],
      1.1,
    );
    // Landing skids
    addInkOutlinedMesh(
      bodyGroup,
      new THREE.BoxGeometry(0.14, 0.12, 3.3),
      matDark,
      [side * 0.88, -0.92, 0.3],
      [0, 0, 0],
      1.12,
    );
  }

  // Tail boom & vertical fin
  addInkOutlinedMesh(
    bodyGroup,
    new THREE.BoxGeometry(0.46, 0.54, 4.1),
    matHighlight,
    [0, 0.38, -4.4],
    [0, 0, 0],
    1.06,
  );
  addInkOutlinedMesh(
    bodyGroup,
    new THREE.BoxGeometry(0.18, 1.45, 0.85),
    matArmor,
    [0, 1.05, -6.15],
    [-0.25, 0, 0],
    1.08,
  );

  // Main 4-blade rotor
  mainRotorGroup.position.set(0, 1.18, -0.2);
  bodyGroup.add(mainRotorGroup);
  addInkOutlinedMesh(
    mainRotorGroup,
    new THREE.CylinderGeometry(0.24, 0.28, 0.45, 8),
    matDark,
    [0, 0, 0],
    [0, 0, 0],
    1.1,
  );
  for (let b = 0; b < 4; b++) {
    const angle = (b * Math.PI) / 2;
    addInkOutlinedMesh(
      mainRotorGroup,
      new THREE.BoxGeometry(0.28, 0.05, 4.6),
      matDark,
      [Math.sin(angle) * 2.3, 0.15, Math.cos(angle) * 2.3],
      [0, angle, 0],
      [1.12, 1.35, 1.02],
      true,
      false,
    );
  }

  // Tail rotor
  tailRotorGroup.position.set(0.24, 1.45, -6.3);
  bodyGroup.add(tailRotorGroup);
  for (let b = 0; b < 2; b++) {
    const a = (b * Math.PI) / 2;
    addInkOutlinedMesh(
      tailRotorGroup,
      new THREE.BoxGeometry(0.06, 1.35, 0.18),
      matDark,
      [0, 0, 0],
      [a, 0, 0],
      [1.2, 1.04, 1.12],
      false,
      false,
    );
  }

  return {
    root,
    bodyGroup,
    mainRotorGroup,
    tailRotorGroup,
    matArmor,
    matHighlight,
    matAccent,
  };
}

// ============================================================================
// Cargo Airlifter Rig (for PARATROOPER_PARADE_LOAD / AIR_MOBILIZATION)
// ============================================================================

interface CargoPlaneRig {
  root: THREE.Group;
  holdGlow: THREE.PointLight;
  matHull: THREE.MeshToonMaterial;
  matAccent: THREE.MeshToonMaterial;
}

function buildCargoPlaneRig(): CargoPlaneRig {
  const root = new THREE.Group();
  const matHull = createToonMat('#64748b');
  const matDark = createToonMat('#1e293b');
  const matAccent = createToonMat('#38bdf8');
  const matRamp = createToonMat('#475569');

  // Wide cargo fuselage
  addInkOutlinedMesh(
    root,
    new THREE.BoxGeometry(4.4, 3.8, 16.5),
    matHull,
    [0, 2.55, 0],
    [0, 0, 0],
    1.03,
  );
  // Cockpit nose
  addInkOutlinedMesh(
    root,
    new THREE.BoxGeometry(3.4, 2.7, 3.4),
    matHull,
    [0, 2.25, -9.5],
    [0.14, 0, 0],
    1.04,
  );
  addInkOutlinedMesh(
    root,
    new THREE.BoxGeometry(2.7, 0.8, 1.2),
    matDark,
    [0, 3.1, -9.9],
    [-0.25, 0, 0],
    1.06,
  );
  // High swept wings + 4 engine pods
  for (const side of [-1, 1]) {
    addInkOutlinedMesh(
      root,
      new THREE.BoxGeometry(11.0, 0.45, 3.2),
      matHull,
      [side * 7.2, 4.15, -1.2],
      [0, side * -0.22, side * -0.05],
      1.03,
    );
    const engGeo = new THREE.CylinderGeometry(0.68, 0.62, 2.6, 10);
    engGeo.rotateX(Math.PI * 0.5);
    addInkOutlinedMesh(root, engGeo, matDark, [side * 5.2, 3.35, -2.5], [0, 0, 0], 1.07);
    addInkOutlinedMesh(root, engGeo, matDark, [side * 9.0, 3.1, -0.8], [0, 0, 0], 1.07);
  }
  // High T-tail fin
  addInkOutlinedMesh(
    root,
    new THREE.BoxGeometry(0.55, 5.4, 3.2),
    matHull,
    [0, 6.7, 7.6],
    [-0.32, 0, 0],
    1.04,
  );
  addInkOutlinedMesh(
    root,
    new THREE.BoxGeometry(7.6, 0.35, 1.8),
    matAccent,
    [0, 9.2, 8.6],
    [0, 0, 0],
    1.04,
  );
  // Open lit rear hold + lowered loading ramp toward +Z
  addInkOutlinedMesh(
    root,
    new THREE.BoxGeometry(3.4, 0.26, 4.4),
    matRamp,
    [0, 0.58, 9.9],
    [0.26, 0, 0],
    1.05,
  );
  const holdGlow = new THREE.PointLight('#fbbf24', 8.5, 14, 1.5);
  holdGlow.position.set(0, 2.4, 7.2);
  root.add(holdGlow);

  return { root, holdGlow, matHull, matAccent };
}

// ============================================================================
// 60-Soldier Synchronized InstancedMesh Battalion (ZERO GUNFIRE)
// ============================================================================

const MAX_SOLDIERS = 60;

interface BattalionInstancedRig {
  root: THREE.Group;
  torsoInst: THREE.InstancedMesh;
  torsoOutInst: THREE.InstancedMesh;
  helmetInst: THREE.InstancedMesh;
  helmetOutInst: THREE.InstancedMesh;
  legLInst: THREE.InstancedMesh;
  legRInst: THREE.InstancedMesh;
  armLInst: THREE.InstancedMesh;
  armRInst: THREE.InstancedMesh;
  rifleInst: THREE.InstancedMesh;
  shadowInst: THREE.InstancedMesh;
  matUniform: THREE.MeshToonMaterial;
  matHelmet: THREE.MeshToonMaterial;
  matDark: THREE.MeshToonMaterial;
}

function buildBattalionRig(): BattalionInstancedRig {
  const root = new THREE.Group();

  const matUniform = createToonMat('#ffffff'); // tinted per instance with depth fog
  const matHelmet = createToonMat('#ffffff');
  const matDark = createToonMat('#1e293b');
  const matShadow = new THREE.MeshBasicMaterial({
    color: 0x05080f,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  const makePair = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow = true,
  ): [THREE.InstancedMesh, THREE.InstancedMesh] => {
    const main = new THREE.InstancedMesh(geo, mat, MAX_SOLDIERS);
    main.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    main.castShadow = castShadow;
    main.receiveShadow = true;
    main.frustumCulled = false;

    const out = new THREE.InstancedMesh(geo, INK_MAT, MAX_SOLDIERS);
    out.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    out.castShadow = false;
    out.receiveShadow = false;
    out.frustumCulled = false;

    root.add(main);
    root.add(out);
    return [main, out];
  };

  const torsoGeo = new THREE.BoxGeometry(0.46, 0.66, 0.3);
  const helmetGeo = new THREE.SphereGeometry(0.22, 8, 6);
  const legGeo = new THREE.BoxGeometry(0.16, 0.66, 0.18);
  const armGeo = new THREE.BoxGeometry(0.14, 0.56, 0.16);
  const rifleGeo = new THREE.BoxGeometry(0.08, 0.92, 0.1);
  const shadowGeo = new THREE.CircleGeometry(0.38, 10);
  shadowGeo.rotateX(-Math.PI * 0.5);

  const [torsoInst, torsoOutInst] = makePair(torsoGeo, matUniform, true);
  const [helmetInst, helmetOutInst] = makePair(helmetGeo, matHelmet, true);

  const legLInst = new THREE.InstancedMesh(legGeo, matUniform, MAX_SOLDIERS);
  const legRInst = new THREE.InstancedMesh(legGeo, matUniform, MAX_SOLDIERS);
  const armLInst = new THREE.InstancedMesh(armGeo, matUniform, MAX_SOLDIERS);
  const armRInst = new THREE.InstancedMesh(armGeo, matUniform, MAX_SOLDIERS);
  const rifleInst = new THREE.InstancedMesh(rifleGeo, matDark, MAX_SOLDIERS);
  const shadowInst = new THREE.InstancedMesh(shadowGeo, matShadow, MAX_SOLDIERS);

  for (const im of [legLInst, legRInst, armLInst, armRInst, rifleInst, shadowInst]) {
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false;
    im.castShadow = im !== shadowInst;
    im.receiveShadow = false;
    root.add(im);
  }

  for (const colored of [torsoInst, helmetInst, legLInst, legRInst, armLInst, armRInst]) {
    for (let i = 0; i < MAX_SOLDIERS; i++) {
      colored.setColorAt(i, _color.setHex(0xffffff));
    }
    if (colored.instanceColor) colored.instanceColor.needsUpdate = true;
  }

  return {
    root,
    torsoInst,
    torsoOutInst,
    helmetInst,
    helmetOutInst,
    legLInst,
    legRInst,
    armLInst,
    armRInst,
    rifleInst,
    shadowInst,
    matUniform,
    matHelmet,
    matDark,
  };
}

function updateSoldierInstance(
  rig: BattalionInstancedRig,
  idx: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scaleFactor: number,
  stridePhase: number,
  uniformHex: string,
  helmetHex: string,
  fogHex: string,
  depthTint: number,
): void {
  const s = scaleFactor;
  const stride = Math.sin(stridePhase);
  const legSwing = stride * 0.52;
  const bounce = Math.abs(stride) * 0.08 * s;

  // Color depth-tint toward horizon atmosphere
  _colorBase.set(uniformHex);
  _colorFog.set(fogHex);
  _color.copy(_colorBase).lerp(_colorFog, clamp01(depthTint));
  rig.torsoInst.setColorAt(idx, _color);
  rig.legLInst.setColorAt(idx, _color);
  rig.legRInst.setColorAt(idx, _color);
  rig.armLInst.setColorAt(idx, _color);
  rig.armRInst.setColorAt(idx, _color);

  _colorBase.set(helmetHex);
  _color.copy(_colorBase).lerp(_colorFog, clamp01(depthTint * 0.85));
  rig.helmetInst.setColorAt(idx, _color);

  // Contact shadow disc
  _pos.set(x, y + 0.03, z);
  _quat.identity();
  _scale.set(s, s, s);
  _mat4.compose(_pos, _quat, _scale);
  rig.shadowInst.setMatrixAt(idx, _mat4);

  // Torso
  _pos.set(x, y + (0.98 + bounce) * s, z);
  _euler.set(0.06, yaw, 0);
  _quat.setFromEuler(_euler);
  _scale.set(s, s, s);
  _mat4.compose(_pos, _quat, _scale);
  rig.torsoInst.setMatrixAt(idx, _mat4);

  _scaleOut.set(s * 1.12, s * 1.09, s * 1.15);
  _mat4Out.compose(_pos, _quat, _scaleOut);
  rig.torsoOutInst.setMatrixAt(idx, _mat4Out);

  // Helmet
  _pos.set(x, y + (1.48 + bounce * 1.15) * s, z);
  _euler.set(0, yaw, 0);
  _quat.setFromEuler(_euler);
  _scale.set(s, s, s);
  _mat4.compose(_pos, _quat, _scale);
  rig.helmetInst.setMatrixAt(idx, _mat4);

  _scaleOut.set(s * 1.16, s * 1.16, s * 1.16);
  _mat4Out.compose(_pos, _quat, _scaleOut);
  rig.helmetOutInst.setMatrixAt(idx, _mat4Out);

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  // Left & Right Legs (synchronized battalion stride)
  for (const side of [-1, 1]) {
    const offX = side * 0.14 * s;
    const rx = x + offX * cosY;
    const rz = z - offX * sinY;
    const swing = side < 0 ? legSwing : -legSwing;
    _pos.set(rx + Math.sin(yaw) * Math.sin(swing) * 0.14 * s, y + (0.36 + bounce * 0.5) * s, rz + Math.cos(yaw) * Math.sin(swing) * 0.14 * s);
    _euler.set(swing, yaw, 0);
    _quat.setFromEuler(_euler);
    _scale.set(s, s, s);
    _mat4.compose(_pos, _quat, _scale);
    if (side < 0) rig.legLInst.setMatrixAt(idx, _mat4);
    else rig.legRInst.setMatrixAt(idx, _mat4);
  }

  // Left & Right Arms (holding rifle at port-arms across chest, counter-swing subtle)
  for (const side of [-1, 1]) {
    const offX = side * 0.31 * s;
    const offZ = (side > 0 ? 0.12 : 0.04) * s;
    const ax = x + offX * cosY + offZ * sinY;
    const az = z - offX * sinY + offZ * cosY;
    _pos.set(ax, y + (0.98 + bounce) * s, az);
    _euler.set(-0.62 + stride * (side * 0.06), yaw, side * -0.18);
    _quat.setFromEuler(_euler);
    _scale.set(s, s, s);
    _mat4.compose(_pos, _quat, _scale);
    if (side < 0) rig.armLInst.setMatrixAt(idx, _mat4);
    else rig.armRInst.setMatrixAt(idx, _mat4);
  }

  // Rifle angled calmly at port-arms across torso (ZERO muzzle flash!)
  const rx = x + 0.18 * sinY * s;
  const rz = z + 0.18 * cosY * s;
  _pos.set(rx, y + (1.06 + bounce) * s, rz);
  _euler.set(0.36, yaw, -0.68);
  _quat.setFromEuler(_euler);
  _scale.set(s, s, s);
  _mat4.compose(_pos, _quat, _scale);
  rig.rifleInst.setMatrixAt(idx, _mat4);
}

// ============================================================================
// Bridge Crossing, Destroyer CIWS & Urban Breach 3D Rigs
// ============================================================================

const MAX_VOL_PLUME = 22;
const MAX_TRACK_DUST = 32;
const MAX_WATER_PLUMES = 28;
const MAX_CIWS_TRACERS = 20;
const MAX_WATER_WAVES = 16;

interface BridgeRig {
  root: THREE.Group;
  riverMat: THREE.MeshToonMaterial;
  waveInst: THREE.InstancedMesh;
  pennantMat: THREE.MeshToonMaterial;
}

function buildBridgeRig(): BridgeRig {
  const root = new THREE.Group();
  const riverMat = createToonMat('#165a78');
  const matConcrete = createToonMat('#525d6d');
  const matSteel = createToonMat('#64748b');
  const matDeck = createToonMat('#374151');
  const matBank = createToonMat('#6a5b44');
  const matFoam = createToonMat('#bae6fd');
  const pennantMat = createToonMat('#38bdf8');

  // Deep river water channel below bridge deck
  const river = new THREE.Mesh(new THREE.PlaneGeometry(190, 62), riverMat);
  river.rotation.x = -Math.PI * 0.5;
  river.position.set(0, -1.35, 0);
  river.receiveShadow = true;
  root.add(river);

  // Scrolling water wave ribs
  const waveInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.45, 0.08, 4.6),
    new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.55 }),
    MAX_WATER_WAVES,
  );
  waveInst.frustumCulled = false;
  waveInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(waveInst);

  // Left & Right riverbanks hosting bridge approaches and east-bank defense
  addInkOutlinedMesh(root, new THREE.BoxGeometry(36, 4.6, 56), matBank, [-32, 0.85, 0], [0, 0, 0], 1.02);
  addInkOutlinedMesh(root, new THREE.BoxGeometry(36, 4.6, 56), matBank, [32, 0.85, 0], [0, 0, 0], 1.02);

  // 3 reinforced concrete piers standing in water
  for (const px of [-9.5, 0, 9.5]) {
    addInkOutlinedMesh(root, new THREE.BoxGeometry(2.1, 4.6, 8.2), matConcrete, [px, 0.7, 0], [0, 0, 0], 1.04);
    addInkOutlinedMesh(root, new THREE.BoxGeometry(2.7, 0.3, 8.8), matFoam, [px, -1.2, 0], [0, 0, 0], 1.04, false, false);
  }

  // Bridge roadway deck spanning X = -22..+22 at Y = 3.15
  addInkOutlinedMesh(root, new THREE.BoxGeometry(48, 0.65, 7.6), matDeck, [0, 3.05, 0], [0, 0, 0], [1.01, 1.12, 1.03]);

  // Steel Warren-truss chords + vertical posts + diagonal struts flanking roadway edges (Z = ±3.7)
  for (const zSide of [-3.65, 3.65]) {
    addInkOutlinedMesh(root, new THREE.BoxGeometry(36, 0.42, 0.42), matSteel, [0, 8.6, zSide], [0, 0, 0], 1.06);
    addInkOutlinedMesh(root, new THREE.BoxGeometry(44, 0.46, 0.46), matSteel, [0, 3.6, zSide], [0, 0, 0], 1.05);
    for (let x = -18; x <= 18; x += 6) {
      addInkOutlinedMesh(root, new THREE.BoxGeometry(0.4, 5.1, 0.4), matSteel, [x, 6.1, zSide], [0, 0, 0], 1.07);
      if (x < 18) {
        addInkOutlinedMesh(
          root,
          new THREE.BoxGeometry(0.32, 7.5, 0.32),
          matSteel,
          [x + 3, 6.1, zSide],
          [0, 0, x % 12 === 0 ? 0.68 : -0.68],
          1.08,
        );
      }
    }
  }
  // Overhead steel cross-ties connecting front & back trusses
  for (let x = -15; x <= 15; x += 6) {
    addInkOutlinedMesh(root, new THREE.BoxGeometry(0.45, 0.35, 7.5), matSteel, [x, 8.6, 0], [0, 0, 0], 1.06);
  }

  // West bank flag pole + Force A pennant
  addInkOutlinedMesh(root, new THREE.CylinderGeometry(0.08, 0.08, 5.2, 6), createToonMat('#1e293b'), [-15.5, 5.6, -3.9], [0, 0, 0], 1.12, false, false);
  addInkOutlinedMesh(root, new THREE.BoxGeometry(1.9, 1.0, 0.12), pennantMat, [-14.5, 7.5, -3.9], [0, 0, 0], 1.08, false, false);

  return { root, riverMat, waveInst, pennantMat };
}

interface DestroyerRig {
  root: THREE.Group;
  oceanMesh: THREE.Mesh;
  oceanMat: THREE.MeshToonMaterial;
  waveInst: THREE.InstancedMesh;
  shipGroup: THREE.Group;
  ciwsTurret: THREE.Group;
  ciwsBarrelGroup: THREE.Group;
  ciwsMuzzle: THREE.Object3D;
  matHull: THREE.MeshToonMaterial;
  matAccent: THREE.MeshToonMaterial;
  redMissile: THREE.Group;
}

function buildDestroyerRig(): DestroyerRig {
  const root = new THREE.Group();
  const oceanMat = createToonMat('#0f3854');
  const oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), oceanMat);
  oceanMesh.rotation.x = -Math.PI * 0.5;
  oceanMesh.position.y = 0;
  oceanMesh.receiveShadow = true;
  root.add(oceanMesh);

  const waveInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(3.8, 0.12, 0.55),
    new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.45 }),
    MAX_WATER_WAVES,
  );
  waveInst.frustumCulled = false;
  waveInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(waveInst);

  const shipGroup = new THREE.Group();
  root.add(shipGroup);

  const matHull = createToonMat('#475569');
  const matDeck = createToonMat('#334155');
  const matSuper = createToonMat('#64748b');
  const matDark = createToonMat('#1e293b');
  const matDome = createToonMat('#f1f5f9');
  const matAccent = createToonMat('#38bdf8');
  const matWake = new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.65 });

  // Main warship hull + flared bow
  addInkOutlinedMesh(shipGroup, new THREE.BoxGeometry(24, 2.4, 5.2), matHull, [-2.5, 1.0, 0], [0, 0, 0], 1.025);
  addInkOutlinedMesh(shipGroup, new THREE.ConeGeometry(2.85, 8.2, 4), matHull, [13.2, 1.35, 0], [0, Math.PI * 0.25, -Math.PI * 0.5], 1.035);
  // Bow accent pennant stripe
  addInkOutlinedMesh(shipGroup, new THREE.BoxGeometry(6.5, 0.55, 5.35), matAccent, [6.2, 1.55, 0], [0, 0, 0], 1.03);
  // Foam V-wake flanking ship waterline
  for (const side of [-1, 1]) {
    const wake = new THREE.Mesh(new THREE.BoxGeometry(19, 0.14, 0.9), matWake);
    wake.position.set(1.5, 0.08, side * 3.4);
    wake.rotation.y = side * 0.18;
    shipGroup.add(wake);
  }

  // Forward VLS deck + aft stepped bridge superstructure + radar mast
  addInkOutlinedMesh(shipGroup, new THREE.BoxGeometry(4.2, 0.45, 3.2), matDeck, [5.8, 2.35, 0], [0, 0, 0], 1.04);
  addInkOutlinedMesh(shipGroup, new THREE.BoxGeometry(8.5, 2.8, 4.0), matSuper, [-3.8, 3.4, 0], [0, 0, 0], 1.03);
  addInkOutlinedMesh(shipGroup, new THREE.BoxGeometry(4.2, 1.6, 3.4), matDark, [-1.4, 5.1, 0], [0, 0, 0], 1.05);
  addInkOutlinedMesh(shipGroup, new THREE.CylinderGeometry(0.42, 0.68, 4.2, 6), matSuper, [-3.8, 6.7, 0], [0, 0, 0], 1.06);
  // Phased-array radar bar
  addInkOutlinedMesh(shipGroup, new THREE.BoxGeometry(0.65, 0.55, 3.1), matDome, [-3.8, 8.9, 0], [0, 0, 0], 1.07);

  // Iconic Phalanx CIWS Mount on forward bow deck (X = +2.6, Y = 2.4)
  const ciwsTurret = new THREE.Group();
  ciwsTurret.position.set(2.4, 2.35, 0);
  shipGroup.add(ciwsTurret);
  addInkOutlinedMesh(ciwsTurret, new THREE.BoxGeometry(1.75, 1.15, 1.75), matDeck, [0, 0.58, 0], [0, 0, 0], 1.06);
  // White R2-D2 search/track radome
  addInkOutlinedMesh(ciwsTurret, new THREE.CylinderGeometry(0.62, 0.68, 1.45, 12), matDome, [0, 1.85, 0], [0, 0, 0], 1.06);
  addInkOutlinedMesh(ciwsTurret, new THREE.SphereGeometry(0.62, 12, 8), matDome, [0, 2.55, 0], [0, 0, 0], 1.06);

  // Elevating 20mm Vulcan rotary barrel assembly
  const ciwsBarrelGroup = new THREE.Group();
  ciwsBarrelGroup.position.set(0.65, 1.25, 0);
  ciwsTurret.add(ciwsBarrelGroup);
  const gatlingGeo = new THREE.CylinderGeometry(0.16, 0.2, 2.35, 8);
  gatlingGeo.rotateZ(-Math.PI * 0.5);
  addInkOutlinedMesh(ciwsBarrelGroup, gatlingGeo, matDark, [1.15, 0, 0], [0, 0, 0], 1.12);
  const ciwsMuzzle = new THREE.Object3D();
  ciwsMuzzle.position.set(2.45, 0, 0);
  ciwsBarrelGroup.add(ciwsMuzzle);

  // Incoming Force B anti-ship missile with glowing exhaust cone
  const redMissile = new THREE.Group();
  const bodyG = new THREE.CylinderGeometry(0.24, 0.24, 2.8, 10);
  bodyG.rotateX(Math.PI * 0.5);
  addInkOutlinedMesh(redMissile, bodyG, createToonMat('#ef4444'), [0, 0, 0], [0, 0, 0], 1.1);
  const noseG = new THREE.ConeGeometry(0.24, 0.75, 10);
  noseG.rotateX(Math.PI * 0.5);
  addInkOutlinedMesh(redMissile, noseG, createToonMat('#f8fafc'), [0, 0, 1.75], [0, 0, 0], 1.1);
  const flameG = new THREE.ConeGeometry(0.28, 1.55, 8);
  flameG.rotateX(-Math.PI * 0.5);
  const flameMesh = new THREE.Mesh(flameG, new THREE.MeshBasicMaterial({ color: '#fde047' }));
  flameMesh.position.set(0, 0, -2.1);
  redMissile.add(flameMesh);
  root.add(redMissile);

  return {
    root,
    oceanMesh,
    oceanMat,
    waveInst,
    shipGroup,
    ciwsTurret,
    ciwsBarrelGroup,
    ciwsMuzzle,
    matHull,
    matAccent,
    redMissile,
  };
}

interface UrbanRig {
  root: THREE.Group;
  barricadeFront: THREE.Group;
  barricadeRear: THREE.Group;
}

function buildUrbanRig(): UrbanRig {
  const root = new THREE.Group();
  const matWallA = createToonMat('#303846');
  const matWallB = createToonMat('#262d38');
  const matWindow = createToonMat('#0b1018');
  const matConcrete = createToonMat('#525b68');
  const matStripe = createToonMat('#f59e0b');
  const matRebar = createToonMat('#181c24');

  // Ruined multi-story concrete city street blocks flanking Z = -8.2 and Z = +8.2
  const blocks: Array<{ x: number; z: number; w: number; h: number; d: number; mat: THREE.MeshToonMaterial }> = [
    { x: -12, z: -9.5, w: 10, h: 12.5, d: 6.5, mat: matWallA },
    { x: 0, z: -9.8, w: 9.5, h: 15.2, d: 6.2, mat: matWallB },
    { x: 12, z: -9.4, w: 11, h: 11.4, d: 6.8, mat: matWallA },
    { x: -10, z: 9.8, w: 9.5, h: 10.5, d: 6.0, mat: matWallB },
    { x: 2, z: 10.2, w: 10.5, h: 13.8, d: 6.2, mat: matWallA },
    { x: 14, z: 9.6, w: 9.8, h: 11.8, d: 6.4, mat: matWallB },
  ];

  for (const b of blocks) {
    addInkOutlinedMesh(root, new THREE.BoxGeometry(b.w, b.h, b.d), b.mat, [b.x, b.h * 0.5, b.z], [0, 0, 0], 1.025);
    // Darkened window openings facing street
    const faceZ = b.z < 0 ? b.z + b.d * 0.5 + 0.08 : b.z - b.d * 0.5 - 0.08;
    for (let wy = 2.6; wy < b.h - 1.8; wy += 2.8) {
      for (let wx = -b.w * 0.32; wx <= b.w * 0.32; wx += 2.6) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.5, 0.16), matWindow);
        win.position.set(b.x + wx, wy, faceZ);
        root.add(win);
      }
    }
  }

  // Scattered concrete street rubble along curbs
  const rubbleCoords: Array<[number, number, number]> = [
    [-7, 0.35, -4.8], [-2.5, 0.42, 4.9], [4.2, 0.38, -4.7], [9.5, 0.48, 4.6], [15.5, 0.4, -4.4],
  ];
  for (const [rx, ry, rz] of rubbleCoords) {
    addInkOutlinedMesh(root, new THREE.DodecahedronGeometry(0.65, 0), matConcrete, [rx, ry, rz], [rx, rz, 0], 1.07);
  }

  // Concrete road Jersey barricades (front breached at u=0.60)
  const barricadeFront = new THREE.Group();
  barricadeFront.position.set(7.2, 0, 0.1);
  addInkOutlinedMesh(barricadeFront, new THREE.BoxGeometry(1.1, 1.35, 3.8), matConcrete, [0, 0.68, 0], [0, 0.14, 0], 1.06);
  addInkOutlinedMesh(barricadeFront, new THREE.BoxGeometry(1.18, 0.24, 3.86), matStripe, [0, 1.1, 0], [0, 0.14, 0], 1.06);
  root.add(barricadeFront);

  const barricadeRear = new THREE.Group();
  barricadeRear.position.set(13.2, 0, -1.3);
  addInkOutlinedMesh(barricadeRear, new THREE.BoxGeometry(1.1, 1.35, 3.8), matConcrete, [0, 0.68, 0], [0, -0.22, 0], 1.06);
  addInkOutlinedMesh(barricadeRear, new THREE.BoxGeometry(1.18, 0.24, 3.86), matStripe, [0, 1.1, 0], [0, -0.22, 0], 1.06);
  root.add(barricadeRear);

  // Foreground steel rebar / ruined girder framing edge
  addInkOutlinedMesh(root, new THREE.BoxGeometry(0.32, 3.6, 0.32), matRebar, [-9.5, 1.6, 5.2], [0.22, 0, -0.18], 1.1, false, false);
  addInkOutlinedMesh(root, new THREE.BoxGeometry(0.28, 3.1, 0.28), matRebar, [11.2, 1.4, 5.4], [-0.15, 0, 0.25], 1.1, false, false);

  return { root, barricadeFront, barricadeRear };
}

// ============================================================================
// GTA-Style Camera Preset Rig (Works Across All 3D Scenes)
// ============================================================================

interface ShotCamContext {
  defaultPos: [number, number, number];
  defaultLook: [number, number, number];
  focus: [number, number, number];
  target: [number, number, number];
  fenderPos?: [number, number, number];
  fenderLook?: [number, number, number];
  chasePos?: [number, number, number];
  chaseLook?: [number, number, number];
  impactU?: number;
  orbitRadius?: number;
  orbitHeight?: number;
  overheadHeight?: number;
  impulse?: number;
}

function applyShotCamera(
  camera: THREE.PerspectiveCamera,
  preset: CameraPresetMode,
  sc: ShotCamContext,
  u: number,
  t: number,
): void {
  const imp = sc.impulse ?? 0;

  if (preset === 'gta_orbit') {
    const r = sc.orbitRadius ?? 15.5;
    const h = sc.orbitHeight ?? 5.4;
    const ang = lerp(-Math.PI * 0.38, Math.PI * 0.26, u);
    const fx = lerp(sc.focus[0], sc.target[0], 0.24 * u);
    const fz = lerp(sc.focus[2], sc.target[2], 0.24 * u);
    camera.position.set(
      fx + Math.sin(ang) * r + imp,
      h + Math.sin(t * 0.7) * 0.18 + imp * 0.4,
      fz + Math.cos(ang) * r,
    );
    camera.lookAt(fx, sc.focus[1] + 1.2, fz);
    return;
  }

  if (preset === 'fender_cam') {
    const fp = sc.fenderPos ?? [sc.focus[0] + 1.55, sc.focus[1] + 2.05, sc.focus[2] - 0.35];
    const fl = sc.fenderLook ?? sc.target;
    camera.position.set(fp[0] + imp * 0.6, fp[1] + imp * 0.35, fp[2]);
    camera.lookAt(fl[0], fl[1], fl[2]);
    return;
  }

  if (preset === 'low_chase') {
    const cp = sc.chasePos ?? [sc.focus[0] - 8.5, sc.focus[1] + 2.25, sc.focus[2] + 4.8];
    const cl = sc.chaseLook ?? [sc.target[0], sc.target[1] + 0.6, sc.target[2]];
    camera.position.set(cp[0] + imp * 0.7, cp[1] + Math.sin(t * 1.4) * 0.08 + imp * 0.3, cp[2]);
    camera.lookAt(cl[0], cl[1], cl[2]);
    return;
  }

  if (preset === 'gunship_overhead') {
    const h = sc.overheadHeight ?? 23.5;
    const midX = (sc.focus[0] + sc.target[0]) * 0.5;
    const midZ = (sc.focus[2] + sc.target[2]) * 0.5;
    const sweepAng = u * 0.75 - 0.35;
    const rad = 11.5;
    camera.position.set(
      midX + Math.sin(sweepAng) * rad + imp * 0.4,
      h,
      midZ + Math.cos(sweepAng) * rad,
    );
    camera.lookAt(midX, 1.0, midZ);
    return;
  }

  if (preset === 'impact_whip') {
    const impU = sc.impactU ?? 0.6;
    const whipP = easeOutCubic(clamp01((u - (impU - 0.14)) / 0.2));
    const preX = sc.fenderPos ? sc.fenderPos[0] : sc.focus[0] + 5.2;
    const preY = sc.fenderPos ? sc.fenderPos[1] + 0.8 : sc.focus[1] + 3.2;
    const preZ = sc.fenderPos ? sc.fenderPos[2] + 6.5 : sc.focus[2] + 9.2;
    const postX = sc.target[0] + 6.2;
    const postY = sc.target[1] + 3.4;
    const postZ = sc.target[2] + 10.5;
    camera.position.set(
      lerp(preX, postX, whipP) + imp * 0.9,
      lerp(preY, postY, whipP) + imp * 0.45,
      lerp(preZ, postZ, whipP),
    );
    camera.lookAt(
      lerp(sc.focus[0], sc.target[0], whipP),
      lerp(sc.focus[1] + 1.2, sc.target[1] + 1.1, whipP),
      lerp(sc.focus[2], sc.target[2], whipP),
    );
    return;
  }

  // 'default' preset
  camera.position.set(
    sc.defaultPos[0] + imp,
    sc.defaultPos[1] + imp * 0.45,
    sc.defaultPos[2],
  );
  camera.lookAt(sc.defaultLook[0], sc.defaultLook[1], sc.defaultLook[2]);
}

// ============================================================================
// Persistent ThreeStage World (Created Once, Reused Every Frame)
// ============================================================================

const MAX_PARTICLES = 64;
const MAX_SMOKE = 24;

interface ThreeStageWorld {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  skyMesh: THREE.Mesh;
  skyMat: THREE.MeshBasicMaterial;
  groundMesh: THREE.Mesh;
  groundMat: THREE.MeshToonMaterial;
  roadMesh: THREE.Mesh;
  roadMat: THREE.MeshToonMaterial;
  ridgeGroup: THREE.Group;
  ridgeMat: THREE.MeshToonMaterial;
  blueTankA: TankRig;
  blueTankB: TankRig;
  blueTankC: TankRig;
  redTankA: TankRig;
  chopper: ChopperRig;
  cargoPlane: CargoPlaneRig;
  battalion: BattalionInstancedRig;
  bridgeRig: BridgeRig;
  destroyerRig: DestroyerRig;
  urbanRig: UrbanRig;
  rpgShooterGroup: THREE.Group;
  rpgRocket: THREE.Mesh;
  tracerMesh: THREE.Mesh;
  flashMesh: THREE.Mesh;
  explosionMesh: THREE.Mesh;
  explosionMat: THREE.MeshBasicMaterial;
  shockRing: THREE.Mesh;
  shockRingMat: THREE.MeshBasicMaterial;
  smokeInst: THREE.InstancedMesh;
  smokeMat: THREE.MeshToonMaterial;
  sparksInst: THREE.InstancedMesh;
  sparksMat: THREE.MeshBasicMaterial;
  volPlumeInst: THREE.InstancedMesh;
  volPlumeOutInst: THREE.InstancedMesh;
  trackDustInst: THREE.InstancedMesh;
  trackDustOutInst: THREE.InstancedMesh;
  trackDustMat: THREE.MeshToonMaterial;
  waterPlumeInst: THREE.InstancedMesh;
  waterPlumeOutInst: THREE.InstancedMesh;
  ciwsTracerInst: THREE.InstancedMesh;
  wreckGroup: THREE.Group;
  missileGroup: THREE.Group;
  missileBody: THREE.Group;
  missileFlame: THREE.Mesh;
  missileTargetBunker: THREE.Group;
  jetDogfightGroup: THREE.Group;
  jetA: THREE.Group;
  jetB: THREE.Group;
  refineryGroup: THREE.Group;
  trenchGroup: THREE.Group;
  trenchMortarTube: THREE.Group;
  trenchRound: THREE.Mesh;
  flagRaiseGroup: THREE.Group;
  flagCloth: THREE.Mesh;
  flagClothMat: THREE.MeshToonMaterial;
  squadGroup: THREE.Group;
  squadSoldiers: THREE.Group[];
  squadMuzzles: THREE.Mesh[];
  subGroup: THREE.Group;
  subHull: THREE.Group;
  subTorpedo: THREE.Mesh;
  subTargetShip: THREE.Group;
  satGroup: THREE.Group;
  satCraft: THREE.Group;
  satScanCone: THREE.Mesh;
  satEarth: THREE.Mesh;
  siloGroup: THREE.Group;
  siloDoorL: THREE.Mesh;
  siloDoorR: THREE.Mesh;
  siloMissile: THREE.Group;
  siloExhaust: THREE.Mesh;
  radarGroup: THREE.Group;
  radarDish: THREE.Group;
  laserBeam: THREE.Mesh;
  droneSwarmInst: THREE.InstancedMesh;
  bunkerGateGroup: THREE.Group;
  bunkerDoorL: THREE.Mesh;
  bunkerDoorR: THREE.Mesh;
  bunkerBeacon: THREE.Mesh;
  powerGridGroup: THREE.Group;
  gridArcs: THREE.Mesh[];
}

let world: ThreeStageWorld | null = null;

function getOrCreateWorld(): ThreeStageWorld {
  if (world) return world;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#221c26');
  scene.fog = new THREE.FogExp2('#9c6b43', 0.014);

  const camera = new THREE.PerspectiveCamera(44, 1080 / 1920, 0.25, 220);

  const hemiLight = new THREE.HemisphereLight('#93c5fd', '#7c5533', 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff1d6', 2.25);
  sunLight.position.set(18, 28, 16);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 110;
  sunLight.shadow.camera.left = -32;
  sunLight.shadow.camera.right = 32;
  sunLight.shadow.camera.top = 32;
  sunLight.shadow.camera.bottom = -32;
  sunLight.shadow.bias = -0.0008;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight('#38bdf8', 0.55);
  rimLight.position.set(-22, 12, -18);
  scene.add(rimLight);

  // Horizon sky backdrop slab
  const skyMat = new THREE.MeshBasicMaterial({ color: '#c47b47', side: THREE.BackSide, fog: false });
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(145, 18, 12), skyMat);
  scene.add(skyMesh);

  // Ground plane
  const groundMat = createToonMat('#9c6e42');
  const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), groundMat);
  groundMesh.rotation.x = -Math.PI * 0.5;
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // Road strip / tarmac corridor
  const roadMat = createToonMat('#3b404b');
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(14, 200), roadMat);
  roadMesh.rotation.x = -Math.PI * 0.5;
  roadMesh.position.y = 0.02;
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // Cel-shaded toon mountain ridges on distant perimeter
  const ridgeGroup = new THREE.Group();
  const ridgeMat = createToonMat('#524039');
  const coneGeo = new THREE.ConeGeometry(14, 18, 5);
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const dist = 58 + (i % 3) * 14;
    const scaleY = 0.8 + (i % 4) * 0.45;
    const m = addInkOutlinedMesh(
      ridgeGroup,
      coneGeo,
      ridgeMat,
      [Math.cos(angle) * dist, 7 * scaleY, Math.sin(angle) * dist],
      [0, angle, 0],
      [1.04, 1.04, 1.04],
      false,
      true,
    );
    m.scale.set(1.25, scaleY, 1.1);
  }
  scene.add(ridgeGroup);

  // Vehicles, Battalion & Dedicated Scene Rigs
  const blueTankA = buildTankRig();
  const blueTankB = buildTankRig();
  const blueTankC = buildTankRig();
  const redTankA = buildTankRig();
  const chopper = buildChopperRig();
  const cargoPlane = buildCargoPlaneRig();
  const battalion = buildBattalionRig();
  const bridgeRig = buildBridgeRig();
  const destroyerRig = buildDestroyerRig();
  const urbanRig = buildUrbanRig();

  scene.add(blueTankA.root);
  scene.add(blueTankB.root);
  scene.add(blueTankC.root);
  scene.add(redTankA.root);
  scene.add(chopper.root);
  scene.add(cargoPlane.root);
  scene.add(battalion.root);
  scene.add(bridgeRig.root);
  scene.add(destroyerRig.root);
  scene.add(urbanRig.root);

  // Enemy RPG shooter ridge + rocket (for SIM_CHOPPER_MAYDAY)
  const rpgShooterGroup = new THREE.Group();
  const rpgRockMat = createToonMat('#353942');
  addInkOutlinedMesh(rpgShooterGroup, new THREE.DodecahedronGeometry(1.7, 0), rpgRockMat, [0, 0.7, 0], [0, 0, 0], 1.05);
  const rpgBodyMat = createToonMat('#8a3832');
  addInkOutlinedMesh(rpgShooterGroup, new THREE.BoxGeometry(0.5, 0.9, 0.35), rpgBodyMat, [0.1, 1.9, 0.1], [0, 0, 0], 1.1);
  addInkOutlinedMesh(rpgShooterGroup, new THREE.SphereGeometry(0.24, 8, 6), rpgBodyMat, [0.1, 2.55, 0.1], [0, 0, 0], 1.12);
  const tubeG = new THREE.CylinderGeometry(0.09, 0.09, 1.9, 8);
  tubeG.rotateX(Math.PI * 0.5);
  addInkOutlinedMesh(rpgShooterGroup, tubeG, createToonMat('#334155'), [0.25, 2.32, 0.25], [-0.45, 0.35, 0], 1.15);
  scene.add(rpgShooterGroup);

  const rpgRocket = addInkOutlinedMesh(
    scene,
    new THREE.ConeGeometry(0.18, 0.9, 6),
    new THREE.MeshBasicMaterial({ color: '#fb923c' }),
    [0, 0, 0],
    [0, 0, 0],
    1.15,
    false,
    false,
  );

  // Tracer, muzzle flash, blast sphere, shock ring
  const tracerMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.18, 2.8),
    new THREE.MeshBasicMaterial({ color: '#fef08a' }),
  );
  scene.add(tracerMesh);

  const flashMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 10, 8),
    new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.95 }),
  );
  scene.add(flashMesh);

  const explosionMat = new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.92 });
  const explosionMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 1), explosionMat);
  scene.add(explosionMesh);

  const shockRingMat = new THREE.MeshBasicMaterial({ color: '#fed7aa', transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.15, 24), shockRingMat);
  scene.add(shockRing);

  // Pooled smoke spheres & sparks
  const smokeMat = createToonMat('#1e222b', { transparent: true, opacity: 0.85 });
  const smokeInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.85, 1), smokeMat, MAX_SMOKE);
  smokeInst.frustumCulled = false;
  smokeInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(smokeInst);

  const sparksMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
  const sparksInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 0.36), sparksMat, MAX_PARTICLES);
  sparksInst.frustumCulled = false;
  sparksInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(sparksInst);

  // Volumetric cel-shaded ink-outlined explosion plume (20-22 rising fiery->charcoal lobes)
  const volGeo = new THREE.IcosahedronGeometry(0.82, 1);
  const volMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    gradientMap: getToonGradientMap(),
    emissive: 0x3a1404,
    emissiveIntensity: 0.35,
  });
  const volPlumeInst = new THREE.InstancedMesh(volGeo, volMat, MAX_VOL_PLUME);
  volPlumeInst.frustumCulled = false;
  volPlumeInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const volPlumeOutInst = new THREE.InstancedMesh(volGeo, INK_MAT, MAX_VOL_PLUME);
  volPlumeOutInst.frustumCulled = false;
  volPlumeOutInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < MAX_VOL_PLUME; i++) {
    volPlumeInst.setColorAt(i, _color.set('#fb923c'));
  }
  if (volPlumeInst.instanceColor) volPlumeInst.instanceColor.needsUpdate = true;
  scene.add(volPlumeInst);
  scene.add(volPlumeOutInst);

  // Persistent cel-shaded track dust puffs
  const dustGeo = new THREE.DodecahedronGeometry(0.55, 1);
  const trackDustMat = createToonMat('#c79e6c', { transparent: true, opacity: 0.8 });
  const trackDustInst = new THREE.InstancedMesh(dustGeo, trackDustMat, MAX_TRACK_DUST);
  trackDustInst.frustumCulled = false;
  trackDustInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const trackDustOutInst = new THREE.InstancedMesh(dustGeo, INK_MAT, MAX_TRACK_DUST);
  trackDustOutInst.frustumCulled = false;
  trackDustOutInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(trackDustInst);
  scene.add(trackDustOutInst);

  // Cel-shaded water-plume splash geysers
  const waterPlumeGeo = new THREE.DodecahedronGeometry(0.75, 1);
  const waterPlumeMat = createToonMat('#e0f2fe', { emissive: '#38bdf8', emissiveIntensity: 0.12 });
  const waterPlumeInst = new THREE.InstancedMesh(waterPlumeGeo, waterPlumeMat, MAX_WATER_PLUMES);
  waterPlumeInst.frustumCulled = false;
  waterPlumeInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const waterPlumeOutInst = new THREE.InstancedMesh(waterPlumeGeo, INK_MAT, MAX_WATER_PLUMES);
  waterPlumeOutInst.frustumCulled = false;
  waterPlumeOutInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(waterPlumeInst);
  scene.add(waterPlumeOutInst);

  // Golden CIWS / autocannon tracer stream
  const ciwsTracerInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.11, 0.11, 1.45),
    new THREE.MeshBasicMaterial({ color: '#fef08a' }),
    MAX_CIWS_TRACERS,
  );
  ciwsTracerInst.frustumCulled = false;
  ciwsTracerInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(ciwsTracerInst);

  // Crashed chopper wreck group
  const wreckGroup = new THREE.Group();
  const wreckMat = createToonMat('#1f2937');
  addInkOutlinedMesh(wreckGroup, new THREE.BoxGeometry(2.6, 0.9, 4.4), wreckMat, [0, 0.45, 0], [0.12, 0.4, 0.32], 1.06);
  addInkOutlinedMesh(wreckGroup, new THREE.BoxGeometry(0.4, 0.4, 3.2), wreckMat, [-1.4, 0.5, -2.2], [-0.2, 0.7, 0.1], 1.08);
  scene.add(wreckGroup);


  
// ============================================================================
// Procedural Camo & Paint Textures for Jets, Soldiers, and Naval Hulls
// ============================================================================
const paintTexCache = new Map<string, THREE.CanvasTexture>();

function getUnitPaintTexture(kind: 'jet_a' | 'jet_b' | 'uniform_a' | 'uniform_b' | 'naval'): THREE.CanvasTexture {
  const cached = paintTexCache.get(kind);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  if (kind === 'jet_a' || kind === 'jet_b') {
    ctx.fillStyle = kind === 'jet_a' ? '#64748b' : '#475569';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(15,23,42,0.45)';
    ctx.lineWidth = 2;
    for (let y = 32; y < 256; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }
    // Faction fin flash stripe
    if (kind === 'jet_a') {
      ctx.fillStyle = '#ff9933'; ctx.fillRect(190, 20, 14, 52);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(204, 20, 14, 52);
      ctx.fillStyle = '#138808'; ctx.fillRect(218, 20, 14, 52);
    } else {
      ctx.fillStyle = '#166534'; ctx.fillRect(190, 20, 42, 52);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(190, 20, 12, 52);
    }
  } else if (kind === 'uniform_a' || kind === 'uniform_b') {
    ctx.fillStyle = kind === 'uniform_a' ? '#4a5d3f' : '#8b7355';
    ctx.fillRect(0, 0, 256, 256);
    const blotches = kind === 'uniform_a' ? ['#36472c', '#25301e', '#627552'] : ['#6b563c', '#4f4331', '#a68d6c'];
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = blotches[i % blotches.length];
      ctx.beginPath();
      ctx.ellipse((i * 53) % 256, (i * 97) % 256, 18 + (i % 14), 10 + (i % 9), i * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 180, 256, 76);
    ctx.strokeStyle = 'rgba(15,23,42,0.5)';
    ctx.lineWidth = 2;
    for (let x = 0; x < 256; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  paintTexCache.set(kind, tex);
  return tex;
}

  // --- 1. MISSILE_TRACER_CAM Rig ---
  const missileGroup = new THREE.Group();
  missileGroup.visible = false;
  scene.add(missileGroup);

  const missileBody = new THREE.Group();
  const mFuselage = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 2.8, 12),
    new THREE.MeshToonMaterial({ color: '#cbd5e1', gradientMap: getToonGradientMap() }),
  );
  mFuselage.rotation.x = Math.PI / 2;
  missileBody.add(mFuselage);
  const mNose = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.65, 12),
    new THREE.MeshToonMaterial({ color: '#ef4444', gradientMap: getToonGradientMap() }),
  );
  mNose.rotation.x = Math.PI / 2;
  mNose.position.z = 1.72;
  missileBody.add(mNose);
  for (let fi = 0; fi < 4; fi++) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.55, 0.45),
      new THREE.MeshToonMaterial({ color: '#334155', gradientMap: getToonGradientMap() }),
    );
    fin.position.z = -1.1;
    fin.rotation.z = (fi * Math.PI) / 2;
    missileBody.add(fin);
  }
  const missileFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 1.8, 10),
    new THREE.MeshBasicMaterial({ color: '#ff9800' }),
  );
  missileFlame.rotation.x = -Math.PI / 2;
  missileFlame.position.z = -2.25;
  missileBody.add(missileFlame);
  missileGroup.add(missileBody);

  const missileTargetBunker = new THREE.Group();
  const bunkerBody = new THREE.Mesh(
    new THREE.BoxGeometry(6.5, 2.4, 5.2),
    new THREE.MeshToonMaterial({ color: '#475569', gradientMap: getToonGradientMap() }),
  );
  bunkerBody.position.y = 1.2;
  bunkerBody.castShadow = true;
  bunkerBody.receiveShadow = true;
  missileTargetBunker.add(bunkerBody);
  const bunkerDish = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.25, 0.6, 12),
    new THREE.MeshToonMaterial({ color: '#94a3b8', gradientMap: getToonGradientMap() }),
  );
  bunkerDish.position.set(0, 2.8, 0);
  missileTargetBunker.add(bunkerDish);
  missileGroup.add(missileTargetBunker);

  // --- 2. JET_DOGFIGHT_3D Rig ---
  const jetDogfightGroup = new THREE.Group();
  jetDogfightGroup.visible = false;
  scene.add(jetDogfightGroup);

  function buildDeltaJet(bodyHex: string, accentHex: string): THREE.Group {
    const g = new THREE.Group();
    const fMat = new THREE.MeshToonMaterial({ color: '#ffffff', map: getUnitPaintTexture(bodyHex === '#64748b' ? 'jet_a' : 'jet_b'), gradientMap: getToonGradientMap() });
    const aMat = new THREE.MeshToonMaterial({ color: accentHex, gradientMap: getToonGradientMap() });
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 4.4, 10), fMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.castShadow = true;
    g.add(fuse);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.4, 10), aMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 2.9;
    g.add(nose);
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 10, 8),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
    );
    canopy.scale.set(0.85, 0.75, 2.1);
    canopy.position.set(0, 0.26, 1.35);
    g.add(canopy);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 1.8), fMat);
    wing.position.set(0, 0, -0.35);
    wing.castShadow = true;
    g.add(wing);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.9), aMat);
    tailFin.position.set(0, 0.6, -1.7);
    g.add(tailFin);
    const afterburner = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 1.3, 10),
      new THREE.MeshBasicMaterial({ color: '#f59e0b' }),
    );
    afterburner.rotation.x = -Math.PI / 2;
    afterburner.position.z = -2.85;
    g.add(afterburner);
    return g;
  }
  const jetA = buildDeltaJet('#64748b', '#f97316');
  const jetB = buildDeltaJet('#475569', '#22c55e');
  jetDogfightGroup.add(jetA, jetB);

  // --- 3. OIL_REFINERY_INFERNO Rig ---
  const refineryGroup = new THREE.Group();
  refineryGroup.visible = false;
  scene.add(refineryGroup);
  const tankShellMat = new THREE.MeshToonMaterial({ color: '#64748b', gradientMap: getToonGradientMap() });
  const pipeMat = new THREE.MeshToonMaterial({ color: '#334155', gradientMap: getToonGradientMap() });
  const tankPositions: Array<[number, number, number, number]> = [
    [-4.2, 2.4, -2.0, 2.2],
    [1.6, 2.9, -3.5, 2.6],
    [5.4, 2.1, 1.2, 1.9],
    [-1.2, 1.8, 3.2, 1.7],
  ];
  for (const [tx, th, tz, tr] of tankPositions) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(tr, tr, th * 2, 18), tankShellMat);
    cyl.position.set(tx, th, tz);
    cyl.castShadow = true;
    cyl.receiveShadow = true;
    refineryGroup.add(cyl);
  }
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 9.5, 12), pipeMat);
  tower.position.set(-1.5, 4.75, -4.5);
  tower.castShadow = true;
  refineryGroup.add(tower);
  const pipeBar = new THREE.Mesh(new THREE.BoxGeometry(16, 0.45, 0.45), pipeMat);
  pipeBar.position.set(0, 3.6, 5.8);
  refineryGroup.add(pipeBar);

  // --- 4. TRENCH_MORTAR_BARRAGE Rig ---
  const trenchGroup = new THREE.Group();
  trenchGroup.visible = false;
  scene.add(trenchGroup);
  const sandbagMat = new THREE.MeshToonMaterial({ color: '#856d4d', gradientMap: getToonGradientMap() });
  const trenchWall = new THREE.Mesh(new THREE.BoxGeometry(18, 1.35, 1.6), sandbagMat);
  trenchWall.position.set(0, 0.68, 2.8);
  trenchWall.castShadow = true;
  trenchWall.receiveShadow = true;
  trenchGroup.add(trenchWall);
  const trenchMortarTube = new THREE.Group();
  trenchMortarTube.position.set(-1.2, 0.4, 0.8);
  const mBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.25, 10), pipeMat);
  const mTube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.1, 10), pipeMat);
  mTube.position.set(0, 0.95, 0.35);
  mTube.rotation.x = 0.48;
  trenchMortarTube.add(mBase, mTube);
  trenchGroup.add(trenchMortarTube);
  const trenchRound = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 8),
    new THREE.MeshBasicMaterial({ color: '#fbbf24' }),
  );
  trenchRound.visible = false;
  trenchGroup.add(trenchRound);

  // --- 5. CITY_CAPTURE_FLAG_RAISE Rig ---
  const flagRaiseGroup = new THREE.Group();
  flagRaiseGroup.visible = false;
  scene.add(flagRaiseGroup);
  const rubbleMat = new THREE.MeshToonMaterial({ color: '#4b5563', gradientMap: getToonGradientMap() });
  const mound = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.4, 9), rubbleMat);
  mound.position.set(0, 1.1, 0);
  mound.castShadow = true;
  mound.receiveShadow = true;
  flagRaiseGroup.add(mound);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6.2, 8), pipeMat);
  pole.position.set(0, 4.2, 0);
  flagRaiseGroup.add(pole);
  const flagClothMat = new THREE.MeshToonMaterial({
    color: '#ff9933',
    side: THREE.DoubleSide,
    gradientMap: getToonGradientMap(),
  });
  const flagCloth = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.45, 6, 3), flagClothMat);
  flagCloth.position.set(1.22, 4.5, 0);
  flagRaiseGroup.add(flagCloth);


  // --- 6. 4-MAN TACTICAL SQUAD + FPS RIG ---
  const squadGroup = new THREE.Group();
  squadGroup.visible = false;
  scene.add(squadGroup);
  const squadSoldiers: THREE.Group[] = [];
  const squadMuzzles: THREE.Mesh[] = [];
  const uniMatA = new THREE.MeshToonMaterial({
    color: '#ffffff',
    map: getUnitPaintTexture('uniform_a'),
    gradientMap: getToonGradientMap(),
  });
  const gearMat = new THREE.MeshToonMaterial({ color: '#1e293b', gradientMap: getToonGradientMap() });
  const nvgMat = new THREE.MeshBasicMaterial({ color: '#4ade80' });

  for (let si = 0; si < 4; si++) {
    const s = new THREE.Group();
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.85, 0.32), uniMatA);
    legs.position.y = 0.42;
    legs.castShadow = true;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.36), uniMatA);
    torso.position.y = 1.18;
    torso.castShadow = true;
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.52, 0.42), gearMat);
    vest.position.y = 1.2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), gearMat);
    head.position.y = 1.72;
    const nvg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.14), nvgMat);
    nvg.position.set(0, 1.74, 0.18);
    const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 1.15), gearMat);
    rifle.position.set(0.28, 1.24, 0.48);
    const muzzle = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#fbbf24' }),
    );
    muzzle.position.set(0.28, 1.24, 1.12);
    muzzle.visible = false;
    s.add(legs, torso, vest, head, nvg, rifle, muzzle);
    squadGroup.add(s);
    squadSoldiers.push(s);
    squadMuzzles.push(muzzle);
  }

  // --- 7. SUBMARINE_TORPEDO_AMBUSH Rig ---
  const subGroup = new THREE.Group();
  subGroup.visible = false;
  scene.add(subGroup);
  const subHull = new THREE.Group();
  const navalMat = new THREE.MeshToonMaterial({
    color: '#ffffff',
    map: getUnitPaintTexture('naval'),
    gradientMap: getToonGradientMap(),
  });
  const subBody = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 9.5, 8, 16), navalMat);
  subBody.rotation.x = Math.PI / 2;
  subHull.add(subBody);
  const conning = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.8, 2.4), navalMat);
  conning.position.set(0, 1.35, 0.8);
  subHull.add(conning);
  subGroup.add(subHull);

  const subTorpedo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 1.8, 10),
    new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
  );
  subTorpedo.rotation.x = Math.PI / 2;
  subTorpedo.visible = false;
  subGroup.add(subTorpedo);

  const subTargetShip = new THREE.Group();
  const hullBlock = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 12.0), navalMat);
  hullBlock.position.y = 1.1;
  subTargetShip.add(hullBlock);
  subGroup.add(subTargetShip);

  // --- 8. SATELLITE_RECON_ORBIT Rig ---
  const satGroup = new THREE.Group();
  satGroup.visible = false;
  scene.add(satGroup);
  const satEarth = new THREE.Mesh(
    new THREE.SphereGeometry(28, 32, 24),
    new THREE.MeshToonMaterial({ color: '#1d4ed8', gradientMap: getToonGradientMap() }),
  );
  satEarth.position.set(0, -31.5, -8);
  satGroup.add(satEarth);

  const satCraft = new THREE.Group();
  const satBus = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 1.4, 2.2),
    new THREE.MeshToonMaterial({ color: '#f59e0b', gradientMap: getToonGradientMap() }),
  );
  const solarMat = new THREE.MeshToonMaterial({ color: '#0f172a', gradientMap: getToonGradientMap() });
  const panelL = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 1.5), solarMat);
  panelL.position.x = -3.4;
  const panelR = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 1.5), solarMat);
  panelR.position.x = 3.4;
  satCraft.add(satBus, panelL, panelR);
  satGroup.add(satCraft);

  const satScanCone = new THREE.Mesh(
    new THREE.ConeGeometry(4.8, 11.5, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.28, side: THREE.DoubleSide }),
  );
  satScanCone.position.set(0, -5.8, 0);
  satCraft.add(satScanCone);

  // Universal Modular 3D Props (ICBM Silo, Radar/Laser, Drone Swarm, Bunker Gate, Power Grid)
  const siloGroup = new THREE.Group();
  siloGroup.visible = false;
  scene.add(siloGroup);
  const siloCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.8, 0.9, 16),
    new THREE.MeshToonMaterial({ color: '#475569' }),
  );
  siloCollar.position.y = 0.45;
  siloGroup.add(siloCollar);
  const siloWell = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.6, 0.95, 16),
    new THREE.MeshBasicMaterial({ color: '#090d16' }),
  );
  siloWell.position.y = 0.46;
  siloGroup.add(siloWell);
  const siloDoorMat = new THREE.MeshToonMaterial({ color: '#334155' });
  const siloDoorL = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.35, 5.2), siloDoorMat);
  siloDoorL.position.set(-1.35, 0.95, 0);
  siloGroup.add(siloDoorL);
  const siloDoorR = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.35, 5.2), siloDoorMat);
  siloDoorR.position.set(1.35, 0.95, 0);
  siloGroup.add(siloDoorR);
  const siloMissile = new THREE.Group();
  const icbmBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.65, 6.2, 12),
    new THREE.MeshToonMaterial({ color: '#e2e8f0' }),
  );
  icbmBody.position.y = 3.1;
  siloMissile.add(icbmBody);
  const icbmCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.55, 1.5, 12),
    new THREE.MeshToonMaterial({ color: '#ef4444' }),
  );
  icbmCone.position.y = 6.95;
  siloMissile.add(icbmCone);
  const siloExhaust = new THREE.Mesh(
    new THREE.ConeGeometry(0.9, 3.2, 10),
    new THREE.MeshBasicMaterial({ color: '#f97316' }),
  );
  siloExhaust.rotation.x = Math.PI;
  siloExhaust.position.y = -1.4;
  siloMissile.add(siloExhaust);
  siloGroup.add(siloMissile);

  const radarGroup = new THREE.Group();
  radarGroup.visible = false;
  scene.add(radarGroup);
  const radarBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.5, 2.0, 8),
    new THREE.MeshToonMaterial({ color: '#334155' }),
  );
  radarBase.position.y = 1.0;
  radarGroup.add(radarBase);
  const radarDish = new THREE.Group();
  radarDish.position.y = 2.4;
  const dishBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 0.4, 0.65, 14),
    new THREE.MeshToonMaterial({ color: '#94a3b8' }),
  );
  dishBowl.rotation.x = Math.PI * 0.36;
  radarDish.add(dishBowl);
  radarGroup.add(radarDish);
  const laserBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 28, 6),
    new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.78 }),
  );
  laserBeam.rotation.x = Math.PI / 2;
  laserBeam.visible = false;
  scene.add(laserBeam);

  const droneGeo = new THREE.BoxGeometry(0.75, 0.16, 0.75);
  const droneMat = new THREE.MeshToonMaterial({ color: '#1e293b' });
  const droneSwarmInst = new THREE.InstancedMesh(droneGeo, droneMat, 36);
  droneSwarmInst.visible = false;
  droneSwarmInst.frustumCulled = false;
  scene.add(droneSwarmInst);

  const bunkerGateGroup = new THREE.Group();
  bunkerGateGroup.visible = false;
  scene.add(bunkerGateGroup);
  const bunkerFrame = new THREE.Mesh(
    new THREE.BoxGeometry(11, 6.2, 3.6),
    new THREE.MeshToonMaterial({ color: '#475569' }),
  );
  bunkerFrame.position.y = 3.1;
  bunkerGateGroup.add(bunkerFrame);
  const bunkerCavity = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 4.4, 3.8),
    new THREE.MeshBasicMaterial({ color: '#0b1120' }),
  );
  bunkerCavity.position.y = 2.2;
  bunkerGateGroup.add(bunkerCavity);
  const bunkerDoorL = new THREE.Mesh(
    new THREE.BoxGeometry(3.45, 4.35, 0.6),
    new THREE.MeshToonMaterial({ color: '#64748b' }),
  );
  bunkerDoorL.position.set(-1.72, 2.2, 1.7);
  bunkerGateGroup.add(bunkerDoorL);
  const bunkerDoorR = new THREE.Mesh(
    new THREE.BoxGeometry(3.45, 4.35, 0.6),
    new THREE.MeshToonMaterial({ color: '#64748b' }),
  );
  bunkerDoorR.position.set(1.72, 2.2, 1.7);
  bunkerGateGroup.add(bunkerDoorR);
  const bunkerBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#ef4444' }),
  );
  bunkerBeacon.position.set(0, 5.2, 1.9);
  bunkerGateGroup.add(bunkerBeacon);

  const powerGridGroup = new THREE.Group();
  powerGridGroup.visible = false;
  scene.add(powerGridGroup);
  const gridArcs: THREE.Mesh[] = [];
  for (let pi = 0; pi < 3; pi++) {
    const pylon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.9, 9.5, 4),
      new THREE.MeshToonMaterial({ color: '#64748b' }),
    );
    pylon.position.set(-8 + pi * 8, 4.75, -6);
    powerGridGroup.add(pylon);
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.28, 0.35),
      new THREE.MeshToonMaterial({ color: '#94a3b8' }),
    );
    arm.position.set(-8 + pi * 8, 7.6, -6);
    powerGridGroup.add(arm);
    const arc = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
    );
    arc.position.set(-8 + pi * 8, 7.6, -5.8);
    powerGridGroup.add(arc);
    gridArcs.push(arc);
  }

  const created: ThreeStageWorld = {
    scene,
    camera,
    hemiLight,
    sunLight,
    rimLight,
    skyMesh,
    skyMat,
    groundMesh,
    groundMat,
    roadMesh,
    roadMat,
    ridgeGroup,
    ridgeMat,
    blueTankA,
    blueTankB,
    blueTankC,
    redTankA,
    chopper,
    cargoPlane,
    battalion,
    bridgeRig,
    destroyerRig,
    urbanRig,
    rpgShooterGroup,
    rpgRocket,
    tracerMesh,
    flashMesh,
    explosionMesh,
    explosionMat,
    shockRing,
    shockRingMat,
    smokeInst,
    smokeMat,
    sparksInst,
    sparksMat,
    volPlumeInst,
    volPlumeOutInst,
    trackDustInst,
    trackDustOutInst,
    trackDustMat,
    waterPlumeInst,
    waterPlumeOutInst,
    ciwsTracerInst,
    wreckGroup,
    missileGroup,
    missileBody,
    missileFlame,
    missileTargetBunker,
    jetDogfightGroup,
    jetA,
    jetB,
    refineryGroup,
    trenchGroup,
    trenchMortarTube,
    trenchRound,
    flagRaiseGroup,
    flagCloth,
    flagClothMat,
    squadGroup,
    squadSoldiers,
    squadMuzzles,
    subGroup,
    subHull,
    subTorpedo,
    subTargetShip,
    satGroup,
    satCraft,
    satScanCone,
    satEarth,
    siloGroup,
    siloDoorL,
    siloDoorR,
    siloMissile,
    siloExhaust,
    radarGroup,
    radarDish,
    laserBeam,
    droneSwarmInst,
    bunkerGateGroup,
    bunkerDoorL,
    bunkerDoorR,
    bunkerBeacon,
    powerGridGroup,
    gridArcs,
  };
  world = created;
  return created;
}

function resetStageVisibility(w: ThreeStageWorld): void {
  w.groundMesh.visible = true;
  w.ridgeGroup.visible = true;
  w.blueTankA.root.visible = false;
  w.blueTankB.root.visible = false;
  w.blueTankC.root.visible = false;
  w.redTankA.root.visible = false;
  w.chopper.root.visible = false;
  w.cargoPlane.root.visible = false;
  w.battalion.root.visible = false;
  w.battalion.helmetInst.visible = true;
  w.battalion.helmetOutInst.visible = true;
  w.battalion.rifleInst.visible = true;
  w.bridgeRig.root.visible = false;
  w.destroyerRig.root.visible = false;
  w.urbanRig.root.visible = false;
  w.rpgShooterGroup.visible = false;
  w.rpgRocket.visible = false;
  w.tracerMesh.visible = false;
  w.flashMesh.visible = false;
  w.explosionMesh.visible = false;
  w.shockRing.visible = false;
  w.wreckGroup.visible = false;
  w.missileGroup.visible = false;
  w.jetDogfightGroup.visible = false;
  w.refineryGroup.visible = false;
  w.trenchGroup.visible = false;
  w.flagRaiseGroup.visible = false;
  w.trenchRound.visible = false;
  w.squadGroup.visible = false;
  w.subGroup.visible = false;
  w.subTorpedo.visible = false;
  w.satGroup.visible = false;
  w.siloGroup.visible = false;
  w.radarGroup.visible = false;
  w.laserBeam.visible = false;
  w.droneSwarmInst.visible = false;
  w.bunkerGateGroup.visible = false;
  w.powerGridGroup.visible = false;
  for (const m of w.squadMuzzles) m.visible = false;
  w.roadMesh.visible = false;
  w.smokeInst.count = 0;
  w.sparksInst.count = 0;
  w.volPlumeInst.count = 0;
  w.volPlumeOutInst.count = 0;
  w.trackDustInst.count = 0;
  w.trackDustOutInst.count = 0;
  w.waterPlumeInst.count = 0;
  w.waterPlumeOutInst.count = 0;
  w.ciwsTracerInst.count = 0;
}

function configureAtmosphere(
  w: ThreeStageWorld,
  sceneId: string,
  stylePreset: StylePreset,
): { fogColor: string } {
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const isMuted = stylePreset === 'WAR_DOC_MUTED';

  let skyHex = '#c77d48';
  let fogHex = '#9c6b43';
  let groundHex = '#9c6e42';
  let ridgeHex = '#594235';
  let fogDensity = 0.0135;

  if (sceneId === 'SIM_CHOPPER_MAYDAY') {
    skyHex = '#8d533c';
    fogHex = '#5c4138';
    groundHex = '#524b3f';
    ridgeHex = '#2f3542';
    fogDensity = 0.0155;
  } else if (sceneId === 'DESTROYER_CIWS_INTERCEPT') {
    skyHex = '#0a192c';
    fogHex = '#0d223a';
    groundHex = '#0f3854';
    ridgeHex = '#0b1d30';
    fogDensity = 0.016;
  } else if (sceneId === 'BRIDGE_CROSSING_ASSAULT') {
    skyHex = '#62748a';
    fogHex = '#556578';
    groundHex = '#575245';
    ridgeHex = '#374151';
    fogDensity = 0.0145;
  } else if (sceneId === 'URBAN_BREACH_CONVOY') {
    skyHex = '#4b5361';
    fogHex = '#434a56';
    groundHex = '#373d47';
    ridgeHex = '#252b34';
    fogDensity = 0.017;
  } else if (sceneId === 'PARATROOPER_PARADE_LOAD' || sceneId === 'AIR_MOBILIZATION') {
    skyHex = '#4b6584';
    fogHex = '#48586e';
    groundHex = '#3b4250';
    ridgeHex = '#2d3748';
    fogDensity = 0.0135;
  } else if (sceneId === 'MISSILE_TRACER_CAM' || sceneId === 'JET_DOGFIGHT_3D' || sceneId === 'FIGHTER_DOGFIGHT_NIGHT') {
    skyHex = '#101b2e';
    fogHex = '#182942';
    groundHex = '#1f2937';
    ridgeHex = '#0f172a';
    fogDensity = 0.011;
  } else if (sceneId === 'OIL_REFINERY_INFERNO') {
    skyHex = '#2a1612';
    fogHex = '#3a1d14';
    groundHex = '#2b2422';
    ridgeHex = '#1c1917';
    fogDensity = 0.0165;
  } else if (sceneId === 'SUBMARINE_TORPEDO_AMBUSH') {
    skyHex = '#041424';
    fogHex = '#062038';
    groundHex = '#031221';
    ridgeHex = '#020b14';
    fogDensity = 0.022;
  } else if (sceneId === 'SATELLITE_RECON_ORBIT') {
    skyHex = '#020617';
    fogHex = '#020617';
    groundHex = '#020617';
    ridgeHex = '#020617';
    fogDensity = 0.002;
  } else if (sceneId === 'SIM_NIGHT_VISION' || sceneId === 'FPS_BREACH_3D') {
    skyHex = '#07170e';
    fogHex = '#0b2416';
    groundHex = '#11291b';
    ridgeHex = '#06140c';
    fogDensity = 0.019;
  } else if (sceneId === 'TRENCH_MORTAR_BARRAGE' || sceneId === 'CITY_CAPTURE_FLAG_RAISE') {
    skyHex = '#57534e';
    fogHex = '#44403c';
    groundHex = '#4a453b';
    ridgeHex = '#292524';
    fogDensity = 0.015;
  } else if (sceneId === 'INFANTRY_BATTALION_MARCH') {
    skyHex = '#966b4a';
    fogHex = '#7c5b44';
    groundHex = '#6e5842';
    ridgeHex = '#423934';
    fogDensity = 0.014;
  }

  if (isNeon) {
    skyHex = '#120536';
    fogHex = '#1b0848';
    groundHex = '#160936';
    ridgeHex = '#230b52';
  } else if (isFlir) {
    skyHex = '#11161f';
    fogHex = '#1a202c';
    groundHex = '#222833';
    ridgeHex = '#2d3646';
  } else if (isMuted) {
    skyHex = '#5b636e';
    fogHex = '#495059';
    groundHex = '#57534a';
    ridgeHex = '#373b42';
  }

  w.scene.background = new THREE.Color(skyHex);
  const fog = w.scene.fog as THREE.FogExp2;
  fog.color.set(fogHex);
  fog.density = fogDensity;
  w.skyMat.color.set(skyHex);
  w.groundMat.color.set(groundHex);
  w.ridgeMat.color.set(ridgeHex);
  w.hemiLight.groundColor.set(groundHex);
  return { fogColor: fogHex };
}

function poseSparksBurst(
  w: ThreeStageWorld,
  cx: number,
  cy: number,
  cz: number,
  progress: number,
  count: number,
  colorHex: string,
  spread: number,
): void {
  const n = Math.min(MAX_PARTICLES, count);
  w.sparksMat.color.set(colorHex);
  const p = clamp01(progress);
  let active = 0;
  for (let i = 0; i < n; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const up = 0.35 + ((i * 7) % 11) / 11;
    const spd = spread * (0.45 + ((i * 13) % 9) / 9);
    const px = cx + Math.cos(a) * spd * p;
    const pz = cz + Math.sin(a) * spd * p;
    const py = cy + up * spd * p - 6.2 * p * p;
    if (py < 0.05) continue;
    const s = Math.max(0.15, (1 - p * 0.78) * 1.15);
    _pos.set(px, py, pz);
    _euler.set(p * 4 + i, a, 0);
    _quat.setFromEuler(_euler);
    _scale.set(s, s, s * 1.8);
    _mat4.compose(_pos, _quat, _scale);
    w.sparksInst.setMatrixAt(active++, _mat4);
  }
  w.sparksInst.count = active;
  w.sparksInst.instanceMatrix.needsUpdate = true;
}

function poseSmokeColumn(
  w: ThreeStageWorld,
  cx: number,
  cy: number,
  cz: number,
  t: number,
  riseProgress: number,
  count: number,
  scaleBase = 1.0,
): void {
  const n = Math.min(MAX_SMOKE, count);
  for (let i = 0; i < n; i++) {
    const frac = i / Math.max(1, n - 1);
    const h = cy + frac * 7.2 * (0.35 + riseProgress * 0.75);
    const driftX = Math.sin(t * 1.6 + i * 0.9) * 0.65 * frac;
    const driftZ = Math.cos(t * 1.3 + i * 0.7) * 0.45 * frac;
    const sc = (0.75 + frac * 1.65) * scaleBase;
    _pos.set(cx + driftX, h, cz + driftZ);
    _euler.set(t * 0.4 + i, t * 0.3 + i, 0);
    _quat.setFromEuler(_euler);
    _scale.set(sc, sc, sc);
    _mat4.compose(_pos, _quat, _scale);
    w.smokeInst.setMatrixAt(i, _mat4);
  }
  w.smokeInst.count = n;
  w.smokeInst.instanceMatrix.needsUpdate = true;
}

function poseVolumetricPlume(
  w: ThreeStageWorld,
  cx: number,
  cy: number,
  cz: number,
  t: number,
  progress: number,
  count = 20,
  scaleBase = 1.0,
): void {
  const n = Math.max(15, Math.min(MAX_VOL_PLUME, count));
  const p = clamp01(progress);
  const grow = easeOutCubic(Math.min(1, p * 1.35));

  for (let i = 0; i < n; i++) {
    const frac = i / Math.max(1, n - 1);
    const angle = i * 2.39996 + t * 0.45;
    const isCore = i < 5;
    const isMid = i >= 5 && i < 12;

    const radial = isCore
      ? 0.45 * grow * scaleBase
      : (0.7 + frac * 1.95) * grow * scaleBase;
    const rise = isCore
      ? 0.35 + frac * 1.4 * grow
      : (0.8 + frac * 6.4 * (0.35 + p * 0.85)) * scaleBase;

    const px = cx + Math.cos(angle) * radial + Math.sin(t * 1.5 + i) * 0.25 * frac;
    const py = cy + rise;
    const pz = cz + Math.sin(angle) * radial;

    const lobeScale =
      (isCore
        ? (0.95 + (i % 3) * 0.25) * (1 - p * 0.48)
        : (0.85 + frac * 1.75) * (0.45 + grow * 0.72)) * scaleBase;

    _pos.set(px, py, pz);
    _euler.set(t * 0.5 + i, angle, i * 0.7);
    _quat.setFromEuler(_euler);
    _scale.set(lobeScale, lobeScale * (isCore ? 1.05 : 0.92), lobeScale);
    _mat4.compose(_pos, _quat, _scale);
    w.volPlumeInst.setMatrixAt(i, _mat4);

    _scaleOut.set(lobeScale * 1.11, lobeScale * 1.04, lobeScale * 1.11);
    _mat4Out.compose(_pos, _quat, _scaleOut);
    w.volPlumeOutInst.setMatrixAt(i, _mat4Out);

    if (isCore) {
      _colorBase.set('#fef08a');
      _colorFog.set('#fb923c');
      _color.copy(_colorBase).lerp(_colorFog, clamp01(p * 1.3));
    } else if (isMid) {
      _colorBase.set('#fb923c');
      _colorFog.set('#373e4a');
      _color.copy(_colorBase).lerp(_colorFog, clamp01(p * 1.05));
    } else {
      _colorBase.set('#ea580c');
      _colorFog.set('#1f242e');
      _color.copy(_colorBase).lerp(_colorFog, clamp01(0.35 + p * 0.65));
    }
    w.volPlumeInst.setColorAt(i, _color);
  }

  w.volPlumeInst.count = n;
  w.volPlumeOutInst.count = n;
  w.volPlumeInst.instanceMatrix.needsUpdate = true;
  w.volPlumeOutInst.instanceMatrix.needsUpdate = true;
  if (w.volPlumeInst.instanceColor) w.volPlumeInst.instanceColor.needsUpdate = true;
}

function poseTrackDust(
  w: ThreeStageWorld,
  cx: number,
  cy: number,
  cz: number,
  headingYaw: number,
  t: number,
  speed: number,
  dustHex: string,
  startSlot: number,
  countPerVehicle: number,
): number {
  w.trackDustMat.color.set(dustHex);
  const sinY = Math.sin(headingYaw);
  const cosY = Math.cos(headingYaw);
  const pairs = Math.floor(countPerVehicle / 2);
  let idx = startSlot;

  for (const side of [-1, 1]) {
    const latX = side * 1.55 * cosY;
    const latZ = -side * 1.55 * sinY;
    for (let k = 0; k < pairs; k++) {
      if (idx >= MAX_TRACK_DUST) break;
      const age = (t * speed * 0.55 + k / pairs + (side > 0 ? 0.12 : 0)) % 1;
      const back = 2.6 + age * 4.2;
      const px = cx + latX - sinY * back + Math.sin(t * 2.1 + k) * 0.22 * age;
      const pz = cz + latZ - cosY * back + Math.cos(t * 1.9 + k) * 0.22 * age;
      const py = cy + 0.24 + age * 1.15;
      const sc = (0.35 + age * 0.95) * (1 - age * 0.35);

      _pos.set(px, py, pz);
      _euler.set(age * 2 + k, headingYaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(sc, sc * 0.78, sc);
      _mat4.compose(_pos, _quat, _scale);
      w.trackDustInst.setMatrixAt(idx, _mat4);

      _scaleOut.set(sc * 1.13, sc * 0.9, sc * 1.13);
      _mat4Out.compose(_pos, _quat, _scaleOut);
      w.trackDustOutInst.setMatrixAt(idx, _mat4Out);
      idx++;
    }
  }

  w.trackDustInst.count = idx;
  w.trackDustOutInst.count = idx;
  w.trackDustInst.instanceMatrix.needsUpdate = true;
  w.trackDustOutInst.instanceMatrix.needsUpdate = true;
  return idx;
}

function poseWaterPlumes(
  w: ThreeStageWorld,
  spots: Array<{ x: number; y: number; z: number; progress: number; scale: number }>,
): void {
  let active = 0;
  for (const sp of spots) {
    const p = clamp01(sp.progress);
    if (p <= 0 || p >= 1) continue;
    const arch = Math.sin(p * Math.PI);
    const spheres = 12;
    for (let i = 0; i < spheres; i++) {
      if (active >= MAX_WATER_PLUMES) break;
      const frac = i / (spheres - 1);
      const ang = i * 2.1;
      const rad = (0.3 + frac * 1.35) * p * sp.scale;
      const height = sp.y + (0.4 + frac * 6.8 * arch) * sp.scale;
      const sc = (0.55 + (1 - frac * 0.45) * 0.9) * (0.4 + arch * 0.85) * sp.scale;

      _pos.set(sp.x + Math.cos(ang) * rad, height, sp.z + Math.sin(ang) * rad);
      _euler.set(p * 3 + i, ang, 0);
      _quat.setFromEuler(_euler);
      _scale.set(sc, sc * 1.25, sc);
      _mat4.compose(_pos, _quat, _scale);
      w.waterPlumeInst.setMatrixAt(active, _mat4);

      _scaleOut.set(sc * 1.12, sc * 1.35, sc * 1.12);
      _mat4Out.compose(_pos, _quat, _scaleOut);
      w.waterPlumeOutInst.setMatrixAt(active, _mat4Out);
      active++;
    }
  }
  w.waterPlumeInst.count = active;
  w.waterPlumeOutInst.count = active;
  w.waterPlumeInst.instanceMatrix.needsUpdate = true;
  w.waterPlumeOutInst.instanceMatrix.needsUpdate = true;
}

// ============================================================================
// Scene Renderers (3D Borderlands Toon + Zero-Gunfire Synchronized Battalion)
// ============================================================================

function renderTankFenderCam3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  dur: number,
  themes: Record<Faction, FactionTheme>,
  era: HistoricalEra,
  cameraPreset: CameraPresetMode,
): void {
  const bTheme = themes.blue;
  const rTheme = themes.red;

  w.blueTankA.root.visible = true;
  w.redTankA.root.visible = true;

  applyFactionToTankRig(w.blueTankA, bTheme, era);
  applyFactionToTankRig(w.redTankA, rTheme, era);

  const tankBob = Math.sin(t * 16) * 0.035;
  const fireU = 0.25;
  const impactU = 0.60;
  const dtFire = (u - fireU) * dur;
  const recoilKick =
    dtFire >= 0 && dtFire < 0.28
      ? Math.sin((dtFire / 0.28) * Math.PI) * Math.exp(-dtFire * 6)
      : 0;

  w.blueTankA.root.position.set(0, 0, 0);
  w.blueTankA.root.rotation.set(0, 0, 0);
  w.blueTankA.hullGroup.position.set(0, tankBob, 0);
  w.blueTankA.hullGroup.rotation.set(-recoilKick * 0.035, 0, 0);
  w.blueTankA.turretGroup.rotation.set(0, -0.05, 0);
  w.blueTankA.barrelGroup.position.set(0, 0.42, 1.25 - recoilKick * 0.95);
  w.blueTankA.barrelGroup.rotation.set(-0.025, 0, 0);
  for (const wh of w.blueTankA.wheels) {
    wh.rotation.x = t * 8.5;
  }

  // Persistent dust kickup behind moving tracks
  let dustSlot = poseTrackDust(w, 0, 0, 0, 0, t, 2.2, '#b88959', 0, 12);

  // Distant enemy tank crossing ridge ahead at Z = 36
  const enemyX = lerp(-4.5, 2.8, u);
  const enemyZ = 36;
  w.redTankA.root.position.set(enemyX, 0, enemyZ);
  w.redTankA.root.rotation.set(0, -Math.PI * 0.72, 0);
  w.redTankA.turretGroup.rotation.set(0, 0.22, 0);
  w.redTankA.barrelGroup.position.set(0, 0.42, 1.25);
  dustSlot = poseTrackDust(w, enemyX, 0, enemyZ, -Math.PI * 0.72, t, 1.6, '#b88959', dustSlot, 8);
  void dustSlot;

  const camShake =
    dtFire >= 0 && dtFire < 0.24
      ? Math.sin((dtFire / 0.24) * Math.PI * 3.5) * (1 - dtFire / 0.24) * 0.11
      : 0;

  applyShotCamera(
    w.camera,
    cameraPreset,
    {
      defaultPos: [1.58, 2.02 + tankBob * 0.8, -0.35],
      defaultLook: [enemyX * 0.55 + 0.35, 1.55, 24],
      focus: [0, 0.8, 0],
      target: [enemyX, 1.5, enemyZ],
      fenderPos: [1.58, 2.02 + tankBob * 0.8, -0.35],
      fenderLook: [enemyX * 0.55 + 0.35, 1.55, 24],
      chasePos: [0, 3.2, -9.5],
      chaseLook: [enemyX * 0.65, 1.6, 26],
      impactU,
      orbitRadius: 12.5,
      orbitHeight: 4.8,
      overheadHeight: 24,
      impulse: camShake,
    },
    u,
    t,
  );

  // Muzzle tip world coordinates
  w.blueTankA.root.updateMatrixWorld(true);
  w.blueTankA.muzzlePoint.getWorldPosition(_pos2);

  if (u >= fireU && u < fireU + 0.1) {
    const fp = (u - fireU) / 0.1;
    w.flashMesh.visible = true;
    w.flashMesh.position.copy(_pos2);
    w.flashMesh.scale.setScalar(1.35 * (1 - fp * 0.65));
  }
  if (u >= fireU && u < impactU) {
    const sp = (u - fireU) / (impactU - fireU);
    w.tracerMesh.visible = true;
    w.tracerMesh.position.set(
      lerp(_pos2.x, enemyX, sp),
      lerp(_pos2.y, 1.45, sp),
      lerp(_pos2.z, enemyZ, sp),
    );
    w.tracerMesh.lookAt(enemyX, 1.45, enemyZ);
  }

  // Phase 3 (0.60..1.00): 20-sphere volumetric cel fireball + sparks + smoke column
  if (u >= impactU) {
    const ip = (u - impactU) / (1 - impactU);
    if (ip < 0.72) {
      const bp = ip / 0.72;
      w.shockRing.visible = true;
      w.shockRing.position.set(enemyX, 1.5, enemyZ);
      w.shockRing.lookAt(w.camera.position);
      w.shockRing.scale.setScalar(1.2 + bp * 5.8);
      w.shockRingMat.opacity = 0.95 * (1 - bp);
    }
    poseVolumetricPlume(w, enemyX, 1.35, enemyZ, t, ip, 20, 1.45);
    poseSparksBurst(w, enemyX, 1.5, enemyZ, ip * 1.15, 38, '#fbbf24', 7.2);
  }
}

function renderTankDuelDesert3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  dur: number,
  themes: Record<Faction, FactionTheme>,
  era: HistoricalEra,
  cameraPreset: CameraPresetMode,
): void {
  w.blueTankA.root.visible = true;
  w.redTankA.root.visible = true;
  applyFactionToTankRig(w.blueTankA, themes.blue, era);
  applyFactionToTankRig(w.redTankA, themes.red, era);

  const fireBlueU = 0.25;
  const fireRedU = 0.34;
  const hitRedU = 0.60;

  const dtB = (u - fireBlueU) * dur;
  const recB = dtB >= 0 && dtB < 0.24 ? Math.sin((dtB / 0.24) * Math.PI) * Math.exp(-dtB * 7) : 0;
  const dtR = (u - fireRedU) * dur;
  const recR = dtR >= 0 && dtR < 0.24 ? Math.sin((dtR / 0.24) * Math.PI) * Math.exp(-dtR * 7) : 0;

  const bx = lerp(-9.5, -7.8, easeOutCubic(u * 1.4));
  const rx = lerp(9.5, 8.2, easeOutCubic(u * 1.4));

  w.blueTankA.root.position.set(bx, 0, 1.2);
  w.blueTankA.root.rotation.set(0, Math.PI * 0.44, 0);
  w.blueTankA.hullGroup.rotation.set(-recB * 0.04, 0, 0);
  w.blueTankA.turretGroup.rotation.set(0, u < 0.25 ? lerp(-0.18, 0.08, u / 0.25) : 0.08, 0);
  w.blueTankA.barrelGroup.position.set(0, 0.42, 1.25 - recB * 0.9);
  for (const wh of w.blueTankA.wheels) wh.rotation.x = t * 5.2;

  w.redTankA.root.position.set(rx, 0, -2.5);
  w.redTankA.root.rotation.set(0, -Math.PI * 0.56, 0);
  w.redTankA.hullGroup.rotation.set(-recR * 0.04, 0, 0);
  w.redTankA.turretGroup.rotation.set(0, u < 0.25 ? lerp(0.16, -0.05, u / 0.25) : -0.05, 0);
  w.redTankA.barrelGroup.position.set(0, 0.42, 1.25 - recR * 0.85);
  for (const wh of w.redTankA.wheels) wh.rotation.x = t * 4.8;

  // Persistent desert dust plumes behind moving tanks
  let dustSlot = poseTrackDust(w, bx, 0, 1.2, Math.PI * 0.44, t, 1.8, '#c79e6c', 0, 10);
  dustSlot = poseTrackDust(w, rx, 0, -2.5, -Math.PI * 0.56, t, 1.6, '#c79e6c', dustSlot, 10);
  void dustSlot;

  const hitDt = (u - hitRedU) * dur;
  const hitShake =
    hitDt >= 0 && hitDt < 0.24
      ? Math.sin((hitDt / 0.24) * Math.PI * 3) * (1 - hitDt / 0.24) * 0.28
      : 0;

  applyShotCamera(
    w.camera,
    cameraPreset,
    {
      defaultPos: [lerp(-3.5, 1.2, u), 3.1 + Math.sin(t * 0.9) * 0.12, 17.5 - u * 2.4],
      defaultLook: [0.4, 1.45, -0.5],
      focus: [bx, 0.8, 1.2],
      target: [rx - 0.5, 1.5, -2.4],
      fenderPos: [bx + 1.1, 2.15, 2.8],
      fenderLook: [rx, 1.4, -2.5],
      chasePos: [bx - 7.5, 2.9, 5.2],
      chaseLook: [rx, 1.4, -2.5],
      impactU: hitRedU,
      orbitRadius: 15.0,
      orbitHeight: 4.5,
      overheadHeight: 22,
      impulse: hitShake,
    },
    u,
    t,
  );

  w.blueTankA.root.updateMatrixWorld(true);
  w.blueTankA.muzzlePoint.getWorldPosition(_pos2);

  if (u >= fireBlueU && u < fireBlueU + 0.1) {
    const fp = (u - fireBlueU) / 0.1;
    w.flashMesh.visible = true;
    w.flashMesh.position.copy(_pos2);
    w.flashMesh.scale.setScalar(1.3 * (1 - fp * 0.6));
  }
  if (u >= fireBlueU && u < hitRedU) {
    const sp = (u - fireBlueU) / (hitRedU - fireBlueU);
    w.tracerMesh.visible = true;
    w.tracerMesh.position.set(lerp(_pos2.x, rx, sp), lerp(_pos2.y, 1.4, sp), lerp(_pos2.z, -2.5, sp));
    w.tracerMesh.lookAt(rx, 1.4, -2.5);
  }
  if (u >= hitRedU) {
    const ip = (u - hitRedU) / (1 - hitRedU);
    if (ip < 0.72) {
      const bp = ip / 0.72;
      w.shockRing.visible = true;
      w.shockRing.position.set(rx - 0.8, 1.55, -2.3);
      w.shockRing.lookAt(w.camera.position);
      w.shockRing.scale.setScalar(1.3 + bp * 5.6);
      w.shockRingMat.opacity = 0.92 * (1 - bp);
    }
    poseVolumetricPlume(w, rx - 0.6, 1.45, -2.4, t, ip, 21, 1.45);
    poseSparksBurst(w, rx - 0.8, 1.55, -2.3, ip * 1.15, 42, '#fde047', 7.4);
  }
}

function renderChopperMayday3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  dur: number,
  themes: Record<Faction, FactionTheme>,
  cameraPreset: CameraPresetMode,
): void {
  const bTheme = themes.blue;
  w.chopper.matArmor.color.set(bTheme.armor);
  w.chopper.matHighlight.color.set(bTheme.armorHighlight);
  w.chopper.matAccent.color.set(bTheme.primary);

  w.roadMesh.visible = true;
  w.roadMesh.position.set(0, 0.02, 0);
  w.roadMesh.rotation.set(-Math.PI * 0.5, 0, Math.PI * 0.28);
  w.rpgShooterGroup.visible = true;
  w.rpgShooterGroup.position.set(-10.5, 0, 5.5);
  w.rpgShooterGroup.rotation.set(0, 0.72, 0);

  const hitU = 0.44;
  const crashU = 0.86;
  const crashPos = { x: 8.5, y: 0.45, z: -2.0 };

  let hx = -11;
  let hy = 9.5;
  let hz = 2.0;
  let pitch = 0.14;
  let roll = -0.18;
  let yaw = Math.PI * 0.48;

  if (u < hitU) {
    const p1 = u / hitU;
    hx = lerp(-11.5, 1.2, p1);
    hy = lerp(9.2, 8.2, p1) + Math.sin(t * 3.1) * 0.22;
    hz = lerp(3.2, -0.5, p1);
    roll = -0.22 + Math.sin(t * 2.2) * 0.06;
  } else {
    const pFall = clamp01((u - hitU) / (crashU - hitU));
    const easeFall = pFall * pFall;
    hx = lerp(1.2, crashPos.x, pFall);
    hy = lerp(8.2, crashPos.y, easeFall);
    hz = lerp(-0.5, crashPos.z, pFall);
    pitch = lerp(0.14, -0.82, pFall);
    roll = Math.sin(pFall * 14) * 0.65;
    yaw = Math.PI * 0.48 + pFall * 5.2;
  }

  if (u < crashU) {
    w.chopper.root.visible = true;
    w.chopper.root.position.set(hx, hy, hz);
    w.chopper.root.rotation.set(pitch, yaw, roll);
    const rotorSpin = u < hitU ? t * 28 : hitU * dur * 28 + (u - hitU) * dur * 7;
    w.chopper.mainRotorGroup.rotation.y = rotorSpin;
    w.chopper.tailRotorGroup.rotation.x = rotorSpin * 1.6;
  } else {
    w.wreckGroup.visible = true;
    w.wreckGroup.position.set(crashPos.x, 0, crashPos.z);
  }

  // External RPG launch u=0.16..0.44
  if (u >= 0.16 && u < hitU) {
    const rp = (u - 0.16) / (hitU - 0.16);
    w.rpgRocket.visible = true;
    const rx = lerp(-10.1, hx, rp);
    const ry = lerp(2.4, hy, rp) + Math.sin(rp * Math.PI) * 1.2;
    const rz = lerp(5.4, hz, rp);
    w.rpgRocket.position.set(rx, ry, rz);
    w.rpgRocket.lookAt(hx, hy, hz);
    w.rpgRocket.rotateX(Math.PI * 0.5);
  }

  // Mid-air RPG hit blast at u=0.44
  if (u >= hitU && u < hitU + 0.18) {
    const ip = (u - hitU) / 0.18;
    w.shockRing.visible = true;
    w.shockRing.position.set(hx, hy, hz);
    w.shockRing.lookAt(w.camera.position);
    w.shockRing.scale.setScalar(1.5 + ip * 5.4);
    w.shockRingMat.opacity = 0.92 * (1 - ip);
    poseVolumetricPlume(w, hx, hy, hz, t, ip, 16, 1.15);
    poseSparksBurst(w, hx, hy, hz, ip * 1.15, 36, '#fbbf24', 6.5);
  }

  // Smoke trail during descent (u=0.44..0.86) and crash wreck 22-sphere volumetric fire (u >= 0.86)
  if (u >= hitU && u < crashU) {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const bf = i / (n - 1);
      const pastU = Math.max(hitU, u - bf * 0.24);
      const pf = clamp01((pastU - hitU) / (crashU - hitU));
      const sx = lerp(1.2, crashPos.x, pf) + Math.sin(t * 2 + i) * 0.35 * bf;
      const sy = lerp(8.2, crashPos.y, pf * pf);
      const sz = lerp(-0.5, crashPos.z, pf);
      const sc = 0.65 + bf * 1.65;
      _pos.set(sx, sy, sz);
      _euler.set(i, t * 0.5, 0);
      _quat.setFromEuler(_euler);
      _scale.set(sc, sc, sc);
      _mat4.compose(_pos, _quat, _scale);
      w.smokeInst.setMatrixAt(i, _mat4);
    }
    w.smokeInst.count = n;
    w.smokeInst.instanceMatrix.needsUpdate = true;
  } else if (u >= crashU) {
    const cp = clamp01((u - crashU) / (1 - crashU));
    if (cp < 0.72) {
      const bp = cp / 0.72;
      w.shockRing.visible = true;
      w.shockRing.position.set(crashPos.x, 1.1, crashPos.z);
      w.shockRing.lookAt(w.camera.position);
      w.shockRing.scale.setScalar(1.6 + bp * 6.8);
      w.shockRingMat.opacity = 0.95 * (1 - bp);
    }
    poseVolumetricPlume(w, crashPos.x, 1.15, crashPos.z, t, cp, 22, 1.75);
    poseSparksBurst(w, crashPos.x, 1.1, crashPos.z, cp * 1.1, 44, '#f97316', 8.0);
  }

  const dtHit = (u - hitU) * dur;
  const dtCrash = (u - crashU) * dur;
  const imp =
    (dtHit >= 0 && dtHit < 0.25 ? Math.sin((dtHit / 0.25) * Math.PI * 3) * (1 - dtHit / 0.25) * 0.26 : 0) +
    (dtCrash >= 0 && dtCrash < 0.25 ? Math.sin((dtCrash / 0.25) * Math.PI * 3) * (1 - dtCrash / 0.25) * 0.34 : 0);

  applyShotCamera(
    w.camera,
    cameraPreset,
    {
      defaultPos: [-2.5, 5.2, 22.5 - u * 2.5],
      defaultLook: [lerp(-3.5, 4.5, clamp01(u * 1.1)), lerp(6.8, 2.2, clamp01(u * 1.05)), 0.5],
      focus: [hx, Math.max(2, hy), hz],
      target: [crashPos.x, 1.4, crashPos.z],
      fenderPos: [hx - 3.6, hy + 1.4, hz + 3.2],
      fenderLook: [crashPos.x, 1.5, crashPos.z],
      chasePos: [hx - 8.5, Math.max(3.0, hy + 1.8), hz + 7.5],
      chaseLook: [hx, Math.max(1.5, hy), hz],
      impactU: crashU,
      orbitRadius: 17.5,
      orbitHeight: 7.2,
      overheadHeight: 26,
      impulse: imp,
    },
    u,
    t,
  );
}

function renderBridgeCrossingAssault3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  dur: number,
  themes: Record<Faction, FactionTheme>,
  era: HistoricalEra,
  cameraPreset: CameraPresetMode,
): void {
  const bTheme = themes.blue;
  const rTheme = themes.red;

  w.groundMesh.visible = false;
  w.bridgeRig.root.visible = true;
  w.bridgeRig.pennantMat.color.set(bTheme.primary);

  // Flowing river wave crests
  for (let i = 0; i < MAX_WATER_WAVES; i++) {
    const zFlow = ((i * 3.8 + t * 2.8) % 52) - 26;
    const xPos = ((i * 7.3) % 34) - 17;
    _pos.set(xPos, -1.28, zFlow);
    _quat.identity();
    _scale.set(1 + (i % 3) * 0.3, 1, 1);
    _mat4.compose(_pos, _quat, _scale);
    w.bridgeRig.waveInst.setMatrixAt(i, _mat4);
  }
  w.bridgeRig.waveInst.count = MAX_WATER_WAVES;
  w.bridgeRig.waveInst.instanceMatrix.needsUpdate = true;

  // Armored column rolling left-to-right across the steel truss roadway (Y = 3.38)
  const deckY = 3.38;
  const leadX = lerp(-12.5, 7.5, easeOutCubic(u * 1.08));
  const trailX = leadX - 8.6;
  const fireU = 0.25;
  const impactU = 0.60;
  const dtFire = (u - fireU) * dur;
  const recoil = dtFire >= 0 && dtFire < 0.24 ? Math.sin((dtFire / 0.24) * Math.PI) * Math.exp(-dtFire * 6) : 0;

  w.blueTankA.root.visible = true;
  w.blueTankB.root.visible = true;
  w.redTankA.root.visible = true;
  applyFactionToTankRig(w.blueTankA, bTheme, era);
  applyFactionToTankRig(w.blueTankB, bTheme, era);
  applyFactionToTankRig(w.redTankA, rTheme, era);

  w.blueTankA.root.position.set(leadX, deckY, -0.9);
  w.blueTankA.root.rotation.set(0, Math.PI * 0.5, 0);
  w.blueTankA.hullGroup.position.set(0, Math.sin(t * 14) * 0.025, 0);
  w.blueTankA.hullGroup.rotation.set(-recoil * 0.03, 0, 0);
  w.blueTankA.turretGroup.rotation.set(0, 0.06, 0);
  w.blueTankA.barrelGroup.position.set(0, 0.42, 1.25 - recoil * 0.85);
  for (const wh of w.blueTankA.wheels) wh.rotation.x = t * 7.2;

  w.blueTankB.root.position.set(trailX, deckY, 1.25);
  w.blueTankB.root.rotation.set(0, Math.PI * 0.5, 0);
  w.blueTankB.hullGroup.position.set(0, Math.sin(t * 14 + 1.2) * 0.025, 0);
  w.blueTankB.turretGroup.rotation.set(0, -0.08, 0);
  w.blueTankB.barrelGroup.position.set(0, 0.42, 1.25);
  for (const wh of w.blueTankB.wheels) wh.rotation.x = t * 7.2;

  // Far-bank defender
  w.redTankA.root.position.set(18.5, 3.18, 0.8);
  w.redTankA.root.rotation.set(0, -Math.PI * 0.54, 0);
  w.redTankA.turretGroup.rotation.set(0, 0.1, 0);

  // Track dust kicking up off the steel bridge deck
  let dustSlot = poseTrackDust(w, leadX, deckY, -0.9, Math.PI * 0.5, t, 2.0, '#78808c', 0, 10);
  dustSlot = poseTrackDust(w, trailX, deckY, 1.25, Math.PI * 0.5, t, 2.0, '#78808c', dustSlot, 10);
  void dustSlot;

  // Phase 2: Lead tank counter-salvo (u=0.25..0.48) + incoming enemy artillery shells arcing into river
  w.blueTankA.root.updateMatrixWorld(true);
  w.blueTankA.muzzlePoint.getWorldPosition(_pos2);
  if (u >= fireU && u < fireU + 0.1) {
    const fp = (u - fireU) / 0.1;
    w.flashMesh.visible = true;
    w.flashMesh.position.copy(_pos2);
    w.flashMesh.scale.setScalar(1.25 * (1 - fp * 0.6));
  }
  if (u >= fireU && u < 0.52) {
    const sp = (u - fireU) / (0.52 - fireU);
    w.tracerMesh.visible = true;
    w.tracerMesh.position.set(lerp(_pos2.x, 18.5, sp), lerp(_pos2.y, 4.4, sp), lerp(_pos2.z, 0.8, sp));
    w.tracerMesh.lookAt(18.5, 4.4, 0.8);
  }
  if (u >= 0.35 && u < impactU) {
    const sp = (u - 0.35) / (impactU - 0.35);
    w.rpgRocket.visible = true;
    const sx = lerp(12.5, -2.5, sp);
    const sy = lerp(12.8, -1.1, sp * sp);
    const sz = lerp(4.2, 6.2, sp);
    w.rpgRocket.position.set(sx, sy, sz);
    w.rpgRocket.lookAt(-2.5, -1.1, 6.2);
    w.rpgRocket.rotateX(Math.PI * 0.5);
  }

  // Phase 3 (0.60..1.00): Massive water_plume geysers beside river piers + shock ring + sparks
  if (u >= impactU) {
    const wp = clamp01((u - impactU) / (1 - impactU));
    poseWaterPlumes(w, [
      { x: -3.2, y: -1.1, z: 6.2, progress: wp, scale: 1.25 },
      { x: 5.4, y: -1.1, z: -6.4, progress: clamp01((wp - 0.1) / 0.9), scale: 1.1 },
    ]);
    if (wp < 0.55) {
      const bp = wp / 0.55;
      w.shockRing.visible = true;
      w.shockRing.position.set(-3.2, -0.7, 6.2);
      w.shockRing.rotation.set(-Math.PI * 0.5, 0, 0);
      w.shockRing.scale.setScalar(1.4 + bp * 5.2);
      w.shockRingMat.opacity = 0.9 * (1 - bp);
    }
    poseSparksBurst(w, -3.2, 0.2, 6.2, wp * 1.15, 28, '#e0f2fe', 6.5);
  }

  const dtImp = (u - impactU) * dur;
  const imp = dtImp >= 0 && dtImp < 0.25 ? Math.sin((dtImp / 0.25) * Math.PI * 3) * (1 - dtImp / 0.25) * 0.24 : 0;

  applyShotCamera(
    w.camera,
    cameraPreset,
    {
      defaultPos: [lerp(-2.5, 2.5, u), 8.2, 23.5 - u * 2.2],
      defaultLook: [1.5, 3.8, 0],
      focus: [leadX, deckY + 1.0, -0.5],
      target: [-3.2, 0.5, 6.2],
      fenderPos: [leadX + 1.1, deckY + 2.1, -2.5],
      fenderLook: [18.5, 4.2, 0.8],
      chasePos: [trailX - 8.5, deckY + 2.5, 3.2],
      chaseLook: [leadX + 6.0, deckY + 1.2, 0],
      impactU,
      orbitRadius: 19.5,
      orbitHeight: 9.2,
      overheadHeight: 26,
      impulse: imp,
    },
    u,
    t,
  );
}

function renderDestroyerCiwsIntercept3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  dur: number,
  themes: Record<Faction, FactionTheme>,
  cameraPreset: CameraPresetMode,
): void {
  const bTheme = themes.blue;
  const rTheme = themes.red;

  w.groundMesh.visible = false;
  w.ridgeGroup.visible = false;
  w.destroyerRig.root.visible = true;
  w.destroyerRig.matAccent.color.set(bTheme.primary);

  // Subtle pitching/rolling hull cutting forward through dark ocean swells
  const bobY = Math.sin(t * 2.4) * 0.12;
  const rollZ = Math.sin(t * 1.9) * 0.025;
  w.destroyerRig.shipGroup.position.set(-4.5, bobY, 0);
  w.destroyerRig.shipGroup.rotation.set(rollZ, 0.08, Math.cos(t * 1.5) * 0.018);

  // Scrolling ocean wave ribs past destroyer hull
  for (let i = 0; i < MAX_WATER_WAVES; i++) {
    const xFlow = 28 - ((i * 5.2 + t * 8.5) % 68);
    const zBand = ((i * 11.7) % 36) - 18;
    _pos.set(xFlow, 0.06, zBand);
    _quat.identity();
    _scale.set(1.2 + (i % 3) * 0.4, 1, 1);
    _mat4.compose(_pos, _quat, _scale);
    w.destroyerRig.waveInst.setMatrixAt(i, _mat4);
  }
  w.destroyerRig.waveInst.count = MAX_WATER_WAVES;
  w.destroyerRig.waveInst.instanceMatrix.needsUpdate = true;

  // Sea-skimming Force B missile trajectory from far horizon toward intercept point
  const fireU = 0.25;
  const interceptU = 0.60;
  const startPos = { x: 26.5, y: 12.0, z: -9.5 };
  const hitPos = { x: 10.5, y: 7.4, z: -2.2 };
  const trackP = clamp01(u / interceptU);
  const mx = lerp(startPos.x, hitPos.x, trackP);
  const my = lerp(startPos.y, hitPos.y, trackP) + Math.sin(trackP * Math.PI) * 1.4;
  const mz = lerp(startPos.z, hitPos.z, trackP);

  // Point CIWS turret + elevating barrel directly at incoming missile
  w.destroyerRig.shipGroup.updateMatrixWorld(true);
  w.destroyerRig.ciwsTurret.getWorldPosition(_pos);
  const dx = mx - _pos.x;
  const dy = my - (_pos.y + 1.25);
  const dz = mz - _pos.z;
  const yaw = Math.atan2(-dz, dx);
  const horizDist = Math.max(0.1, Math.hypot(dx, dz));
  const pitch = Math.atan2(dy, horizDist);
  w.destroyerRig.ciwsTurret.rotation.y = yaw - 0.08;
  w.destroyerRig.ciwsBarrelGroup.rotation.z = pitch;

  const isFire = u >= fireU && u < interceptU;
  const isIntercept = u >= interceptU;

  if (!isIntercept) {
    w.destroyerRig.redMissile.visible = true;
    w.destroyerRig.redMissile.position.set(mx, my, mz);
    w.destroyerRig.redMissile.lookAt(hitPos.x, hitPos.y, hitPos.z);

    // Paint missile body with Force B accent subtly via explosion/sparks later
    void rTheme;

    if (isFire) {
      w.destroyerRig.ciwsBarrelGroup.updateMatrixWorld(true);
      w.destroyerRig.ciwsMuzzle.getWorldPosition(_pos2);

      // Pulsing muzzle flash at CIWS Vulcan barrel tip
      w.flashMesh.visible = true;
      w.flashMesh.position.copy(_pos2);
      w.flashMesh.scale.setScalar(0.55 + Math.abs(Math.sin(t * 48)) * 0.48);

      // Dense golden 20mm tracer bolt stream intercepting the incoming missile
      const count = 16;
      for (let i = 0; i < count; i++) {
        const tp = (t * 6.5 + i / count) % 1;
        const tx = lerp(_pos2.x, mx, tp);
        const ty = lerp(_pos2.y, my, tp) + Math.sin(i * 1.9 + t * 24) * 0.16;
        const tz = lerp(_pos2.z, mz, tp) + Math.cos(i * 1.5 + t * 24) * 0.16;
        _pos.set(tx, ty, tz);
        _euler.set(0, yaw, pitch);
        _quat.setFromEuler(_euler);
        _scale.set(1, 1, 1);
        _mat4.compose(_pos, _quat, _scale);
        w.ciwsTracerInst.setMatrixAt(i, _mat4);
      }
      w.ciwsTracerInst.count = count;
      w.ciwsTracerInst.instanceMatrix.needsUpdate = true;
    }
  } else {
    w.destroyerRig.redMissile.visible = false;
    const impP = (u - interceptU) / (1 - interceptU);

    if (impP < 0.72) {
      const bp = impP / 0.72;
      w.shockRing.visible = true;
      w.shockRing.position.set(hitPos.x, hitPos.y, hitPos.z);
      w.shockRing.lookAt(w.camera.position);
      w.shockRing.scale.setScalar(1.6 + bp * 6.2);
      w.shockRingMat.opacity = 0.95 * (1 - bp);
    }

    poseVolumetricPlume(w, hitPos.x, hitPos.y - 0.5, hitPos.z, t, impP, 22, 1.55);
    poseSparksBurst(w, hitPos.x, hitPos.y, hitPos.z, impP * 1.15, 44, '#fbbf24', 8.2);

    // Falling wreckage splashes into dark ocean beside ship bow
    if (impP >= 0.25) {
      const wp = (impP - 0.25) / 0.75;
      poseWaterPlumes(w, [{ x: hitPos.x + 1.8, y: 0.1, z: hitPos.z + 1.2, progress: wp, scale: 1.3 }]);
    }
  }

  const dtImp = (u - interceptU) * dur;
  const imp = dtImp >= 0 && dtImp < 0.25 ? Math.sin((dtImp / 0.25) * Math.PI * 3) * (1 - dtImp / 0.25) * 0.3 : 0;

  applyShotCamera(
    w.camera,
    cameraPreset,
    {
      defaultPos: [lerp(1.5, 4.2, u), 6.4 + bobY * 0.5, 22.0 - u * 2.0],
      defaultLook: [4.2, 4.4, -1.2],
      focus: [-0.5, 3.6, 0],
      target: [hitPos.x, hitPos.y, hitPos.z],
      fenderPos: [-2.2, 5.2 + bobY, 2.2],
      fenderLook: [hitPos.x, hitPos.y, hitPos.z],
      chasePos: [-14.5, 5.5, 7.8],
      chaseLook: [hitPos.x, hitPos.y - 1.2, hitPos.z],
      impactU: interceptU,
      orbitRadius: 21.0,
      orbitHeight: 7.5,
      overheadHeight: 27,
      impulse: imp,
    },
    u,
    t,
  );
}

function renderUrbanBreachConvoy3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  dur: number,
  themes: Record<Faction, FactionTheme>,
  era: HistoricalEra,
  fogColor: string,
  cameraPreset: CameraPresetMode,
): void {
  const bTheme = themes.blue;

  w.ridgeGroup.visible = false;
  w.roadMesh.visible = true;
  w.roadMesh.position.set(0, 0.02, 0);
  w.roadMesh.rotation.set(-Math.PI * 0.5, 0, Math.PI * 0.5);
  w.urbanRig.root.visible = true;

  const fireU = 0.25;
  const breachU = 0.60;
  const isFire = u >= fireU && u < breachU;
  const isImpact = u >= breachU;

  w.urbanRig.barricadeFront.visible = !isImpact;
  w.urbanRig.barricadeRear.visible = true;

  // Advancing Force A assault armor column rolling down concrete canyon
  const leadX = lerp(-6.2, 1.8, easeOutCubic(u * 1.15));
  const trailX = leadX - 8.2;
  const dtFire = (u - fireU) * dur;
  const rec = dtFire >= 0 && dtFire < 0.24 ? Math.sin((dtFire / 0.24) * Math.PI) * Math.exp(-dtFire * 6) : 0;

  w.blueTankA.root.visible = true;
  w.blueTankB.root.visible = true;
  applyFactionToTankRig(w.blueTankA, bTheme, era);
  applyFactionToTankRig(w.blueTankB, bTheme, era);

  w.blueTankA.root.position.set(leadX, 0, -0.4);
  w.blueTankA.root.rotation.set(0, Math.PI * 0.5, 0);
  w.blueTankA.hullGroup.position.set(0, Math.sin(t * 14) * 0.03, 0);
  w.blueTankA.hullGroup.rotation.set(-rec * 0.035, 0, 0);
  w.blueTankA.turretGroup.rotation.set(0, 0.04, 0);
  w.blueTankA.barrelGroup.position.set(0, 0.42, 1.25 - rec * 0.85);
  for (const wh of w.blueTankA.wheels) wh.rotation.x = t * 6.4;

  w.blueTankB.root.position.set(trailX, 0, 1.6);
  w.blueTankB.root.rotation.set(0, Math.PI * 0.5, 0);
  w.blueTankB.hullGroup.position.set(0, Math.sin(t * 14 + 1.0) * 0.025, 0);
  w.blueTankB.turretGroup.rotation.set(0, -0.05, 0);
  w.blueTankB.barrelGroup.position.set(0, 0.42, 1.25);
  for (const wh of w.blueTankB.wheels) wh.rotation.x = t * 6.4;

  // Persistent concrete dust behind tracks
  let dustSlot = poseTrackDust(w, leadX, 0, -0.4, Math.PI * 0.5, t, 2.1, '#6c7480', 0, 12);
  dustSlot = poseTrackDust(w, trailX, 0, 1.6, Math.PI * 0.5, t, 2.1, '#6c7480', dustSlot, 10);
  void dustSlot;

  // 5 articulated infantry breach squad soldiers advancing along right/left flanks
  w.battalion.root.visible = true;
  for (let i = 0; i < 5; i++) {
    const sx = leadX - 2.2 + i * 1.45;
    const sz = i % 2 === 0 ? 3.2 : -3.4;
    updateSoldierInstance(
      w.battalion,
      i,
      sx,
      0,
      sz,
      Math.PI * 0.5,
      0.98,
      t * 6.2 + i * 0.85,
      bTheme.armor,
      bTheme.armorHighlight,
      fogColor,
      0.08 * i,
    );
  }
  setBattalionCount(w.battalion, 5);
  markBattalionDirty(w.battalion);

  // Drifting tactical urban smoke wall rolling past barricade
  poseSmokeColumn(w, isImpact ? 6.8 : 8.2, 0.6, 0.2, t, isImpact ? 0.9 : 0.45, 16, 1.35);

  // Phase 2 (0.25..0.60): Tank & squad muzzle flashes + rapid autocannon tracer bursts into barricade
  w.blueTankA.root.updateMatrixWorld(true);
  w.blueTankA.muzzlePoint.getWorldPosition(_pos2);

  if (isFire) {
    w.flashMesh.visible = true;
    w.flashMesh.position.copy(_pos2);
    w.flashMesh.scale.setScalar(0.75 + Math.abs(Math.sin(t * 36)) * 0.65);

    const tracerCount = 10;
    for (let i = 0; i < tracerCount; i++) {
      const tp = (t * 4.8 + i / tracerCount) % 1;
      const laneZ = i % 3 === 0 ? _pos2.z : i % 2 === 0 ? 3.0 : -3.1;
      const laneY = i % 3 === 0 ? _pos2.y : 1.15;
      const startX = i % 3 === 0 ? _pos2.x : leadX + (i % 4) * 1.1;
      _pos.set(lerp(startX, 7.2, tp), lerp(laneY, 0.85, tp), lerp(laneZ, 0.1, tp));
      _euler.set(0, Math.PI * 0.5, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1.1);
      _mat4.compose(_pos, _quat, _scale);
      w.ciwsTracerInst.setMatrixAt(i, _mat4);
    }
    w.ciwsTracerInst.count = tracerCount;
    w.ciwsTracerInst.instanceMatrix.needsUpdate = true;
  }

  // Phase 3 (0.60..1.00): Concrete barricade breach 22-sphere volumetric blast + concrete chunks
  if (isImpact) {
    const ip = (u - breachU) / (1 - breachU);
    if (ip < 0.7) {
      const bp = ip / 0.7;
      w.shockRing.visible = true;
      w.shockRing.position.set(7.2, 1.2, 0.1);
      w.shockRing.lookAt(w.camera.position);
      w.shockRing.scale.setScalar(1.4 + bp * 5.8);
      w.shockRingMat.opacity = 0.94 * (1 - bp);
    }
    poseVolumetricPlume(w, 7.2, 1.1, 0.1, t, ip, 22, 1.55);
    poseSparksBurst(w, 7.2, 1.0, 0.1, ip * 1.15, 42, '#94a3b8', 7.8);
  }

  const dtBreach = (u - breachU) * dur;
  const imp = dtBreach >= 0 && dtBreach < 0.25 ? Math.sin((dtBreach / 0.25) * Math.PI * 3) * (1 - dtBreach / 0.25) * 0.28 : 0;

  applyShotCamera(
    w.camera,
    cameraPreset,
    {
      defaultPos: [lerp(-2.5, 1.8, u), 4.6, 15.8 - u * 1.8],
      defaultLook: [3.8, 1.8, 0],
      focus: [leadX, 1.1, 0],
      target: [7.2, 1.1, 0.1],
      fenderPos: [leadX + 1.2, 2.05, -2.0],
      fenderLook: [7.2, 1.1, 0.1],
      chasePos: [trailX - 6.5, 2.7, 2.2],
      chaseLook: [7.2, 1.4, 0],
      impactU: breachU,
      orbitRadius: 13.5,
      orbitHeight: 4.5,
      overheadHeight: 22,
      impulse: imp,
    },
    u,
    t,
  );
}

function renderBattalionMarch3D(
  w: ThreeStageWorld,
  sceneId: string,
  t: number,
  u: number,
  themes: Record<Faction, FactionTheme>,
  era: HistoricalEra,
  fogColor: string,
  cameraPreset: CameraPresetMode,
): void {
  const bTheme = themes.blue;
  const eraSpeed = era === 'WWI' ? 0.5 : era === 'WWII' ? 0.76 : 1.0;
  const marchFreq = era === 'WWI' ? 4.4 : era === 'WWII' ? 6.0 : 7.0;

  w.roadMesh.visible = true;
  w.roadMesh.position.set(0, 0.02, 0);
  w.roadMesh.rotation.set(-Math.PI * 0.5, 0, 0);

  const isArmored = sceneId === 'ARMORED_COLUMN_ADVANCE';
  const isAirMobilization = sceneId === 'PARATROOPER_PARADE_LOAD' || sceneId === 'AIR_MOBILIZATION';

  if (isAirMobilization) {
    w.cargoPlane.root.visible = true;
    w.cargoPlane.matAccent.color.set(bTheme.primary);
    w.cargoPlane.root.position.set(0, 0, -9.5);
    w.cargoPlane.root.rotation.set(0, Math.PI * 0.14, 0);

    // 55 synchronized troops across 5 staggered columns marching cleanly toward & up rear cargo ramp (ZERO GUNFIRE)
    w.battalion.root.visible = true;
    const cols = 5;
    const perCol = 11;
    let count = 0;
    const scrollLoop = (t * 2.2 * eraSpeed) % 2.4;

    for (let r = 0; r < perCol; r++) {
      for (let c = 0; c < cols; c++) {
        if (count >= MAX_SOLDIERS) break;
        const zWorld = 24.5 - r * 2.25 - scrollLoop;
        const xSpread = (c - (cols - 1) / 2) * 1.15;
        const rampStartZ = 3.2;
        const rampTopZ = -1.2;
        const funnel = zWorld < 9 ? clamp01((9 - zWorld) / 8) : 0;
        const xWorld = lerp(xSpread, (c - (cols - 1) / 2) * 0.58, funnel) + 0.35;
        let yWorld = 0;
        if (zWorld < rampStartZ) {
          const climb = clamp01((rampStartZ - zWorld) / (rampStartZ - rampTopZ));
          yWorld = climb * 1.65;
        }
        if (zWorld < rampTopZ - 0.8) continue;

        const stridePhase = t * marchFreq + r * 0.15;
        const depthTint = clamp01((24 - zWorld) / 48) * 0.35;
        updateSoldierInstance(
          w.battalion,
          count++,
          xWorld,
          yWorld,
          zWorld,
          Math.PI,
          0.95,
          stridePhase,
          bTheme.armor,
          bTheme.armorHighlight,
          fogColor,
          depthTint,
        );
      }
    }
    setBattalionCount(w.battalion, count);
    markBattalionDirty(w.battalion);

    applyShotCamera(
      w.camera,
      cameraPreset,
      {
        defaultPos: [11.5 - u * 1.8, 5.4, 18.5],
        defaultLook: [0.5, 2.2, 1.5],
        focus: [0.5, 1.5, 2.5],
        target: [0, 2.2, -5.0],
        fenderPos: [3.2, 3.2, 12.0],
        fenderLook: [0, 2.4, -5.5],
        chasePos: [0.6, 2.8, 22.5],
        chaseLook: [0, 2.4, -6.5],
        orbitRadius: 17.5,
        orbitHeight: 6.2,
        overheadHeight: 26,
      },
      u,
      t,
    );
    return;
  }

  if (isArmored) {
    // 3 armored Force A tanks rolling down center/left highway + 50 synchronized infantry flankers (ZERO GUNFIRE)
    const tanks = [w.blueTankA, w.blueTankB, w.blueTankC];
    let dustSlot = 0;
    for (let ti = 0; ti < tanks.length; ti++) {
      const rig = tanks[ti];
      rig.root.visible = true;
      applyFactionToTankRig(rig, bTheme, era);
      const zPos = ((t * 4.5 * eraSpeed + ti * 13.5) % 44) - 20;
      const xPos = -2.6 + (ti % 2) * 0.65;
      rig.root.position.set(xPos, 0, zPos);
      rig.root.rotation.set(0, 0, 0);
      rig.hullGroup.position.set(0, Math.sin(t * 9 + ti) * 0.03, 0);
      rig.turretGroup.rotation.set(0, Math.sin(t * 0.8 + ti) * 0.08, 0);
      for (const wh of rig.wheels) wh.rotation.x = t * 6.5;
      dustSlot = poseTrackDust(w, xPos, 0, zPos, 0, t, 2.0, '#967c5e', dustSlot, 8);
    }

    w.battalion.root.visible = true;
    const rows = 5;
    const cols = 10;
    let count = 0;
    const scrollZ = (t * 2.2 * eraSpeed) % 2.4;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (count >= MAX_SOLDIERS) break;
        const xWorld = 2.6 + row * 1.15;
        const zWorld = -13 + col * 2.45 + scrollZ;
        const stridePhase = t * marchFreq + row * 0.15;
        const depthTint = clamp01((-zWorld + 10) / 36) * 0.42;
        updateSoldierInstance(
          w.battalion,
          count++,
          xWorld,
          0,
          zWorld,
          0,
          0.95,
          stridePhase,
          bTheme.armor,
          bTheme.armorHighlight,
          fogColor,
          depthTint,
        );
      }
    }
    setBattalionCount(w.battalion, count);
    markBattalionDirty(w.battalion);

    applyShotCamera(
      w.camera,
      cameraPreset,
      {
        defaultPos: [8.8 - u * 1.5, 4.6, 17.5],
        defaultLook: [0.4, 1.4, 1.0],
        focus: [0.4, 1.4, 1.0],
        target: [0.4, 1.4, 8.0],
        fenderPos: [-1.0, 2.1, 4.0],
        fenderLook: [2.5, 1.4, 12.0],
        chasePos: [-2.4, 3.0, -9.5],
        chaseLook: [0.5, 1.5, 10.0],
        orbitRadius: 16.5,
        orbitHeight: 5.5,
        overheadHeight: 25,
      },
      u,
      t,
    );
    return;
  }

  // TROOP_MARCH_MOBILIZATION / INFANTRY_BATTALION_MARCH:
  // 60 synchronized soldiers (5 staggered rows x 12 columns) + escort lead armor + ZERO gunfire
  w.blueTankA.root.visible = true;
  applyFactionToTankRig(w.blueTankA, bTheme, era);
  const leadZ = 10.5 + Math.sin(t * 0.5) * 1.2;
  w.blueTankA.root.position.set(-4.4, 0, leadZ - 3.5);
  w.blueTankA.root.rotation.set(0, 0.05, 0);
  w.blueTankA.hullGroup.position.set(0, Math.sin(t * 8) * 0.025, 0);
  w.blueTankA.turretGroup.rotation.set(0, 0.08, 0);
  for (const wh of w.blueTankA.wheels) wh.rotation.x = t * 5.0;
  poseTrackDust(w, -4.4, 0, leadZ - 3.5, 0.05, t, 1.6, '#967c5e', 0, 10);

  w.battalion.root.visible = true;
  const rows = 5;
  const cols = 12; // 5 x 12 = 60 synchronized soldiers!
  let count = 0;
  const marchScroll = (t * 2.15 * eraSpeed) % 2.1;

  for (let row = 0; row < rows; row++) {
    const zRowBase = 9.5 - row * 2.55;
    const xStagger = (row % 2) * 0.55;
    const depthTint = (row / (rows - 1)) * 0.42;
    const stridePhase = t * marchFreq + row * 0.15;
    for (let col = 0; col < cols; col++) {
      if (count >= MAX_SOLDIERS) break;
      const xWorld = (col - (cols - 1) / 2) * 1.28 + xStagger + 1.0;
      const zWorld = zRowBase + marchScroll;
      updateSoldierInstance(
        w.battalion,
        count++,
        xWorld,
        0,
        zWorld,
        0,
        0.98,
        stridePhase,
        bTheme.armor,
        bTheme.armorHighlight,
        fogColor,
        depthTint,
      );
    }
  }
  setBattalionCount(w.battalion, count);
  markBattalionDirty(w.battalion);

  applyShotCamera(
    w.camera,
    cameraPreset,
    {
      defaultPos: [lerp(5.8, 3.2, u), 3.65, 19.8 - u * 1.4],
      defaultLook: [0.4, 1.35, 3.5],
      focus: [0.4, 1.35, 3.5],
      target: [0.4, 1.35, 10.5],
      fenderPos: [-2.8, 2.05, leadZ - 3.6],
      fenderLook: [1.5, 1.3, leadZ + 4.5],
      chasePos: [1.5, 2.8, -5.0],
      chaseLook: [0.5, 1.4, 9.0],
      orbitRadius: 17.5,
      orbitHeight: 4.8,
      overheadHeight: 24,
    },
    u,
    t,
  );
}

function setBattalionCount(rig: BattalionInstancedRig, count: number): void {
  rig.torsoInst.count = count;
  rig.torsoOutInst.count = count;
  rig.helmetInst.count = count;
  rig.helmetOutInst.count = count;
  rig.legLInst.count = count;
  rig.legRInst.count = count;
  rig.armLInst.count = count;
  rig.armRInst.count = count;
  rig.rifleInst.count = count;
  rig.shadowInst.count = count;
}

function markBattalionDirty(rig: BattalionInstancedRig): void {
  rig.torsoInst.instanceMatrix.needsUpdate = true;
  rig.torsoOutInst.instanceMatrix.needsUpdate = true;
  rig.helmetInst.instanceMatrix.needsUpdate = true;
  rig.helmetOutInst.instanceMatrix.needsUpdate = true;
  rig.legLInst.instanceMatrix.needsUpdate = true;
  rig.legRInst.instanceMatrix.needsUpdate = true;
  rig.armLInst.instanceMatrix.needsUpdate = true;
  rig.armRInst.instanceMatrix.needsUpdate = true;
  rig.rifleInst.instanceMatrix.needsUpdate = true;
  rig.shadowInst.instanceMatrix.needsUpdate = true;

  if (rig.torsoInst.instanceColor) rig.torsoInst.instanceColor.needsUpdate = true;
  if (rig.helmetInst.instanceColor) rig.helmetInst.instanceColor.needsUpdate = true;
  if (rig.legLInst.instanceColor) rig.legLInst.instanceColor.needsUpdate = true;
  if (rig.legRInst.instanceColor) rig.legRInst.instanceColor.needsUpdate = true;
  if (rig.armLInst.instanceColor) rig.armLInst.instanceColor.needsUpdate = true;
  if (rig.armRInst.instanceColor) rig.armRInst.instanceColor.needsUpdate = true;
}



function updateSmokeAndSparks(
  w: ThreeStageWorld,
  t: number,
  riseProgress: number,
  pos: { x: number; y: number; z: number },
  colorHex: string,
): void {
  poseSmokeColumn(w, pos.x, pos.y, pos.z, t, riseProgress, 14, 1.05);
  poseSparksBurst(w, pos.x, pos.y, pos.z, (t * 1.4) % 1, 22, colorHex, 4.5);
}

function triggerBlastVisual(
  w: ThreeStageWorld,
  expU: number,
  x: number,
  y: number,
  z: number,
  colorHex: string,
  maxRadius: number,
): void {
  const p = clamp01(expU);
  if (p < 0.75) {
    const bp = p / 0.75;
    w.explosionMesh.visible = true;
    w.explosionMat.color.set(colorHex);
    w.explosionMat.opacity = 0.92 * (1 - bp * 0.7);
    w.explosionMesh.position.set(x, y, z);
    w.explosionMesh.scale.setScalar((0.6 + bp * 1.6) * (maxRadius / 10));

    w.shockRing.visible = true;
    w.shockRing.position.set(x, y, z);
    w.shockRing.lookAt(w.camera.position);
    w.shockRing.scale.setScalar(1.0 + bp * maxRadius * 0.45);
    w.shockRingMat.opacity = 0.95 * (1 - bp);
  }
  poseVolumetricPlume(w, x, y, z, p * 4.0, p, 20, Math.max(1.0, maxRadius / 8.5));
}

function renderFpsBreachAndNightSquad3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  cameraPreset: CameraPresetMode,
): void {
  w.squadGroup.visible = true;
  w.urbanRig.root.visible = true;
  // 4 soldiers stacked in tactical urban breach formation holding rifles aimed
  const offsets: Array<[number, number, number]> = [
    [-1.4, 0, 2.2],
    [1.3, 0, 1.4],
    [-0.9, 0, -0.4],
    [1.1, 0, -1.5],
  ];
  for (let i = 0; i < 4; i++) {
    const s = w.squadSoldiers[i];
    const [ox, oy, oz] = offsets[i];
    s.position.set(ox, oy + Math.abs(Math.sin(t * 7 + i)) * 0.05, oz - u * 4.5);
    s.rotation.y = Math.PI + Math.sin(t * 2 + i) * 0.05;
    w.squadMuzzles[i].visible = Math.sin(t * 28 + i * 2.1) > 0.65;
  }
  updateSmokeAndSparks(w, t, 0.35, { x: 0, y: 1.4, z: -8 }, '#4ade80');

  if (cameraPreset === 'fender_cam' || cameraPreset === 'default') {
    // FPS / Over-the-shoulder barrel cam attached to lead soldier #0
    const lead = w.squadSoldiers[0].position;
    w.camera.position.set(lead.x + 0.36, lead.y + 1.46, lead.z + 0.35);
    w.camera.lookAt(lead.x + 0.15, lead.y + 1.25, lead.z - 12);
  } else if (cameraPreset === 'gta_orbit') {
    w.camera.position.set(Math.sin(u * 2.4) * 6.5, 2.6, 5.5 - u * 4);
    w.camera.lookAt(0, 1.2, -1 - u * 4);
  } else {
    w.camera.position.set(0, 2.2, 6.2 - u * 4.5);
    w.camera.lookAt(0, 1.2, -6 - u * 4.5);
  }
}

function renderSubmarineTorpedoAmbush3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  cameraPreset: CameraPresetMode,
): void {
  w.subGroup.visible = true;
  w.groundMesh.visible = false;
  w.subHull.position.set(-2.5, 1.2 + Math.sin(t * 1.5) * 0.25, 4);
  w.subTargetShip.position.set(2.8, 9.2, -26);

  if (u < 0.75) {
    const torpU = u / 0.75;
    w.subTorpedo.visible = true;
    w.subTorpedo.position.lerpVectors(
      new THREE.Vector3(-2.5, 1.8, 1.5),
      new THREE.Vector3(2.8, 8.8, -24),
      torpU,
    );
    w.subTorpedo.lookAt(2.8, 8.8, -24);
  } else {
    const expU = (u - 0.75) / 0.25;
    triggerBlastVisual(w, expU, 2.8, 9.0, -24, '#38bdf8', 12.5);
  }

  if (cameraPreset === 'gta_orbit') {
    w.camera.position.set(Math.sin(u * 2) * 12, 4.5, 10);
  } else {
    w.camera.position.set(-6.5, 3.2, 11.5);
  }
  w.camera.lookAt(0.5, 4.8, -12);
}

function renderSatelliteReconOrbit3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  cameraPreset: CameraPresetMode,
): void {
  w.satGroup.visible = true;
  w.groundMesh.visible = false;
  w.ridgeGroup.visible = false;
  w.satEarth.rotation.y = t * 0.04;
  w.satCraft.position.set(-3.0 + u * 6.0, 2.6 + Math.sin(t * 1.2) * 0.25, 0);
  w.satCraft.rotation.set(0.18, u * 0.4 - 0.2, 0.08);
  w.satScanCone.rotation.z = Math.sin(t * 2.5) * 0.14;

  if (cameraPreset === 'gta_orbit') {
    w.camera.position.set(Math.sin(u * 2.2) * 11, 5.2, Math.cos(u * 2.2) * 11);
  } else {
    w.camera.position.set(0.8, 4.8, 10.5 - u * 1.8);
  }
  w.camera.lookAt(w.satCraft.position.x, 1.2, 0);
}

function renderMissileTracerCam3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  themes: Record<Faction, FactionTheme>,
  cameraPreset: CameraPresetMode,
): void {
  w.missileGroup.visible = true;
  const hitU = 0.80;
  const targetPos = new THREE.Vector3(0, 0, -34);
  w.missileTargetBunker.position.copy(targetPos);

  if (u < hitU) {
    const flightU = u / hitU;
    const z = 14 - flightU * 47.5;
    const weaveX = Math.sin(flightU * Math.PI * 3.0) * (1 - flightU) * 2.8;
    const weaveY = 5.2 - flightU * 3.6 + Math.sin(flightU * Math.PI * 2.0) * 0.9;
    w.missileBody.visible = true;
    w.missileBody.position.set(weaveX, weaveY, z);
    w.missileBody.rotation.set(0.08, 0, Math.sin(t * 9) * 0.22);
    w.missileFlame.scale.setScalar(0.9 + 0.25 * Math.sin(t * 48));

    // SAM interceptor flak bursts along flight path
    updateSmokeAndSparks(w, t, 0.35, { x: weaveX + 1.8, y: weaveY + 1.2, z: z - 6 }, '#94a3b8');

    const camPos = new THREE.Vector3(weaveX * 0.85, weaveY + 1.05, z + 5.2);
    if (cameraPreset === 'gta_orbit') {
      camPos.set(weaveX + Math.sin(t * 1.4) * 5.5, weaveY + 1.8, z + 4.8);
    }
    w.camera.position.copy(camPos);
    w.camera.lookAt(weaveX * 0.6, weaveY - 0.3, z - 12);
  } else {
    w.missileBody.visible = false;
    const postU = (u - hitU) / (1 - hitU);
    triggerBlastVisual(w, postU, targetPos.x, 1.5, targetPos.z, '#ff6d00', 14.5);
    updateSmokeAndSparks(w, t, Math.min(1, postU * 1.5), { x: targetPos.x, y: 2.2, z: targetPos.z }, '#1e293b');
    const shake = (1 - postU) * 0.45;
    w.camera.position.set(Math.sin(t * 55) * shake, 4.2 + Math.cos(t * 47) * shake, targetPos.z + 13);
    w.camera.lookAt(targetPos.x, 2.0, targetPos.z);
  }
  void themes;
}

function renderJetDogfight3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  themes: Record<Faction, FactionTheme>,
  cameraPreset: CameraPresetMode,
): void {
  w.jetDogfightGroup.visible = true;
  w.groundMesh.visible = false;
  const bank = Math.sin(u * Math.PI * 2) * 0.55;
  w.jetA.position.set(Math.sin(u * 3.1) * 3.2, 8.5 + Math.cos(u * 2.4) * 1.1, 4 - u * 10);
  w.jetA.rotation.set(-0.08, 0.12, bank);

  w.jetB.position.set(-2.4 + Math.cos(u * 2.8) * 2.5, 9.6 + Math.sin(u * 3.0) * 1.2, -11 - u * 8);
  w.jetB.rotation.set(0.06, -0.15, -bank * 0.8);

  if (u > 0.35 && u < 0.78) {
    w.tracerMesh.visible = true;
    const mU = (u - 0.35) / 0.43;
    w.tracerMesh.position.lerpVectors(w.jetA.position, w.jetB.position, mU);
    w.tracerMesh.lookAt(w.jetB.position);
  }
  if (u >= 0.78) {
    const expU = (u - 0.78) / 0.22;
    triggerBlastVisual(w, expU, w.jetB.position.x, w.jetB.position.y, w.jetB.position.z, '#ff9100', 10.5);
  }
  updateSmokeAndSparks(w, t, u > 0.45 ? 0.5 : 0.15, w.jetB.position, '#fbbf24');

  if (cameraPreset === 'gta_orbit') {
    w.camera.position.set(w.jetA.position.x + Math.sin(t * 1.2) * 8, w.jetA.position.y + 2.4, w.jetA.position.z + 8);
  } else {
    w.camera.position.set(w.jetA.position.x - 2.6, w.jetA.position.y + 1.4, w.jetA.position.z + 6.8);
  }
  w.camera.lookAt(w.jetB.position.x * 0.65, w.jetB.position.y, w.jetB.position.z);
  void themes;
}

function renderOilRefineryInferno3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  cameraPreset: CameraPresetMode,
): void {
  w.refineryGroup.visible = true;
  const hitU = 0.28;
  const blastPos = { x: 1.6, y: 4.8, z: -3.5 };
  if (u >= hitU) {
    const expU = (u - hitU) / (1 - hitU);
    triggerBlastVisual(w, Math.min(1, expU * 1.35), blastPos.x, blastPos.y, blastPos.z, '#ff5722', 14.0);
    updateSmokeAndSparks(w, t, Math.min(1, expU * 1.4), blastPos, '#18181b');
  }
  const basePos = new THREE.Vector3(-5.5 + u * 3.0, 5.2, 13.5 - u * 2.5);
  if (cameraPreset === 'gta_orbit') {
    basePos.set(Math.sin(u * 2.2) * 14, 6.5, Math.cos(u * 2.2) * 14);
  }
  w.camera.position.copy(basePos);
  w.camera.lookAt(0.5, 3.8, -2.5);
}

function renderTrenchMortarBarrage3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  themes: Record<Faction, FactionTheme>,
  cameraPreset: CameraPresetMode,
): void {
  w.trenchGroup.visible = true;
  w.battalion.root.visible = true;
  // Position a small mortar crew behind sandbag line
  const crewCount = 6;
  const bTheme = themes.blue;
  for (let i = 0; i < crewCount; i++) {
    updateSoldierInstance(
      w.battalion,
      i,
      -4.5 + i * 1.8,
      0,
      0.4 + (i % 2) * 0.9,
      Math.PI,
      0.95,
      t * 2.4 + i * 0.7,
      bTheme.armor,
      bTheme.armorHighlight,
      '#44403c',
      0.08,
    );
  }
  setBattalionCount(w.battalion, crewCount);
  markBattalionDirty(w.battalion);

  if (u >= 0.25 && u < 0.72) {
    const arcU = (u - 0.25) / 0.47;
    w.trenchRound.visible = true;
    w.trenchRound.position.set(-1.2 + arcU * 6.0, 2.2 + Math.sin(arcU * Math.PI) * 11.5, 0.8 - arcU * 26.0);
  }
  if (u >= 0.72) {
    const expU = (u - 0.72) / 0.28;
    triggerBlastVisual(w, expU, 4.8, 1.2, -25.2, '#f97316', 11.5);
  }
  updateSmokeAndSparks(w, t, u > 0.72 ? 0.65 : 0.1, { x: 4.8, y: 1.5, z: -25.2 }, '#78716c');

  if (cameraPreset === 'gta_orbit') {
    w.camera.position.set(Math.sin(u * 2.0) * 11, 4.8, 9.5);
  } else {
    w.camera.position.set(-4.2 + u * 2.2, 3.6, 8.8 - u * 1.4);
  }
  w.camera.lookAt(1.5, 2.2, -10.0);
}

function renderCityCaptureFlagRaise3D(
  w: ThreeStageWorld,
  t: number,
  u: number,
  themes: Record<Faction, FactionTheme>,
  era: HistoricalEra,
  cameraPreset: CameraPresetMode,
): void {
  w.flagRaiseGroup.visible = true;
  w.urbanRig.root.visible = true;
  w.blueTankA.root.visible = true;
  applyFactionToTankRig(w.blueTankA, themes.blue, era);
  w.blueTankA.root.position.set(-5.2, 0, 2.4);
  w.blueTankA.root.rotation.y = 0.35;

  w.flagClothMat.color.set(themes.blue.primary);
  const hoistU = clamp01(u / 0.72);
  w.flagCloth.position.y = 2.6 + hoistU * 3.8;
  w.flagCloth.rotation.y = Math.sin(t * 5.2) * 0.14;

  updateSmokeAndSparks(w, t, 0.22, { x: -2.0, y: 2.5, z: -6.0 }, '#4b5563');
  if (cameraPreset === 'gta_orbit') {
    w.camera.position.set(Math.sin(u * 2.2) * 10, 4.4, 9.5);
  } else {
    w.camera.position.set(3.2 - u * 1.6, 2.8 + u * 0.8, 9.8 - u * 1.2);
  }
  w.camera.lookAt(0.2, 3.8, 0);
}

// ============================================================================
// Public Render & Composite Entrypoint
// ============================================================================


const CIVILIAN_JACKET_PALETTE = [
  new THREE.Color('#ef4444'),
  new THREE.Color('#3b82f6'),
  new THREE.Color('#eab308'),
  new THREE.Color('#10b981'),
  new THREE.Color('#f97316'),
  new THREE.Color('#e2e8f0'),
];

function applyBattalionOutfitMode(
  stage: ThreeStageWorld,
  mode: 'military' | 'specops' | 'civilian',
  themes: Record<Faction, FactionTheme>,
): void {
  const b = stage.battalion;
  const milColor = new THREE.Color(themes.blue.armor || '#4d5d44');
  const specColor = new THREE.Color('#1e293b');
  for (let i = 0; i < b.torsoInst.count; i++) {
    if (mode === 'civilian') {
      b.torsoInst.setColorAt(i, CIVILIAN_JACKET_PALETTE[i % CIVILIAN_JACKET_PALETTE.length]);
    } else if (mode === 'specops') {
      b.torsoInst.setColorAt(i, specColor);
    } else {
      b.torsoInst.setColorAt(i, milColor);
    }
  }
  if (b.torsoInst.instanceColor) b.torsoInst.instanceColor.needsUpdate = true;
  b.helmetInst.visible = mode !== 'civilian';
  b.helmetOutInst.visible = mode !== 'civilian';
  b.rifleInst.visible = mode !== 'civilian';
}

function renderUniversalArchetype3D(
  stage: ThreeStageWorld,
  sceneId: string,
  t: number,
  u: number,
  dur: number,
  themes: Record<Faction, FactionTheme>,
  era: HistoricalEra,
  fogColor: string,
  cameraPreset: CameraPresetMode,
): void {
  const def = getSceneById(sceneId);
  const idUpper = sceneId.toUpperCase();
  const hintUpper = (def?.aiHint || '').toUpperCase();

  // 1. ICBM / Missile Silo
  if (idUpper.includes('SILO') || idUpper.includes('ICBM') || idUpper.includes('HYPERSONIC') || hintUpper.includes('SILO')) {
    stage.siloGroup.visible = true;
    const open = Math.min(1, u * 3.2);
    stage.siloDoorL.position.x = -1.35 - open * 2.4;
    stage.siloDoorR.position.x = 1.35 + open * 2.4;
    const launchU = Math.max(0, (u - 0.22) / 0.78);
    stage.siloMissile.position.y = -4.8 + launchU * launchU * 26;
    stage.siloExhaust.visible = launchU > 0.02;
    stage.siloExhaust.scale.set(1, 0.8 + Math.sin(t * 45) * 0.25, 1);
    stage.camera.position.set(11 - u * 3, 5.5 + launchU * 9, 14);
    stage.camera.lookAt(0, Math.max(2.5, stage.siloMissile.position.y + 3.5), 0);
    return;
  }

  // 2. Radar Lock / Laser Paint / SAM Dish
  if (idUpper.includes('RADAR') || idUpper.includes('SEAD') || idUpper.includes('LASER') || idUpper.includes('SAM_') || idUpper.includes('AWACS')) {
    stage.radarGroup.visible = true;
    stage.radarGroup.position.set(-4, 0, -2);
    stage.radarDish.rotation.y = t * 2.4;
    stage.blueTankA.root.visible = true;
    stage.blueTankA.root.position.set(5.5, 0, 2.5);
    stage.laserBeam.visible = true;
    stage.laserBeam.position.set(0.75, 2.2, 0.25);
    stage.laserBeam.lookAt(5.5, 1.2, 2.5);
    stage.camera.position.set(12 * Math.cos(u * 0.5), 6.2, 13 * Math.sin(u * 0.5) + 4);
    stage.camera.lookAt(1, 1.8, 0);
    return;
  }

  // 3. Drone Swarm / FPV Drone
  if (idUpper.includes('DRONE') || idUpper.includes('FPV') || idUpper.includes('SWARM')) {
    stage.droneSwarmInst.visible = true;
    stage.urbanRig.root.visible = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 36; i++) {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const x = -7 + col * 2.8 + Math.sin(t * 2.5 + i) * 0.7;
      const y = 4.5 + Math.sin(t * 3.2 + i * 0.5) * 0.8 + (1 - u) * 3.0;
      const z = -12 + row * 3.2 + u * 16;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0.18, Math.sin(t + i) * 0.2, Math.cos(t * 2 + i) * 0.12);
      dummy.updateMatrix();
      stage.droneSwarmInst.setMatrixAt(i, dummy.matrix);
    }
    stage.droneSwarmInst.instanceMatrix.needsUpdate = true;
    if (idUpper.includes('FPV')) {
      stage.camera.position.set(0, 6.2 - u * 4.0, 12 - u * 11);
      stage.camera.lookAt(0, 1.0, -4);
    } else {
      stage.camera.position.set(10, 8.5, 14);
      stage.camera.lookAt(0, 3.8, 0);
    }
    return;
  }

  // 4. Bunker Gate / Shelter
  if (idUpper.includes('BUNKER') || idUpper.includes('SHELTER')) {
    stage.bunkerGateGroup.visible = true;
    const seal = idUpper.includes('SEAL') ? u : 1 - u;
    stage.bunkerDoorL.position.x = -3.2 + seal * 1.48;
    stage.bunkerDoorR.position.x = 3.2 - seal * 1.48;
    (stage.bunkerBeacon.material as THREE.MeshBasicMaterial).color.setHex(
      Math.sin(t * 10) > 0 ? 0xef4444 : 0x7f1d1d,
    );
    stage.camera.position.set(0, 3.2, 13.5 - u * 2.5);
    stage.camera.lookAt(0, 2.4, 0);
    return;
  }

  // 5. Power Grid / Blackout / Cyber
  if (idUpper.includes('GRID') || idUpper.includes('POWER') || idUpper.includes('ARC_FLASH') || idUpper.includes('CABLE')) {
    stage.powerGridGroup.visible = true;
    stage.urbanRig.root.visible = true;
    for (let i = 0; i < stage.gridArcs.length; i++) {
      const flash = Math.sin(t * 28 + i * 2.1) > 0.45;
      stage.gridArcs[i].visible = flash;
      stage.gridArcs[i].scale.setScalar(0.95 + Math.abs(Math.sin(t * 23 + i * 1.7)) * 0.65);
    }
    stage.camera.position.set(10 - u * 4, 5.5, 11);
    stage.camera.lookAt(0, 5.5, -5);
    return;
  }

  // 6. Civilian Fleeing / Evacuation / Ruined City Overwatch
  if (
    idUpper.includes('CIVILIAN') ||
    idUpper.includes('EVAC') ||
    idUpper.includes('REFUGEE') ||
    idUpper.includes('RUINS') ||
    idUpper.includes('SURRENDER') ||
    idUpper.includes('CURFEW')
  ) {
    renderBattalionMarch3D(stage, sceneId, t, u, themes, era, fogColor, cameraPreset);
    applyBattalionOutfitMode(stage, 'civilian', themes);
    stage.urbanRig.root.visible = true;
    stage.camera.position.set(9.5, 11.5, 13 - u * 4);
    stage.camera.lookAt(0, 1.2, 0);
    return;
  }

  // 7. Spec-Ops / Paradrop / Fast-Rope
  if (idUpper.includes('HALO') || idUpper.includes('FAST_ROPE') || idUpper.includes('BLACKHAWK') || idUpper.includes('HELO')) {
    renderChopperMayday3D(stage, t, u, dur, themes, cameraPreset);
    stage.chopper.root.rotation.set(0.08, 0.3, 0);
    stage.chopper.root.position.set(0, 6.5, 0);
    stage.squadGroup.visible = true;
    applyBattalionOutfitMode(stage, 'specops', themes);
    for (let si = 0; si < 4; si++) {
      stage.squadSoldiers[si].position.set(-2.4 + si * 1.6, Math.max(0, 5.5 - u * 6.0), 1.5);
    }
    return;
  }

  // 8. ArchetypeKind Fallback Staging (covers all catalog archetypes in 3D)
  const arch = def?.archetype ?? 'armor_mountain';
  if (arch === 'orbital') {
    renderSatelliteReconOrbit3D(stage, t, u, cameraPreset);
  } else if (arch === 'subsea') {
    renderSubmarineTorpedoAmbush3D(stage, t, u, cameraPreset);
  } else if (arch === 'air_orbital') {
    renderJetDogfight3D(stage, t, u, themes, cameraPreset);
  } else if (arch === 'naval_chokepoint' || arch === 'ww2_pacific') {
    renderDestroyerCiwsIntercept3D(stage, t, u, dur, themes, cameraPreset);
  } else if (arch === 'armor_mountain' || arch === 'ww2_europe' || arch === 'coldwar') {
    renderTankDuelDesert3D(stage, t, u, dur, themes, era, cameraPreset);
  } else if (arch === 'spec_ops_urban' || arch === 'cyber_city') {
    renderFpsBreachAndNightSquad3D(stage, t, u, cameraPreset);
  } else if (arch === 'cyber_economy' || arch === 'cleanroom') {
    stage.powerGridGroup.visible = true;
    stage.urbanRig.root.visible = true;
    stage.camera.position.set(8, 6.2, 12);
    stage.camera.lookAt(0, 4.2, -4);
  } else if (arch === 'border_flag') {
    renderCityCaptureFlagRaise3D(stage, t, u, themes, era, cameraPreset);
  } else if (arch === 'war_room_palace' || arch === 'war_room_speech') {
    stage.bunkerGateGroup.visible = true;
    stage.camera.position.set(4, 3.8, 12);
    stage.camera.lookAt(0, 2.2, 0);
  } else if (arch === 'industry_civilian') {
    renderOilRefineryInferno3D(stage, t, u, cameraPreset);
  } else {
    renderBattalionMarch3D(stage, sceneId, t, u, themes, era, fogColor, cameraPreset);
    applyBattalionOutfitMode(stage, arch === 'aftermath_map' ? 'civilian' : 'military', themes);
  }
}

export function renderThreeStageFrame(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sceneId: SceneId | string,
  t: number,
  dur: number,
  themes: Record<Faction, FactionTheme>,
  opts: ThreeStageRenderOpts = {},
): boolean {
  if (!isThreeStageScene(sceneId, opts)) {
    return false;
  }

  const renderer = getOrCreateRenderer(w, h);
  if (!renderer) {
    return false;
  }

  try {
    const gl = renderer.getContext();
    if (!gl || gl.isContextLost()) {
      return false;
    }
    const stage = getOrCreateWorld();
  const safeDur = Math.max(0.5, dur);
  const u = clamp01(t / safeDur);
  const era = opts.era ?? 'MODERN';
  const stylePreset = opts.stylePreset ?? 'BORDERLANDS_INK';
  const cameraPreset = opts.cameraPreset ?? 'default';

  if (stage.camera.aspect !== w / h) {
    stage.camera.aspect = w / h;
    // Widen vertical FOV slightly in 9:16 portrait so horizontal tanks/formations fit comfortably
    stage.camera.fov = w < h ? 52 : 42;
    stage.camera.updateProjectionMatrix();
  }

  resetStageVisibility(stage);
  const { fogColor } = configureAtmosphere(stage, sceneId, stylePreset);

  if (sceneId === 'TANK_FENDER_CAM') {
    renderTankFenderCam3D(stage, t, u, safeDur, themes, era, cameraPreset);
  } else if (sceneId === 'TANK_DUEL_DESERT') {
    renderTankDuelDesert3D(stage, t, u, safeDur, themes, era, cameraPreset);
  } else if (sceneId === 'SIM_CHOPPER_MAYDAY') {
    renderChopperMayday3D(stage, t, u, safeDur, themes, cameraPreset);
  } else if (sceneId === 'BRIDGE_CROSSING_ASSAULT') {
    renderBridgeCrossingAssault3D(stage, t, u, safeDur, themes, era, cameraPreset);
  } else if (sceneId === 'DESTROYER_CIWS_INTERCEPT') {
    renderDestroyerCiwsIntercept3D(stage, t, u, safeDur, themes, cameraPreset);
  } else if (sceneId === 'URBAN_BREACH_CONVOY') {
    renderUrbanBreachConvoy3D(stage, t, u, safeDur, themes, era, fogColor, cameraPreset);
    stage.squadGroup.visible = true;
    for (let si = 0; si < 4; si++) {
      stage.squadSoldiers[si].position.set(-3.2 + si * 2.1, 0, 4.2 - u * 3.5);
      stage.squadSoldiers[si].rotation.y = Math.PI;
      stage.squadMuzzles[si].visible = Math.sin(t * 24 + si) > 0.7;
    }
  } else if (sceneId === 'MISSILE_TRACER_CAM') {
    renderMissileTracerCam3D(stage, t, u, themes, cameraPreset);
  } else if (sceneId === 'JET_DOGFIGHT_3D' || sceneId === 'FIGHTER_DOGFIGHT_NIGHT') {
    renderJetDogfight3D(stage, t, u, themes, cameraPreset);
  } else if (sceneId === 'OIL_REFINERY_INFERNO') {
    renderOilRefineryInferno3D(stage, t, u, cameraPreset);
  } else if (sceneId === 'TRENCH_MORTAR_BARRAGE') {
    renderTrenchMortarBarrage3D(stage, t, u, themes, cameraPreset);
  } else if (sceneId === 'SIM_NIGHT_VISION' || sceneId === 'FPS_BREACH_3D') {
    renderFpsBreachAndNightSquad3D(stage, t, u, cameraPreset);
  } else if (sceneId === 'SUBMARINE_TORPEDO_AMBUSH') {
    renderSubmarineTorpedoAmbush3D(stage, t, u, cameraPreset);
  } else if (sceneId === 'SATELLITE_RECON_ORBIT') {
    renderSatelliteReconOrbit3D(stage, t, u, cameraPreset);
  } else if (sceneId === 'CITY_CAPTURE_FLAG_RAISE') {
    renderCityCaptureFlagRaise3D(stage, t, u, themes, era, cameraPreset);
  } else if (
    sceneId === 'TROOP_MARCH_MOBILIZATION' ||
    sceneId === 'INFANTRY_BATTALION_MARCH' ||
    sceneId === 'ARMORED_COLUMN_ADVANCE' ||
    sceneId === 'PARATROOPER_PARADE_LOAD' ||
    sceneId === 'AIR_MOBILIZATION'
  ) {
    renderBattalionMarch3D(stage, sceneId, t, u, themes, era, fogColor, cameraPreset);
    applyBattalionOutfitMode(stage, 'military', themes);
  } else {
    renderUniversalArchetype3D(stage, sceneId, t, u, safeDur, themes, era, fogColor, cameraPreset);
  }

  if (typeof opts.camFov === 'number' && opts.camFov > 15 && opts.camFov < 110) {
    if (stage.camera.fov !== opts.camFov) {
      stage.camera.fov = opts.camFov;
      stage.camera.updateProjectionMatrix();
    }
  }
  if (opts.camOffset) {
    stage.camera.position.x += opts.camOffset[0] || 0;
    stage.camera.position.y += opts.camOffset[1] || 0;
    stage.camera.position.z += opts.camOffset[2] || 0;
  }

    renderer.setClearColor(fogColor, 1);
    renderer.clear(true, true, true);
    renderWithBloom(renderer, stage.scene, stage.camera, w, h);
    targetCtx.drawImage(renderer.domElement, 0, 0, w, h);
    return true;
  } catch {
    return false;
  }
}
