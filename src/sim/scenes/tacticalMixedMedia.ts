/**
 * Compute & Iron — 2.5D Mixed-Media Standard (`src/sim/scenes/tacticalMixedMedia.ts`)
 *
 * Official visual architecture locked in:
 *   - HERO CINEMATIC SHOTS (#3): Full-bleed dark 9:16 keyframe plates (`public/assets/keyframes/*.jpg`)
 *     animated with 2.5D Ken Burns push-in/pan/shake, atmospheric vignette, and razor-sharp live
 *     vector missile arcs, target reticles, and minimal HUD corner brackets.
 *   - TACTICAL DIAGRAM SHOTS (#2): Clean hand-built geometric vector rigs with REAL moving parts
 *     (rotating turrets, recoiling barrels, rolling roadwheels, curved ballistic arcs).
 *
 * Zero auto-traced Canny wireframes. Zero pasted sticker cutouts.
 * Zero shadowBlur, 60fps safe, strict save()/restore() discipline.
 */

export const MM_PALETTE = {
  ink: '#0C1016',
  slateDark: '#161C24',
  slateMid: '#26303C',
  slateLit: '#3D4B5C',
  steelRim: 'rgba(205, 220, 236, 0.85)',
  crimson: '#E23E3E',
  amber: '#EEA838',
  cyan: '#2CE8F5',
  hudBracket: 'rgba(210, 225, 240, 0.72)',
} as const;

export type KeyframeId =
  | 'kursk_ww2'
  | 'cyber_mech'
  | 'coldwar_silo'
  | 'taiwan_strait'
  | 'hormuz_blockade'
  | 'euv_lithography';

const KEYFRAME_PATHS: Record<KeyframeId, string> = {
  kursk_ww2: '/assets/keyframes/bonus_03_ww2_kursk_tiger_clash_9x16.jpg',
  cyber_mech: '/assets/keyframes/bonus_02_cyberpunk_mech_shootout_9x16.jpg',
  coldwar_silo: '/assets/keyframes/bonus_01_coldwar_icbm_silo_9x16.jpg',
  taiwan_strait: '/assets/keyframes/next3_01_taiwan_strait_9x16.jpg',
  hormuz_blockade: '/assets/keyframes/next3_02_strait_of_hormuz_9x16.jpg',
  euv_lithography: '/assets/keyframes/next3_03_euv_lithography_9x16.jpg',
};

const imageCache = new Map<KeyframeId, HTMLImageElement>();

export function getKeyframeImage(id: KeyframeId): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = imageCache.get(id);
  if (!img) {
    img = new Image();
    img.src = KEYFRAME_PATHS[id];
    imageCache.set(id, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export interface MixedMediaSceneContext {
  c: CanvasRenderingContext2D;
  t: number;
  u: number;
}

/**
 * Draws a 9:16 keyframe plate with smooth 2.5D Ken Burns push-in, gentle drift,
 * optional micro impact shake, and overscan margin so edges never reveal.
 */
export function drawCameraPlate(
  c: CanvasRenderingContext2D,
  id: KeyframeId,
  t: number,
  u: number,
  opts: {
    zoomStart?: number;
    zoomEnd?: number;
    panX?: number;
    panY?: number;
    shake?: number;
    darken?: number;
  } = {},
) {
  const {
    zoomStart = 1.05,
    zoomEnd = 1.16,
    panX = 18,
    panY = 12,
    shake = 0,
    darken = 0.16,
  } = opts;
  const W = 1080;
  const H = 1920;
  const zoom = zoomStart + (zoomEnd - zoomStart) * Math.max(0, Math.min(1, u));
  const dx = Math.sin(t * 0.45) * panX + (shake ? Math.sin(t * 47) * shake : 0);
  const dy = Math.cos(t * 0.38) * panY + (shake ? Math.cos(t * 53) * shake : 0);

  c.save();
  const img = getKeyframeImage(id);
  if (img) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const coverScale = Math.max(W / iw, H / ih) * zoom;
    const dw = iw * coverScale;
    const dh = ih * coverScale;
    c.drawImage(img, (W - dw) * 0.5 + dx, (H - dh) * 0.5 + dy, dw, dh);
  } else {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#10161E');
    g.addColorStop(1, '#080B10');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }

  if (darken > 0) {
    c.fillStyle = `rgba(8, 11, 16, ${darken})`;
    c.fillRect(0, 0, W, H);
  }
  c.restore();
}

export function drawVignette(c: CanvasRenderingContext2D, strength = 0.58) {
  c.save();
  const g = c.createRadialGradient(540, 860, 260, 540, 960, 1280);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(6,8,12,${strength})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 1080, 1920);
  c.restore();
}

export function drawHudBrackets(c: CanvasRenderingContext2D, pad = 54, len = 62, color: string = MM_PALETTE.hudBracket) {
  c.save();
  c.strokeStyle = color;
  c.lineWidth = 4;
  const W = 1080;
  const H = 1920;
  const corners: [number, number, number, number][] = [
    [pad, pad, 1, 1],
    [W - pad, pad, -1, 1],
    [pad, H - pad, 1, -1],
    [W - pad, H - pad, -1, -1],
  ];
  for (const [bx, by, sx, sy] of corners) {
    c.beginPath();
    c.moveTo(bx, by + sy * len);
    c.lineTo(bx, by);
    c.lineTo(bx + sx * len, by);
    c.stroke();
  }
  c.restore();
}

export function drawVectorArc(
  c: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  opts: {
    color?: string;
    progress: number;
    lineWidth?: number;
    showReticle?: boolean;
  },
) {
  const { color = MM_PALETTE.crimson, progress, lineWidth = 7, showReticle = true } = opts;
  const p = Math.max(0, Math.min(1, progress));
  const steps = 36;
  const maxStep = Math.max(1, Math.round(steps * p));

  c.save();
  // Dashed prediction arc
  c.strokeStyle = 'rgba(220, 232, 244, 0.34)';
  c.lineWidth = Math.max(2.5, lineWidth * 0.42);
  c.setLineDash([14, 16]);
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(cx, cy, x1, y1);
  c.stroke();
  c.setLineDash([]);

  // Active glowing trail
  c.strokeStyle = color;
  c.lineWidth = lineWidth;
  c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i <= maxStep; i++) {
    const u = i / steps;
    const inv = 1 - u;
    const x = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
    const y = inv * inv * y0 + 2 * inv * u * cy + u * u * y1;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();

  // Hot white warhead tip
  const inv = 1 - p;
  const wx = inv * inv * x0 + 2 * inv * p * cx + p * p * x1;
  const wy = inv * inv * y0 + 2 * inv * p * cy + p * p * y1;
  c.fillStyle = color;
  c.beginPath();
  c.arc(wx, wy, lineWidth * 2.1, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#FFFFFF';
  c.beginPath();
  c.arc(wx, wy, lineWidth * 0.85, 0, Math.PI * 2);
  c.fill();

  if (showReticle) {
    c.strokeStyle = color;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(x1, y1, 34, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(x1 - 50, y1);
    c.lineTo(x1 - 20, y1);
    c.moveTo(x1 + 20, y1);
    c.lineTo(x1 + 50, y1);
    c.moveTo(x1, y1 - 50);
    c.lineTo(x1, y1 - 20);
    c.moveTo(x1, y1 + 20);
    c.lineTo(x1, y1 + 50);
    c.stroke();
  }
  c.restore();
}

/**
 * Clean hand-built geometric vector tank (#2) with real moving parts:
 * rolling roadwheels, independent rotating turret, recoiling barrel, muzzle flash.
 */
export function drawCleanGeometricTank(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  opts: {
    flipX?: boolean;
    rimColor?: string;
    turretAngle?: number;
    recoil?: number;
    wheelPhase?: number;
    muzzleFlash?: number; // 0..1
  } = {},
) {
  const {
    flipX = false,
    rimColor = MM_PALETTE.steelRim,
    turretAngle = 0,
    recoil = 0,
    wheelPhase = 0,
    muzzleFlash = 0,
  } = opts;

  c.save();
  c.translate(x, y);
  c.scale(flipX ? -scale : scale, scale);

  // Ground contact shadow
  c.fillStyle = 'rgba(0,0,0,0.52)';
  c.beginPath();
  c.ellipse(0, 8, 175, 22, 0, 0, Math.PI * 2);
  c.fill();

  // Track housing
  c.fillStyle = '#12161C';
  c.strokeStyle = rimColor;
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(-150, -56, 300, 60, 26);
  c.fill();
  c.stroke();

  // Rolling roadwheels
  for (let i = -3; i <= 3; i++) {
    const wx = i * 38;
    c.fillStyle = '#242D38';
    c.strokeStyle = rimColor;
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(wx, -26, 15, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // Moving spoke indicator
    const ang = wheelPhase + i * 0.4;
    c.strokeStyle = 'rgba(205,220,236,0.55)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(wx - Math.cos(ang) * 9, -26 - Math.sin(ang) * 9);
    c.lineTo(wx + Math.cos(ang) * 9, -26 + Math.sin(ang) * 9);
    c.stroke();
  }

  // Hull armor wedge
  c.fillStyle = MM_PALETTE.slateMid;
  c.strokeStyle = rimColor;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-155, -56);
  c.lineTo(155, -56);
  c.lineTo(136, -104);
  c.lineTo(-132, -104);
  c.closePath();
  c.fill();
  c.stroke();

  // Top lit deck plane
  c.fillStyle = MM_PALETTE.slateLit;
  c.fillRect(-126, -112, 252, 10);

  // Independent rotating turret + recoiling barrel
  c.save();
  c.translate(-8, -112);
  c.rotate(turretAngle);

  // Barrel with recoil offset
  c.fillStyle = '#33404F';
  c.strokeStyle = rimColor;
  c.lineWidth = 3;
  const bx = 56 - recoil;
  c.fillRect(bx, -36, 158, 14);
  c.strokeRect(bx, -36, 158, 14);
  // Muzzle brake
  c.fillStyle = '#1C242E';
  c.fillRect(bx + 154, -42, 22, 26);
  c.strokeRect(bx + 154, -42, 22, 26);

  if (muzzleFlash > 0) {
    c.fillStyle = `rgba(245,170,60,${muzzleFlash})`;
    c.beginPath();
    c.ellipse(bx + 206, -29, 44 * muzzleFlash, 18 * muzzleFlash, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = `rgba(255,248,215,${muzzleFlash})`;
    c.beginPath();
    c.ellipse(bx + 190, -29, 20 * muzzleFlash, 9 * muzzleFlash, 0, 0, Math.PI * 2);
    c.fill();
  }

  // Turret body
  c.fillStyle = '#2B3645';
  c.beginPath();
  c.moveTo(-78, 0);
  c.lineTo(74, 0);
  c.lineTo(62, -52);
  c.lineTo(-64, -52);
  c.closePath();
  c.fill();
  c.stroke();

  // Commander cupola
  c.fillStyle = MM_PALETTE.slateLit;
  c.fillRect(-34, -68, 46, 16);
  c.strokeRect(-34, -68, 46, 16);
  c.restore();

  c.restore();
}

export const MIXED_MEDIA_SCENES = {
  // ── #3 HERO KEYFRAME + LIVE VECTOR TELEMETRY SHOTS ──────────────────────
  WW2_KURSK_KEYFRAME(s: MixedMediaSceneContext) {
    const { c, t, u } = s;
    const hit = (t * 0.72) % 1;
    drawCameraPlate(c, 'kursk_ww2', t, u, { shake: hit > 0.92 ? 12 : 1.5, darken: 0.14 });
    drawVectorArc(c, 338, 1068, 610, 520, 840, 995, {
      color: MM_PALETTE.crimson,
      progress: hit,
      lineWidth: 7,
      showReticle: true,
    });
    drawHudBrackets(c);
    drawVignette(c, 0.52);
  },

  CYBER_MECH_KEYFRAME(s: MixedMediaSceneContext) {
    const { c, t, u } = s;
    drawCameraPlate(c, 'cyber_mech', t, u, { zoomStart: 1.06, zoomEnd: 1.18, darken: 0.14 });
    drawVectorArc(c, 260, 1140, 540, 620, 820, 840, {
      color: MM_PALETTE.cyan,
      progress: (t * 0.85) % 1,
      lineWidth: 6.5,
      showReticle: true,
    });
    drawHudBrackets(c, 54, 62, 'rgba(44, 232, 245, 0.72)');
    drawVignette(c, 0.54);
  },

  COLDWAR_SILO_KEYFRAME(s: MixedMediaSceneContext) {
    const { c, t, u } = s;
    const pulse = 0.08 + 0.1 * (0.5 + 0.5 * Math.sin(t * 7));
    drawCameraPlate(c, 'coldwar_silo', t, u, { shake: 2.5, darken: 0.16 });
    c.save();
    c.fillStyle = `rgba(215, 38, 38, ${pulse})`;
    c.fillRect(0, 0, 1080, 1920);
    c.restore();
    drawVectorArc(c, 540, 1190, 510, 560, 760, 290, {
      color: MM_PALETTE.crimson,
      progress: (t * 0.58) % 1,
      lineWidth: 7.5,
      showReticle: true,
    });
    drawHudBrackets(c, 54, 62, 'rgba(226, 62, 62, 0.78)');
    drawVignette(c, 0.58);
  },

  TAIWAN_STRAIT_KEYFRAME(s: MixedMediaSceneContext) {
    const { c, t, u } = s;
    drawCameraPlate(c, 'taiwan_strait', t, u, { darken: 0.14 });
    drawVectorArc(c, 230, 1120, 540, 560, 810, 890, {
      color: MM_PALETTE.amber,
      progress: (t * 0.68) % 1,
      lineWidth: 7,
      showReticle: true,
    });
    drawHudBrackets(c);
    drawVignette(c, 0.52);
  },

  HORMUZ_BLOCKADE_KEYFRAME(s: MixedMediaSceneContext) {
    const { c, t, u } = s;
    drawCameraPlate(c, 'hormuz_blockade', t, u, { darken: 0.14 });
    drawVectorArc(c, 780, 1160, 490, 640, 320, 960, {
      color: MM_PALETTE.crimson,
      progress: (t * 0.65) % 1,
      lineWidth: 7,
      showReticle: true,
    });
    drawHudBrackets(c);
    drawVignette(c, 0.52);
  },

  EUV_LITHOGRAPHY_KEYFRAME(s: MixedMediaSceneContext) {
    const { c, t, u } = s;
    drawCameraPlate(c, 'euv_lithography', t, u, { darken: 0.16 });
    drawVectorArc(c, 540, 430, 540, 860, 540, 1180, {
      color: '#9B7CFF',
      progress: (t * 0.92) % 1,
      lineWidth: 6.5,
      showReticle: true,
    });
    drawHudBrackets(c, 54, 62, 'rgba(155, 124, 255, 0.72)');
    drawVignette(c, 0.56);
  },

  // ── #2 CLEAN GEOMETRIC VECTOR DIAGRAMS (REAL MOVING PARTS) ─────────────
  TACTICAL_ARMOR_DUEL_VEC(s: MixedMediaSceneContext) {
    const { c, t } = s;
    c.save();
    const sky = c.createLinearGradient(0, 0, 0, 1080);
    sky.addColorStop(0, '#0D131A');
    sky.addColorStop(1, '#26323F');
    c.fillStyle = sky;
    c.fillRect(0, 0, 1080, 1920);

    // Clean parallax mountain ridge
    c.fillStyle = '#182028';
    c.beginPath();
    c.moveTo(0, 1060);
    c.lineTo(180, 880);
    c.lineTo(360, 960);
    c.lineTo(580, 810);
    c.lineTo(790, 930);
    c.lineTo(960, 845);
    c.lineTo(1080, 975);
    c.lineTo(1080, 1060);
    c.closePath();
    c.fill();

    // Ground plane + crisp perspective grid
    c.fillStyle = '#141920';
    c.fillRect(0, 1060, 1080, 860);
    c.strokeStyle = 'rgba(160,185,210,0.12)';
    c.lineWidth = 2;
    for (let x = 0; x <= 1080; x += 135) {
      c.beginPath();
      c.moveTo(x, 1060);
      c.lineTo(x + (x - 540) * 0.45, 1920);
      c.stroke();
    }

    // Firing cycle drives barrel recoil + muzzle flash + arc pulse!
    const cycle = (t * 0.72) % 1;
    const flash = cycle < 0.14 ? 1 - cycle / 0.14 : 0;
    const recoil = cycle < 0.25 ? Math.sin((cycle / 0.25) * Math.PI) * 24 : 0;

    // Far enemy tank (crimson rim)
    drawCleanGeometricTank(c, 810, 1185, 0.92, {
      flipX: true,
      rimColor: 'rgba(226, 70, 70, 0.88)',
      turretAngle: Math.sin(t * 0.8) * 0.04,
      wheelPhase: -t * 3,
    });

    // Hero tank (steel rim, live recoil & flash)
    drawCleanGeometricTank(c, 330, 1345, 1.38, {
      rimColor: MM_PALETTE.steelRim,
      turretAngle: -0.05 + Math.sin(t * 0.9) * 0.03,
      recoil,
      wheelPhase: t * 3.5,
      muzzleFlash: flash,
    });

    // Curved AP ballistic telemetry arc
    drawVectorArc(c, 595, 1142, 710, 690, 810, 1105, {
      color: MM_PALETTE.amber,
      progress: cycle,
      lineWidth: 6.5,
      showReticle: true,
    });

    drawHudBrackets(c);
    drawVignette(c, 0.54);
    c.restore();
  },

  TACTICAL_ICBM_ARC_VEC(s: MixedMediaSceneContext) {
    const { c, t } = s;
    c.save();
    const bg = c.createLinearGradient(0, 0, 0, 1920);
    bg.addColorStop(0, '#05080F');
    bg.addColorStop(0.65, '#0E1929');
    bg.addColorStop(1, '#16283D');
    c.fillStyle = bg;
    c.fillRect(0, 0, 1080, 1920);

    // Subtle radar elevation arcs
    c.strokeStyle = 'rgba(44,232,245,0.12)';
    c.lineWidth = 2;
    for (let r = 240; r <= 960; r += 240) {
      c.beginPath();
      c.arc(540, 1480, r, Math.PI, Math.PI * 2);
      c.stroke();
    }

    // Curved Earth limb
    c.fillStyle = '#0A1624';
    c.beginPath();
    c.arc(540, 2950, 1650, Math.PI * 1.12, Math.PI * 1.88);
    c.fill();
    c.strokeStyle = 'rgba(72,175,245,0.58)';
    c.lineWidth = 8;
    c.beginPath();
    c.arc(540, 2950, 1652, Math.PI * 1.12, Math.PI * 1.88);
    c.stroke();

    // Launch + impact curved ballistic arc
    drawVectorArc(c, 220, 1345, 540, 320, 860, 1345, {
      color: MM_PALETTE.crimson,
      progress: (t * 0.5) % 1,
      lineWidth: 7.5,
      showReticle: true,
    });

    // Launch silo marker
    c.fillStyle = MM_PALETTE.cyan;
    c.beginPath();
    c.arc(220, 1345, 14, 0, Math.PI * 2);
    c.fill();

    drawHudBrackets(c);
    drawVignette(c, 0.52);
    c.restore();
  },
} as const;
