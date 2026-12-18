/**
 * Pure-Vector Action-Packed Zombotron-Style 2D World Rail Engine (`src/engine2d/worldRail.ts`)
 *
 * 100% vector gameplay-style renderer — ZERO external PNG/JPG dependencies:
 *   - Articulated MBT tanks (moving treads, road wheels, turret recoil, muzzle flash, dust tails)
 *   - Animated infantry squads (stride cycle, helmets, rifles, cover stances, tracer bursts)
 *   - Layered vector delta-wing fighter jets (canopy glint, afterburner cone, wingtip contrails, IR flares)
 *   - SAM / MANPADS ridge launchers, curving rocket trails, flak bursts, falling 1,000-lb LGB
 *   - Multi-ring impact blasts, towering smoke plumes, 36 gravity-bouncing debris shards & embers
 *   - Responsive camera framing for BOTH 9:16 (1080×1920) AND 16:9 (1920×1080) viewports
 *   - Deterministic math (zero Math.random(), zero NaN paths), try/catch guard, non-Kargil safe fallback
 */

export interface RailCameraKeyframe {
  t: number;
  x: number;
  y: number;
  zoom: number;
  altitudeNorm: number; // 0 = ground/valley, 0.5 = mid-air/clouds, 1.0 = high altitude/stars
  timeScale: number;
  weaponsHold: boolean;
}

export interface WorldRailOptions {
  narration?: string;
  title?: string;
  subtitle?: string;
  theaterLabel?: string;
  globalT?: number;
  w: number;
  h: number;
}

export function preloadWorldRailAssets(): void {
  // Pure vector engine — no external PNG/JPG images to preload.
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

/** Deterministic pseudo-random [0,1) from integer seed (zero Math.random()). */
function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function lerpHex(a: string, b: string, t: number): string {
  const k = clamp01(t);
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - k) + ((pb >> 16) & 255) * k);
  const g = Math.round(((pa >> 8) & 255) * (1 - k) + ((pb >> 8) & 255) * k);
  const bl = Math.round((pa & 255) * (1 - k) + (pb & 255) * k);
  return `rgb(${r},${g},${bl})`;
}

const TOTAL_DUR = 45.5;

const RAIL_KEYS: RailCameraKeyframe[] = [
  { t: 0.0, x: 520, y: 2340, zoom: 1.0, altitudeNorm: 0.08, timeScale: 1.0, weaponsHold: false },
  { t: 3.5, x: 1080, y: 2220, zoom: 1.04, altitudeNorm: 0.14, timeScale: 1.0, weaponsHold: false },
  { t: 7.5, x: 1860, y: 2040, zoom: 0.96, altitudeNorm: 0.30, timeScale: 0.80, weaponsHold: false },
  { t: 11.5, x: 2560, y: 2140, zoom: 1.02, altitudeNorm: 0.24, timeScale: 0.78, weaponsHold: false },
  { t: 15.5, x: 3680, y: 2380, zoom: 1.02, altitudeNorm: 0.05, timeScale: 1.0, weaponsHold: true },
  { t: 20.5, x: 4060, y: 2360, zoom: 1.0, altitudeNorm: 0.08, timeScale: 1.0, weaponsHold: true },
  { t: 24.5, x: 5040, y: 1540, zoom: 0.94, altitudeNorm: 0.62, timeScale: 0.85, weaponsHold: false },
  { t: 29.0, x: 5860, y: 1620, zoom: 1.02, altitudeNorm: 0.56, timeScale: 0.65, weaponsHold: false },
  { t: 34.0, x: 6640, y: 2100, zoom: 1.04, altitudeNorm: 0.26, timeScale: 0.58, weaponsHold: false },
  { t: 37.3, x: 6740, y: 2200, zoom: 1.12, altitudeNorm: 0.18, timeScale: 0.55, weaponsHold: false },
  { t: 39.8, x: 6820, y: 2180, zoom: 1.0, altitudeNorm: 0.16, timeScale: 0.90, weaponsHold: true },
  { t: 45.5, x: 7520, y: 2220, zoom: 0.95, altitudeNorm: 0.12, timeScale: 1.0, weaponsHold: true },
];

interface CameraSample {
  x: number;
  y: number;
  zoom: number;
  altitudeNorm: number;
  timeScale: number;
  weaponsHold: boolean;
  shakeX: number;
  shakeY: number;
}

function sampleCamera(gt: number): CameraSample {
  const t = Math.max(0, Math.min(TOTAL_DUR, gt));
  let a = RAIL_KEYS[0];
  let b = RAIL_KEYS[RAIL_KEYS.length - 1];
  for (let i = 0; i < RAIL_KEYS.length - 1; i++) {
    if (t >= RAIL_KEYS[i].t && t <= RAIL_KEYS[i + 1].t) {
      a = RAIL_KEYS[i];
      b = RAIL_KEYS[i + 1];
      break;
    }
  }
  const span = Math.max(0.001, b.t - a.t);
  const f = easeInOutCubic((t - a.t) / span);

  // Damped spring camera shake on major hits (SAM burst 10.6s, tank volley 13.8s, LGB impact 37.3s)
  let shakeAmp = 0;
  if (t >= 37.3 && t < 39.4) {
    const dt = t - 37.3;
    shakeAmp += 28 * Math.exp(-dt * 2.8);
  }
  if (t >= 10.6 && t < 11.7) {
    shakeAmp += 14 * Math.exp(-(t - 10.6) * 4.2);
  }
  if (t >= 13.6 && t < 14.5) {
    shakeAmp += 9 * Math.exp(-(t - 13.6) * 5.0);
  }
  if (t >= 3.2 && t < 4.1) {
    shakeAmp += 7 * Math.exp(-(t - 3.2) * 5.5);
  }

  const shakeX = shakeAmp * Math.sin(t * 62.0);
  const shakeY = shakeAmp * 0.72 * Math.cos(t * 78.0);

  return {
    x: lerp(a.x, b.x, f),
    y: lerp(a.y, b.y, f),
    zoom: lerp(a.zoom, b.zoom, f),
    altitudeNorm: lerp(a.altitudeNorm, b.altitudeNorm, f),
    timeScale: lerp(a.timeScale, b.timeScale, f),
    weaponsHold: f < 0.5 ? a.weaponsHold : b.weaponsHold,
    shakeX,
    shakeY,
  };
}

/** Continuous terrain heightfield across the whole 0 -> 8600 world. */
function terrainY(wx: number): number {
  const base = 2580;
  // NH-1A valley floor (0 -> 900)
  if (wx < 900) {
    const slope = Math.sin(wx * 0.004) * 18;
    return base + slope;
  }
  // Stinger Ridge rise (900 -> 1500)
  if (wx < 1500) {
    const u = easeInOutCubic((wx - 900) / 600);
    return base - u * 190 + Math.sin(wx * 0.015) * 16;
  }
  // Jagged valley bowl (1500 -> 3050)
  if (wx < 3050) {
    const bowl = Math.sin(((wx - 1500) / 1550) * Math.PI);
    return 2390 + bowl * 165 + Math.sin(wx * 0.011) * 28 + Math.cos(wx * 0.023) * 14;
  }
  // Drop down to flat Gwalior airfield (3050 -> 3350)
  if (wx < 3350) {
    const u = easeInOutCubic((wx - 3050) / 300);
    return lerp(2390, 2595, u);
  }
  // Flat Gwalior runway & hangar apron (3350 -> 4550)
  if (wx < 4550) {
    return 2595;
  }
  // Steep climb toward Tiger Hill / Pt 5060 (4550 -> 6350)
  if (wx < 6350) {
    const u = easeInOutCubic((wx - 4550) / 1800);
    return lerp(2595, 2400, u) + Math.sin(wx * 0.009) * 32;
  }
  // Pt 5060 bunker plateau (6350 -> 7020)
  if (wx < 7020) {
    const u = (wx - 6350) / 670;
    const peak = Math.sin(u * Math.PI) * 145;
    return 2400 - peak + Math.sin(wx * 0.022) * 10;
  }
  // Dawn victory crest (7020 -> 8600)
  const u = clamp01((wx - 7020) / 1000);
  return lerp(2400, 2320, easeOutCubic(u)) + Math.sin(wx * 0.008) * 24;
}

function terrainSlopeAngle(wx: number): number {
  const y0 = terrainY(wx - 16);
  const y1 = terrainY(wx + 16);
  return Math.atan2(y1 - y0, 32);
}

function isKargilWorld(opts: WorldRailOptions): boolean {
  const hay = `${opts.theaterLabel ?? ''} ${opts.title ?? ''} ${opts.subtitle ?? ''} ${opts.narration ?? ''}`.toUpperCase();
  if (!hay.trim()) return false;
  return (
    hay.includes('KARGIL') ||
    hay.includes('TIGER HILL') ||
    hay.includes('PT 5060') ||
    hay.includes('POINT 5060') ||
    hay.includes('GWALIOR') ||
    hay.includes('NH-1A') ||
    hay.includes('MIRAGE') ||
    hay.includes('STINGER')
  );
}

const SCENE_TIME_ANCHORS: Record<string, number> = {
  GENERAL_MAP_PIN_STRIKE: 0.0,
  TROOP_MARCH_MOBILIZATION: 3.5,
  FIGHTER_WING_FLYPAST: 7.5,
  MANPADS_SHOULDER_LOCK: 11.5,
  EW_SIGNAL_BLACKOUT: 15.5,
  JET_HANGAR_SCRAMBLE: 20.0,
  AIR_RECON_PATROL: 24.5,
  MISSILE_LAUNCH_BARRAGE: 29.0,
  PRECISION_BOMB_RUN: 34.0,
  VICTORY_OR_STALEMATE_MAP: 39.8,
};

function resolveGlobalTime(sceneId: string, localT: number, opts: WorldRailOptions): number {
  if (typeof opts.globalT === 'number' && Number.isFinite(opts.globalT)) {
    return Math.max(0, Math.min(TOTAL_DUR, opts.globalT));
  }
  const anchor = SCENE_TIME_ANCHORS[sceneId] ?? 0;
  return Math.max(0, Math.min(TOTAL_DUR, anchor + Math.max(0, localT)));
}

// ============================================================================
// SKY, PARALLAX MOUNTAINS & ATMOSPHERE (100% VECTOR)
// ============================================================================

function drawSkyAndAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cam: CameraSample,
  gt: number,
): void {
  const dawnMix = clamp01((gt - 38.2) / 5.5);
  const alt = cam.altitudeNorm;

  let topColor = lerpHex('#0c172a', '#03060f', alt);
  let midColor = lerpHex('#1e3352', '#0b1936', alt);
  let botColor = lerpHex('#4d5f78', '#1f365c', alt);

  if (dawnMix > 0) {
    topColor = lerpHex(topColor, '#1a2744', dawnMix);
    midColor = lerpHex(midColor, '#8b4e3c', dawnMix);
    botColor = lerpHex(botColor, '#f4a24c', dawnMix);
  }

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.58, midColor);
  grad.addColorStop(1, botColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle comic halftone / radar horizon glow band
  const sunX = w * (0.76 - dawnMix * 0.14);
  const sunY = h * lerp(0.24, 0.42, dawnMix);
  const glowR = Math.max(w, h) * 0.36;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, glowR);
  if (dawnMix > 0.05) {
    sunGlow.addColorStop(0, `rgba(255, 214, 122, ${0.42 * dawnMix})`);
    sunGlow.addColorStop(0.45, `rgba(244, 130, 56, ${0.22 * dawnMix})`);
    sunGlow.addColorStop(1, 'rgba(244, 130, 56, 0)');
  } else {
    sunGlow.addColorStop(0, 'rgba(180, 210, 255, 0.20)');
    sunGlow.addColorStop(0.5, 'rgba(72, 120, 195, 0.08)');
    sunGlow.addColorStop(1, 'rgba(30, 50, 90, 0)');
  }
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  // Stars at higher altitude / night
  const starAlpha = clamp01(alt * 1.1 + 0.18) * (1 - dawnMix * 0.8);
  if (starAlpha > 0.04) {
    for (let i = 0; i < 64; i++) {
      const sx = ((hash01(i * 11 + 3) * w * 1.6 - cam.x * 0.04) % w + w) % w;
      const sy = hash01(i * 17 + 9) * h * 0.56;
      const twinkle = 0.55 + 0.45 * Math.sin(gt * 3.1 + i * 2.1);
      const r = 1.0 + hash01(i * 23) * 1.8;
      ctx.fillStyle = `rgba(235, 244, 255, ${(starAlpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Stylized graphic mountain ridges (3 depth layers, pure vector with crisp rim light)
  const layers = [
    { parallax: 0.12, baseH: h * 0.52, amp: h * 0.16, freq: 0.0028, fill: dawnMix > 0.2 ? lerpHex('#24344d', '#543b49', dawnMix) : '#182840', rim: dawnMix > 0.2 ? 'rgba(255,190,120,0.28)' : 'rgba(130,175,230,0.18)', seed: 1 },
    { parallax: 0.24, baseH: h * 0.61, amp: h * 0.14, freq: 0.0044, fill: dawnMix > 0.2 ? lerpHex('#1c2a40', '#3f2e3b', dawnMix) : '#122036', rim: dawnMix > 0.2 ? 'rgba(255,166,94,0.34)' : 'rgba(120,165,220,0.22)', seed: 7 },
    { parallax: 0.40, baseH: h * 0.69, amp: h * 0.11, freq: 0.0068, fill: '#0e192a', rim: 'rgba(110,165,225,0.24)', seed: 19 },
  ];

  for (const ly of layers) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    const step = 36;
    for (let sx = 0; sx <= w + step; sx += step) {
      const wx = sx + cam.x * ly.parallax;
      const n =
        Math.sin(wx * ly.freq + ly.seed) * 0.55 +
        Math.cos(wx * ly.freq * 2.13 + ly.seed * 1.7) * 0.30 +
        Math.abs(Math.sin(wx * ly.freq * 3.4 + ly.seed)) * 0.15;
      const ry = ly.baseH - n * ly.amp + (cam.y - 2200) * ly.parallax * 0.18;
      ctx.lineTo(sx, ry);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = ly.fill;
    ctx.fill();

    // Rim highlight stroke along ridge crest
    ctx.strokeStyle = ly.rim;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Crisp cel-shaded snow cap triangles on distant peaks
    ctx.fillStyle = dawnMix > 0.2 ? `rgba(255, 224, 190, ${0.14 + 0.16 * dawnMix})` : 'rgba(210, 228, 250, 0.10)';
    for (let sx = 40; sx < w; sx += 160) {
      const wx = sx + cam.x * ly.parallax;
      const n =
        Math.sin(wx * ly.freq + ly.seed) * 0.55 +
        Math.cos(wx * ly.freq * 2.13 + ly.seed * 1.7) * 0.30 +
        Math.abs(Math.sin(wx * ly.freq * 3.4 + ly.seed)) * 0.15;
      if (n > 0.42) {
        const py = ly.baseH - n * ly.amp + (cam.y - 2200) * ly.parallax * 0.18;
        ctx.beginPath();
        ctx.moveTo(sx, py);
        ctx.lineTo(sx - 28, py + 42);
        ctx.lineTo(sx + 6, py + 28);
        ctx.lineTo(sx + 26, py + 44);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Drifting stylized cloud bands
  ctx.fillStyle = dawnMix > 0.3 ? 'rgba(255, 200, 145, 0.14)' : 'rgba(180, 210, 245, 0.08)';
  for (let i = 0; i < 9; i++) {
    const cx = (((hash01(i * 31) * (w + 600) - cam.x * 0.28 - gt * (16 + i * 3)) % (w + 600)) + (w + 600)) % (w + 600) - 300;
    const cy = h * (0.14 + hash01(i * 47) * 0.38);
    const cw = 150 + hash01(i * 53) * 180;
    const ch = 18 + hash01(i * 61) * 16;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cw, ch, ch * 0.5);
    ctx.fill();
  }

  // Diagonal wind-blown snow / dust streaks
  ctx.strokeStyle = 'rgba(220, 238, 255, 0.20)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 34; i++) {
    const x = (((hash01(i * 19 + 5) * w - gt * 190 - cam.x * 0.45) % w) + w) % w;
    const y = (((hash01(i * 29 + 11) * h + gt * 115) % h) + h) % h;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 10, y + 7);
  }
  ctx.stroke();
}

// ============================================================================
// VECTOR GAMEPLAY ACTORS (BORDERLANDS / COMIC-INK STYLE)
// ============================================================================

const INK = '#0a0f18';

function drawWorldTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  accent: string,
  size = 20,
): void {
  ctx.save();
  ctx.font = `900 ${size}px "Inter", system-ui, sans-serif`;
  const tw = ctx.measureText(text).width;
  const padX = 12;
  const boxW = tw + padX * 2;
  const boxH = size + 12;
  ctx.fillStyle = 'rgba(8, 13, 24, 0.86)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x - boxW * 0.5, y - boxH * 0.5, boxW, boxH, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  ctx.restore();
}

/** Multi-ring gameplay blast with hot core, billowing smoke, and gravity debris shards. */
function drawExplosion(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  age: number,
  scale = 1.0,
  seed = 1,
): void {
  if (age < 0 || age > 2.4) return;
  const p = clamp01(age / 0.55);
  const fade = clamp01(1 - age / 2.2);

  // Expanding shockwave rings
  for (let r = 0; r < 2; r++) {
    const rp = clamp01((age - r * 0.08) / 0.65);
    if (rp > 0 && rp < 1) {
      ctx.save();
      ctx.strokeStyle = r === 0 ? `rgba(255, 245, 196, ${(1 - rp) * 0.9})` : `rgba(251, 146, 60, ${(1 - rp) * 0.7})`;
      ctx.lineWidth = (8 - r * 3) * (1 - rp) * scale;
      ctx.beginPath();
      ctx.arc(x, y, (28 + rp * 190) * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Dark comic smoke puffs billowing upward
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + hash01(seed + i * 7) * 0.6;
    const dist = (18 + easeOutCubic(p) * (72 + hash01(seed + i * 13) * 58)) * scale;
    const px = x + Math.cos(a) * dist * 0.85;
    const py = y + Math.sin(a) * dist * 0.45 - age * (48 + i * 8) * scale;
    const pr = (22 + hash01(seed + i * 19) * 26) * (0.65 + p * 0.7) * scale;
    ctx.fillStyle = i % 2 === 0 ? `rgba(28, 32, 42, ${fade * 0.82})` : `rgba(54, 48, 44, ${fade * 0.72})`;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fiery outer bloom + white-hot core
  const fireFade = clamp01(1 - age / 0.78);
  if (fireFade > 0.02) {
    const rad = (58 + easeOutCubic(p) * 95) * scale;
    const fg = ctx.createRadialGradient(x, y, 4, x, y, rad);
    fg.addColorStop(0, `rgba(255, 255, 232, ${fireFade})`);
    fg.addColorStop(0.28, `rgba(255, 198, 56, ${fireFade * 0.96})`);
    fg.addColorStop(0.62, `rgba(234, 88, 12, ${fireFade * 0.75})`);
    fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tumbling gravity debris shards & glowing embers
  const shardCount = Math.round(14 * scale);
  for (let i = 0; i < shardCount; i++) {
    const ang = -Math.PI * (0.12 + hash01(seed * 5 + i * 11) * 0.76);
    const spd = (240 + hash01(seed * 9 + i * 17) * 340) * scale;
    const vx = Math.cos(ang) * spd;
    const vy = Math.sin(ang) * spd;
    const sx = x + vx * age;
    const sy = y + vy * age + 420 * age * age;
    const alpha = clamp01(1 - age / 1.9);
    const size = (4 + hash01(i * 23) * 6) * scale;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(age * (8 + i) * (i % 2 === 0 ? 1 : -1));
    ctx.fillStyle = i % 3 === 0 ? `rgba(255, 180, 50, ${alpha})` : `rgba(26, 32, 44, ${alpha})`;
    ctx.fillRect(-size * 0.6, -size * 0.4, size * 1.2, size * 0.8);
    ctx.restore();
  }
}

/** Articulated vector MBT Tank with moving track treads, road wheels, turret recoil & muzzle flash. */
function drawTank(
  ctx: CanvasRenderingContext2D,
  wx: number,
  gt: number,
  opts: {
    facing?: 1 | -1;
    turretAngle?: number;
    faction?: 'IN' | 'PK';
    moving?: boolean;
    firePeriod?: number;
    fireOffset?: number;
    scale?: number;
  } = {},
): { muzzleX: number; muzzleY: number; firing: boolean; fireAge: number } {
  const facing = opts.facing ?? 1;
  const wy = terrainY(wx);
  const slope = terrainSlopeAngle(wx);
  const s = opts.scale ?? 1.0;
  const faction = opts.faction ?? 'IN';
  const bodyColor = faction === 'IN' ? '#4a6b48' : '#6e6348';
  const darkArmor = faction === 'IN' ? '#2e452e' : '#4a4230';
  const accent = faction === 'IN' ? '#ff9933' : '#34d399';

  const firePeriod = opts.firePeriod ?? 0;
  const fireOffset = opts.fireOffset ?? 0;
  let fireAge = 999;
  if (firePeriod > 0) {
    fireAge = ((gt + fireOffset) % firePeriod + firePeriod) % firePeriod;
  }
  const firing = fireAge < 0.16;
  const recoil = fireAge < 0.35 ? 10 * Math.exp(-fireAge * 11) : 0;

  // Ground dust kick while moving
  if (opts.moving) {
    for (let i = 0; i < 4; i++) {
      const dp = ((gt * 2.2 + i * 0.25) % 1);
      const dx = wx - facing * (54 + dp * 62) * s;
      const dy = wy - (6 + dp * 22) * s;
      ctx.fillStyle = `rgba(182, 168, 148, ${(1 - dp) * 0.42})`;
      ctx.beginPath();
      ctx.arc(dx, dy, (10 + dp * 18) * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(slope);
  ctx.scale(facing * s, s);

  // Contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 66, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Track housing
  ctx.fillStyle = '#181e28';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-56, -24, 112, 24, 12);
  ctx.fill();
  ctx.stroke();

  // Animated road wheels
  const wheelSpin = opts.moving ? gt * 9.5 : 0;
  for (let i = 0; i < 5; i++) {
    const wheelX = -38 + i * 19;
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wheelX, -11, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotating hub spoke
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wheelX + Math.cos(wheelSpin) * 5, -11 + Math.sin(wheelSpin) * 5);
    ctx.lineTo(wheelX - Math.cos(wheelSpin) * 5, -11 - Math.sin(wheelSpin) * 5);
    ctx.stroke();
  }

  // Armored lower hull & side skirt
  ctx.fillStyle = darkArmor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-58, -22);
  ctx.lineTo(-48, -38);
  ctx.lineTo(44, -38);
  ctx.lineTo(62, -24);
  ctx.lineTo(54, -18);
  ctx.lineTo(-54, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Upper hull armor plate highlight
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.moveTo(-48, -38);
  ctx.lineTo(42, -38);
  ctx.lineTo(56, -26);
  ctx.lineTo(-42, -26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Faction tactical stripe
  ctx.fillStyle = accent;
  ctx.fillRect(-10, -34, 18, 6);

  // Headlight glow beam
  const beam = ctx.createLinearGradient(58, -30, 175, -16);
  beam.addColorStop(0, 'rgba(255, 244, 180, 0.34)');
  beam.addColorStop(1, 'rgba(255, 244, 180, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(58, -30);
  ctx.lineTo(175, -52);
  ctx.lineTo(175, 4);
  ctx.lineTo(58, -24);
  ctx.closePath();
  ctx.fill();

  // Turret + recoiling cannon barrel
  const turretAng = opts.turretAngle ?? -0.10;
  ctx.save();
  ctx.translate(-4, -44);

  // Cannon barrel
  ctx.save();
  ctx.rotate(turretAng);
  ctx.translate(-recoil, 0);
  ctx.fillStyle = '#3b4a3e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.fillRect(18, -5, 58, 9);
  ctx.strokeRect(18, -5, 58, 9);
  // Muzzle brake
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(72, -7.5, 11, 14);
  ctx.strokeRect(72, -7.5, 11, 14);

  // Muzzle flash cone when firing
  if (firing) {
    const mf = 1 - fireAge / 0.16;
    const fg = ctx.createRadialGradient(88, 0, 2, 108, 0, 44 * mf + 16);
    fg.addColorStop(0, '#ffffff');
    fg.addColorStop(0.4, '#fde047');
    fg.addColorStop(0.8, 'rgba(249, 115, 22, 0.8)');
    fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(106, 0, 46 * mf + 18, 22 * mf + 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Turret dome
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-28, 6);
  ctx.lineTo(-20, -14);
  ctx.lineTo(18, -14);
  ctx.lineTo(30, -4);
  ctx.lineTo(26, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Whip antenna
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-22, -14);
  ctx.lineTo(-28 - Math.sin(gt * 6) * 3, -46);
  ctx.stroke();

  // Commander cupola hatch
  ctx.fillStyle = darkArmor;
  ctx.fillRect(-10, -20, 14, 6);
  ctx.strokeRect(-10, -20, 14, 6);

  ctx.restore();
  ctx.restore();

  // World muzzle coordinates (approximate for shell arcs)
  const localMuzzleX = Math.cos(turretAng) * 80 - 4;
  const localMuzzleY = Math.sin(turretAng) * 80 - 44;
  const muzzleX = wx + facing * s * (localMuzzleX * Math.cos(slope) - localMuzzleY * Math.sin(slope));
  const muzzleY = wy + s * (localMuzzleX * Math.sin(slope) + localMuzzleY * Math.cos(slope));

  return { muzzleX, muzzleY, firing, fireAge };
}

/** Articulated vector soldier with stride animation, helmet, rifle, and muzzle flash. */
function drawSoldier(
  ctx: CanvasRenderingContext2D,
  wx: number,
  gt: number,
  opts: {
    facing?: 1 | -1;
    faction?: 'IN' | 'PK';
    moving?: boolean;
    firing?: boolean;
    phase?: number;
    scale?: number;
    aimAngle?: number;
  } = {},
): void {
  const wy = terrainY(wx);
  const facing = opts.facing ?? 1;
  const s = opts.scale ?? 1.0;
  const faction = opts.faction ?? 'IN';
  const uniform = faction === 'IN' ? '#52734d' : '#7a6c50';
  const helmet = faction === 'IN' ? '#364f33' : '#524936';
  const phase = (opts.phase ?? 0) + gt * (opts.moving ? 9.2 : 1.5);
  const stride = opts.moving ? Math.sin(phase) : 0;
  const bob = opts.moving ? Math.abs(Math.cos(phase)) * 3.5 : 0;

  ctx.save();
  ctx.translate(wx, wy);
  ctx.scale(facing * s, s);

  // Contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 11, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -18 - bob);
  ctx.lineTo(-stride * 9, -2);
  ctx.moveTo(0, -18 - bob);
  ctx.lineTo(stride * 9, -2);
  ctx.stroke();

  ctx.strokeStyle = uniform;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(0, -18 - bob);
  ctx.lineTo(-stride * 9, -3);
  ctx.moveTo(0, -18 - bob);
  ctx.lineTo(stride * 9, -3);
  ctx.stroke();

  // Backpack
  ctx.fillStyle = '#2d3748';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillRect(-10, -34 - bob, 7, 13);
  ctx.strokeRect(-10, -34 - bob, 7, 13);

  // Torso
  ctx.fillStyle = uniform;
  ctx.beginPath();
  ctx.roundRect(-6, -36 - bob, 12, 19, 3);
  ctx.fill();
  ctx.stroke();

  // Helmeted head
  ctx.fillStyle = '#d6b496';
  ctx.beginPath();
  ctx.arc(1, -43 - bob, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = helmet;
  ctx.beginPath();
  ctx.arc(0, -45 - bob, 7.2, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rifle + arms
  ctx.save();
  ctx.translate(2, -31 - bob);
  ctx.rotate(opts.aimAngle ?? (opts.firing ? -0.14 : -0.05));
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-4, -2, 26, 4.2);
  ctx.strokeRect(-4, -2, 26, 4.2);

  if (opts.firing && Math.sin(gt * 38 + (opts.phase ?? 0)) > 0.35) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(36, -6);
    ctx.lineTo(31, 0);
    ctx.lineTo(36, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

/** Articulated vector fighter jet with cel-shaded hull, glowing afterburner, canopy & flares. */
function drawFighterJet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  gt: number,
  opts: {
    scale?: number;
    color?: string;
    accent?: string;
    afterburner?: number;
    releaseFlare?: boolean;
  } = {},
): void {
  const s = opts.scale ?? 1.0;
  const hull = opts.color ?? '#94a3b8';
  const accent = opts.accent ?? '#ff9933';
  const ab = opts.afterburner ?? 1.0;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(s, s);

  // Afterburner flame plume
  if (ab > 0.05) {
    const flicker = 0.85 + 0.25 * Math.sin(gt * 62.0);
    const len = 58 * ab * flicker;
    const fg = ctx.createLinearGradient(-46, 0, -46 - len, 0);
    fg.addColorStop(0, '#ffffff');
    fg.addColorStop(0.28, '#fde047');
    fg.addColorStop(0.65, '#f97316');
    fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-42, -8);
    ctx.lineTo(-46 - len, 0);
    ctx.lineTo(-42, 8);
    ctx.closePath();
    ctx.fill();
  }

  // Swept delta wings (under-layer)
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-36, 0);
  ctx.lineTo(12, -4);
  ctx.lineTo(-28, -28);
  ctx.lineTo(-42, -26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fuselage main body
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(64, 2);
  ctx.lineTo(36, -9);
  ctx.lineTo(-40, -11);
  ctx.lineTo(-48, -6);
  ctx.lineTo(-48, 8);
  ctx.lineTo(-34, 11);
  ctx.lineTo(32, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Belly dark shadow band
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.moveTo(58, 3);
  ctx.lineTo(30, 9);
  ctx.lineTo(-38, 10);
  ctx.lineTo(-46, 7);
  ctx.lineTo(-46, 2);
  ctx.closePath();
  ctx.fill();

  // Vertical tail fin
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-18, -10);
  ctx.lineTo(-42, -34);
  ctx.lineTo(-48, -32);
  ctx.lineTo(-40, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Faction roundel / flash stripe
  ctx.fillStyle = accent;
  ctx.fillRect(-40, -24, 10, 5);
  ctx.beginPath();
  ctx.arc(8, 2, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Bubble canopy with specular glint
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.moveTo(32, -8);
  ctx.quadraticCurveTo(18, -20, 0, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(22, -12);
  ctx.lineTo(10, -13);
  ctx.stroke();

  // Exhaust nozzle
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-50, -7, 8, 14);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(-50, -7, 8, 14);

  // Underwing missile pod
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-4, 11, 24, 4);
  ctx.strokeRect(-4, 11, 24, 4);

  ctx.restore();
}

/** Contrail ribbon from deterministic position evaluator. */
function drawContrailRibbon(
  ctx: CanvasRenderingContext2D,
  gt: number,
  evalPos: (time: number) => { x: number; y: number },
  duration = 1.6,
  color = 'rgba(235, 246, 255, 0.55)',
  width = 7,
): void {
  const samples = 20;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < samples - 1; i++) {
    const f0 = i / (samples - 1);
    const f1 = (i + 1) / (samples - 1);
    const p0 = evalPos(gt - duration * (1 - f0));
    const p1 = evalPos(gt - duration * (1 - f1));
    ctx.strokeStyle = color;
    ctx.globalAlpha = f1 * 0.72;
    ctx.lineWidth = width * (0.25 + f1 * 0.85);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Glowing tracer streak between two points. */
function drawTracer(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  progress: number,
  color = '#fde047',
): void {
  const p = clamp01(progress);
  const tail = clamp01(p - 0.18);
  const tx = lerp(x0, x1, tail);
  const ty = lerp(y0, y1, tail);
  const hx = lerp(x0, x1, p);
  const hy = lerp(y0, y1, p);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(hx, hy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ============================================================================
// MAIN CONTINUOUS WORLD DRAW PASS
// ============================================================================

function drawTerrainAndProps(ctx: CanvasRenderingContext2D, cam: CameraSample, gt: number): void {
  const startX = Math.max(-400, Math.floor((cam.x - 1800) / 30) * 30);
  const endX = Math.min(8600, Math.ceil((cam.x + 1800) / 30) * 30);

  // Main rocky terrain body
  ctx.beginPath();
  ctx.moveTo(startX, 3400);
  for (let wx = startX; wx <= endX; wx += 30) {
    ctx.lineTo(wx, terrainY(wx));
  }
  ctx.lineTo(endX, 3400);
  ctx.closePath();

  const tg = ctx.createLinearGradient(0, 2240, 0, 2900);
  tg.addColorStop(0, '#475569');
  tg.addColorStop(0.28, '#283447');
  tg.addColorStop(1, '#0b111d');
  ctx.fillStyle = tg;
  ctx.fill();

  // Thick comic ink surface contour
  ctx.beginPath();
  for (let wx = startX; wx <= endX; wx += 30) {
    if (wx === startX) ctx.moveTo(wx, terrainY(wx));
    else ctx.lineTo(wx, terrainY(wx));
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.stroke();

  // Snow/road top highlight strip
  ctx.beginPath();
  for (let wx = startX; wx <= endX; wx += 30) {
    if (wx === startX) ctx.moveTo(wx, terrainY(wx) + 3);
    else ctx.lineTo(wx, terrainY(wx) + 3);
  }
  ctx.strokeStyle = 'rgba(226, 238, 252, 0.48)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Procedural rock facet hatching for comic depth
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.lineWidth = 2.5;
  for (let wx = startX; wx <= endX; wx += 110) {
    const ty = terrainY(wx);
    ctx.beginPath();
    ctx.moveTo(wx, ty + 14);
    ctx.lineTo(wx - 22, ty + 52);
    ctx.lineTo(wx + 12, ty + 90);
    ctx.stroke();
  }

  // Zone 1 NH-1A dashed highway stripes (0 -> 880)
  if (endX > -100 && startX < 920) {
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.setLineDash([28, 26]);
    ctx.beginPath();
    for (let wx = 0; wx <= 880; wx += 40) {
      if (wx === 0) ctx.moveTo(wx, terrainY(wx) + 12);
      else ctx.lineTo(wx, terrainY(wx) + 12);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Zone 3 Gwalior Concrete Runway Markings (3350 -> 4550)
  if (endX > 3300 && startX < 4600) {
    ctx.save();
    ctx.fillStyle = '#334155';
    ctx.fillRect(3350, 2595, 1200, 28);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.setLineDash([36, 30]);
    ctx.beginPath();
    ctx.moveTo(3390, 2608);
    ctx.lineTo(4510, 2608);
    ctx.stroke();
    ctx.restore();

    // Steel hangar bay structure (3540 -> 4020)
    const hy = 2595 - 320;
    ctx.save();
    ctx.fillStyle = '#182235';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(3540, 2595);
    ctx.lineTo(3540, hy + 50);
    ctx.lineTo(3780, hy);
    ctx.lineTo(4020, hy + 50);
    ctx.lineTo(4020, 2595);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Warm glowing amber hangar interior light pools
    for (let lx = 3630; lx <= 3930; lx += 150) {
      const lg = ctx.createRadialGradient(lx, hy + 80, 6, lx, hy + 190, 175);
      lg.addColorStop(0, 'rgba(255, 204, 102, 0.50)');
      lg.addColorStop(1, 'rgba(255, 204, 102, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(lx - 175, hy + 60, 350, 260);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(lx - 18, hy + 72, 36, 8);
    }

    // Rotating radar dish tower
    const rx = 4140;
    const ry = 2595;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(rx - 22, ry);
    ctx.lineTo(rx, ry - 150);
    ctx.lineTo(rx + 22, ry);
    ctx.stroke();
    const dishW = Math.cos(gt * 2.2) * 34;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(rx - dishW, ry - 160);
    ctx.quadraticCurveTo(rx, ry - 178, rx + dishW, ry - 160);
    ctx.stroke();
    ctx.restore();
  }

  // Zone 5 Pt 5060 Reinforced Bunker (around x = 6740)
  if (endX > 6400 && startX < 7100) {
    const bx = 6740;
    const by = terrainY(bx);
    const destroyed = gt >= 37.3;

    ctx.save();
    if (!destroyed) {
      // Concrete bunker + sandbags
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx - 76, by + 6);
      ctx.lineTo(bx - 64, by - 56);
      ctx.lineTo(bx + 64, by - 56);
      ctx.lineTo(bx + 76, by + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing bunker firing slit
      ctx.fillStyle = Math.sin(gt * 22) > 0.2 ? '#f97316' : '#1e293b';
      ctx.fillRect(bx - 42, by - 38, 48, 12);

      // Antenna mast
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(bx + 36, by - 56);
      ctx.lineTo(bx + 36, by - 118);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(bx + 36, by - 118, 4 + Math.sin(gt * 9) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Smoking rubble crater after LGB impact
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx - 88, by + 6);
      ctx.lineTo(bx - 48, by - 16);
      ctx.lineTo(bx - 12, by + 8);
      ctx.lineTo(bx + 34, by - 20);
      ctx.lineTo(bx + 86, by + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Rising dark smoke plume
      for (let i = 0; i < 6; i++) {
        const sp = ((gt * 0.55 + i * 0.17) % 1);
        ctx.fillStyle = `rgba(36, 42, 54, ${(1 - sp) * 0.55})`;
        ctx.beginPath();
        ctx.arc(bx + Math.sin(gt * 2 + i) * 18 + sp * 35, by - 24 - sp * 210, 22 + sp * 46, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawAllActionEntities(ctx: CanvasRenderingContext2D, gt: number): void {
  // ========================================================================
  // ZONE 1: NH-1A ARMORED CONVOY PUSH (0 -> 10s)
  // ========================================================================
  const leadTankX = 240 + Math.min(gt, 9.5) * 62;
  const trailTankX = leadTankX - 185;
  const tank1 = drawTank(ctx, leadTankX, gt, {
    facing: 1,
    turretAngle: -0.18,
    faction: 'IN',
    moving: gt < 9.5,
    firePeriod: 3.4,
    fireOffset: 0.2,
    scale: 1.05,
  });
  drawTank(ctx, trailTankX, gt, {
    facing: 1,
    turretAngle: -0.14,
    faction: 'IN',
    moving: gt < 9.5,
    firePeriod: 3.9,
    fireOffset: 1.7,
    scale: 0.96,
  });

  // Tank shell arc from lead tank toward ridge
  if (tank1.fireAge < 1.05) {
    const sp = tank1.fireAge / 0.72;
    if (sp <= 1) {
      drawTracer(ctx, tank1.muzzleX, tank1.muzzleY, 1280, terrainY(1280) - 34, sp, '#fde047');
    } else {
      drawExplosion(ctx, 1280, terrainY(1280) - 24, tank1.fireAge - 0.72, 0.78, 11);
    }
  }

  // Marching infantry squad beside convoy
  for (let i = 0; i < 6; i++) {
    const sx = 120 + i * 54 + Math.min(gt, 10) * 58;
    drawSoldier(ctx, sx, gt, {
      facing: 1,
      faction: 'IN',
      moving: gt < 10,
      firing: gt > 1.8 && i % 2 === 0,
      phase: i * 1.1,
      scale: 1.0,
    });
  }

  drawWorldTag(ctx, 480, terrainY(480) - 115, 'NH-1A · 10,000 FT CONVOY', '#38bdf8', 20);
  drawWorldTag(ctx, 1190, terrainY(1190) - 140, '18,000 FT PEAKS', '#ef4444', 20);

  // ========================================================================
  // ZONE 2: AIR AMBUSH, STINGER SAMs, FLARES & RIDGE FIREFIGHT (6 -> 16s)
  // ========================================================================
  const samX = 2480;
  const samY = terrainY(samX);
  // Enemy ridge defenders + SAM launcher
  drawTank(ctx, 2660, gt, {
    facing: -1,
    turretAngle: -0.15,
    faction: 'PK',
    moving: false,
    firePeriod: 3.1,
    fireOffset: 0.9,
    scale: 0.96,
  });
  for (let i = 0; i < 4; i++) {
    drawSoldier(ctx, 2410 + i * 48, gt, {
      facing: -1,
      faction: 'PK',
      moving: false,
      firing: gt > 7.0 && gt < 15.8,
      phase: i * 0.9,
      aimAngle: -0.35,
    });
  }

  // Friendly Indian jets swooping across the valley bowl with contrails & flares
  const evalJet1 = (time: number) => {
    const u = (time - 6.0) / 9.2;
    return {
      x: 1180 + u * 2120,
      y: 1840 - Math.sin(u * Math.PI) * 195 + Math.cos(u * Math.PI * 2) * 35,
    };
  };
  const evalJet2 = (time: number) => {
    const u = (time - 6.8) / 9.2;
    return {
      x: 1080 + u * 2080,
      y: 1940 - Math.sin(u * Math.PI) * 155,
    };
  };

  if (gt >= 5.5 && gt <= 16.2) {
    drawContrailRibbon(ctx, gt, evalJet1, 1.4, 'rgba(241, 245, 249, 0.65)', 8);
    drawContrailRibbon(ctx, gt, evalJet2, 1.4, 'rgba(241, 245, 249, 0.50)', 6);

    const j1 = evalJet1(gt);
    const j1n = evalJet1(gt + 0.05);
    const ang1 = Math.atan2(j1n.y - j1.y, j1n.x - j1.x);
    drawFighterJet(ctx, j1.x, j1.y, ang1, gt, { scale: 1.05, accent: '#ff9933', afterburner: 1.15 });

    const j2 = evalJet2(gt);
    const j2n = evalJet2(gt + 0.05);
    const ang2 = Math.atan2(j2n.y - j2.y, j2n.x - j2.x);
    drawFighterJet(ctx, j2.x, j2.y, ang2, gt, { scale: 0.92, accent: '#ff9933', afterburner: 1.0 });

    // Bright IR flares trailing behind lead jet
    if (gt > 9.0 && gt < 12.6) {
      for (let f = 0; f < 5; f++) {
        const ft = gt - (9.2 + f * 0.28);
        if (ft > 0 && ft < 1.2) {
          const fp = evalJet1(9.2 + f * 0.28);
          const fx = fp.x - ft * 50;
          const fy = fp.y + ft * 165;
          ctx.fillStyle = `rgba(255, 232, 120, ${clamp01(1 - ft / 1.2)})`;
          ctx.beginPath();
          ctx.arc(fx, fy, 10 + ft * 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Rising Stinger SAM rocket from ridge toward lead jet + intercept blast
  if (gt >= 9.0 && gt <= 12.4) {
    const mt = clamp01((gt - 9.0) / 1.6);
    const target = evalJet1(10.6);
    const mx = lerp(samX, target.x - 16, easeInOutCubic(mt));
    const my = lerp(samY - 36, target.y + 18, easeOutCubic(mt)) - Math.sin(mt * Math.PI) * 90;

    // Rocket smoke trail
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(samX, samY - 36);
    ctx.quadraticCurveTo((samX + mx) * 0.5, (samY + my) * 0.5 - 60, mx, my);
    ctx.stroke();
    ctx.restore();

    if (mt < 1) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawExplosion(ctx, target.x - 16, target.y + 18, gt - 10.6, 1.15, 33);
    }
  }

  // Exchange of bright tracer bursts across the valley bowl
  if (gt >= 7.0 && gt <= 15.8) {
    for (let i = 0; i < 4; i++) {
      const tp = ((gt * 1.9 + i * 0.31) % 1);
      drawTracer(ctx, 2440, samY - 30, 1820 + i * 90, 2040 - i * 40, tp, '#fb923c');
    }
    const tankRetal = ((gt * 0.8) % 1);
    drawTracer(ctx, 1780, terrainY(1780) - 42, 2650, terrainY(2650) - 34, tankRetal, '#38bdf8');
  }

  // ========================================================================
  // ZONE 3: GWALIOR HANGAR SCRAMBLE & MIRAGE LAUNCH (15.5 -> 25s)
  // ========================================================================
  // Ground crew waving orange wands
  for (let i = 0; i < 3; i++) {
    drawSoldier(ctx, 3920 + i * 68, gt, { facing: 1, faction: 'IN', moving: false, scale: 0.96, phase: i * 1.4 });
  }
  const roll = clamp01((gt - 19.6) / 4.2);
  const gJetX = 3740 + easeInOutCubic(roll) * 1450;
  const gJetY = 2595 - 38 - Math.pow(roll, 2.5) * 620;
  const gJetAng = -Math.pow(roll, 1.7) * 0.34;
  if (gt >= 15.0 && gt <= 25.5) {
    drawFighterJet(ctx, gJetX, gJetY, gJetAng, gt, {
      scale: 1.12,
      color: '#cbd5e1',
      accent: '#38bdf8',
      afterburner: roll > 0.1 ? 0.8 + roll * 0.7 : 0.2,
    });
    drawWorldTag(ctx, 3780, 2210, 'GWALIOR · MIRAGE 2000 SCRAMBLE', '#38bdf8', 20);
  }

  // ========================================================================
  // ZONE 4: HIGH-ALTITUDE LASER LOCK & FLAK (24 -> 34.5s)
  // ========================================================================
  const evalStrike1 = (time: number) => {
    const u = (time - 24.0) / 10.6;
    return {
      x: 4540 + u * 2380,
      y: 1460 + Math.pow(Math.max(0, u), 1.55) * 390,
    };
  };
  const evalStrike2 = (time: number) => {
    const u = (time - 24.6) / 10.6;
    return {
      x: 4380 + u * 2360,
      y: 1580 + Math.pow(Math.max(0, u), 1.5) * 360,
    };
  };
  if (gt >= 23.5 && gt <= 35.8) {
    drawContrailRibbon(ctx, gt, evalStrike1, 1.8, 'rgba(241, 245, 249, 0.70)', 9);
    drawContrailRibbon(ctx, gt, evalStrike2, 1.6, 'rgba(241, 245, 249, 0.52)', 7);

    const s1 = evalStrike1(gt);
    const s1n = evalStrike1(gt + 0.05);
    drawFighterJet(ctx, s1.x, s1.y, Math.atan2(s1n.y - s1.y, s1n.x - s1.x), gt, {
      scale: 1.08,
      color: '#cbd5e1',
      accent: '#ff9933',
      afterburner: 1.1,
    });
    const s2 = evalStrike2(gt);
    const s2n = evalStrike2(gt + 0.05);
    drawFighterJet(ctx, s2.x, s2.y, Math.atan2(s2n.y - s2.y, s2n.x - s2.x), gt, {
      scale: 0.94,
      color: '#94a3b8',
      accent: '#ff9933',
      afterburner: 0.95,
    });

    // Flak bursts around high-altitude corridor
    for (let f = 0; f < 4; f++) {
      const fAge = gt - (26.2 + f * 1.45);
      if (fAge > 0 && fAge < 1.8) {
        drawExplosion(ctx, 5150 + f * 320, 1520 + (f % 2) * 165, fAge, 0.72, 70 + f * 5);
      }
    }

    // Glowing cyan/green laser designator beam locking onto Pt 5060 bunker
    if (gt >= 31.4 && gt <= 37.3) {
      const bx = 6740;
      const by = terrainY(bx) - 42;
      ctx.save();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.moveTo(s1.x + 12, s1.y + 12);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // Pulsing target lock reticle on bunker
      const pulse = 1 + Math.sin(gt * 18) * 0.22;
      ctx.setLineDash([]);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(bx, by, 26 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ========================================================================
  // ZONE 5: PT 5060 ASSAULT, FALLING 1,000-LB LGB & IMPACT (34 -> 40s)
  // ========================================================================
  const bx = 6740;
  const by = terrainY(bx) - 34;

  // Friendly infantry climbing slope toward bunker
  for (let i = 0; i < 4; i++) {
    const sx = 6400 + i * 52 + clamp01((gt - 33.0) / 8.0) * 120;
    drawSoldier(ctx, sx, gt, {
      facing: 1,
      faction: 'IN',
      moving: gt > 33.0 && gt < 37.0,
      firing: gt > 34.0 && gt < 37.2,
      phase: i * 1.2,
    });
  }

  // Live falling 1,000-lb LGB bomb
  if (gt >= 34.2 && gt < 37.3) {
    const bp = clamp01((gt - 34.2) / 3.1);
    const bombX = lerp(6320, bx, easeInOutCubic(bp));
    const bombY = lerp(1760, by, bp * bp);
    ctx.save();
    ctx.translate(bombX, bombY);
    ctx.rotate(Math.atan2(by - 1760, bx - 6320) + 0.35 * bp);
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-24, -8, 48, 16, 8);
    ctx.fill();
    ctx.stroke();
    // Tail fins
    ctx.fillStyle = '#334155';
    ctx.fillRect(-28, -14, 12, 28);
    ctx.strokeRect(-28, -14, 12, 28);
    // Yellow warhead band
    ctx.fillStyle = '#facc15';
    ctx.fillRect(6, -8, 6, 16);
    ctx.restore();
  }

  // MEGA IMPACT at t = 37.3s
  if (gt >= 37.3 && gt < 40.5) {
    drawExplosion(ctx, bx, by, gt - 37.3, 1.85, 99);
    drawWorldTag(ctx, bx, by - 220, 'DIRECT HIT · 514 SORTIES · 0 LOST', '#f5c542', 22);
  }

  // ========================================================================
  // ZONE 6: DAWN VICTORY ADVANCE & FLAG RAISE (39.5 -> 45.5s)
  // ========================================================================
  const vTankX = 7060 + clamp01((gt - 39.2) / 6.0) * 320;
  if (gt >= 38.0) {
    drawTank(ctx, vTankX, gt, {
      facing: 1,
      turretAngle: -0.06,
      faction: 'IN',
      moving: true,
      scale: 1.05,
    });
  }

  // Animated waving Indian tricolor flag on the dawn ridge
  const fx = 7620;
  const fy = terrainY(fx);
  const raise = easeOutCubic(clamp01((gt - 39.0) / 2.2));
  if (raise > 0.02) {
    const poleH = 148 * raise;
    ctx.save();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - poleH);
    ctx.stroke();

    const wave = Math.sin(gt * 6.5) * 9;
    const fw = 84;
    const fh = 52;
    const fyTop = fy - poleH + 4;
    const bands = ['#ff9933', '#ffffff', '#138808'];
    bands.forEach((col, bi) => {
      const y0 = fyTop + bi * (fh / 3);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(fx, y0);
      ctx.quadraticCurveTo(fx + fw * 0.5, y0 + wave, fx + fw, y0 - wave * 0.4);
      ctx.lineTo(fx + fw, y0 + fh / 3 - wave * 0.4);
      ctx.quadraticCurveTo(fx + fw * 0.5, y0 + fh / 3 + wave, fx, y0 + fh / 3);
      ctx.closePath();
      ctx.fill();
    });
    // Ashoka Chakra wheel
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(fx + fw * 0.5, fyTop + fh * 0.5 + wave * 0.45, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawScreenHudOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  gt: number,
  cam: CameraSample,
): void {
  const isWide = w > h;
  const pad = Math.round(Math.min(w, h) * 0.032);
  const badgeW = isWide ? 240 : 210;
  const badgeH = isWide ? 40 : 42;
  const badgeX = w - pad - badgeW;
  const badgeY = pad;

  // Crisp top-right live telemetry badge
  ctx.save();
  ctx.fillStyle = 'rgba(8, 13, 24, 0.78)';
  ctx.strokeStyle = cam.weaponsHold ? '#38bdf8' : '#ef4444';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 ${isWide ? 16 : 17}px "Inter", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const status = gt >= 39.2 ? 'PEAKS RECLAIMED' : cam.weaponsHold ? 'WEAPONS HOLD' : 'LIVE ENGAGEMENT';
  ctx.fillText(status, badgeX + badgeW * 0.5, badgeY + badgeH * 0.5 + 1);
  ctx.restore();

  // Closing A/B viewer poll card (40.5 -> 45.5s)
  if (gt >= 40.5) {
    const a = easeOutCubic(clamp01((gt - 40.5) / 0.5));
    ctx.save();
    ctx.globalAlpha = a;
    const cw = Math.min(w * 0.86, 560);
    const ch = 122;
    const cx = (w - cw) * 0.5;
    const cy = isWide ? h * 0.14 : h * 0.16;

    ctx.fillStyle = 'rgba(8, 13, 24, 0.88)';
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cw, ch, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f5c542';
    ctx.font = '900 22px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('26 JUL 1999 · WHAT WON KARGIL?', w * 0.5, cy + 34);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 18px "Inter", system-ui, sans-serif';
    ctx.fillText('OPTION A: PRECISION BOMBS   ·   OPTION B: NIGHT INFANTRY', w * 0.5, cy + 80);
    ctx.restore();
  }
}

/**
 * Main entry point called from ProductionRenderer.ts.
 * Scales seamlessly for BOTH 9:16 (1080×1920) AND 16:9 (1920×1080).
 * Returns false for non-Kargil Shorts so other topics render through the default pipeline.
 */
export function tryRenderWorldRail(
  ctx: CanvasRenderingContext2D,
  sceneId: string,
  localT: number,
  opts: WorldRailOptions,
): boolean {
  try {
    if (!isKargilWorld(opts)) return false;
    const gt = resolveGlobalTime(sceneId, localT, opts);
    const cam = sampleCamera(gt);
    const { w, h } = opts;

    // Responsive aspect framing: prevents cropped/weird look on 16:9 desktop AND 9:16 phones
    const isWide = w > h;
    const responsiveBase = isWide ? Math.min(w / 1480, h / 820) : Math.min(w / 980, h / 1280);
    const effectiveZoom = Math.max(0.45, Math.min(2.2, responsiveBase * cam.zoom));
    const anchorY = isWide ? h * 0.56 : h * 0.45;

    ctx.save();
    drawSkyAndAtmosphere(ctx, w, h, cam, gt);

    ctx.save();
    ctx.translate(w * 0.5 + cam.shakeX, anchorY + cam.shakeY);
    ctx.scale(effectiveZoom, effectiveZoom);
    ctx.translate(-cam.x, -cam.y);

    drawTerrainAndProps(ctx, cam, gt);
    drawAllActionEntities(ctx, gt);

    ctx.restore();

    drawScreenHudOverlay(ctx, w, h, gt, cam);
    ctx.restore();
    return true;
  } catch {
    return false;
  }
}
