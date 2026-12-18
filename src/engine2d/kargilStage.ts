/**
 * Kargil 1999 2.5D Mixed-Media Stage (`src/engine2d/kargilStage.ts`)
 *
 * Implements the locked Compute & Iron visual standard:
 *   - Layer 1: Dark matte-painted 9:16 keyframe backdrop with smooth Ken Burns parallax
 *              (automatic layered gradient + ridge fallback if image is still loading / missing)
 *   - Layer 2: Clean geometric moving vectors overlaid directly on top
 *              (NH-1A trace, 10k->18k ft elevation diagram, MiG silhouettes, Stinger envelope,
 *               Mirage/Litening schematic, 30k->26k ft altimeter + laser re-lock, LGB impact,
 *               514 sorties stat badge, and 26 Jul 1999 A/B poll card)
 *   - Strict safety: zero Math.random(), zero NaN paths, zero white ramps, zero satellites,
 *                    zero false "STALEMATE" stamps, full lower-third scrim for borderless #f5c542 captions.
 */

export type KargilBackdropKey =
  | 'valley_peaks'
  | 'stinger_ridge'
  | 'gwalior_hangar'
  | 'tiger_hill_night'
  | 'pt5060_bunker';

export type KargilBeatId =
  | 'b1_valley_nh1a'
  | 'b2_bowl_elevation'
  | 'b3_mig_losses'
  | 'b4_stinger_ridge'
  | 'b5_unintegrated_pod'
  | 'b6_wiring_locked'
  | 'b7_mirage_tiger_hill'
  | 'b8_altimeter_relock'
  | 'b9_lgb_bunker_hit'
  | 'b10_end_poll';

export interface KargilStageOptions {
  narration?: string;
  title?: string;
  subtitle?: string;
  theaterLabel?: string;
  w: number;
  h: number;
}

const BACKDROP_URLS: Record<KargilBackdropKey, string> = {
  valley_peaks: '/assets/kargil/kargil_01_valley_peaks.jpg',
  stinger_ridge: '/assets/kargil/kargil_02_stinger_ridge.jpg',
  gwalior_hangar: '/assets/kargil/kargil_03_gwalior_hangar.jpg',
  tiger_hill_night: '/assets/kargil/kargil_04_tiger_hill_night.jpg',
  pt5060_bunker: '/assets/kargil/kargil_05_pt5060_bunker.jpg',
};

const imageCache: Partial<Record<KargilBackdropKey, HTMLImageElement | null>> = {};

function getBackdropImage(key: KargilBackdropKey): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (key in imageCache) {
    const cached = imageCache[key] ?? null;
    if (cached && cached.complete && cached.naturalWidth > 0) return cached;
    return null;
  }
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = BACKDROP_URLS[key];
    img.onerror = () => {
      imageCache[key] = null;
    };
    imageCache[key] = img;
    return img.complete && img.naturalWidth > 0 ? img : null;
  } catch {
    imageCache[key] = null;
    return null;
  }
}

/** Pre-warm all 5 Kargil keyframes once in browser contexts so exports never stall on beat cuts. */
export function preloadKargilBackdrops(): void {
  (Object.keys(BACKDROP_URLS) as KargilBackdropKey[]).forEach((k) => {
    void getBackdropImage(k);
  });
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x) * (1 - x);
}

function easeInOutSine(t: number): number {
  const x = clamp01(t);
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

function isKargilContext(opts: KargilStageOptions): boolean {
  const blob = `${opts.theaterLabel ?? ''} ${opts.title ?? ''} ${opts.subtitle ?? ''} ${opts.narration ?? ''}`.toUpperCase();
  if (!blob.trim()) return false;
  return /KARGIL|TIGER HILL|MIRAGE|STINGER|MIG-21|MIG-27|5060|GWALIOR|TEN THOUSAND FEET|EIGHTEEN THOUSAND|THIRTY THOUSAND|514 MIRAGE|TWENTY-SIXTH|PRECISION BOMBS/.test(
    blob,
  );
}

function resolveKargilBeat(sceneId: string, narration = ''): KargilBeatId | null {
  const n = narration.toLowerCase();
  // Narration-first matching ensures the exact right visual + backdrop even if sceneId is reused
  if (n.includes('eighteen thousand') || n.includes('main highway')) return 'b1_valley_nh1a';
  if (n.includes('ten thousand') || n.includes('dive room')) return 'b2_bowl_elevation';
  if (n.includes('mig-21') || n.includes('mig-27') || n.includes('may twenty-seventh')) return 'b3_mig_losses';
  if (n.includes('stinger') || n.includes('shoulder-fired') || n.includes('low airspace')) return 'b4_stinger_ridge';
  if (n.includes('sanction') || n.includes('unintegrated') || n.includes('needed laser-guided')) return 'b5_unintegrated_pod';
  if (n.includes('wired the pods') || n.includes('1985 jets') || n.includes('nonstop pressure')) return 'b6_wiring_locked';
  if (n.includes('june twenty-fourth') || n.includes('rolled over tiger hill')) return 'b7_mirage_tiger_hill';
  if (n.includes('laser cut out') || n.includes('twenty-six thousand') || n.includes('re-lock')) return 'b8_altimeter_relock';
  if (n.includes('thousand-pound') || n.includes('514 mirage') || n.includes('zero were shot')) return 'b9_lgb_bunker_hit';
  if (n.includes('july twenty-sixth') || n.includes('what broke tiger hill') || n.includes('night infantry')) return 'b10_end_poll';

  // Fallback mapping by sceneId when inside a Kargil theater
  switch (sceneId) {
    case 'GENERAL_MAP_PIN_STRIKE':
      return 'b1_valley_nh1a';
    case 'MOUNTAIN_TROOP_COLUMN':
    case 'TROOP_MARCH_MOBILIZATION':
      return 'b2_bowl_elevation';
    case 'JET_DOGFIGHT_3D':
    case 'FIGHTER_WING_FLYPAST':
      return 'b3_mig_losses';
    case 'MANPADS_SHOULDER_LOCK':
      return 'b4_stinger_ridge';
    case 'EW_SIGNAL_BLACKOUT':
      return 'b5_unintegrated_pod';
    case 'JET_HANGAR_SCRAMBLE':
      return 'b6_wiring_locked';
    case 'JET_STRIKE_FLIGHT':
      return 'b7_mirage_tiger_hill';
    case 'CRUISE_MISSILE_LOW_ALT':
    case 'SEAD_RADAR_LOCK':
      return 'b8_altimeter_relock';
    case 'BUNKER_BUSTER_DROP':
      return 'b9_lgb_bunker_hit';
    case 'VICTORY_OR_STALEMATE_MAP':
    case 'FLAG_RAISE_OUTPOST':
      return 'b10_end_poll';
    default:
      return null;
  }
}

const BEAT_BACKDROP: Record<KargilBeatId, KargilBackdropKey> = {
  b1_valley_nh1a: 'valley_peaks',
  b2_bowl_elevation: 'valley_peaks',
  b3_mig_losses: 'stinger_ridge',
  b4_stinger_ridge: 'stinger_ridge',
  b5_unintegrated_pod: 'gwalior_hangar',
  b6_wiring_locked: 'gwalior_hangar',
  b7_mirage_tiger_hill: 'tiger_hill_night',
  b8_altimeter_relock: 'tiger_hill_night',
  b9_lgb_bunker_hit: 'pt5060_bunker',
  b10_end_poll: 'valley_peaks',
};

function drawFallbackBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  key: KargilBackdropKey,
  u: number,
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  if (key === 'gwalior_hangar') {
    sky.addColorStop(0, '#0f131b');
    sky.addColorStop(0.55, '#1c222d');
    sky.addColorStop(1, '#090b10');
  } else if (key === 'tiger_hill_night') {
    sky.addColorStop(0, '#050a18');
    sky.addColorStop(0.5, '#11223f');
    sky.addColorStop(1, '#060910');
  } else if (key === 'pt5060_bunker') {
    sky.addColorStop(0, '#0c1828');
    sky.addColorStop(0.45, '#1e3046');
    sky.addColorStop(1, '#070a10');
  } else {
    sky.addColorStop(0, '#0b1424');
    sky.addColorStop(0.42, '#2d3748');
    sky.addColorStop(0.62, '#4a3d3b');
    sky.addColorStop(1, '#080b10');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizon glow
  const glow = ctx.createRadialGradient(w * 0.52, h * 0.44, w * 0.04, w * 0.52, h * 0.44, w * 0.72);
  glow.addColorStop(0, key === 'tiger_hill_night' ? 'rgba(140, 190, 255, 0.22)' : 'rgba(245, 170, 92, 0.22)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // 3 layered deterministic mountain silhouettes (never flat rectangles or white ramps)
  const layers = [
    { yBase: 0.46, amp: 0.09, color: '#1b2638', freq: 5.3, phase: 0.4 + u * 0.12 },
    { yBase: 0.55, amp: 0.11, color: '#121926', freq: 6.7, phase: 1.9 + u * 0.22 },
    { yBase: 0.66, amp: 0.08, color: '#090d14', freq: 4.1, phase: 3.1 + u * 0.34 },
  ];
  for (const ly of layers) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const fx = i / steps;
      const ridge =
        Math.sin(fx * Math.PI * ly.freq + ly.phase) * 0.5 +
        Math.sin(fx * Math.PI * (ly.freq * 2.1) + ly.phase * 1.4) * 0.32 +
        Math.cos(fx * Math.PI * 1.8) * 0.18;
      const py = h * (ly.yBase - Math.abs(ridge) * ly.amp);
      ctx.lineTo(fx * w, py);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = ly.color;
    ctx.fill();
  }
}

function drawBackdropWithKenBurns(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  key: KargilBackdropKey,
  u: number,
  zoomFrom = 1.04,
  zoomTo = 1.12,
  panX = 0,
): void {
  const img = getBackdropImage(key);
  if (!img) {
    drawFallbackBackdrop(ctx, w, h, key, u);
    return;
  }
  const eu = easeInOutSine(u);
  const scale = zoomFrom + (zoomTo - zoomFrom) * eu;
  const dw = w * scale;
  const dh = h * scale;
  const dx = (w - dw) * 0.5 + panX * w * (eu - 0.5);
  const dy = (h - dh) * 0.36;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawAtmosphericScrims(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Subtle top scrim for clean HUD legibility
  const top = ctx.createLinearGradient(0, 0, 0, h * 0.18);
  top.addColorStop(0, 'rgba(4, 7, 13, 0.72)');
  top.addColorStop(1, 'rgba(4, 7, 13, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, h * 0.18);

  // Smooth lower-third darkening so borderless #f5c542 captions at y=0.67 always pop
  const bot = ctx.createLinearGradient(0, h * 0.54, 0, h);
  bot.addColorStop(0, 'rgba(4, 7, 13, 0)');
  bot.addColorStop(0.45, 'rgba(4, 7, 13, 0.62)');
  bot.addColorStop(1, 'rgba(4, 7, 13, 0.88)');
  ctx.fillStyle = bot;
  ctx.fillRect(0, h * 0.54, w, h * 0.46);
}

function drawDeltaJet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  angleRad: number,
  afterburner = 0.7,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.scale(scale, scale);

  // Afterburner plume
  if (afterburner > 0) {
    const fl = 28 + afterburner * 24;
    const grad = ctx.createLinearGradient(-46, 0, -46 - fl, 0);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(0.4, '#f59e0b');
    grad.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-42, -5);
    ctx.lineTo(-46 - fl, 0);
    ctx.lineTo(-42, 5);
    ctx.closePath();
    ctx.fill();
  }

  // Sleek Mirage/delta silhouette (top-3/4 crisp vector)
  ctx.fillStyle = '#d7e1ec';
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(54, 0); // nose
  ctx.lineTo(14, -7);
  ctx.lineTo(-28, -30); // delta wing tip
  ctx.lineTo(-38, -28);
  ctx.lineTo(-32, -8);
  ctx.lineTo(-44, -6);
  ctx.lineTo(-44, 6);
  ctx.lineTo(-32, 8);
  ctx.lineTo(-38, 28);
  ctx.lineTo(-28, 30);
  ctx.lineTo(14, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Canopy tint
  ctx.fillStyle = '#1e3a5f';
  ctx.beginPath();
  ctx.ellipse(16, 0, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPillTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  accentColor: string,
  fontSize = 26,
): void {
  ctx.save();
  ctx.font = `800 ${fontSize}px "JetBrains Mono", monospace`;
  const tw = ctx.measureText(label).width;
  const pw = tw + 30;
  const ph = fontSize + 18;
  ctx.fillStyle = 'rgba(7, 11, 18, 0.84)';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x - pw * 0.5, y - ph * 0.5, pw, ph, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + 1);
  ctx.restore();
}

function drawVectorOverlay(
  ctx: CanvasRenderingContext2D,
  beat: KargilBeatId,
  t: number,
  dur: number,
  w: number,
  h: number,
): void {
  const u = clamp01(t / Math.max(0.4, dur));
  const e = easeOutCubic(u);
  const pulse = 0.5 + 0.5 * Math.sin(t * 6.5);

  if (beat === 'b1_valley_nh1a') {
    // Glowing amber NH-1A highway line tracing up the valley floor
    ctx.save();
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#f5c542';
    ctx.shadowBlur = 14;
    ctx.setLineDash([16, 10]);
    ctx.lineDashOffset = -t * 70;
    ctx.beginPath();
    ctx.moveTo(w * 0.24, h * 0.59);
    ctx.bezierCurveTo(w * 0.36, h * 0.54, w * 0.56, h * 0.57, w * 0.62, h * 0.49);
    ctx.bezierCurveTo(w * 0.66, h * 0.44, w * 0.5, h * 0.44, w * 0.48, h * 0.41);
    ctx.stroke();
    ctx.restore();

    drawPillTag(ctx, w * 0.36, h * 0.56, 'NH-1A LIFELINE', '#f5c542', 22);

    // Three pulsing occupied ridge peaks (18,000 FT)
    const peaks: [number, number][] = [
      [0.29, 0.28],
      [0.52, 0.22],
      [0.73, 0.31],
    ];
    for (let i = 0; i < peaks.length; i++) {
      const px = w * peaks[i][0];
      const py = h * peaks[i][1];
      const r = 14 + pulse * 14;
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.85 - pulse * 0.45})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawPillTag(ctx, w * 0.52, h * 0.165, 'PEAKS · 18,000 FT', '#ef4444', 24);
    return;
  }

  if (beat === 'b2_bowl_elevation') {
    // Clean OverSimplified x Zack D. elevation cross-section diagram
    const left = w * 0.12;
    const right = w * 0.88;
    const yPeak = h * 0.26;
    const yFloor = h * 0.52;

    ctx.save();
    // Dashed elevation guides
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(left, yPeak);
    ctx.lineTo(right, yPeak);
    ctx.moveTo(left, yFloor);
    ctx.lineTo(right, yFloor);
    ctx.stroke();
    ctx.setLineDash([]);

    // Vertical red dive-room bracket
    const bx = w * 0.5;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx, yPeak);
    ctx.lineTo(bx, yPeak + (yFloor - yPeak) * e);
    ctx.stroke();
    ctx.restore();

    drawPillTag(ctx, w * 0.28, yPeak - 28, '18,000 FT PEAKS', '#ef4444', 22);
    drawPillTag(ctx, w * 0.28, yFloor + 28, '10,000 FT FLOOR', '#38bdf8', 22);
    drawPillTag(ctx, bx, (yPeak + yFloor) * 0.5, 'NO DIVE ROOM', '#ef4444', 24);
    return;
  }

  if (beat === 'b3_mig_losses') {
    // Two delta-wing jets curving through the Himalayan bowl (zero satellites!)
    const j1x = w * (0.14 + e * 0.44);
    const j1y = h * (0.28 + Math.sin(e * Math.PI) * 0.08);
    const j2x = w * (0.86 - e * 0.34);
    const j2y = h * (0.36 + Math.sin(e * Math.PI * 0.85) * 0.05);

    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(w * 0.06, h * 0.26);
    ctx.quadraticCurveTo(w * 0.34, h * 0.37, j1x, j1y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w * 0.94, h * 0.34);
    ctx.quadraticCurveTo(w * 0.68, h * 0.42, j2x, j2y);
    ctx.stroke();
    ctx.restore();

    drawDeltaJet(ctx, j1x, j1y, 1.05, 0.2, 0.9);
    drawDeltaJet(ctx, j2x, j2y, 0.95, Math.PI - 0.14, 0.8);

    drawPillTag(ctx, j1x, j1y - 46, 'MiG-21', '#f5c542', 20);
    drawPillTag(ctx, j2x, j2y - 44, 'MiG-27', '#f5c542', 20);

    // Subtle warning ring near end of beat
    if (u > 0.55) {
      const rp = clamp01((u - 0.55) / 0.45);
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${1 - rp * 0.5})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(w * 0.54, h * 0.34, 24 + rp * 76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawPillTag(ctx, w * 0.5, h * 0.19, '27 MAY · 2 LOST', '#ef4444', 24);
    }
    return;
  }

  if (beat === 'b4_stinger_ridge') {
    // Stinger engagement cone rising from foreground dark ridge
    const ox = w * 0.26;
    const oy = h * 0.56;
    ctx.save();
    const cone = ctx.createRadialGradient(ox, oy, 10, ox, oy, h * 0.44);
    cone.addColorStop(0, 'rgba(239, 68, 68, 0.42)');
    cone.addColorStop(1, 'rgba(239, 68, 68, 0.04)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, h * 0.44 * Math.min(1, e * 1.15), -Math.PI * 0.62, -Math.PI * 0.14);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 10]);
    ctx.lineDashOffset = -t * 45;
    for (let ring = 1; ring <= 3; ring++) {
      ctx.beginPath();
      ctx.arc(ox, oy, h * 0.14 * ring, -Math.PI * 0.62, -Math.PI * 0.14);
      ctx.stroke();
    }
    ctx.restore();

    drawDeltaJet(ctx, w * (0.28 + e * 0.5), h * 0.23, 0.9, 0.06, 0.85);
    drawPillTag(ctx, ox + 10, oy - 26, 'STINGER RIDGE', '#ef4444', 22);
    drawPillTag(ctx, w * 0.58, h * 0.34, 'LOW AIRSPACE DENIED', '#f5c542', 22);
    return;
  }

  if (beat === 'b5_unintegrated_pod' || beat === 'b6_wiring_locked') {
    const locked = beat === 'b6_wiring_locked';
    const cy = h * 0.41;
    const lx = w * 0.27;
    const rx = w * 0.73;

    // Schematic card boxes inside hangar
    drawPillTag(ctx, lx, cy, 'MIRAGE 2000 · 1985', '#94a3b8', 20);
    drawPillTag(ctx, rx, cy, 'LITENING POD', locked ? '#22c55e' : '#f5c542', 20);

    ctx.save();
    if (!locked) {
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.55 + pulse * 0.45})`;
      ctx.lineWidth = 5;
      ctx.setLineDash([12, 12]);
      ctx.beginPath();
      ctx.moveTo(lx + 125, cy);
      ctx.lineTo(rx - 105, cy);
      ctx.stroke();
      ctx.setLineDash([]);
      // Red break X
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 16, cy - 16);
      ctx.lineTo(w * 0.5 + 16, cy + 16);
      ctx.moveTo(w * 0.5 + 16, cy - 16);
      ctx.lineTo(w * 0.5 - 16, cy + 16);
      ctx.stroke();
    } else {
      const linkEnd = lx + 125 + (rx - 105 - (lx + 125)) * Math.min(1, e * 1.4);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 6;
      ctx.shadowColor = '#22c55e';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(lx + 125, cy);
      ctx.lineTo(linkEnd, cy);
      ctx.stroke();
    }
    ctx.restore();

    drawPillTag(
      ctx,
      w * 0.5,
      h * 0.27,
      locked ? 'WIRING COMPLETE · READY' : 'UNINTEGRATED · SANCTIONS',
      locked ? '#22c55e' : '#ef4444',
      24,
    );
    return;
  }

  if (beat === 'b7_mirage_tiger_hill') {
    const jx = w * (0.16 + e * 0.62);
    const jy = h * (0.25 + Math.sin(e * Math.PI) * 0.03);
    drawDeltaJet(ctx, jx, jy, 1.25, 0.04, 1.0);

    // 30,000 ft dashed altitude datum
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 197, 66, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(w * 0.08, jy);
    ctx.lineTo(w * 0.92, jy);
    ctx.stroke();
    ctx.restore();

    drawPillTag(ctx, w * 0.28, h * 0.18, 'ALT · 30,000 FT', '#f5c542', 24);
    drawPillTag(ctx, w * 0.52, h * 0.48, 'TIGER HILL · PT 5060', '#38bdf8', 22);
    return;
  }

  if (beat === 'b8_altimeter_relock') {
    // Jet drops smoothly from 30k ft -> 26k ft to re-acquire laser lock
    const drop = easeOutCubic(clamp01(u * 1.15));
    const jx = w * (0.26 + u * 0.28);
    const jy = h * (0.20 + drop * 0.11);
    const tx = w * 0.54;
    const ty = h * 0.49;

    const laserOn = u < 0.25 || u > 0.58;
    ctx.save();
    if (laserOn) {
      const color = u > 0.58 ? '56, 189, 248' : '245, 197, 66';
      ctx.fillStyle = `rgba(${color}, 0.20)`;
      ctx.beginPath();
      ctx.moveTo(jx, jy + 10);
      ctx.lineTo(tx - 24, ty);
      ctx.lineTo(tx + 24, ty);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `rgba(${color}, 0.92)`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(jx, jy + 10);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
    ctx.restore();

    drawDeltaJet(ctx, jx, jy, 1.08, drop > 0.05 && drop < 0.95 ? 0.22 : 0.04, 0.8);

    // Animated vertical altimeter gauge on left edge
    const gx = w * 0.12;
    const gTop = h * 0.19;
    const gBot = h * 0.42;
    const altFt = Math.round(30000 - drop * 4000);
    ctx.save();
    ctx.fillStyle = 'rgba(7,11,18,0.82)';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(gx - 20, gTop, 40, gBot - gTop, 8);
    ctx.fill();
    ctx.stroke();
    const markerY = gTop + 18 + drop * (gBot - gTop - 36);
    ctx.fillStyle = u > 0.58 ? '#38bdf8' : '#f5c542';
    ctx.fillRect(gx - 16, markerY - 4, 32, 8);
    ctx.restore();

    drawPillTag(ctx, gx + 108, markerY, `${altFt.toLocaleString()} FT`, u > 0.58 ? '#38bdf8' : '#f5c542', 20);
    drawPillTag(
      ctx,
      tx,
      ty + 30,
      u > 0.58 ? 'LASER RE-LOCKED' : 'LASER AUTO-CUTOFF',
      u > 0.58 ? '#38bdf8' : '#ef4444',
      22,
    );
    return;
  }

  if (beat === 'b9_lgb_bunker_hit') {
    const tx = w * 0.54;
    const ty = h * 0.39;
    const impactU = 0.52;

    if (u < impactU) {
      const p = clamp01(u / impactU);
      const bx = w * 0.22 + (tx - w * 0.22) * p;
      const by = h * 0.12 + (ty - h * 0.12) * p * p;

      // Laser line onto bunker
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(w * 0.85, h * 0.14);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      // Guided bomb body
      ctx.translate(bx, by);
      ctx.rotate(Math.atan2(ty - by, tx - bx));
      ctx.fillStyle = '#f5c542';
      ctx.beginPath();
      ctx.roundRect(-24, -7, 48, 14, 7);
      ctx.fill();
      ctx.restore();
    } else {
      const bp = clamp01((u - impactU) / (1 - impactU));
      const radius = 26 + easeOutCubic(bp) * 210;
      ctx.save();
      const blast = ctx.createRadialGradient(tx, ty, 8, tx, ty, radius);
      blast.addColorStop(0, `rgba(255, 246, 200, ${0.95 - bp * 0.6})`);
      blast.addColorStop(0.45, `rgba(245, 158, 11, ${0.75 - bp * 0.55})`);
      blast.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = blast;
      ctx.beginPath();
      ctx.arc(tx, ty, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 243, 196, ${1 - bp})`;
      ctx.lineWidth = 6 * (1 - bp) + 1;
      ctx.beginPath();
      ctx.arc(tx, ty, radius * 1.12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawPillTag(ctx, w * 0.5, h * 0.21, '514 MIRAGE SORTIES · 0 LOST', '#22c55e', 24);
    return;
  }

  if (beat === 'b10_end_poll') {
    // Clean ending: NO false "STALEMATE" stamp! Reclaimed peaks + A/B comment poll card
    drawPillTag(ctx, w * 0.5, h * 0.25, '26 JUL 1999 · PEAKS RECLAIMED', '#22c55e', 24);

    const cardY = h * 0.42;
    const cardW = w * 0.41;
    const cardH = 128;

    const drawPollCard = (cx: number, badge: string, label: string, color: string) => {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 13, 22, 0.86)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(cx - cardW * 0.5, cardY - cardH * 0.5, cardW, cardH, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.font = '900 32px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, cx, cardY - 26);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 24px "JetBrains Mono", monospace';
      ctx.fillText(label, cx, cardY + 22);
      ctx.restore();
    };

    drawPollCard(w * 0.275, 'OPTION A', 'PRECISION BOMBS', '#f5c542');
    drawPollCard(w * 0.725, 'OPTION B', 'NIGHT INFANTRY', '#38bdf8');
  }
}

/**
 * Attempts to render a Kargil 1999 2.5D mixed-media frame.
 * Returns `true` if handled (so legacy `drawArchetype` / 3D orbital fallback is bypassed).
 * Never throws — catches any unexpected error and lets the caller fall back safely.
 */
export function tryRenderKargil25DStage(
  ctx: CanvasRenderingContext2D,
  sceneId: string,
  t: number,
  dur: number,
  opts: KargilStageOptions,
): boolean {
  try {
    if (!isKargilContext(opts)) return false;
    const beat = resolveKargilBeat(sceneId, opts.narration ?? '');
    if (!beat) return false;

    const { w, h } = opts;
    const u = clamp01(t / Math.max(0.4, dur));
    const key = BEAT_BACKDROP[beat];

    ctx.save();
    drawBackdropWithKenBurns(
      ctx,
      w,
      h,
      key,
      u,
      beat === 'b10_end_poll' ? 1.12 : 1.04,
      beat === 'b10_end_poll' ? 1.03 : 1.12,
      beat === 'b1_valley_nh1a' || beat === 'b7_mirage_tiger_hill' ? 0.035 : -0.02,
    );
    drawAtmosphericScrims(ctx, w, h);
    drawVectorOverlay(ctx, beat, t, dur, w, h);
    ctx.restore();
    return true;
  } catch {
    return false;
  }
}
