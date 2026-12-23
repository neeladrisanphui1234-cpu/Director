import * as THREE from 'three';
import { drawStaticFlagRect } from './factionFlags';
import {
  DEFAULT_FACTION_THEMES,
  getFlagDescriptorForTheme,
  resolveFactionTheme,
} from './factionThemes';
import type { Faction, FactionTheme } from './types';

/**
 * Compute & Iron — Universal Country Flag / Roundel / Livery Decal System
 *
 * Pure f(t) deterministic Canvas2D decal generator reusing `src/sim/factionFlags.ts`
 * and `src/sim/factionThemes.ts`. Zero Math.random(), polygonOffset: true on every
 * surface decal (zero z-fighting), clean dispose(), and live country swapping.
 */

export type FlagDecalDomain =
  | 'air'
  | 'sea'
  | 'ground'
  | 'infantry'
  | 'ai_grid'
  | 'space'
  | 'interiors_hq'
  | 'obstacles_props';

export interface CountryFlagOption {
  key: string;
  label: string;
}

export const COUNTRY_FLAG_OPTIONS: readonly CountryFlagOption[] = [
  { key: 'IN', label: 'India' },
  { key: 'US', label: 'USA' },
  { key: 'RU', label: 'Russia' },
  { key: 'CN', label: 'China' },
  { key: 'UA', label: 'Ukraine' },
  { key: 'TW', label: 'Taiwan' },
  { key: 'PK', label: 'Pakistan' },
  { key: 'JP', label: 'Japan' },
  { key: 'KR', label: 'South Korea' },
  { key: 'GB', label: 'United Kingdom' },
  { key: 'FR', label: 'France' },
  { key: 'DE', label: 'Germany' },
  { key: 'IL', label: 'Israel' },
  { key: 'TR', label: 'Turkey' },
  { key: 'IR', label: 'Iran' },
  { key: 'NATO', label: 'NATO' },
  { key: 'CYAN', label: 'Coalition Cyan' },
  { key: 'CRIMSON', label: 'Red Force Crimson' },
] as const;

export interface ResolvedFactionColors {
  theme: FactionTheme;
  primaryHex: number;
  secondaryHex: number;
  highlightHex: number;
  uniformHex: number;
  gearHex: number;
}

function hexStrToNum(hex: string, fallback: number): number {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = Number.parseInt(full, 16);
  return Number.isNaN(n) ? fallback : n;
}

export function resolveCountryTheme(
  countryKey: string | undefined,
  side: Faction = 'blue',
): FactionTheme {
  if (countryKey) {
    const found = resolveFactionTheme(countryKey);
    if (found) return found;
  }
  return side === 'red' ? DEFAULT_FACTION_THEMES.red : DEFAULT_FACTION_THEMES.blue;
}

export function resolveFlagColorsHex(
  countryKey: string | undefined,
  side: Faction = 'blue',
): ResolvedFactionColors {
  const theme = resolveCountryTheme(countryKey, side);
  const desc = getFlagDescriptorForTheme(theme);
  const primaryHex = hexStrToNum(theme.primary, side === 'red' ? 0xdc2626 : 0x06b6d4);
  const secondaryHex = hexStrToNum(desc?.colors[1] ?? theme.shadow, 0xe2e8f0);
  const highlightHex = hexStrToNum(theme.highlight, 0xfbbf24);
  const uniformHex = hexStrToNum(theme.armor, 0x334155);
  const gearHex = hexStrToNum(theme.armorShadow, 0x1e293b);
  return {
    theme,
    primaryHex,
    secondaryHex,
    highlightHex,
    uniformHex,
    gearHex,
  };
}

/** Paint a crisp rectangular country/faction flag onto a CanvasTexture. */
export function createFlagTexture(
  theme: FactionTheme,
  side: Faction = 'blue',
  width = 160,
  height = 104,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawStaticFlagRect(ctx, theme, 0, 0, width, height, side);
  // Subtle battle-worn weathering: slight tear-off along the fly edge + grime scuffs
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.moveTo(width, 0);
  ctx.lineTo(width - width * 0.06, height * 0.14);
  ctx.lineTo(width - width * 0.02, height * 0.28);
  ctx.lineTo(width - width * 0.08, height * 0.44);
  ctx.lineTo(width - width * 0.03, height * 0.62);
  ctx.lineTo(width - width * 0.07, height * 0.80);
  ctx.lineTo(width - width * 0.02, height);
  ctx.lineTo(width + 2, height);
  ctx.lineTo(width + 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'source-atop';
  const grimeGrad = ctx.createLinearGradient(0, 0, width, height);
  grimeGrad.addColorStop(0, 'rgba(18, 16, 12, 0.18)');
  grimeGrad.addColorStop(0.55, 'rgba(18, 16, 12, 0.04)');
  grimeGrad.addColorStop(1, 'rgba(18, 14, 10, 0.28)');
  ctx.fillStyle = grimeGrad;
  ctx.fillRect(0, 0, width, height);
  // Subtle crease shading
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(width * 0.34, 0, width * 0.06, height);
  ctx.fillRect(width * 0.68, 0, width * 0.05, height);
  ctx.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Paint a concentric military aircraft wing roundel derived from the live country flag colors. */
export function createRoundelTexture(
  theme: FactionTheme,
  side: Faction = 'blue',
  size = 128,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const desc = getFlagDescriptorForTheme(theme);
  const outer = desc?.colors[0] ?? theme.primary;
  const mid = desc?.colors[1] ?? '#f8fafc';
  const core = desc?.colors[2] ?? desc?.emblemColor ?? theme.highlight;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rOuter = size * 0.44;

  // Cel-ink outline ring
  ctx.fillStyle = '#0b1117';
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter + size * 0.04, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = mid;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter * 0.68, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter * 0.36, 0, Math.PI * 2);
  ctx.fill();

  // Subtle side chevron mark for non-country generic themes
  if (!desc && side === 'blue') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter * 0.52, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Paint a bold stenciled hull tactical number plate (e.g., "04", "17", "42"). */
export function createHullNumberTexture(
  code: string,
  theme: FactionTheme,
  width = 128,
  height = 64,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = 'rgba(11,17,23,0.72)';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = theme.primary;
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, width - 6, height - 6);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 38px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code.slice(0, 4).toUpperCase(), width * 0.5, height * 0.53);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface FlutterCloth {
  geo: THREE.PlaneGeometry;
  baseZ: Float32Array;
  width: number;
  amp: number;
  speed: number;
  phase: number;
}

interface FlagDecalBundle {
  group: THREE.Group;
  flutters: FlutterCloth[];
  dispose: () => void;
}

function makeDecalMat(
  tex: THREE.CanvasTexture | null,
  fallbackHex: number,
  doubleSide = false,
): THREE.MeshBasicMaterial {
  const params: THREE.MeshBasicMaterialParameters = {
    color: tex ? 0xffffff : fallbackHex,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  };
  if (tex) params.map = tex;
  return new THREE.MeshBasicMaterial(params);
}

function buildFlutteringFlag(
  parent: THREE.Group,
  pos: { x: number; y: number; z: number },
  flagW: number,
  flagH: number,
  mat: THREE.MeshBasicMaterial,
  disposables: Array<{ dispose: () => void }>,
  flutters: FlutterCloth[],
  phase = 0,
): THREE.Mesh {
  const segX = 8;
  const geo = new THREE.PlaneGeometry(flagW, flagH, segX, 2);
  // Shift so hoist edge sits cleanly at x = 0 on the mast/pole
  geo.translate(flagW * 0.5, 0, 0);
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const baseZ = new Float32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) {
    baseZ[i] = posAttr.getZ(i);
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos.x, pos.y, pos.z);
  parent.add(mesh);
  disposables.push(geo);
  flutters.push({
    geo,
    baseZ,
    width: flagW,
    amp: flagH * 0.14,
    speed: 5.2,
    phase,
  });
  return mesh;
}

function makePoleMesh(
  parent: THREE.Group,
  x: number,
  y0: number,
  z: number,
  height: number,
  accentHex: number,
  disposables: Array<{ dispose: () => void }>,
): void {
  const poleGeo = new THREE.CylinderGeometry(0.03, 0.04, height, 6);
  const poleMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.set(x, y0 + height * 0.5, z);
  parent.add(pole);

  const capGeo = new THREE.SphereGeometry(0.055, 6, 5);
  const capMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.set(x, y0 + height + 0.03, z);
  parent.add(cap);

  disposables.push(poleGeo, poleMat, capGeo, capMat);
}

/** Deterministic small tactical hull number derived from catalogId. */
function hullCodeFromId(catalogId: string, side: Faction): string {
  let sum = side === 'blue' ? 11 : 47;
  for (let i = 0; i < catalogId.length; i++) {
    sum = (sum + catalogId.charCodeAt(i) * (i + 3)) % 90;
  }
  return String(10 + sum);
}

/** Clear any previously attached universal flag decal bundle cleanly. */
export function removeUniversalFlagDecals(group: THREE.Group): void {
  const prev = group.userData.flagDecalBundle as FlagDecalBundle | undefined;
  if (prev) {
    prev.dispose();
    group.remove(prev.group);
    delete group.userData.flagDecalBundle;
  }
}

/**
 * Re-tint infantry uniform / gear / faction band meshes tagged with `userData.soldierPart`
 * so switching countries flips both flags AND soldier uniform palettes live.
 */
export function applySoldierPaletteTint(
  group: THREE.Group,
  countryKey: string | undefined,
  side: Faction = 'blue',
): void {
  const colors = resolveFlagColorsHex(countryKey, side);
  group.traverse((obj) => {
    const role = obj.userData?.soldierPart as 'uniform' | 'gear' | 'accent' | 'band' | undefined;
    if (!role) return;
    const mesh = obj as THREE.Mesh;
    const mat = mesh.material as THREE.MeshToonMaterial | THREE.MeshBasicMaterial | undefined;
    if (!mat || !('color' in mat)) return;
    if (role === 'uniform') mat.color.setHex(colors.uniformHex);
    else if (role === 'gear') mat.color.setHex(colors.gearHex);
    else if (role === 'accent' || role === 'band') mat.color.setHex(colors.primaryHex);
  });
}

/**
 * Attach universal polygonOffset Canvas2D country flags, roundels, tail flashes,
 * hull numbers, fluttering ensigns, and base flagpoles directly onto ANY asset.
 * Calling again cleanly disposes the previous decal bundle before mounting the new one.
 */
export function applyUniversalFlagDecals(params: {
  group: THREE.Group;
  catalogId: string;
  domain: FlagDecalDomain;
  countryKey?: string;
  side?: Faction;
  hullNumber?: string;
}): void {
  const { group, catalogId, domain, countryKey } = params;
  const side: Faction = params.side ?? 'blue';
  removeUniversalFlagDecals(group);

  // Compute clean model bounding box (excluding existing FX / decal helpers)
  group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const temp = new THREE.Box3();
  group.traverse((child) => {
    if (child.userData?.excludeFromBounds) return;
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    temp.setFromObject(mesh);
    if (!temp.isEmpty()) box.union(temp);
  });

  if (box.isEmpty()) {
    box.set(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 2, 1));
  }

  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const colors = resolveFlagColorsHex(countryKey, side);
  const { theme, primaryHex, highlightHex } = colors;

  // Live uniform palette swap on infantry rigs
  if (domain === 'infantry') {
    applySoldierPaletteTint(group, countryKey, side);
  }

  const decalGroup = new THREE.Group();
  decalGroup.name = 'universal_flag_decals';
  decalGroup.userData.excludeFromBounds = true;

  const disposables: Array<{ dispose: () => void }> = [];
  const flutters: FlutterCloth[] = [];

  const flagTex = createFlagTexture(theme, side, 160, 104);
  const flagMat = makeDecalMat(flagTex, primaryHex, true);
  if (flagTex) disposables.push(flagTex);
  disposables.push(flagMat);

  const idLow = catalogId.toLowerCase();
  const isNoFlagProp =
    domain === 'obstacles_props' ||
    idLow.includes('mine') ||
    idLow.includes('trench') ||
    idLow.includes('duckboard') ||
    idLow.includes('sandbag') ||
    idLow.includes('hedgehog') ||
    idLow.includes('teeth') ||
    idLow.includes('wire') ||
    idLow.includes('barrier') ||
    idLow.includes('gate') ||
    idLow.includes('crater') ||
    idLow.includes('crate') ||
    idLow.includes('barrel') ||
    idLow.includes('torpedo_tube') ||
    idLow.includes('buoy') ||
    idLow.includes('periscope') ||
    idLow.includes('boulder') ||
    idLow.includes('rock') ||
    idLow.includes('bridge') ||
    idLow.includes('chiller') ||
    idLow.includes('megapack') ||
    idLow.includes('porta_potty');

  if (isNoFlagProp) {
    // Zero flags/poles/bars on mines, trenches, obstacles, and static props.
    group.add(decalGroup);
    group.userData.flagDecalBundle = {
      group: decalGroup,
      flutters,
      dispose: () => {
        for (const d of disposables) d.dispose();
      },
    };
    return;
  }

  const isStationedStructure =
    domain === 'interiors_hq' ||
    domain === 'ai_grid' ||
    idLow.includes('bunker') ||
    idLow.includes('casemate') ||
    idLow.includes('tower') ||
    idLow.includes('hangar') ||
    idLow.includes('shelter') ||
    idLow.includes('hall') ||
    idLow.includes('hq');

  const isAircraft =
    domain === 'air' &&
    !isStationedStructure &&
    !idLow.includes('helipad') &&
    !idLow.includes('deflector') &&
    !idLow.includes('winch');

  if (isAircraft) {
    // Single battle-worn tail-fin flash (both faces) — no duplicate hull/wing clutter
    const fw = Math.max(0.28, Math.min(0.62, size.x * 0.11));
    const fh = fw * 0.62;
    const finGeo = new THREE.PlaneGeometry(fw, fh);
    disposables.push(finGeo);
    const finX = box.min.x + size.x * 0.18;
    const finY = box.max.y - fh * 0.72;
    for (const zSide of [-1, 1]) {
      const m = new THREE.Mesh(finGeo, flagMat);
      m.position.set(finX, finY, center.z + zSide * Math.max(0.06, size.z * 0.04));
      m.rotation.y = zSide > 0 ? 0 : Math.PI;
      decalGroup.add(m);
    }
  } else if (domain === 'sea') {
    // Active ships/vessels only: ONE stern ensign (never both mast + hull badge)
    const poleH = Math.max(1.0, Math.min(2.2, size.y * 0.48));
    const fw = Math.max(0.55, Math.min(1.15, size.x * 0.12));
    const fh = fw * 0.62;
    const sternX = box.min.x + size.x * 0.18;
    const baseY = Math.max(box.min.y + size.y * 0.44, 0.45);
    makePoleMesh(decalGroup, sternX, baseY, center.z, poleH, highlightHex, disposables);
    buildFlutteringFlag(
      decalGroup,
      { x: sternX, y: baseY + poleH - fh * 0.55, z: center.z },
      fw,
      fh,
      flagMat,
      disposables,
      flutters,
      0.4,
    );
  } else if (domain === 'infantry') {
    // Skip floating center patch on multi-soldier squad/team groups (uniforms already re-tint)
    if (
      idLow.includes('squad') ||
      idLow.includes('team') ||
      idLow.includes('fireteam') ||
      idLow.includes('platoon')
    ) {
      group.add(decalGroup);
      group.userData.flagDecalBundle = {
        group: decalGroup,
        flutters,
        dispose: () => {
          for (const d of disposables) d.dispose();
        },
      };
      return;
    }
    // Tiny compact shoulder patch tucked flush on the upper arm (never across chest/gun)
    const pw = 0.095;
    const ph = 0.062;
    const patchGeo = new THREE.PlaneGeometry(pw, ph);
    disposables.push(patchGeo);
    const patchY = box.min.y + size.y * 0.69;
    const armZ = Math.min(0.24, size.z * 0.28 + 0.015);
    const patch = new THREE.Mesh(patchGeo, flagMat);
    patch.position.set(center.x - size.x * 0.06, patchY, center.z + armZ);
    decalGroup.add(patch);
  } else if (domain === 'ground') {
    // Ground military hardware: ONE flat painted hull decal snapped flush via Box3 (NO duplicate pole!)
    const bw = Math.max(0.28, Math.min(0.58, size.x * 0.13));
    const bh = bw * 0.62;
    const badgeGeo = new THREE.PlaneGeometry(bw, bh);
    disposables.push(badgeGeo);
    const sideZ = Math.max(0.18, size.z * 0.5 + 0.018);
    const badgeY = box.min.y + size.y * 0.48;
    for (const zSide of [-1, 1]) {
      const badge = new THREE.Mesh(badgeGeo, flagMat);
      badge.position.set(center.x - size.x * 0.06, badgeY, center.z + zSide * sideZ);
      badge.rotation.y = zSide > 0 ? 0 : Math.PI;
      decalGroup.add(badge);
    }
  } else if (isStationedStructure) {
    // Stationed HQ/bunkers: one flat painted emblem on the front facade (no giant floating poles)
    const bw = Math.max(0.45, Math.min(0.95, size.x * 0.22));
    const bh = bw * 0.62;
    const emblemGeo = new THREE.PlaneGeometry(bw, bh);
    disposables.push(emblemGeo);
    const emblem = new THREE.Mesh(emblemGeo, flagMat);
    // Cap height below antenna masts so emblems never clip above shelter roofs
    const emblemY = box.min.y + Math.min(size.y * 0.42, 1.35);
    emblem.position.set(center.x, emblemY, box.max.z + 0.025);
    decalGroup.add(emblem);
  }

  group.add(decalGroup);
  const bundle: FlagDecalBundle = {
    group: decalGroup,
    flutters,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
  group.userData.flagDecalBundle = bundle;
}

/** Pure f(t) sinusoidal wave update for all fluttering cloth flags/ensigns/pennants. */
export function updateFlagDecals(group: THREE.Group, t: number): void {
  const bundle = group.userData.flagDecalBundle as FlagDecalBundle | undefined;
  if (!bundle) return;
  for (let i = 0; i < bundle.flutters.length; i++) {
    const f = bundle.flutters[i];
    const attr = f.geo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < attr.count; v++) {
      const lx = attr.getX(v);
      const u = Math.max(0, Math.min(1, lx / Math.max(0.01, f.width)));
      const wave = Math.sin(u * 6.2 - t * f.speed + f.phase) * f.amp * (0.18 + u * 0.92);
      attr.setZ(v, f.baseZ[v] + wave);
    }
    attr.needsUpdate = true;
  }
}
