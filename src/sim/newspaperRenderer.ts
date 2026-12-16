import rough from 'roughjs';
import type { NewspaperSpec } from './types';

export const NEWSPAPER_SCENE_IDS = [
  'NEWSPAPER_FLASH',
  'NEWSPAPER_WAR',
  'NEWSPAPER_PEACE',
  'NEWSPAPER_CEASEFIRE',
  'NEWSPAPER_TARIFFS',
] as const;

export type NewspaperSceneId = (typeof NEWSPAPER_SCENE_IDS)[number];

const NEWSPAPER_SCENE_SET = new Set<string>(NEWSPAPER_SCENE_IDS);

export function isNewspaperSceneId(sceneId?: string): boolean {
  if (!sceneId) return false;
  return NEWSPAPER_SCENE_SET.has(sceneId.trim().toUpperCase());
}

function splitScriptSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function deriveHeadlineFromText(text: string, fallbackHeadline: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallbackHeadline;
  const firstClause = cleaned.split(/[.!?—:;]/)[0]?.trim() || cleaned;
  const words = firstClause.split(/\s+/);
  if (words.length <= 7) return firstClause.toUpperCase();
  return `${words.slice(0, 7).join(' ').toUpperCase()}`;
}

export function buildNewspaperSpecForScene(
  sceneId: string,
  narration?: string,
  titleOverride?: string,
): NewspaperSpec {
  const norm = sceneId.trim().toUpperCase();
  const script = (narration ?? '').replace(/\s+/g, ' ').trim();

  const defaults: Record<
    string,
    {
      masthead: string;
      stamp: string;
      dateline: string;
      edition: string;
      headline: string;
      subhead: string;
      sideHeading: string;
      sideBody: string;
      bodyLeft: string;
      bodyRight: string;
      photoCaption: string;
    }
  > = {
    NEWSPAPER_FLASH: {
      masthead: 'THE NATIONAL HERALD',
      stamp: 'FLASH',
      dateline: 'URGENT WIRE · CAPITAL BUREAU',
      edition: 'SPECIAL FLASH EDITION',
      headline: 'BORDER ALERT TRIGGERED AT DAWN',
      subhead: 'FORWARD COMMANDS SHIFT TO HIGH READINESS AS RADARS LIGHT UP',
      sideHeading: 'FLASH BULLETIN',
      sideBody:
        'Military hotlines activated across the sector within ninety seconds of initial early-warning contact while airspace advisories went live.',
      bodyLeft:
        'Automated perimeter sensors registered synchronized troop and radar activity before sunrise, prompting emergency readiness checks across airfields.',
      bodyRight:
        'Senior defense aides convened behind closed doors as regional capitals monitored telemetry feeds and diplomatic backchannels.',
      photoCaption: 'FIG 1. — Forward ridge thermal sweep captured 05:59 local.',
    },
    NEWSPAPER_WAR: {
      masthead: 'THE GLOBAL DISPATCH',
      stamp: 'WAR ALERT',
      dateline: 'RED EDITION · JOINT COMMAND',
      edition: 'WAR MOBILIZATION EXTRA',
      headline: 'FULL COMBAT MOBILIZATION ORDERED',
      subhead: 'ARMORED COLUMNS AND INTERCEPTOR WINGS DEPLOY TO FORWARD SECTORS',
      sideHeading: 'WAR DESK',
      sideBody:
        'Reserve brigades received immediate movement orders while coastal defense batteries and air-defense umbrellas armed live seekers.',
      bodyLeft:
        'Heavy armor columns rolled onto arterial highways before daylight as artillery regiments established forward firing corridors along the ridge.',
      bodyRight:
        'Civilian aviation corridors were cleared across contested airspace while naval task forces departed home ports under radio silence.',
      photoCaption: 'FIG 1. — Armored vanguard column crossing forward sector ridge.',
    },
    NEWSPAPER_PEACE: {
      masthead: 'THE DIPLOMATIC CHRONICLE',
      stamp: 'PEACE ACCORD',
      dateline: 'GENEVA & CAPITAL WIRE',
      edition: 'HISTORIC ACCORD EDITION',
      headline: 'PEACE ACCORD SIGNED AFTER TALKS',
      subhead: 'ENVOYS LOCK IN PHASED TROOP PULLBACK AND JOINT VERIFICATION',
      sideHeading: 'ACCORD TERMS',
      sideBody:
        'Both delegations endorsed a staged disengagement corridor monitored by neutral observers and uninterrupted diplomatic hotlines.',
      bodyLeft:
        'After marathon overnight negotiations, envoys initialed a comprehensive peace framework halting offensive deployments across all sectors.',
      bodyRight:
        'Markets rallied sharply on news of the settlement as border checkpoints prepared to reopen for commercial transit and relief convoys.',
      photoCaption: 'FIG 1. — Signing chamber following marathon diplomatic talks.',
    },
    NEWSPAPER_CEASEFIRE: {
      masthead: 'THE WORLD OBSERVER',
      stamp: 'CEASEFIRE',
      dateline: 'FRONT LINE WIRE · 06:00 HRS',
      edition: 'TRUCE BULLETIN',
      headline: 'CEASEFIRE HOLDS ALONG FRONT LINE',
      subhead: 'ARTILLERY FALLS SILENT AS MONITORED DISENGAGEMENT BEGINS',
      sideHeading: 'TRUCE WATCH',
      sideBody:
        'Field commanders confirmed guns fell quiet at the agreed hour, allowing medical convoys and repair crews into buffer zones.',
      bodyLeft:
        'Under an internationally brokered truce, opposing batteries stood down along the valley corridor while liaison teams verified positions.',
      bodyRight:
        'Displaced families awaited clearance near highway checkpoints as power and water crews assessed damaged substations.',
      photoCaption: 'FIG 1. — Silent ridge sector at dawn under ceasefire monitor.',
    },
    NEWSPAPER_TARIFFS: {
      masthead: 'THE FINANCIAL SENTINEL',
      stamp: 'TARIFFS',
      dateline: 'TRADE & SANCTIONS DESK',
      edition: 'MARKETS & TRADE EXTRA',
      headline: 'SWEEPING NEW TARIFFS SHAKE MARKETS',
      subhead: 'RETALIATORY DUTIES HIT STRATEGIC IMPORTS AND SUPPLY CHAINS',
      sideHeading: 'TRADE SHOCK',
      sideBody:
        'Exporters scrambled to reroute cargo manifests within hours of the tariff schedule taking effect across key maritime chokepoints.',
      bodyLeft:
        'Sweeping customs duties on industrial metals, semiconductors, and energy shipments triggered immediate volatility across global indices.',
      bodyRight:
        'Shipping insurers raised war-and-trade risk premiums as manufacturers braced for retaliatory countermeasures and port delays.',
      photoCaption: 'FIG 1. — Container terminals impacted by new customs directives.',
    },
  };

  const base = defaults[norm] ?? defaults.NEWSPAPER_FLASH;
  const cleanTitle = titleOverride?.replace(/\s+/g, ' ').trim();
  const headline = cleanTitle
    ? cleanTitle.toUpperCase()
    : script
      ? deriveHeadlineFromText(script, base.headline)
      : base.headline;

  if (!script) {
    return {
      masthead: base.masthead,
      edition: base.edition,
      dateline: base.dateline,
      headline,
      subhead: base.subhead,
      sideHeading: base.sideHeading,
      sideBody: base.sideBody,
      bodyLeft: base.bodyLeft,
      bodyRight: base.bodyRight,
      photoCaption: base.photoCaption,
      stamp: base.stamp,
    };
  }

  const sentences = splitScriptSentences(script);
  const words = script.split(/\s+/);
  let bodyLeft = base.bodyLeft;
  let bodyRight = base.bodyRight;
  let sideBody = base.sideBody;
  let subhead = base.subhead;

  if (sentences.length >= 3) {
    subhead = sentences[0].toUpperCase();
    sideBody = sentences[1];
    const rest = sentences.slice(2).join(' ');
    const mid = Math.ceil(rest.length / 2);
    const splitAt = rest.indexOf(' ', mid);
    if (splitAt > 0) {
      bodyLeft = rest.slice(0, splitAt).trim();
      bodyRight = rest.slice(splitAt + 1).trim() || base.bodyRight;
    } else {
      bodyLeft = rest;
      bodyRight = sentences[0];
    }
  } else if (sentences.length === 2) {
    subhead = sentences[0].toUpperCase();
    sideBody = sentences[0];
    bodyLeft = sentences[1];
    bodyRight = `${sentences[0]} ${base.sideBody}`;
  } else if (words.length > 10) {
    const chunkA = Math.ceil(words.length * 0.45);
    const chunkB = Math.ceil(words.length * 0.72);
    subhead = `${words.slice(0, Math.min(10, words.length)).join(' ').toUpperCase()}`;
    bodyLeft = words.slice(0, chunkA).join(' ');
    bodyRight = words.slice(chunkA, chunkB).join(' ') || script;
    sideBody = words.slice(chunkB).join(' ') || script;
  } else {
    subhead = script.toUpperCase();
    sideBody = script;
    bodyLeft = script;
    bodyRight = base.bodyRight;
  }

  return {
    masthead: base.masthead,
    edition: base.edition,
    dateline: base.dateline,
    headline,
    subhead,
    sideHeading: base.sideHeading,
    sideBody,
    bodyLeft,
    bodyRight,
    photoCaption: base.photoCaption,
    stamp: base.stamp,
  };
}

const cache = new Map<string, HTMLCanvasElement>();

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function buildNewspaperOffscreen(spec: NewspaperSpec): HTMLCanvasElement {
  const key = JSON.stringify(spec);
  const hit = cache.get(key);
  if (hit) return hit;

  const PW = 920;
  const PH = 1240;
  const off = document.createElement('canvas');
  off.width = PW;
  off.height = PH;
  const dp = off.getContext('2d')!;

  // Torn paper polygon
  let seed = 42;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const drawTorn = () => {
    dp.beginPath();
    dp.moveTo(16, 16);
    for (let px = 16; px <= PW - 16; px += 18) dp.lineTo(px, 16 + (rnd() - 0.5) * 7);
    for (let py = 16; py <= PH - 16; py += 18) dp.lineTo(PW - 16 + (rnd() - 0.5) * 6, py);
    for (let px = PW - 16; px >= 16; px -= 16) dp.lineTo(px, PH - 16 + (rnd() - 0.5) * 9);
    for (let py = PH - 16; py >= 16; py -= 18) dp.lineTo(16 + (rnd() - 0.5) * 6, py);
    dp.closePath();
  };

  dp.save();
  drawTorn();
  dp.clip();

  // Warm aged newsprint base gradient
  const pGrad = dp.createRadialGradient(PW / 2, PH / 2 - 40, 80, PW / 2, PH / 2, 760);
  pGrad.addColorStop(0, '#efe6d0');
  pGrad.addColorStop(0.65, '#e2d4b4');
  pGrad.addColorStop(1, '#c8b388');
  dp.fillStyle = pGrad;
  dp.fillRect(0, 0, PW, PH);

  // Subtle fiber grain
  for (let i = 0; i < 4500; i++) {
    const fx = rnd() * PW;
    const fy = rnd() * PH;
    dp.fillStyle = rnd() > 0.5 ? 'rgba(80,60,34,0.045)' : 'rgba(255,250,235,0.08)';
    dp.fillRect(fx, fy, 1 + rnd() * 2.5, 1 + rnd() * 1.5);
  }

  // Horizontal center fold crease
  const fold = dp.createLinearGradient(0, PH / 2 - 16, 0, PH / 2 + 16);
  fold.addColorStop(0, 'rgba(0,0,0,0)');
  fold.addColorStop(0.48, 'rgba(60,42,20,0.14)');
  fold.addColorStop(0.52, 'rgba(255,255,255,0.22)');
  fold.addColorStop(1, 'rgba(0,0,0,0)');
  dp.fillStyle = fold;
  dp.fillRect(0, PH / 2 - 16, PW, 32);

  // Outer double rules
  dp.strokeStyle = '#1f1b16';
  dp.lineWidth = 3;
  dp.strokeRect(36, 36, PW - 72, PH - 72);
  dp.lineWidth = 1;
  dp.strokeRect(44, 44, PW - 88, PH - 88);

  // Masthead
  const masthead = (spec.masthead ?? 'THE NATIONAL HERALD').toUpperCase();
  dp.fillStyle = '#181410';
  dp.textAlign = 'center';
  dp.font = '900 62px Georgia, "Liberation Serif", serif';
  dp.fillText(masthead, PW / 2, 108, PW - 140);

  // Dateline bar
  dp.lineWidth = 2;
  dp.beginPath();
  dp.moveTo(56, 134);
  dp.lineTo(PW - 56, 134);
  dp.moveTo(56, 170);
  dp.lineTo(PW - 56, 170);
  dp.stroke();

  dp.font = 'bold 17px ui-monospace, "Liberation Mono", monospace';
  dp.fillStyle = '#2c251d';
  dp.textAlign = 'left';
  dp.fillText((spec.dateline ?? 'LATE NIGHT EXTRA · NEW DELHI').toUpperCase(), 62, 158);
  dp.textAlign = 'center';
  dp.fillText((spec.edition ?? 'VOL. XLVII · NO. 104').toUpperCase(), PW / 2, 158);
  dp.textAlign = 'right';
  dp.fillText('06:15 IST · 50 PAISE', PW - 62, 158);

  // Banner Headline (up to 2 lines)
  dp.textAlign = 'center';
  dp.fillStyle = '#14110e';
  dp.font = '900 52px Georgia, "Liberation Serif", serif';
  const hLines = wrapTextLines(dp, spec.headline.toUpperCase(), PW - 140).slice(0, 2);
  hLines.forEach((ln, idx) => {
    dp.fillText(ln, PW / 2, 224 + idx * 58);
  });

  const subY = 224 + hLines.length * 58 - 10;
  if (spec.subhead) {
    dp.font = 'italic bold 22px Georgia, "Liberation Serif", serif';
    dp.fillStyle = '#362d22';
    dp.fillText(spec.subhead.toUpperCase(), PW / 2, subY, PW - 130);
  }
  const ruleY = subY + 18;
  dp.lineWidth = 1.5;
  dp.beginPath();
  dp.moveTo(56, ruleY);
  dp.lineTo(PW - 56, ruleY);
  dp.stroke();

  // Halftone Engraved Photo Box
  const hx = 62;
  const hy = ruleY + 20;
  const hw = 480;
  const hh = 310;
  dp.save();
  dp.beginPath();
  dp.rect(hx, hy, hw, hh);
  dp.clip();
  const sky = dp.createLinearGradient(0, hy, 0, hy + hh);
  sky.addColorStop(0, '#3a332a');
  sky.addColorStop(1, '#7a6c55');
  dp.fillStyle = sky;
  dp.fillRect(hx, hy, hw, hh);
  const fl = dp.createRadialGradient(hx + 280, hy + 100, 4, hx + 280, hy + 100, 130);
  fl.addColorStop(0, '#fff7dc');
  fl.addColorStop(0.28, '#e8c27a');
  fl.addColorStop(1, 'rgba(50,40,30,0)');
  dp.fillStyle = fl;
  dp.fillRect(hx, hy, hw, hh);
  dp.fillStyle = '#191612';
  dp.beginPath();
  dp.moveTo(hx, hy + hh);
  dp.lineTo(hx + 85, hy + 180);
  dp.lineTo(hx + 180, hy + 225);
  dp.lineTo(hx + 295, hy + 150);
  dp.lineTo(hx + 400, hy + 210);
  dp.lineTo(hx + hw, hy + 168);
  dp.lineTo(hx + hw, hy + hh);
  dp.closePath();
  dp.fill();
  dp.fillStyle = 'rgba(20,16,12,0.28)';
  for (let gy = hy; gy < hy + hh; gy += 7) {
    for (let gx = hx; gx < hx + hw; gx += 7) {
      dp.beginPath();
      dp.arc(gx, gy, 1.5, 0, Math.PI * 2);
      dp.fill();
    }
  }
  dp.restore();
  dp.strokeStyle = '#1a1612';
  dp.lineWidth = 2;
  dp.strokeRect(hx, hy, hw, hh);

  dp.font = 'italic 16px Georgia, serif';
  dp.fillStyle = '#2d251c';
  dp.textAlign = 'left';
  dp.fillText(spec.photoCaption ?? 'FIG 1. — High-altitude thermal signature recorded 05:59 IST.', hx, hy + hh + 22, hw);

  // Right column beside photo
  const rx = hx + hw + 24;
  const rw = PW - 62 - rx;
  dp.font = 'bold 21px Georgia, serif';
  dp.fillStyle = '#16120e';
  dp.fillText((spec.sideHeading ?? 'URGENT DISPATCH').toUpperCase(), rx, hy + 20, rw);
  dp.font = '18px Georgia, serif';
  const sideText = spec.sideBody ?? 'Forward batteries shifted to live tracking within ninety seconds of the border flare discharge while diplomatic lines remained silent.';
  const sideLines = wrapTextLines(dp, sideText, rw).slice(0, 11);
  sideLines.forEach((ln, i) => dp.fillText(ln, rx, hy + 52 + i * 24));

  // Bottom 2-column body
  const by = hy + hh + 48;
  dp.beginPath();
  dp.moveTo(56, by - 12);
  dp.lineTo(PW - 56, by - 12);
  dp.moveTo(PW / 2, by - 2);
  dp.lineTo(PW / 2, PH - 64);
  dp.stroke();

  dp.font = '19px Georgia, serif';
  const colW = PW / 2 - 84;
  const leftLines = wrapTextLines(
    dp,
    spec.bodyLeft ?? 'At 05:58 AM, the capital woke to an ordinary morning. Two minutes later, a single tripwire flare 740 kilometers north triggered automated early-warning radars on both sides of the ridge.',
    colW,
  ).slice(0, 10);
  const rightLines = wrapTextLines(
    dp,
    spec.bodyRight ?? 'Underground command bunkers initiated seal checklists while AWACS sweeps painted the basin in crimson lock-on cones. Every second counts before the next escalation.',
    colW,
  ).slice(0, 10);

  leftLines.forEach((ln, i) => dp.fillText(ln, 62, by + 18 + i * 27));
  rightLines.forEach((ln, i) => dp.fillText(ln, PW / 2 + 22, by + 18 + i * 27));

  // Clean corner rubber stamp (top-right margin, never overlapping text)
  dp.save();
  dp.translate(PW - 155, 86);
  dp.rotate(-0.18);
  dp.strokeStyle = 'rgba(185,28,28,0.85)';
  dp.lineWidth = 3.5;
  dp.strokeRect(-98, -24, 196, 48);
  dp.fillStyle = 'rgba(185,28,28,0.88)';
  dp.font = '900 20px ui-monospace, "Liberation Mono", monospace';
  dp.textAlign = 'center';
  dp.fillText((spec.stamp ?? 'FLASH · URGENT').toUpperCase(), 0, 7);
  dp.restore();

  // Masking tape strips on top corners
  dp.fillStyle = 'rgba(235, 222, 185, 0.65)';
  dp.save();
  dp.translate(58, 16);
  dp.rotate(-0.45);
  dp.fillRect(-52, -14, 104, 28);
  dp.restore();
  dp.save();
  dp.translate(PW - 58, 16);
  dp.rotate(0.45);
  dp.fillRect(-52, -14, 104, 28);
  dp.restore();

  dp.restore(); // end torn clip

  if (cache.size > 16) cache.clear();
  cache.set(key, off);
  return off;
}

export function renderNewspaperBroadsheet(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: NewspaperSpec,
  t: number,
): void {
  // Tactical dark desk backdrop
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 90, w * 0.5, h * 0.5, h * 0.65);
  bg.addColorStop(0, '#1e2736');
  bg.addColorStop(0.6, '#111722');
  bg.addColorStop(1, '#070a0f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(148,163,184,0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const sheet = buildNewspaperOffscreen(spec);

  // Smooth roll-in / unfold ease-out (0.0 -> 0.42s)
  const enterP = Math.min(1, Math.max(0, t / 0.42));
  const easeOut = 1 - Math.pow(1 - enterP, 3);
  const slideY = (1 - easeOut) * 260;
  const scale = 0.88 + 0.12 * easeOut + Math.sin(t * 0.9) * 0.004;
  const rot = -0.03 + (1 - easeOut) * 0.06;

  ctx.save();
  ctx.translate(w * 0.5, h * 0.46 + slideY);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetX = 16;
  ctx.shadowOffsetY = 26;
  ctx.drawImage(sheet, -sheet.width / 2, -sheet.height / 2);
  ctx.restore();

  // RoughJS hand-drawn red marker circle around headline (animates in 0.38s -> 0.95s)
  if (t > 0.38) {
    const scribbleP = Math.min(1, (t - 0.38) / 0.55);
    ctx.save();
    ctx.globalAlpha = scribbleP;
    const rc = rough.canvas(ctx.canvas);
    rc.ellipse(0, -sheet.height / 2 + 258, 660, 88, {
      stroke: '#dc2626',
      strokeWidth: 5.5,
      roughness: 2.2,
      bowing: 1.8,
      seed: 7,
    });
    ctx.restore();
  }

  ctx.restore();
}
