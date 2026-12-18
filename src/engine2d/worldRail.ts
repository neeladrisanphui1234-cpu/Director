/**
 * Continuous Zombotron-Style 2D World Rail Engine (`src/engine2d/worldRail.ts`)
 *
 * Single unbroken side-scrolling world (X = story timeline, Y = altitude) powered by:
 *   - Multi-depth parallax layers & seamless altitude sky-gradient transitions (ground -> air -> orbit)
 *   - Deterministic real-time physics feel (contrail history ribbons, missile/bomb gravity & pursuit,
 *     expanding smoke puffs, bouncing debris shards, drifting snow/embers, damped spring camera shake)
 *   - Director Mode guardrails:
 *       * weaponsHold: true in buildup/march/hangar zones (zero stray bombardment)
 *       * max 2-4 hero actors per viewport (clean readability on 1080x1920 phones)
 *       * timeScale: 0.55 during air dive / LGB impact so viewers actually see the action
 *   - Zero Math.random(), zero NaN paths, try/catch fallback, zero impact on non-Kargil Shorts.
 */

export interface RailCameraKeyframe {
  t: number;
  x: number;
  y: number;
  zoom: number;
  altitudeNorm: number; // 0 = ground/valley, 0.5 = clouds/high air, 1.0 = stratosphere/stars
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

type AssetKey =
  | 'valley_peaks'
  | 'stinger_ridge'
  | 'gwalior_hangar'
  | 'tiger_hill_night'
  | 'pt5060_bunker'
  | 'jet_sprite'
  | 'missile_sprite'
  | 'sam_chassis'
  | 'sam_pod';

const ASSET_URLS: Record<AssetKey, string> = {
  valley_peaks: '/assets/kargil/kargil_01_valley_peaks.jpg',
  stinger_ridge: '/assets/kargil/kargil_02_stinger_ridge.jpg',
  gwalior_hangar: '/assets/kargil/kargil_03_gwalior_hangar.jpg',
  tiger_hill_night: '/assets/kargil/kargil_04_tiger_hill_night.jpg',
  pt5060_bunker: '/assets/kargil/kargil_05_pt5060_bunker.jpg',
  jet_sprite: '/assets/rigs/f35/f35_airframe.png',
  missile_sprite: '/assets/rigs/f35/f35_missile.png',
  sam_chassis: '/assets/rigs/sam/sam_chassis.png',
  sam_pod: '/assets/rigs/sam/sam_pod.png',
};

const assetCache: Partial<Record<AssetKey, HTMLImageElement | null>> = {};

function getAsset(key: AssetKey): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (key in assetCache) {
    const img = assetCache[key] ?? null;
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  }
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = ASSET_URLS[key];
    img.onerror = () => {
      assetCache[key] = null;
    };
    assetCache[key] = img;
    return img.complete && img.naturalWidth > 0 ? img : null;
  } catch {
    assetCache[key] = null;
    return null;
  }
}

export function preloadWorldRailAssets(): void {
  (Object.keys(ASSET_URLS) as AssetKey[]).forEach((k) => {
    void getAsset(k);
  });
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

/** Deterministic pseudo-random [0,1) from integer seed (zero Math.random()!). */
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

/** Beat start offsets so single-beat previews still map onto the exact right spot on the continuous rail. */
const BEAT_OFFSETS: Record<string, number> = {
  GENERAL_MAP_PIN_STRIKE: 0.0,
  MOUNTAIN_TROOP_COLUMN: 3.5,
  TROOP_MARCH_MOBILIZATION: 3.5,
  JET_DOGFIGHT_3D: 7.5,
  FIGHTER_WING_FLYPAST: 7.5,
  MANPADS_SHOULDER_LOCK: 11.5,
  EW_SIGNAL_BLACKOUT: 15.5,
  JET_HANGAR_SCRAMBLE: 20.0,
  JET_STRIKE_FLIGHT: 24.5,
  CRUISE_MISSILE_LOW_ALT: 29.0,
  SEAD_RADAR_LOCK: 29.0,
  BUNKER_BUSTER_DROP: 34.0,
  VICTORY_OR_STALEMATE_MAP: 39.5,
  FLAG_RAISE_OUTPOST: 39.5,
};

function isKargilWorld(opts: WorldRailOptions): boolean {
  const blob = `${opts.theaterLabel ?? ''} ${opts.title ?? ''} ${opts.subtitle ?? ''} ${opts.narration ?? ''}`.toUpperCase();
  if (!blob.trim()) return false;
  return /KARGIL|TIGER HILL|MIRAGE|STINGER|MIG-21|MIG-27|5060|GWALIOR|TEN THOUSAND FEET|EIGHTEEN THOUSAND|THIRTY THOUSAND|514 MIRAGE|TWENTY-SIXTH|PRECISION BOMBS/.test(
    blob,
  );
}

function resolveGlobalTime(sceneId: string, localT: number, opts: WorldRailOptions): number {
  if (typeof opts.globalT === 'number' && Number.isFinite(opts.globalT)) {
    return Math.max(0, Math.min(45.5, opts.globalT));
  }
  const n = (opts.narration ?? '').toLowerCase();
  let off = BEAT_OFFSETS[sceneId] ?? 0;
  if (n.includes('eighteen thousand') || n.includes('main highway')) off = 0.0;
  else if (n.includes('ten thousand') || n.includes('dive room')) off = 3.5;
  else if (n.includes('mig-21') || n.includes('mig-27') || n.includes('may twenty-seventh')) off = 7.5;
  else if (n.includes('stinger') || n.includes('shoulder-fired')) off = 11.5;
  else if (n.includes('sanction') || n.includes('unintegrated')) off = 15.5;
  else if (n.includes('wired the pods') || n.includes('1985 jets')) off = 20.0;
  else if (n.includes('june twenty-fourth') || n.includes('rolled over tiger hill')) off = 24.5;
  else if (n.includes('laser cut out') || n.includes('twenty-six thousand')) off = 29.0;
  else if (n.includes('thousand-pound') || n.includes('514 mirage')) off = 34.0;
  else if (n.includes('july twenty-sixth') || n.includes('what broke tiger hill')) off = 39.5;
  return Math.max(0, Math.min(45.5, off + Math.max(0, localT)));
}

/**
 * Single unbroken Zombotron-style camera rail for the entire 45.5s Kargil Short.
 * Camera glides smoothly through (X, Y) space with altitude-driven sky transitions.
 */
const KARGIL_RAIL: readonly RailCameraKeyframe[] = [
  { t: 0.0, x: 480, y: 2420, zoom: 1.0, altitudeNorm: 0.08, timeScale: 1.0, weaponsHold: true },
  { t: 3.5, x: 1120, y: 2260, zoom: 1.04, altitudeNorm: 0.14, timeScale: 1.0, weaponsHold: true },
  { t: 7.5, x: 1920, y: 1940, zoom: 1.0, altitudeNorm: 0.34, timeScale: 0.72, weaponsHold: false },
  { t: 11.5, x: 2680, y: 2180, zoom: 1.03, altitudeNorm: 0.22, timeScale: 0.75, weaponsHold: false },
  { t: 15.5, x: 3780, y: 2460, zoom: 1.06, altitudeNorm: 0.02, timeScale: 1.0, weaponsHold: true },
  { t: 20.0, x: 4060, y: 2460, zoom: 1.03, altitudeNorm: 0.02, timeScale: 1.0, weaponsHold: true },
  { t: 24.5, x: 5120, y: 1280, zoom: 1.0, altitudeNorm: 0.68, timeScale: 0.85, weaponsHold: true },
  { t: 29.0, x: 5980, y: 1380, zoom: 1.08, altitudeNorm: 0.64, timeScale: 0.55, weaponsHold: false },
  { t: 34.0, x: 6680, y: 2060, zoom: 1.06, altitudeNorm: 0.28, timeScale: 0.55, weaponsHold: false },
  { t: 37.3, x: 6760, y: 2220, zoom: 1.14, altitudeNorm: 0.18, timeScale: 0.6, weaponsHold: false },
  { t: 39.5, x: 6820, y: 2180, zoom: 1.02, altitudeNorm: 0.2, timeScale: 0.9, weaponsHold: true },
  { t: 45.5, x: 7580, y: 2260, zoom: 0.96, altitudeNorm: 0.16, timeScale: 1.0, weaponsHold: true },
];

interface CameraState {
  x: number;
  y: number;
  zoom: number;
  altitudeNorm: number;
  shakeX: number;
  shakeY: number;
}

function sampleCamera(gt: number): CameraState {
  let i = 0;
  while (i < KARGIL_RAIL.length - 2 && gt > KARGIL_RAIL[i + 1].t) i++;
  const a = KARGIL_RAIL[i];
  const b = KARGIL_RAIL[i + 1];
  const span = Math.max(0.001, b.t - a.t);
  const f = easeInOutCubic(clamp01((gt - a.t) / span));

  // Damped spring impact shake at LGB detonation (t = 37.3s) and MiG warning pulse (t = 10.2s)
  let shakeX = 0;
  let shakeY = 0;
  const dtBlast = gt - 37.3;
  if (dtBlast > 0 && dtBlast < 0.85) {
    const env = Math.exp(-dtBlast * 4.5);
    shakeX += Math.sin(dtBlast * 74) * 24 * env;
    shakeY += Math.cos(dtBlast * 61) * 18 * env;
  }
  const dtMig = gt - 10.4;
  if (dtMig > 0 && dtMig < 0.45) {
    const env = Math.exp(-dtMig * 6.5);
    shakeX += Math.sin(dtMig * 52) * 9 * env;
    shakeY += Math.cos(dtMig * 44) * 7 * env;
  }

  return {
    x: lerp(a.x, b.x, f),
    y: lerp(a.y, b.y, f),
    zoom: lerp(a.zoom, b.zoom, f),
    altitudeNorm: lerp(a.altitudeNorm, b.altitudeNorm, f),
    shakeX,
    shakeY,
  };
}

/** Smooth continuous Himalayan terrain contour across the entire X world. */
function terrainY(wx: number): number {
  const base = 2660;
  // NH-1A valley dip around x=480, steep rise toward ridge x=2680, flat Gwalior tarmac x=3600..4450,
  // sharp Tiger Hill peak x=6760, dawn crest plateau x=7580
  if (wx >= 3400 && wx <= 4600) return 2690; // flat concrete runway & hangar
  const valleyDip = Math.exp(-Math.pow((wx - 500) / 380, 2)) * 120;
  const ridgePeak = -Math.exp(-Math.pow((wx - 2620) / 420, 2)) * 310;
  const tigerPeak = -Math.exp(-Math.pow((wx - 6760) / 380, 2)) * 350;
  const dawnPlateau = -Math.exp(-Math.pow((wx - 7600) / 460, 2)) * 220;
  const micro = Math.sin(wx * 0.0085) * 28 + Math.sin(wx * 0.021) * 12;
  return base + valleyDip + ridgePeak + tigerPeak + dawnPlateau + micro;
}

function drawSkyAndStars(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cam: CameraState,
  gt: number,
): void {
  const alt = clamp01(cam.altitudeNorm);
  const top = lerpHex('#121f36', '#040814', alt);
  const mid = lerpHex('#2b3b52', '#0d1b36', alt);
  const bot = lerpHex('#5a4740', '#162742', Math.min(1, alt * 1.15));

  // Subtle dawn warmth on final beat (39.5..45.5s)
  const dawn = clamp01((gt - 39.5) / 6.0);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, lerpHex(top, '#1a2740', dawn * 0.5));
  grad.addColorStop(0.55, lerpHex(mid, '#5d4a50', dawn * 0.45));
  grad.addColorStop(1, lerpHex(bot, '#121826', dawn * 0.4));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Stars smoothly fade in as camera climbs past clouds
  const starAlpha = clamp01((alt - 0.25) / 0.5);
  if (starAlpha > 0.02) {
    ctx.save();
    for (let i = 0; i < 65; i++) {
      const sx = ((hash01(i * 3.1) * 2400 - cam.x * 0.05) % w + w) % w;
      const sy = hash01(i * 7.7) * h * 0.65;
      const r = 1 + hash01(i * 11.3) * 1.8;
      const twinkle = 0.55 + 0.45 * Math.sin(gt * 2.1 + i * 1.7);
      ctx.fillStyle = `rgba(226, 238, 255, ${(starAlpha * twinkle * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawParallaxBackdrops(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cam: CameraState,
  gt: number,
): void {
  // Cross-fade the 5 dark matte-painted 9:16 backdrops seamlessly behind the live world
  const stops: Array<{ t: number; key: AssetKey }> = [
    { t: 0.0, key: 'valley_peaks' },
    { t: 7.5, key: 'stinger_ridge' },
    { t: 15.5, key: 'gwalior_hangar' },
    { t: 24.5, key: 'tiger_hill_night' },
    { t: 34.0, key: 'pt5060_bunker' },
    { t: 40.5, key: 'valley_peaks' },
  ];

  let idx = 0;
  while (iInStops(idx, stops, gt)) idx++;
  const curr = stops[idx];
  const next = stops[Math.min(stops.length - 1, idx + 1)];
  const span = Math.max(0.1, next.t - curr.t);
  const fadeStart = next.t - 1.4;
  const blend = gt >= fadeStart && curr !== next ? easeInOutCubic((gt - fadeStart) / Math.min(1.4, span)) : 0;

  const drawImg = (key: AssetKey, alpha: number, drift: number) => {
    if (alpha <= 0.01) return;
    const img = getAsset(key);
    if (!img) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const scale = 1.1;
    const dw = w * scale;
    const dh = h * scale;
    const dx = (w - dw) * 0.5 - ((cam.x * 0.03 + drift) % 90) + 45;
    const dy = (h - dh) * 0.38;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  };

  drawImg(curr.key, 0.58 * (1 - blend), 0);
  if (blend > 0.01) drawImg(next.key, 0.58 * blend, 12);
}

function iInStops(idx: number, stops: Array<{ t: number }>, gt: number): boolean {
  return idx < stops.length - 2 && gt >= stops[idx + 1].t;
}

function drawParallaxRidges(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cam: CameraState,
): void {
  const layers = [
    { speed: 0.16, yOff: 0.52, amp: 0.12, color: 'rgba(20, 29, 44, 0.72)', freq: 0.0022 },
    { speed: 0.34, yOff: 0.59, amp: 0.11, color: 'rgba(13, 19, 30, 0.85)', freq: 0.0038 },
  ];
  for (const ly of layers) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let sx = 0; sx <= w + 40; sx += 40) {
      const wx = sx + cam.x * ly.speed;
      const ridge =
        Math.abs(Math.sin(wx * ly.freq)) * 0.58 +
        Math.abs(Math.sin(wx * ly.freq * 2.17 + 1.4)) * 0.42;
      const py = h * (ly.yOff - ridge * ly.amp) + (cam.y - 2200) * 0.08 * ly.speed;
      ctx.lineTo(sx, py);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = ly.color;
    ctx.fill();
  }
}

function drawDriftingAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cam: CameraState,
  gt: number,
): void {
  // Moving cloud wisps
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const cx = ((hash01(i * 19.3) * 1800 - cam.x * 0.25 - gt * (24 + i * 7)) % (w + 520) + (w + 520)) % (w + 520) - 260;
    const cy = h * (0.14 + hash01(i * 23.1) * 0.38);
    const cw = 260 + hash01(i * 29.7) * 240;
    const ch = 46 + hash01(i * 31.1) * 38;
    const cg = ctx.createRadialGradient(cx, cy, 10, cx, cy, cw * 0.5);
    cg.addColorStop(0, 'rgba(205, 220, 240, 0.14)');
    cg.addColorStop(1, 'rgba(205, 220, 240, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw * 0.5, ch, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wind-driven high-altitude snow / mist streaks (makes every frame feel alive at 60fps!)
  ctx.strokeStyle = 'rgba(235, 245, 255, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 36; i++) {
    const sx = ((hash01(i * 41.7) * 1600 - cam.x * 0.45 - gt * (210 + (i % 5) * 45)) % w + w) % w;
    const sy = ((hash01(i * 53.3) * 1400 + gt * (38 + (i % 3) * 18)) % (h * 0.68));
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 18, sy + 4);
  }
  ctx.stroke();
  ctx.restore();
}

function drawHeroJet(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  scale: number,
  angle: number,
  flipX: boolean,
  afterburner: number,
  trail: Array<{ x: number; y: number }>,
  accent = '#f5c542',
): void {
  // Smooth tapering contrail history ribbon in world coordinates
  if (trail.length > 2) {
    ctx.save();
    for (let i = 1; i < trail.length; i++) {
      const f = i / trail.length;
      ctx.strokeStyle = `rgba(226, 238, 255, ${(f * 0.52).toFixed(3)})`;
      ctx.lineWidth = 1.5 + f * 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(angle);
  if (flipX) ctx.scale(-1, 1);

  // Afterburner plume
  if (afterburner > 0.05) {
    const fl = (46 + afterburner * 58) * scale;
    const ag = ctx.createLinearGradient(-56 * scale, 0, -56 * scale - fl, 0);
    ag.addColorStop(0, '#fff7d6');
    ag.addColorStop(0.35, accent);
    ag.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.moveTo(-48 * scale, -7 * scale);
    ctx.lineTo(-56 * scale - fl, 0);
    ctx.lineTo(-48 * scale, 7 * scale);
    ctx.closePath();
    ctx.fill();
  }

  const sprite = getAsset('jet_sprite');
  if (sprite) {
    const sw = 188 * scale;
    const sh = sw * (sprite.naturalHeight / Math.max(1, sprite.naturalWidth));
    ctx.drawImage(sprite, -sw * 0.5, -sh * 0.5, sw, sh);
  } else {
    // Shaded fallback silhouette with panel highlights & tail fin (never a bare flat polygon)
    ctx.scale(scale, scale);
    const body = ctx.createLinearGradient(0, -18, 0, 18);
    body.addColorStop(0, '#cbd5e1');
    body.addColorStop(0.55, '#64748b');
    body.addColorStop(1, '#334155');
    ctx.fillStyle = body;
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(76, 2);
    ctx.lineTo(28, -9);
    ctx.lineTo(-32, -11);
    ctx.lineTo(-58, -32);
    ctx.lineTo(-66, -30);
    ctx.lineTo(-54, -4);
    ctx.lineTo(-64, 4);
    ctx.lineTo(-42, 12);
    ctx.lineTo(18, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Canopy glass
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.ellipse(22, -6, 17, 5.5, -0.06, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function sampleJetPath(
  fn: (t: number) => { x: number; y: number },
  tNow: number,
  samples = 22,
  dt = 0.055,
): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = samples; i >= 0; i--) {
    pts.push(fn(Math.max(0, tNow - i * dt)));
  }
  return pts;
}

function drawWorldTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  color: string,
  size = 24,
): void {
  ctx.save();
  ctx.font = `800 ${size}px "JetBrains Mono", monospace`;
  const tw = ctx.measureText(text).width;
  const pw = tw + 28;
  const ph = size + 16;
  ctx.fillStyle = 'rgba(6, 10, 18, 0.85)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x - pw * 0.5, y - ph * 0.5, pw, ph, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  ctx.restore();
}

function drawWorldEntities(
  ctx: CanvasRenderingContext2D,
  cam: CameraState,
  gt: number,
): void {
  // Continuous ground terrain mesh across the visible camera window
  const left = cam.x - 900;
  const right = cam.x + 900;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left, 3600);
  for (let wx = left; wx <= right; wx += 36) {
    ctx.lineTo(wx, terrainY(wx));
  }
  ctx.lineTo(right, 3600);
  ctx.closePath();
  const tg = ctx.createLinearGradient(0, 2280, 0, 2950);
  tg.addColorStop(0, '#303b4a');
  tg.addColorStop(0.32, '#18202c');
  tg.addColorStop(1, '#090d14');
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(190, 210, 235, 0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // ZONE 1: NH-1A Highway & 18,000 FT Peaks (x = 100..1500)
  if (cam.x < 2100) {
    const pulse = 0.5 + 0.5 * Math.sin(gt * 5.8);
    ctx.save();
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 6;
    ctx.setLineDash([18, 12]);
    ctx.lineDashOffset = -gt * 80;
    ctx.beginPath();
    ctx.moveTo(140, terrainY(140) - 8);
    ctx.lineTo(940, terrainY(940) - 8);
    ctx.stroke();
    ctx.restore();

    drawWorldTag(ctx, 480, terrainY(480) - 70, 'NH-1A · 10,000 FT FLOOR', '#38bdf8', 22);
    drawWorldTag(ctx, 1140, terrainY(1140) - 180 - pulse * 10, '18,000 FT PEAKS · NO DIVE ROOM', '#ef4444', 22);
  }

  // ZONE 2: MiG-21 & MiG-27 Air Bowl Pass (t = 6.5..12.8s, slow-mo readable, ZERO satellites)
  if (gt >= 5.5 && gt <= 13.5) {
    const m1 = (t: number) => ({
      x: 1320 + (t - 6.0) * 195,
      y: 1860 + Math.sin((t - 6.0) * 1.1) * 58,
    });
    const m2 = (t: number) => ({
      x: 2480 - (t - 6.5) * 150,
      y: 2010 + Math.cos((t - 6.5) * 0.95) * 44,
    });
    const p1 = m1(gt);
    const p1Next = m1(gt + 0.05);
    const p2 = m2(gt);
    const p2Next = m2(gt + 0.05);
    drawHeroJet(ctx, p1.x, p1.y, 1.0, Math.atan2(p1Next.y - p1.y, p1Next.x - p1.x), false, 0.9, sampleJetPath(m1, gt));
    drawHeroJet(ctx, p2.x, p2.y, 0.92, Math.atan2(p2Next.y - p2.y, p2Next.x - p2.x) - Math.PI, true, 0.8, sampleJetPath(m2, gt));

    drawWorldTag(ctx, p1.x, p1.y - 68, 'MiG-21', '#f5c542', 20);
    drawWorldTag(ctx, p2.x, p2.y - 68, 'MiG-27', '#f5c542', 20);

    if (gt >= 10.2) {
      const rp = clamp01((gt - 10.2) / 1.1);
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${1 - rp * 0.6})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p1.x, p1.y, 28 + rp * 110, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawWorldTag(ctx, p1.x, p1.y - 128, '27 MAY · 2 LOST', '#ef4444', 24);
    }
  }

  // ZONE 3: Stinger Ridge Threat Envelope (x = 2400..3100)
  if (cam.x > 1650 && cam.x < 3550) {
    const ox = 2620;
    const oy = terrainY(ox) - 34;
    ctx.save();
    const cone = ctx.createRadialGradient(ox, oy, 16, ox, oy, 640);
    cone.addColorStop(0, 'rgba(239, 68, 68, 0.42)');
    cone.addColorStop(1, 'rgba(239, 68, 68, 0.03)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, 640, -Math.PI * 0.7, -Math.PI * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -gt * 55;
    ctx.beginPath();
    ctx.arc(ox, oy, 420, -Math.PI * 0.7, -Math.PI * 0.16);
    ctx.stroke();
    ctx.restore();

    const ch = getAsset('sam_chassis');
    if (ch) {
      ctx.drawImage(ch, ox - 74, oy - 18, 148, 68);
    }
    drawWorldTag(ctx, ox, oy - 78, 'STINGER RIDGE', '#ef4444', 22);
  }

  // ZONE 4: Gwalior Hangar + Continuous Mirage Rollout (x = 3450..4650, t = 15..25s)
  if (cam.x > 2900 && cam.x < 5600) {
    const hx = 3520;
    const hy = terrainY(3900) - 390;
    // Steel hangar frame
    ctx.save();
    ctx.fillStyle = 'rgba(20, 26, 36, 0.9)';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 5;
    ctx.fillRect(hx, hy, 780, 390);
    ctx.strokeRect(hx, hy, 780, 390);
    // Warm amber lamp pools inside hangar
    for (let i = 0; i < 3; i++) {
      const lx = hx + 160 + i * 230;
      const cone = ctx.createRadialGradient(lx, hy + 20, 10, lx, hy + 260, 240);
      cone.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
      cone.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = cone;
      ctx.fillRect(lx - 200, hy, 400, 390);
    }
    ctx.restore();

    const locked = gt >= 20.4;
    drawWorldTag(
      ctx,
      3910,
      hy - 46,
      locked ? 'LITENING POD · LINK LOCKED' : 'UNINTEGRATED · SANCTIONS',
      locked ? '#22c55e' : '#ef4444',
      24,
    );

    // Mirage rolls straight out of hangar onto runway when locked!
    const roll = clamp01((gt - 21.8) / 3.0);
    const jx = 3890 + easeInOutCubic(roll) * 900;
    const jy = terrainY(jx) - 42 - Math.pow(roll, 2.4) * 260;
    const pitch = roll > 0.45 ? -(roll - 0.45) * 0.45 : 0;
    drawHeroJet(ctx, jx, jy, 1.05, pitch, false, roll > 0.1 ? 0.95 : 0.25, [], '#38bdf8');
  }

  // ZONE 5: Continuous High-Altitude Climb, Dive (30k -> 26k ft), Laser Re-Lock & Live LGB Drop (t = 24.5..39.5s)
  if (gt >= 23.8 && gt <= 41.0) {
    const mirageFn = (t: number) => {
      const u = clamp01((t - 24.0) / 14.0);
      const dive = clamp01((t - 29.2) / 4.2);
      return {
        x: 4720 + u * 2380,
        y: 1200 + easeOutCubic(dive) * 320 + Math.sin(t * 0.9) * 18,
      };
    };
    const mp = mirageFn(gt);
    const mpNext = mirageFn(gt + 0.05);
    const bankAngle = Math.atan2(mpNext.y - mp.y, mpNext.x - mp.x);
    drawHeroJet(ctx, mp.x, mp.y, 1.15, bankAngle, false, 1.0, sampleJetPath(mirageFn, gt), '#38bdf8');

    const bx = 6760;
    const by = terrainY(bx) - 24;
    const laserOn = gt >= 32.0 && gt <= 37.35;
    if (laserOn) {
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.beginPath();
      ctx.moveTo(mp.x, mp.y + 12);
      ctx.lineTo(bx - 30, by);
      ctx.lineTo(bx + 30, by);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(mp.x, mp.y + 12);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.restore();
    }

    if (gt >= 24.5 && gt <= 33.8) {
      const drop = clamp01((gt - 29.2) / 4.2);
      const altFt = Math.round(30000 - easeOutCubic(drop) * 4000);
      drawWorldTag(ctx, mp.x, mp.y - 78, `${altFt.toLocaleString()} FT`, gt >= 32.0 ? '#38bdf8' : '#f5c542', 24);
    }

    // Live LGB falling under gravity + laser guidance (34.2 -> 37.3s)
    if (gt >= 34.2 && gt < 37.3) {
      const p = clamp01((gt - 34.2) / 3.1);
      const launchPos = mirageFn(34.2);
      const lx = lerp(launchPos.x, bx, p);
      const ly = lerp(launchPos.y + 20, by, p * p);
      const la = Math.atan2(by - ly, bx - lx);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(la);
      ctx.fillStyle = '#f5c542';
      ctx.beginPath();
      ctx.roundRect(-28, -8, 56, 16, 8);
      ctx.fill();
      ctx.restore();
    }

    // Fortified Pt 5060 Bunker
    ctx.save();
    ctx.fillStyle = '#27303c';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(bx - 76, by - 40, 152, 56, 6);
    ctx.fill();
    ctx.stroke();
    if (gt < 37.3) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(bx - 42, by - 18, 84, 7);
    }
    ctx.restore();

    // Real impact explosion + 28 bouncing gravity debris shards + smoke (t >= 37.3s)
    if (gt >= 37.3) {
      const dt = gt - 37.3;
      const blastR = 32 + easeOutCubic(clamp01(dt / 0.7)) * 270;
      const fade = Math.max(0, 1 - dt / 2.2);
      if (fade > 0.01) {
        ctx.save();
        const eg = ctx.createRadialGradient(bx, by - 18, 12, bx, by - 18, blastR);
        eg.addColorStop(0, `rgba(255, 248, 210, ${fade.toFixed(3)})`);
        eg.addColorStop(0.45, `rgba(245, 158, 11, ${(fade * 0.85).toFixed(3)})`);
        eg.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(bx, by - 18, blastR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(255, 243, 196, ${(fade * 0.9).toFixed(3)})`;
        ctx.lineWidth = 7 * fade + 1;
        ctx.beginPath();
        ctx.arc(bx, by - 18, blastR * 1.15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 28 deterministic debris shards with gravity & bounce
      ctx.save();
      for (let i = 0; i < 28; i++) {
        const vx = (hash01(i * 13.7) - 0.5) * 680;
        const vy = -180 - hash01(i * 17.3) * 520;
        const dx = bx + vx * dt;
        const dy = Math.min(by + 18, by - 18 + vy * dt + 0.5 * 560 * dt * dt);
        const da = Math.max(0, 1 - dt / 2.8);
        if (da <= 0.02) continue;
        ctx.fillStyle = i % 3 === 0 ? `rgba(251, 191, 36, ${da.toFixed(3)})` : `rgba(148, 163, 184, ${da.toFixed(3)})`;
        ctx.fillRect(dx - 5, dy - 5, 10, 10);
      }
      ctx.restore();

      drawWorldTag(ctx, bx, by - 250, '514 SORTIES · 0 LOST', '#22c55e', 26);
    }
  }

  // ZONE 6: Dawn Flag-Raise Crest (x = 7580)
  if (cam.x > 6900) {
    const fx = 7580;
    const fy = terrainY(fx);
    ctx.save();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - 240);
    ctx.stroke();
    // Indian tricolor waving gently in wind
    const wave = Math.sin(gt * 6) * 8;
    const fw = 128;
    const fh = 84;
    const fTop = fy - 236;
    ctx.fillStyle = '#FF9933';
    ctx.fillRect(fx, fTop, fw, fh / 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(fx, fTop + fh / 3, fw, fh / 3);
    ctx.fillStyle = '#138808';
    ctx.fillRect(fx, fTop + (2 * fh) / 3 + wave * 0.2, fw, fh / 3);
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(fx + fw * 0.5, fTop + fh * 0.5, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawScreenHudOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  gt: number,
): void {
  // Smooth top + bottom scrims so top HUD and borderless #f5c542 bottom captions always pop
  const top = ctx.createLinearGradient(0, 0, 0, h * 0.16);
  top.addColorStop(0, 'rgba(4, 7, 13, 0.72)');
  top.addColorStop(1, 'rgba(4, 7, 13, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, h * 0.16);

  const bot = ctx.createLinearGradient(0, h * 0.56, 0, h);
  bot.addColorStop(0, 'rgba(4, 7, 13, 0)');
  bot.addColorStop(0.5, 'rgba(4, 7, 13, 0.65)');
  bot.addColorStop(1, 'rgba(4, 7, 13, 0.90)');
  ctx.fillStyle = bot;
  ctx.fillRect(0, h * 0.56, w, h * 0.44);

  // Closing A/B poll cards (no false "STALEMATE" stamp!)
  if (gt >= 40.0) {
    const a = easeOutCubic(clamp01((gt - 40.0) / 0.55));
    ctx.save();
    ctx.globalAlpha = a;
    drawWorldTag(ctx, w * 0.5, h * 0.24, '26 JUL 1999 · PEAKS RECLAIMED', '#22c55e', 24);
    const cardY = h * 0.43;
    const cardW = w * 0.42;
    const cardH = 122;
    const card = (cx: number, topText: string, subText: string, col: string) => {
      ctx.fillStyle = 'rgba(7, 12, 22, 0.88)';
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(cx - cardW * 0.5, cardY - cardH * 0.5, cardW, cardH, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.font = '900 32px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(topText, cx, cardY - 24);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 23px "JetBrains Mono", monospace';
      ctx.fillText(subText, cx, cardY + 22);
    };
    card(w * 0.27, 'OPTION A', 'PRECISION BOMBS', '#f5c542');
    card(w * 0.73, 'OPTION B', 'NIGHT INFANTRY', '#38bdf8');
    ctx.restore();
  }
}

/**
 * Renders one frame of the continuous Zombotron-style Kargil World Rail.
 * Returns `true` if handled, `false` to pass unrelated Shorts through untouched.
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

    ctx.save();
    drawSkyAndStars(ctx, w, h, cam, gt);
    drawParallaxBackdrops(ctx, w, h, cam, gt);
    drawParallaxRidges(ctx, w, h, cam);
    drawDriftingAtmosphere(ctx, w, h, cam, gt);

    // Enter continuous world camera transform
    ctx.save();
    ctx.translate(w * 0.5 + cam.shakeX, h * 0.44 + cam.shakeY);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);
    drawWorldEntities(ctx, cam, gt);
    ctx.restore();

    drawScreenHudOverlay(ctx, w, h, gt);
    ctx.restore();
    return true;
  } catch {
    return false;
  }
}
