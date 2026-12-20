import * as THREE from 'three';

/**
 * Compute & Iron — Procedural Military Camouflage & Weathering Texture Cache
 *
 * Pure deterministic f(seed) Canvas2D textures (zero Math.random()) adding:
 *  - 3-tone military camouflage patches (olive, desert, urban, naval)
 *  - Recessed armor panel seams + corner rivets
 *  - Concrete grime / blast soot / weathered steel streaks
 *
 * All textures are cached by preset key and marked `userData.sharedAsset = true`
 * so individual asset dispose() calls never free shared GPU textures.
 */

export type CamoTextureKind =
  | 'olive_camo'
  | 'desert_camo'
  | 'urban_camo'
  | 'naval_slate'
  | 'concrete_grime'
  | 'steel_plate';

const TEX_CACHE = new Map<CamoTextureKind, THREE.CanvasTexture>();

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const PALETTES: Record<
  CamoTextureKind,
  { base: string; patchA: string; patchB: string; seam: string; rivet: string; grime: string }
> = {
  olive_camo: {
    base: '#9ea894',
    patchA: '#7a876f',
    patchB: '#5c6652',
    seam: 'rgba(11, 17, 23, 0.34)',
    rivet: 'rgba(20, 26, 22, 0.45)',
    grime: 'rgba(24, 20, 14, 0.16)',
  },
  desert_camo: {
    base: '#d8c7a3',
    patchA: '#b89f74',
    patchB: '#8e7750',
    seam: 'rgba(26, 20, 14, 0.30)',
    rivet: 'rgba(40, 30, 18, 0.42)',
    grime: 'rgba(48, 36, 22, 0.15)',
  },
  urban_camo: {
    base: '#b4bac0',
    patchA: '#858d96',
    patchB: '#5a626b',
    seam: 'rgba(11, 17, 23, 0.36)',
    rivet: 'rgba(15, 22, 30, 0.44)',
    grime: 'rgba(18, 22, 26, 0.18)',
  },
  naval_slate: {
    base: '#9aa7b4',
    patchA: '#758594',
    patchB: '#526170',
    seam: 'rgba(10, 18, 26, 0.36)',
    rivet: 'rgba(15, 24, 34, 0.42)',
    grime: 'rgba(20, 32, 42, 0.18)',
  },
  concrete_grime: {
    base: '#c4c6c0',
    patchA: '#a5a8a0',
    patchB: '#83877f',
    seam: 'rgba(18, 20, 22, 0.32)',
    rivet: 'rgba(30, 32, 34, 0.25)',
    grime: 'rgba(22, 20, 16, 0.24)',
  },
  steel_plate: {
    base: '#b8bfc7',
    patchA: '#949ca6',
    patchB: '#6d7682',
    seam: 'rgba(11, 17, 23, 0.42)',
    rivet: 'rgba(14, 18, 24, 0.56)',
    grime: 'rgba(16, 18, 22, 0.22)',
  },
};

function drawOrganicBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  fill: string,
): void {
  const pts = 7;
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const wob = 0.72 + hash01(seed + i * 5.3) * 0.54;
    const px = cx + Math.cos(a) * rx * wob;
    const py = cy + Math.sin(a) * ry * wob;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Returns a cached, tileable 256×256 procedural military camo/weathering CanvasTexture.
 * Designed to be multiplied with MeshToonMaterial.color so existing unit tinting still works.
 */
export function getCamoTexture(kind: CamoTextureKind): THREE.CanvasTexture | null {
  const existing = TEX_CACHE.get(kind);
  if (existing) return existing;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const p = PALETTES[kind];
  const seedBase =
    kind === 'olive_camo'
      ? 11
      : kind === 'desert_camo'
        ? 23
        : kind === 'urban_camo'
          ? 37
          : kind === 'naval_slate'
            ? 53
            : kind === 'concrete_grime'
              ? 71
              : 89;

  // Base coat
  ctx.fillStyle = p.base;
  ctx.fillRect(0, 0, size, size);

  // Camo patches (wrapped across edges for clean tiling)
  const blobCount = kind === 'concrete_grime' ? 12 : 9;
  for (let i = 0; i < blobCount; i++) {
    const cx = hash01(seedBase + i * 3.1) * size;
    const cy = hash01(seedBase + i * 7.7) * size;
    const rx = 28 + hash01(seedBase + i * 11.3) * 44;
    const ry = 18 + hash01(seedBase + i * 13.9) * 32;
    const fill = i % 2 === 0 ? p.patchA : p.patchB;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        drawOrganicBlob(ctx, cx + ox, cy + oy, rx, ry, seedBase + i * 19.7, fill);
      }
    }
  }

  // Armor panel seams (2×2 grid)
  ctx.strokeStyle = p.seam;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(size, 128);
  ctx.moveTo(128, 0);
  ctx.lineTo(128, size);
  ctx.moveTo(0, 2);
  ctx.lineTo(size, 2);
  ctx.moveTo(2, 0);
  ctx.lineTo(2, size);
  ctx.stroke();

  // Corner rivets on each armor panel
  if (kind !== 'concrete_grime') {
    ctx.fillStyle = p.rivet;
    const rivetOff = [10, 118, 138, 246];
    for (const rx of rivetOff) {
      for (const ry of rivetOff) {
        ctx.beginPath();
        ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subtle vertical weathering/grime streaks
  ctx.fillStyle = p.grime;
  for (let s = 0; s < 16; s++) {
    const sx = hash01(seedBase + 100 + s * 4.7) * size;
    const sy = hash01(seedBase + 200 + s * 6.3) * size * 0.4;
    const sw = 3 + hash01(seedBase + 300 + s * 2.9) * 8;
    const sh = 40 + hash01(seedBase + 400 + s * 8.1) * 140;
    ctx.fillRect(sx, sy, sw, sh);
  }

  // Fine surface stipple
  for (let d = 0; d < 180; d++) {
    const dx = hash01(seedBase + 500 + d * 1.37) * size;
    const dy = hash01(seedBase + 600 + d * 2.19) * size;
    ctx.fillStyle = d % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(dx, dy, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  tex.userData = { sharedAsset: true };

  TEX_CACHE.set(kind, tex);
  return tex;
}

/** Pick the most appropriate camo texture from an asset color or domain hint. */
export function inferCamoKindForColor(colorHex: number): CamoTextureKind {
  const r = (colorHex >> 16) & 0xff;
  const g = (colorHex >> 8) & 0xff;
  const b = colorHex & 0xff;
  if (r > g + 18 && g > b + 12) return 'desert_camo';
  if (g >= r && g >= b && r > 60 && b < 110) return 'olive_camo';
  if (b > r + 10 && b >= g) return 'naval_slate';
  return 'urban_camo';
}
