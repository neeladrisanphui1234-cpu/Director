import type { ChartBarItem, ChartSpec, Faction, FactionTheme, StylePreset } from './types';
import { withAlpha } from './factionFlags';

export const CHART_SCENE_IDS = ['STAT_BAR_DUEL', 'ESCALATION_METER'] as const;
export type ChartSceneId = (typeof CHART_SCENE_IDS)[number];

const CHART_SCENE_SET = new Set<string>(CHART_SCENE_IDS);

export function isChartSceneId(sceneId?: string): boolean {
  if (!sceneId) return false;
  return CHART_SCENE_SET.has(sceneId.trim().toUpperCase());
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(p: number): number {
  const x = clamp01(p);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(p: number): number {
  const x = clamp01(p);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

interface ParsedMetric {
  value: number;
  unit: string;
  contextLabel: string;
}

function extractMetricsFromText(text: string): ParsedMetric[] {
  const out: ParsedMetric[] = [];
  const regex = /(\$)?(\d+(?:,\d{3})*(?:\.\d+)?)\s*(%|percent|km|mi|b|bn|billion|m|mn|million|k|tanks|jets|aircraft|ships|missiles|drones|sorties|troops|hours|hrs|days)?/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const rawNum = match[2].replace(/,/g, '');
    const val = Number.parseFloat(rawNum);
    if (!Number.isFinite(val)) continue;
    const prefix = match[1] ?? '';
    const rawUnit = (match[3] ?? '').trim();
    const unit = prefix ? `${prefix}${rawUnit.toUpperCase()}` : rawUnit === 'percent' ? '%' : rawUnit.toUpperCase();

    // Grab up to 2 surrounding words as label hint
    const before = text
      .slice(Math.max(0, match.index - 28), match.index)
      .trim()
      .split(/\s+/)
      .slice(-2)
      .join(' ');
    const after = text
      .slice(match.index + match[0].length, Math.min(text.length, match.index + match[0].length + 26))
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .join(' ');
    const labelHint = (after || before || `METRIC ${out.length + 1}`).replace(/[^\w\s-]/g, '').trim();
    out.push({ value: val, unit, contextLabel: labelHint.toUpperCase() });
    if (out.length >= 6) break;
  }
  return out;
}

export function buildChartSpecForScene(
  sceneId: string,
  narration?: string,
  titleOverride?: string,
  themes?: Record<Faction, FactionTheme>,
): ChartSpec {
  const norm = sceneId.trim().toUpperCase();
  const script = (narration ?? '').replace(/\s+/g, ' ').trim();
  const blueName = (themes?.blue?.name ?? 'BLUE FORCE').toUpperCase();
  const redName = (themes?.red?.name ?? 'RED FORCE').toUpperCase();

  if (norm === 'ESCALATION_METER') {
    let level = 78;
    const defconMatch = /defcon\s*([1-5])/i.exec(script);
    if (defconMatch) {
      const def = Number.parseInt(defconMatch[1], 10);
      level = [98, 84, 65, 42, 22][def - 1] ?? 78;
    } else {
      const pctMatch = /(\d{1,3})\s*%/.exec(script);
      if (pctMatch) {
        level = Math.max(8, Math.min(100, Number.parseInt(pctMatch[1], 10)));
      }
    }

    const subtitle = script
      ? script.slice(0, 96).toUpperCase()
      : 'STRATEGIC READINESS · LIVE ESCALATION INDEX';
    const items: ChartBarItem[] = [
      { label: 'AIRSPACE ALERT', value: Math.min(100, Math.round(level * 1.04)), unit: '%', faction: 'red' },
      { label: 'ARMOR MOBILIZATION', value: Math.min(100, Math.round(level * 0.88)), unit: '%', faction: 'blue' },
      { label: 'NAVAL & MISSILE LOCK', value: Math.min(100, Math.round(level * 0.94)), unit: '%', faction: 'red' },
    ];

    return {
      kind: 'escalation_meter',
      title: (titleOverride?.trim() || (defconMatch ? `DEFCON ${defconMatch[1]} ALERT` : 'ESCALATION METER')).toUpperCase(),
      subtitle,
      level,
      unit: '%',
      items,
      footnote: `${blueName} vs ${redName} · TELEMETRY GAUGE`,
    };
  }

  // STAT_BAR_DUEL (or TIMELINE_RISE fallback)
  const metrics = extractMetricsFromText(script);
  let items: ChartBarItem[];
  if (metrics.length >= 2) {
    const maxV = Math.max(...metrics.slice(0, 4).map((m) => m.value), 1);
    items = metrics.slice(0, 4).map((m, idx) => ({
      label: idx === 0 && script.toLowerCase().includes('vs') ? blueName : idx === 1 && script.toLowerCase().includes('vs') ? redName : m.contextLabel || `INDICATOR ${idx + 1}`,
      value: m.value,
      maxValue: maxV * 1.12,
      unit: m.unit,
      faction: idx % 2 === 0 ? 'blue' : 'red',
    }));
  } else if (metrics.length === 1) {
    const m = metrics[0];
    const rivalVal = Math.max(1, Math.round(m.value * 0.56));
    const maxV = Math.max(m.value, rivalVal) * 1.15;
    items = [
      { label: blueName, value: m.value, maxValue: maxV, unit: m.unit, faction: 'blue' },
      { label: redName, value: rivalVal, maxValue: maxV, unit: m.unit, faction: 'red' },
      { label: 'RESERVE CAPACITY', value: Math.round(m.value * 0.78), maxValue: maxV, unit: m.unit, faction: 'neutral' },
    ];
  } else {
    items = [
      { label: `${blueName} READINESS`, value: 88, maxValue: 100, unit: '%', faction: 'blue' },
      { label: `${redName} READINESS`, value: 74, maxValue: 100, unit: '%', faction: 'red' },
      { label: 'AIR SUPERIORITY INDEX', value: 82, maxValue: 100, unit: '%', faction: 'blue' },
      { label: 'MISSILE INTERCEPT RATE', value: 69, maxValue: 100, unit: '%', faction: 'red' },
    ];
  }

  return {
    kind: 'bar_duel',
    title: (titleOverride?.trim() || `${blueName} vs ${redName}`).toUpperCase(),
    subtitle: script ? script.slice(0, 96).toUpperCase() : 'FORCE COMPARISON · LIVE ANALYTICS',
    items,
    footnote: '60FPS KINETIC TELEMETRY · VERIFIED DISPATCH',
  };
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function formatTickValue(val: number, target: number, unit?: string): string {
  const hasDecimal = Math.abs(target - Math.round(target)) > 0.01;
  const formatted = hasDecimal ? val.toFixed(1) : Math.round(val).toLocaleString('en-US');
  if (!unit) return formatted;
  if (unit.startsWith('$')) {
    return `${unit.slice(0, 1)}${formatted}${unit.slice(1)}`;
  }
  return unit === '%' ? `${formatted}%` : `${formatted} ${unit}`;
}

export function renderAnimatedChartBeat(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: ChartSpec,
  t: number,
  dur: number,
  themes: Record<Faction, FactionTheme>,
  stylePreset: StylePreset = 'BORDERLANDS_INK',
): void {
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const isWarDoc = stylePreset === 'WAR_DOC_MUTED';

  const bgTop = isNeon ? '#0b0320' : isFlir ? '#04070b' : isWarDoc ? '#14171c' : '#0D131A';
  const bgBot = isNeon ? '#160738' : isFlir ? '#0a1017' : isWarDoc ? '#0d1014' : '#19222D';
  const cardBg = isNeon ? '#13072e' : isFlir ? '#0d141d' : isWarDoc ? '#1b2027' : '#131C26';
  const accentBlue = isNeon ? '#00f5ff' : isFlir ? '#fde047' : '#2CE8F5';
  const accentRed = isNeon ? '#ff2a85' : isFlir ? '#f97316' : '#E23E3E';
  const accentGold = isNeon ? '#facc15' : isFlir ? '#fbbf24' : '#F5C542';
  const inkStroke = isNeon ? '#00f5ff' : '#080C12';
  const steelRim = isNeon ? 'rgba(0,245,255,0.48)' : isFlir ? 'rgba(251,191,36,0.42)' : 'rgba(195,212,230,0.38)';

  ctx.save();
  // 1. Tactical Motion-Graphics Background (#0D131A -> #26323F) + Dual-Tier Depth Grid
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, bgTop);
  bgGrad.addColorStop(0.55, isNeon ? '#12052c' : isFlir ? '#070c12' : '#202B37');
  bgGrad.addColorStop(1, bgBot);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Ambient radial bloom behind tactical console card
  const ambBloom = ctx.createRadialGradient(w * 0.5, h * 0.48, 40, w * 0.5, h * 0.48, Math.max(w, h) * 0.58);
  ambBloom.addColorStop(0, withAlpha(isFlir ? accentGold : accentBlue, 0.14));
  ambBloom.addColorStop(0.55, withAlpha(accentRed, 0.05));
  ambBloom.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = ambBloom;
  ctx.fillRect(0, 0, w, h);

  // Subtle moving minor (32px) + major (128px) grid lines with intersection crosshairs
  const gridShift32 = (t * 18) % 32;
  const gridShift128 = (t * 18) % 128;
  const minorCol = isNeon
    ? 'rgba(0, 245, 255, 0.045)'
    : isFlir
      ? 'rgba(255, 176, 32, 0.045)'
      : 'rgba(148, 163, 184, 0.045)';
  const majorCol = isNeon
    ? 'rgba(0, 245, 255, 0.11)'
    : isFlir
      ? 'rgba(255, 176, 32, 0.10)'
      : 'rgba(148, 163, 184, 0.10)';

  ctx.strokeStyle = minorCol;
  ctx.lineWidth = 1;
  for (let gx = -32 + gridShift32; gx < w + 32; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 0; gy < h; gy += 32) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  ctx.strokeStyle = majorCol;
  ctx.lineWidth = 1.5;
  for (let gx = -128 + gridShift128; gx < w + 128; gx += 128) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 0; gy < h; gy += 128) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // Crosshair ticks on major intersections
  ctx.strokeStyle = withAlpha(isFlir ? accentGold : accentBlue, 0.22);
  ctx.lineWidth = 1.5;
  for (let gx = -128 + gridShift128; gx < w + 128; gx += 128) {
    for (let gy = 128; gy < h; gy += 128) {
      ctx.beginPath();
      ctx.moveTo(gx - 6, gy);
      ctx.lineTo(gx + 6, gy);
      ctx.moveTo(gx, gy - 6);
      ctx.lineTo(gx, gy + 6);
      ctx.stroke();
    }
  }

  const enterP = easeOutCubic(t / 0.38);
  const progressNorm = clamp01(t / Math.max(0.8, dur * 0.68));
  const slideY = (1 - enterP) * 56;

  // Main Card Container (keeps generous clearance below top banner & adapts cleanly to 9:16 and 16:9)
  const isLandscape = w > h;
  const padX = isLandscape ? 120 : 68;
  const cardX = padX;
  const cardY = (isLandscape ? 182 : 300) + slideY;
  const cardW = w - padX * 2;
  const cardH = isLandscape ? h - 242 : 1220;

  ctx.save();
  ctx.globalAlpha = enterP;
  // Clean layered drop-shadow & beveled steel card body (zero expensive shadowBlur)
  ctx.fillStyle = 'rgba(4, 7, 12, 0.56)';
  ctx.beginPath();
  ctx.roundRect(cardX + 10, cardY + 14, cardW, cardH, 20);
  ctx.fill();
  const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
  cardGrad.addColorStop(0, isNeon ? 'rgba(22, 9, 52, 0.94)' : isFlir ? 'rgba(13, 20, 29, 0.94)' : 'rgba(24, 34, 46, 0.94)');
  cardGrad.addColorStop(1, withAlpha(cardBg, 0.96));
  ctx.fillStyle = cardGrad;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 20);
  ctx.fill();
  ctx.restore();

  // Glassmorphic interior bevel (top specular sheen + bottom edge shade + inner inset rim)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 20);
  ctx.clip();
  const cardSheen = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH * 0.32);
  cardSheen.addColorStop(0, 'rgba(255,255,255,0.09)');
  cardSheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = cardSheen;
  ctx.fillRect(cardX, cardY, cardW, cardH * 0.32);

  const cardBotShade = ctx.createLinearGradient(cardX, cardY + cardH - 80, cardX, cardY + cardH);
  cardBotShade.addColorStop(0, 'rgba(0,0,0,0)');
  cardBotShade.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = cardBotShade;
  ctx.fillRect(cardX, cardY + cardH - 80, cardW, 80);

  // Subtle continuous telemetry sweep band inside card
  const sweepY = cardY + ((t * 110) % (cardH + 80)) - 40;
  const sweepGrad = ctx.createLinearGradient(0, sweepY - 24, 0, sweepY + 24);
  sweepGrad.addColorStop(0, 'rgba(44,232,245,0)');
  sweepGrad.addColorStop(0.5, withAlpha(accentBlue, 0.045));
  sweepGrad.addColorStop(1, 'rgba(44,232,245,0)');
  ctx.fillStyle = sweepGrad;
  ctx.fillRect(cardX, sweepY - 24, cardW, 48);
  ctx.restore();

  // Bold ink outer frame + crisp steel rim bevel + corner reticle brackets
  ctx.strokeStyle = inkStroke;
  ctx.lineWidth = isNeon ? 3.5 : 5;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 20);
  ctx.stroke();

  ctx.strokeStyle = steelRim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cardX + 3, cardY + 3, cardW - 6, cardH - 6, 17);
  ctx.stroke();

  // Corner framing reticle brackets
  const brk = 24;
  ctx.strokeStyle = withAlpha(accentGold, 0.72);
  ctx.lineWidth = 3;
  const corners = [
    [cardX + 12, cardY + 12, 1, 1],
    [cardX + cardW - 12, cardY + 12, -1, 1],
    [cardX + 12, cardY + cardH - 12, 1, -1],
    [cardX + cardW - 12, cardY + cardH - 12, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * brk);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * brk, cy);
    ctx.stroke();
  }

  ctx.fillStyle = accentGold;
  ctx.beginPath();
  ctx.roundRect(cardX + 24, cardY + 24, cardW - 48, 8, 4);
  ctx.fill();

  // Header & Subtitle
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 ${isLandscape ? 42 : 48}px Impact, "Arial Black", sans-serif`;
  const titleLines = wrapLines(ctx, spec.title.toUpperCase(), cardW - 88).slice(0, isLandscape ? 1 : 2);
  titleLines.forEach((ln, idx) => {
    ctx.fillText(ln, cardX + 44, cardY + (isLandscape ? 84 : 96) + idx * 54);
  });

  const subStartY = cardY + (isLandscape ? 84 : 96) + titleLines.length * (isLandscape ? 46 : 54) + 6;
  if (spec.subtitle) {
    ctx.fillStyle = isFlir ? '#fcd34d' : '#94a3b8';
    ctx.font = `700 ${isLandscape ? 20 : 22}px ui-monospace, "Liberation Mono", monospace`;
    const subLines = wrapLines(ctx, spec.subtitle, cardW - 88).slice(0, isLandscape ? 1 : 2);
    subLines.forEach((ln, idx) => {
      ctx.fillText(ln, cardX + 44, subStartY + idx * 28);
    });
  }

  const contentTop = subStartY + (isLandscape ? 44 : 86);

  if (spec.kind === 'escalation_meter') {
    const targetLevel = Math.max(5, Math.min(100, spec.level ?? 78));
    const animP = easeOutCubic(progressNorm);
    const liveFlutter = progressNorm > 0.72 ? Math.sin(t * 7.5) * 0.65 : 0;
    const currentLevel = Math.max(0, Math.min(100, targetLevel * animP + liveFlutter));
    const gCx = isLandscape ? cardX + cardW * 0.28 : cardX + cardW * 0.5;
    const gCy = isLandscape ? contentTop + 265 : contentTop + 310;
    const radius = isLandscape ? 210 : 250;

    // Continuous pulsing concentric radar ring behind gauge pivot
    const pulseR = ((t * 95) % (radius * 0.85)) + 32;
    const pulseAlpha = Math.max(0, 1 - pulseR / (radius * 0.95)) * 0.34;
    ctx.strokeStyle = withAlpha(currentLevel > 70 ? accentRed : accentBlue, pulseAlpha);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(gCx, gCy, pulseR, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Background gauge arc with subtle steel bezel rim
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = isLandscape ? 36 : 42;
    ctx.beginPath();
    ctx.arc(gCx, gCy, radius, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Segmented DEFCON / Escalation gradient arc + additive outer glow aura
    const arcEnd = Math.PI + Math.PI * (currentLevel / 100);
    const arcGrad = ctx.createLinearGradient(gCx - radius, gCy, gCx + radius, gCy);
    arcGrad.addColorStop(0, accentBlue);
    arcGrad.addColorStop(0.5, accentGold);
    arcGrad.addColorStop(1, accentRed);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = withAlpha(currentLevel > 70 ? accentRed : accentGold, 0.32);
    ctx.lineWidth = isLandscape ? 54 : 62;
    ctx.beginPath();
    ctx.arc(gCx, gCy, radius, Math.PI, arcEnd);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = isLandscape ? 36 : 42;
    ctx.beginPath();
    ctx.arc(gCx, gCy, radius, Math.PI, arcEnd);
    ctx.stroke();

    // Tick marks along outer arc
    ctx.strokeStyle = 'rgba(205,220,236,0.42)';
    ctx.lineWidth = 3;
    for (let s = 0; s <= 10; s++) {
      const a = Math.PI + (s / 10) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(gCx + Math.cos(a) * (radius + 26), gCy + Math.sin(a) * (radius + 26));
      ctx.lineTo(gCx + Math.cos(a) * (radius + 42), gCy + Math.sin(a) * (radius + 42));
      ctx.stroke();
    }

    // Sweeping gauge needle + additive luminous needle tip
    const needleAng = arcEnd;
    const tipX = gCx + Math.cos(needleAng) * (radius - 26);
    const tipY = gCy + Math.sin(needleAng) * (radius - 26);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const tipGlow = ctx.createRadialGradient(tipX, tipY, 2, tipX, tipY, 34);
    tipGlow.addColorStop(0, 'rgba(255,255,255,0.85)');
    tipGlow.addColorStop(0.35, withAlpha(currentLevel > 70 ? accentRed : accentGold, 0.55));
    tipGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tipGlow;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(gCx, gCy);
    ctx.rotate(needleAng);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-18, -9);
    ctx.lineTo(radius - 26, 0);
    ctx.lineTo(-18, 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = accentGold;
    ctx.beginPath();
    ctx.arc(gCx, gCy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Ticking numeric alert readout
    ctx.textAlign = 'center';
    ctx.fillStyle = currentLevel > 72 ? accentRed : accentGold;
    ctx.font = `900 ${isLandscape ? 78 : 92}px ui-monospace, "Liberation Mono", monospace`;
    ctx.fillText(`${Math.round(currentLevel)}%`, gCx, gCy + (isLandscape ? 92 : 110));

    const tierLabel =
      currentLevel >= 82
        ? 'CRITICAL · STRIKE IMMINENT'
        : currentLevel >= 60
          ? 'ELEVATED · HIGH READINESS'
          : 'GUARDED · FORWARD WATCH';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 ${isLandscape ? 24 : 28}px Impact, "Arial Black", sans-serif`;
    ctx.fillText(tierLabel, gCx, gCy + (isLandscape ? 138 : 162));

    // 5 DEFCON blocks + secondary telemetry bars (side-by-side right column in 16:9, stacked in 9:16)
    const rightX = isLandscape ? cardX + cardW * 0.54 : cardX + 44;
    const rightW = isLandscape ? cardW * 0.42 : cardW - 88;
    const blockGap = 12;
    const blockW = (rightW - blockGap * 4) / 5;
    const blockY = isLandscape ? contentTop + 56 : gCy + 205;
    const activeBlocks = Math.max(1, Math.ceil((currentLevel / 100) * 5));
    for (let b = 0; b < 5; b++) {
      const bx = rightX + b * (blockW + blockGap);
      const lit = b < activeBlocks;
      const bCol = b >= 3 ? accentRed : b >= 2 ? '#f59e0b' : '#22c55e';
      ctx.fillStyle = lit ? bCol : 'rgba(148,163,184,0.14)';
      ctx.beginPath();
      ctx.roundRect(bx, blockY, blockW, 56, 8);
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = lit ? '#090d16' : '#94a3b8';
      ctx.font = '900 20px ui-monospace, "Liberation Mono", monospace';
      ctx.fillText(`LVL ${b + 1}`, bx + blockW / 2, blockY + 35);
    }

    const subItems = spec.items ?? [];
    subItems.slice(0, 3).forEach((item, idx) => {
      const by = blockY + 106 + idx * 82;
      const barMaxW = rightW;
      const itemP = easeOutCubic((progressNorm - idx * 0.08) / 0.85);
      const fillFrac = clamp01((item.value / (item.maxValue || 100)) * itemP);
      const col = item.faction === 'red' ? accentRed : accentBlue;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 21px ui-monospace, "Liberation Mono", monospace';
      ctx.fillText(item.label, rightX, by);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(formatTickValue(item.value * itemP, item.value, item.unit), rightX + rightW, by);

      ctx.fillStyle = 'rgba(148,163,184,0.16)';
      ctx.beginPath();
      ctx.roundRect(rightX, by + 14, barMaxW, 24, 6);
      ctx.fill();
      const subFillW = Math.max(12, barMaxW * fillFrac);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(rightX, by + 14, subFillW, 24, 6);
      ctx.fill();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const capG = ctx.createRadialGradient(rightX + subFillW, by + 26, 1, rightX + subFillW, by + 26, 20);
      capG.addColorStop(0, 'rgba(255,255,255,0.7)');
      capG.addColorStop(0.4, withAlpha(col, 0.45));
      capG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = capG;
      ctx.beginPath();
      ctx.arc(rightX + subFillW, by + 26, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  } else if (spec.kind === 'timeline_rise') {
    const items = spec.items ?? [
      { label: 'DAY 1', value: 18 },
      { label: 'DAY 3', value: 42 },
      { label: 'DAY 5', value: 64 },
      { label: 'DAY 7', value: 94 },
    ];
    const plotX = cardX + 76;
    const plotY = contentTop + 26;
    const plotW = cardW - 140;
    const plotH = isLandscape ? Math.max(280, cardY + cardH - plotY - 120) : 540;
    const maxV = Math.max(...items.map((it) => it.maxValue ?? it.value), 1) * 1.15;
    const animP = easeOutCubic(progressNorm);

    // Axes & gridlines
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 2;
    for (let r = 0; r <= 4; r++) {
      const gy = plotY + (r / 4) * plotH;
      ctx.beginPath();
      ctx.moveTo(plotX, gy);
      ctx.lineTo(plotX + plotW, gy);
      ctx.stroke();
    }

    const pts = items.map((it, idx) => ({
      x: plotX + (items.length <= 1 ? 0.5 : idx / (items.length - 1)) * plotW,
      y: plotY + plotH - (it.value / maxV) * plotH,
      it,
    }));

    // Clipped growing spline + fill
    ctx.save();
    ctx.beginPath();
    ctx.rect(plotX - 20, plotY - 40, (plotW + 40) * animP, plotH + 90);
    ctx.clip();

    const areaG = ctx.createLinearGradient(0, plotY, 0, plotY + plotH);
    areaG.addColorStop(0, withAlpha(accentRed, 0.55));
    areaG.addColorStop(1, withAlpha(accentRed, 0.02));
    ctx.fillStyle = areaG;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, plotY + plotH);
    pts.forEach((pt) => ctx.lineTo(pt.x, pt.y));
    ctx.lineTo(pts[pts.length - 1].x, plotY + plotH);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = withAlpha(accentGold, 0.35);
    ctx.lineWidth = 18;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = accentGold;
    ctx.lineWidth = 8;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    pts.forEach((pt) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const ptGlow = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, 28);
      ptGlow.addColorStop(0, withAlpha(accentGold, 0.75));
      ptGlow.addColorStop(0.5, withAlpha(accentRed, 0.35));
      ptGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ptGlow;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = accentRed;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3;
      ctx.stroke();
    });
    ctx.restore();

    // Continuous vertical telemetry scan cursor & active pulse halo so late frames stay dynamic
    const scanFrac = (t * 0.42) % 1;
    const scanX = plotX + scanFrac * plotW;
    ctx.strokeStyle = withAlpha(accentBlue, 0.42);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(scanX, plotY);
    ctx.lineTo(scanX, plotY + plotH);
    ctx.stroke();

    const lastPt = pts[pts.length - 1];
    if (animP > 0.85 && lastPt) {
      const rPulse = 16 + ((t * 32) % 28);
      ctx.strokeStyle = withAlpha(accentGold, Math.max(0, 0.72 * (1 - (rPulse - 16) / 28)));
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(lastPt.x, lastPt.y, rPulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    pts.forEach((pt) => {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 22px ui-monospace, "Liberation Mono", monospace';
      ctx.fillText(pt.it.label, pt.x, plotY + plotH + 42);
    });
  } else {
    // 'bar_duel' — 60fps kinetic horizontal comparison bars + ticking numeric counters
    const items = (spec.items ?? []).slice(0, 4);
    const maxV = Math.max(...items.map((it) => it.maxValue ?? it.value), 1);
    const useTwoCols = isLandscape && items.length >= 3;
    const colGap = 56;
    const barTrackW = useTwoCols ? (cardW - 88 - colGap) / 2 : cardW - 88;
    const rowSpacing = isLandscape
      ? useTwoCols
        ? 220
        : 210
      : items.length <= 2
        ? 270
        : items.length === 3
          ? 215
          : 178;
    const barH = isLandscape ? 64 : items.length <= 2 ? 78 : 62;

    items.forEach((item, idx) => {
      const stagger = clamp01((progressNorm - idx * 0.08) / 0.72);
      const animFrac = easeOutBack(Math.min(1, stagger * 0.96));
      const cleanFrac = easeOutCubic(stagger);
      const colIdx = useTwoCols ? idx % 2 : 0;
      const rowIdx = useTwoCols ? Math.floor(idx / 2) : idx;
      const itemX = cardX + 44 + colIdx * (barTrackW + colGap);
      const rowY = contentTop + (isLandscape ? 32 : 26) + rowIdx * rowSpacing;
      const barCol =
        item.color ??
        (item.faction === 'red' ? accentRed : item.faction === 'neutral' ? accentGold : accentBlue);
      const ratio = clamp01(item.value / maxV);
      const fillW = Math.max(18, barTrackW * ratio * Math.min(1.03, animFrac));

      // Label + Live Ticking Number
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `900 ${useTwoCols ? 24 : 28}px Impact, "Arial Black", sans-serif`;
      ctx.fillText(item.label.toUpperCase(), itemX, rowY + 6, barTrackW * 0.65);

      ctx.textAlign = 'right';
      ctx.fillStyle = barCol;
      ctx.font = `900 ${useTwoCols ? 34 : 40}px ui-monospace, "Liberation Mono", monospace`;
      const displayVal = item.value * cleanFrac;
      ctx.fillText(formatTickValue(displayVal, item.value, item.unit), itemX + barTrackW, rowY + 8);

      // Track background
      const trackY = rowY + 28;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.beginPath();
      ctx.roundRect(itemX, trackY, barTrackW, barH, 10);
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Animated filled bar with cel highlight & diagonal hazard sheen
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(itemX, trackY, fillW, barH, 10);
      ctx.clip();

      const barGrad = ctx.createLinearGradient(itemX, trackY, itemX + fillW, trackY);
      barGrad.addColorStop(0, barCol);
      barGrad.addColorStop(1, accentGold);
      ctx.fillStyle = barGrad;
      ctx.fillRect(itemX, trackY, fillW, barH);

      // Subtle animated diagonal stripe
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      const stripeOff = (t * 50) % 40;
      for (let sx = -40 + stripeOff; sx < fillW + 40; sx += 40) {
        ctx.beginPath();
        ctx.moveTo(itemX + sx, trackY);
        ctx.lineTo(itemX + sx + 18, trackY);
        ctx.lineTo(itemX + sx - 4, trackY + barH);
        ctx.lineTo(itemX + sx - 22, trackY + barH);
        ctx.closePath();
        ctx.fill();
      }

      // Top highlight strip
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(itemX, trackY + 3, fillW, 8);
      ctx.restore();

      // Bold ink bar outline + additive luminous leading edge & specular bloom
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(itemX, trackY, fillW, barH, 10);
      ctx.stroke();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const leadX = itemX + fillW - 2;
      const leadGlow = ctx.createRadialGradient(leadX, trackY + barH * 0.5, 2, leadX, trackY + barH * 0.5, barH * 0.72);
      leadGlow.addColorStop(0, 'rgba(255,255,255,0.75)');
      leadGlow.addColorStop(0.35, withAlpha(accentGold, 0.52));
      leadGlow.addColorStop(0.7, withAlpha(barCol, 0.24));
      leadGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = leadGlow;
      ctx.beginPath();
      ctx.arc(leadX, trackY + barH * 0.5, barH * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(itemX + 6, trackY + 2, Math.max(0, fillW - 12), 4);
      ctx.restore();
    });
  }

  // Footer source line inside card
  if (spec.footnote) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 18px ui-monospace, "Liberation Mono", monospace';
    ctx.fillText(spec.footnote.toUpperCase(), cardX + 44, cardY + cardH - 34, cardW - 88);
  }

  ctx.restore();
}
