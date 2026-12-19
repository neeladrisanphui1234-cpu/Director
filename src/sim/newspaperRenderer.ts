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
  const firstSentence = cleaned.split(/[.!?]/)[0]?.trim() || cleaned;
  const firstClause =
    firstSentence.length <= 105
      ? firstSentence
      : firstSentence.split(/[—:;]/)[0]?.trim() || firstSentence;
  const words = firstClause.split(/\s+/).filter(Boolean);
  if (words.length <= 16) return firstClause.toUpperCase();
  return words.slice(0, 14).join(' ').toUpperCase();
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

  const padPools: Record<string, { side: string; left: string; right: string }> = {
    NEWSPAPER_PEACE: {
      side:
        'Delegation aides confirmed round-the-clock hotline verification teams will oversee staged pullback corridors while regional capitals pause emergency readiness drills.',
      left:
        'Senior military liaisons signed phased disengagement protocols inside closed chambers after marathon overnight mediation, pulling forward armored formations back from contested firing lines before dawn.',
      right:
        'Diplomatic observers cautioned that tactical radars remain on standby while phased troop withdrawals, airspace reopening, and ceasefire monitoring teams deploy over the coming forty-eight hours across sensitive frontier checkpoints.',
    },
    NEWSPAPER_CEASEFIRE: {
      side:
        'Joint monitoring posts along key mountain passes reported quiet skies as artillery crews stepped down from red-alert launch posture.',
      left:
        'Opposing field commanders acknowledged the stand-down order at 06:00 local time, halting counter-battery exchanges that had kept civilian corridors and forward airbases locked down through the night.',
      right:
        'Humanitarian relief convoys and power-grid engineers staged near arterial highways while military attaches audited buffer-zone compliance and warned that any border incursion would trigger immediate readiness.',
    },
    NEWSPAPER_WAR: {
      side:
        'Air-defense batteries elevated live canisters near metropolitan corridors as forward logistics depots shifted onto emergency wartime rail schedules.',
      left:
        'Armored columns, mobile howitzer batteries, and air-defense detachments rolled toward contested border sectors overnight after emergency cabinet briefings authorized full theater mobilization across land and sea.',
      right:
        'Commercial air corridors emptied along the frontier while maritime task groups steamed under strict radio silence and financial exchanges braced for sovereign risk spikes across energy and defense indices.',
    },
    NEWSPAPER_TARIFFS: {
      side:
        'Customs portals issued immediate compliance schedules affecting semiconductors, industrial alloys, and strategic maritime freight across major transshipment hubs.',
      left:
        'Treasury and trade ministries unveiled sweeping reciprocal duties overnight, rattling global commodity desks as importers scrambled to reroute cargo manifests before the new customs window closed.',
      right:
        'Maritime insurers raised war-and-trade risk premiums along key chokepoints while central bank analysts warned of tightening supply chains, currency volatility, and retaliatory measures within days.',
    },
    NEWSPAPER_FLASH: {
      side:
        'Early-warning telemetry stations tracked rapid vector spikes along the northern ridge while hotlines between rival command bunkers stayed continuously manned.',
      left:
        'Perimeter radar arrays registered sudden high-readiness movements before sunrise, prompting interceptor squadrons to scramble on quick-reaction alert while mobile air-defense regiments locked onto contested skies.',
      right:
        'Senior defense aides convened emergency strategy briefings inside hardened command rooms as satellite overpasses relayed real-time thermal imagery of armored columns staging along frontier supply roads.',
    },
  };
  const pad = padPools[norm] ?? padPools.NEWSPAPER_FLASH;

  const ensureFullColumn = (lead: string, extraA: string, extraB: string, minWords = 52): string => {
    const cleanLead = lead.trim();
    const parts = cleanLead ? [cleanLead] : [];
    const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
    let combined = parts.join(' ');
    if (wordCount(combined) < minWords && !combined.includes(extraA.slice(0, 24))) {
      parts.push(extraA);
      combined = parts.join(' ');
    }
    if (wordCount(combined) < minWords && !combined.includes(extraB.slice(0, 24))) {
      parts.push(extraB);
      combined = parts.join(' ');
    }
    return combined;
  };

  if (!script) {
    return {
      masthead: base.masthead,
      edition: base.edition,
      dateline: base.dateline,
      headline,
      subhead: base.subhead,
      sideHeading: base.sideHeading,
      sideBody: ensureFullColumn(base.sideBody, pad.side, '', 36),
      bodyLeft: ensureFullColumn(base.bodyLeft, pad.left, base.sideBody, 54),
      bodyRight: ensureFullColumn(base.bodyRight, pad.right, pad.side, 54),
      photoCaption: base.photoCaption,
      stamp: base.stamp,
    };
  }

  const sentences = splitScriptSentences(script);
  let subhead = base.subhead;
  let rawSide = base.sideBody;
  let rawLeft = script;
  let rawRight = base.bodyRight;

  if (sentences.length >= 3) {
    subhead = sentences[1].toUpperCase();
    rawSide = sentences[2];
    const rest = sentences.slice(2).join(' ');
    const mid = Math.ceil(rest.length / 2);
    const splitAt = rest.indexOf(' ', mid);
    if (splitAt > 0) {
      rawLeft = rest.slice(0, splitAt).trim();
      rawRight = rest.slice(splitAt + 1).trim() || base.bodyRight;
    } else {
      rawLeft = rest;
      rawRight = base.bodyRight;
    }
  } else if (sentences.length === 2) {
    subhead = sentences[1].toUpperCase();
    rawSide = sentences[1];
    rawLeft = script;
    rawRight = base.bodyRight;
  } else {
    subhead = base.subhead;
    rawSide = base.sideBody;
    rawLeft = script;
    rawRight = base.bodyRight;
  }

  return {
    masthead: base.masthead,
    edition: base.edition,
    dateline: base.dateline,
    headline,
    subhead,
    sideHeading: base.sideHeading,
    sideBody: ensureFullColumn(rawSide, pad.side, base.sideBody, 38),
    bodyLeft: ensureFullColumn(rawLeft, pad.left, base.bodyLeft, 56),
    bodyRight: ensureFullColumn(rawRight, pad.right, base.bodyRight, 56),
    photoCaption: base.photoCaption,
    stamp: base.stamp,
  };
}

interface CachedBroadsheet {
  canvas: HTMLCanvasElement;
  underlineLocalY: number;
}

const cache = new Map<string, CachedBroadsheet>();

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

function buildNewspaperOffscreen(spec: NewspaperSpec): CachedBroadsheet {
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
  dp.fillText('06:15 HRS · EXTRA', PW - 62, 158);

  // Auto-scaled Banner Headline (1–3 full lines inside PW - 130 with zero mid-sentence cutoff)
  const headText = spec.headline.toUpperCase();
  const maxHeadW = PW - 130;
  let headFontPx = 52;
  let hLines: string[] = [];
  for (const sz of [52, 46, 40]) {
    dp.font = `900 ${sz}px Georgia, "Liberation Serif", serif`;
    const candidate = wrapTextLines(dp, headText, maxHeadW);
    headFontPx = sz;
    hLines = candidate;
    if (candidate.length <= 2) break;
  }
  if (hLines.length > 2) {
    for (const sz of [38, 34, 30]) {
      dp.font = `900 ${sz}px Georgia, "Liberation Serif", serif`;
      const candidate = wrapTextLines(dp, headText, maxHeadW);
      headFontPx = sz;
      hLines = candidate;
      if (candidate.length <= 3) break;
    }
  }
  hLines = hLines.slice(0, 3);
  const headStartY = 220;
  const headLineH = Math.round(headFontPx * 1.12);

  dp.textAlign = 'center';
  dp.fillStyle = '#14110e';
  dp.font = `900 ${headFontPx}px Georgia, "Liberation Serif", serif`;
  hLines.forEach((ln, idx) => {
    dp.fillText(ln, PW / 2, headStartY + idx * headLineH);
  });

  const lastHeadlineBaseline = headStartY + Math.max(0, hLines.length - 1) * headLineH;
  const underlineLocalY = lastHeadlineBaseline + Math.round(headFontPx * 0.34);

  // Auto-wrapped Subhead (up to 2 lines cleanly below underline)
  let subLines: string[] = [];
  let subFontPx = 21;
  if (spec.subhead) {
    const subText = spec.subhead.toUpperCase();
    for (const sz of [21, 18.5]) {
      dp.font = `italic bold ${sz}px Georgia, "Liberation Serif", serif`;
      const cand = wrapTextLines(dp, subText, PW - 130);
      subFontPx = sz;
      subLines = cand;
      if (cand.length <= 2) break;
    }
    subLines = subLines.slice(0, 2);
  }

  const subStartY = underlineLocalY + 34;
  const subLineH = Math.round(subFontPx * 1.24);
  if (subLines.length > 0) {
    dp.font = `italic bold ${subFontPx}px Georgia, "Liberation Serif", serif`;
    dp.fillStyle = '#362d22';
    subLines.forEach((sln, idx) => {
      dp.fillText(sln, PW / 2, subStartY + idx * subLineH);
    });
  }

  const ruleY =
    subLines.length > 0
      ? subStartY + (subLines.length - 1) * subLineH + 18
      : underlineLocalY + 26;
  dp.lineWidth = 1.5;
  dp.beginPath();
  dp.moveTo(56, ruleY);
  dp.lineTo(PW - 56, ruleY);
  dp.stroke();

  // Halftone Engraved Photo Box (height balances dynamically so 2-col body always fits cleanly)
  const hx = 62;
  const hy = ruleY + 18;
  const hw = 480;
  const hh = Math.max(245, Math.min(310, 680 - hy));
  dp.save();
  dp.beginPath();
  dp.rect(hx, hy, hw, hh);
  dp.clip();
  // Archival sepia military-standoff photo plate (layered ridges, opposing convoys, overcast sky, halftone grain)
  const sky = dp.createLinearGradient(0, hy, 0, hy + hh);
  sky.addColorStop(0, '#4d463c');
  sky.addColorStop(0.45, '#8c8170');
  sky.addColorStop(1, '#c7bc9f');
  dp.fillStyle = sky;
  dp.fillRect(hx, hy, hw, hh);

  // Overcast cloud bands & diffused dawn sun shaft
  const sun = dp.createRadialGradient(hx + hw * 0.56, hy + hh * 0.28, 6, hx + hw * 0.56, hy + hh * 0.28, 175);
  sun.addColorStop(0, 'rgba(255,248,225,0.88)');
  sun.addColorStop(0.35, 'rgba(220,202,165,0.36)');
  sun.addColorStop(1, 'rgba(70,60,48,0)');
  dp.fillStyle = sun;
  dp.fillRect(hx, hy, hw, hh);
  dp.fillStyle = 'rgba(235,226,204,0.26)';
  dp.beginPath();
  dp.ellipse(hx + 120, hy + 52, 130, 22, -0.05, 0, Math.PI * 2);
  dp.ellipse(hx + 345, hy + 72, 145, 24, 0.04, 0, Math.PI * 2);
  dp.fill();

  // Far misty mountain ridge
  dp.fillStyle = '#6c6355';
  dp.beginPath();
  dp.moveTo(hx, hy + hh);
  dp.lineTo(hx, hy + hh * 0.52);
  dp.lineTo(hx + 68, hy + hh * 0.34);
  dp.lineTo(hx + 148, hy + hh * 0.44);
  dp.lineTo(hx + 235, hy + hh * 0.29);
  dp.lineTo(hx + 322, hy + hh * 0.41);
  dp.lineTo(hx + 412, hy + hh * 0.27);
  dp.lineTo(hx + hw, hy + hh * 0.46);
  dp.lineTo(hx + hw, hy + hh);
  dp.closePath();
  dp.fill();

  // Mid pass valley slopes
  dp.fillStyle = '#3f382f';
  dp.beginPath();
  dp.moveTo(hx, hy + hh);
  dp.lineTo(hx, hy + hh * 0.44);
  dp.lineTo(hx + 92, hy + hh * 0.58);
  dp.lineTo(hx + 195, hy + hh * 0.72);
  dp.lineTo(hx + 285, hy + hh * 0.64);
  dp.lineTo(hx + 392, hy + hh * 0.49);
  dp.lineTo(hx + hw, hy + hh * 0.42);
  dp.lineTo(hx + hw, hy + hh);
  dp.closePath();
  dp.fill();

  // Winding mountain valley road cut
  dp.strokeStyle = '#9a8e79';
  dp.lineWidth = 10;
  dp.beginPath();
  dp.moveTo(hx + 18, hy + hh * 0.94);
  dp.quadraticCurveTo(hx + 115, hy + hh * 0.78, hx + 205, hy + hh * 0.72);
  dp.quadraticCurveTo(hx + 310, hy + hh * 0.66, hx + hw - 18, hy + hh * 0.70);
  dp.stroke();

  // Foreground dark ridge shoulders framing the pass
  dp.fillStyle = '#231e19';
  dp.beginPath();
  dp.moveTo(hx, hy + hh);
  dp.lineTo(hx, hy + hh * 0.64);
  dp.lineTo(hx + 115, hy + hh * 0.80);
  dp.lineTo(hx + 175, hy + hh);
  dp.closePath();
  dp.fill();

  // Left armored convoy silhouettes ascending ridge (4 vehicles)
  dp.fillStyle = '#181410';
  for (let i = 0; i < 4; i++) {
    const vx = hx + 46 + i * 34;
    const vy = hy + hh * 0.86 - i * 11;
    dp.fillRect(vx - 11, vy - 5, 22, 8);
    dp.fillRect(vx - 5, vy - 10, 10, 5);
    dp.fillRect(vx + 4, vy - 9, 10, 2);
  }
  // Right opposing armored column on far ridge facing left (4 vehicles)
  for (let i = 0; i < 4; i++) {
    const vx = hx + hw - 48 - i * 32;
    const vy = hy + hh * 0.69 + i * 4;
    dp.fillRect(vx - 10, vy - 5, 20, 7);
    dp.fillRect(vx - 5, vy - 9, 10, 4);
    dp.fillRect(vx - 13, vy - 8, 9, 2);
  }

  // Subtle aerial reconnaissance reticle & range ticks
  dp.strokeStyle = 'rgba(245,238,220,0.34)';
  dp.lineWidth = 1.2;
  const rxC = hx + hw * 0.56;
  const ryC = hy + hh * 0.44;
  dp.beginPath();
  dp.moveTo(rxC - 26, ryC);
  dp.lineTo(rxC - 10, ryC);
  dp.moveTo(rxC + 10, ryC);
  dp.lineTo(rxC + 26, ryC);
  dp.moveTo(rxC, ryC - 20);
  dp.lineTo(rxC, ryC - 8);
  dp.moveTo(rxC, ryC + 8);
  dp.lineTo(rxC, ryC + 20);
  dp.stroke();

  // Vintage broadsheet press halftone dots & aged corner vignette
  dp.fillStyle = 'rgba(20,16,12,0.16)';
  for (let gy = hy; gy < hy + hh; gy += 6) {
    for (let gx = hx + (gy % 12 === 0 ? 0 : 3); gx < hx + hw; gx += 6) {
      dp.fillRect(gx, gy, 1.5, 1.5);
    }
  }
  const vig = dp.createRadialGradient(hx + hw / 2, hy + hh / 2, hh * 0.35, hx + hw / 2, hy + hh / 2, hw * 0.62);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(20,16,12,0.44)');
  dp.fillStyle = vig;
  dp.fillRect(hx, hy, hw, hh);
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
  const sideLines = wrapTextLines(dp, sideText, rw).slice(0, Math.max(8, Math.floor((hh - 30) / 24)));
  sideLines.forEach((ln, i) => dp.fillText(ln, rx, hy + 52 + i * 24));

  // Bottom 2-column body (rich 8-10 lines per column, bounded neatly inside frame)
  const by = hy + hh + 48;
  dp.beginPath();
  dp.moveTo(56, by - 12);
  dp.lineTo(PW - 56, by - 12);
  dp.moveTo(PW / 2, by - 2);
  dp.lineTo(PW / 2, PH - 64);
  dp.stroke();

  dp.font = '19px Georgia, serif';
  const colW = PW / 2 - 84;
  const maxLinesPerCol = Math.max(6, Math.floor((PH - 72 - (by + 20)) / 27));
  const leftLines = wrapTextLines(
    dp,
    spec.bodyLeft ?? 'At 05:58 AM, the capital woke to an ordinary morning. Two minutes later, a single tripwire flare 740 kilometers north triggered automated early-warning radars on both sides of the ridge.',
    colW,
  ).slice(0, maxLinesPerCol);
  const rightLines = wrapTextLines(
    dp,
    spec.bodyRight ?? 'Underground command bunkers initiated seal checklists while AWACS sweeps painted the basin in crimson lock-on cones. Every second counts before the next escalation.',
    colW,
  ).slice(0, maxLinesPerCol);

  leftLines.forEach((ln, i) => dp.fillText(ln, 62, by + 18 + i * 27));
  rightLines.forEach((ln, i) => dp.fillText(ln, PW / 2 + 22, by + 18 + i * 27));

  // Crisp angled rubber stamp on lower-right corner of the halftone photo (zero masthead overlap)
  dp.save();
  dp.translate(hx + hw - 112, hy + hh - 38);
  dp.rotate(-0.14);
  dp.fillStyle = 'rgba(255, 248, 235, 0.88)';
  dp.fillRect(-98, -24, 196, 48);
  dp.strokeStyle = 'rgba(185,28,28,0.92)';
  dp.lineWidth = 3.8;
  dp.strokeRect(-98, -24, 196, 48);
  dp.fillStyle = 'rgba(185,28,28,0.94)';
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

  const entry: CachedBroadsheet = { canvas: off, underlineLocalY };
  if (cache.size > 16) cache.clear();
  cache.set(key, entry);
  return entry;
}

export function renderNewspaperBroadsheet(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: NewspaperSpec,
  t: number,
): void {
  // Tactical dark desk backdrop with 2-tier tactical grid & warm lamp falloff
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 90, w * 0.5, h * 0.48, Math.max(w, h) * 0.68);
  bg.addColorStop(0, '#242d3b');
  bg.addColorStop(0.55, '#121824');
  bg.addColorStop(1, '#06090e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Minor 30px tactical desk grid
  ctx.strokeStyle = 'rgba(148,163,184,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Major 120px tactical desk grid + intersection crosshairs
  ctx.strokeStyle = 'rgba(148,163,184,0.095)';
  ctx.lineWidth = 1.25;
  for (let x = 0; x < w; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 120) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(245, 184, 46, 0.16)';
  ctx.lineWidth = 1.5;
  for (let x = 120; x < w; x += 120) {
    for (let y = 120; y < h; y += 120) {
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x, y + 5);
      ctx.stroke();
    }
  }

  const cached = buildNewspaperOffscreen(spec);
  const sheet = cached.canvas;

  // Smooth roll-in / unfold ease-out (0.0 -> 0.42s), scaled cleanly for both 9:16 and 16:9
  const isLandscape = w > h;
  const enterP = Math.min(1, Math.max(0, t / 0.42));
  const easeOut = 1 - Math.pow(1 - enterP, 3);
  const slideY = (1 - easeOut) * (isLandscape ? 160 : 260);
  const fitScale = isLandscape ? Math.min((w * 0.56) / sheet.width, (h * 0.8) / sheet.height) : 1.0;
  const scale = fitScale * (0.88 + 0.12 * easeOut + Math.sin(t * 0.9) * 0.004);
  const rot = -0.03 + (1 - easeOut) * 0.06;

  ctx.save();
  ctx.translate(w * 0.5, h * (isLandscape ? 0.545 : 0.46) + slideY);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetX = 16;
  ctx.shadowOffsetY = 26;
  ctx.drawImage(sheet, -sheet.width / 2, -sheet.height / 2);
  ctx.restore();

  // RoughJS hand-drawn red marker double-underline placed dynamically right below the wrapped headline
  if (t > 0.35) {
    const scribbleP = Math.min(1, (t - 0.35) / 0.5);
    const underlineY = -sheet.height / 2 + cached.underlineLocalY;
    ctx.save();
    ctx.globalAlpha = scribbleP;
    const rc = rough.canvas(ctx.canvas);
    rc.line(-290, underlineY, 290, underlineY - 3, {
      stroke: '#dc2626',
      strokeWidth: 5.5,
      roughness: 1.9,
      bowing: 1.4,
      seed: 7,
    });
    rc.line(-265, underlineY + 9, 265, underlineY + 6, {
      stroke: '#dc2626',
      strokeWidth: 3.4,
      roughness: 1.7,
      bowing: 1.2,
      seed: 11,
    });
    ctx.restore();
  }

  ctx.restore();

  // Warm overhead tungsten desk-lamp light pool ('lighter' additive + outer amber-dark falloff vignette)
  ctx.save();
  const lampX = w * 0.5;
  const lampY = h * (isLandscape ? 0.44 : 0.38);
  const lampR = Math.max(w, h) * 0.52;
  ctx.globalCompositeOperation = 'lighter';
  const lampPool = ctx.createRadialGradient(lampX, lampY, 30, lampX, lampY, lampR);
  lampPool.addColorStop(0, 'rgba(254, 240, 199, 0.16)');
  lampPool.addColorStop(0.38, 'rgba(245, 158, 11, 0.09)');
  lampPool.addColorStop(0.72, 'rgba(180, 83, 9, 0.03)');
  lampPool.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = lampPool;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const vig = ctx.createRadialGradient(lampX, lampY, lampR * 0.55, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.7, 'rgba(18, 12, 6, 0.18)');
  vig.addColorStop(1, 'rgba(4, 6, 10, 0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}
